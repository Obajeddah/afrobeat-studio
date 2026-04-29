import { Feather } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PrimaryButton } from "@/components/PrimaryButton";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import {
  addBankAccount,
  Bank,
  deleteBankAccount,
  getKycStatus,
  listBanks,
  resolveAccount,
  type SavedBankAccount,
  setDefaultBankAccount,
} from "@/lib/api";

export default function BankAccountsScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { bankAccounts, refreshBankAccounts } = useApp();

  const [kycVerified, setKycVerified] = useState(false);
  const [loading, setLoading] = useState(true);

  // Add-form state
  const [adding, setAdding] = useState(false);
  const [bank, setBank] = useState<Bank | null>(null);
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [resolving, setResolving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Bank picker state
  const [banks, setBanks] = useState<Bank[]>([]);
  const [banksLoading, setBanksLoading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");

  // Initial load: KYC status + saved accounts. If KYC isn't verified the
  // server would reject /POST anyway, so we surface that up-front.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [k] = await Promise.all([getKycStatus(), refreshBankAccounts()]);
        if (!cancelled) setKycVerified(k.status === "verified");
      } catch {
        /* keep defaults */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshBankAccounts]);

  // Fetch the bank list lazily — only when the user opens the add form.
  const ensureBanks = async () => {
    if (banks.length > 0 || banksLoading) return;
    setBanksLoading(true);
    try {
      setBanks(await listBanks());
    } catch {
      /* fallback served by API */
    } finally {
      setBanksLoading(false);
    }
  };

  // Auto-resolve the account name as soon as the form has 10 digits + a bank.
  useEffect(() => {
    if (!bank || accountNumber.length !== 10) {
      setAccountName("");
      return;
    }
    let cancelled = false;
    setResolving(true);
    (async () => {
      try {
        const r = await resolveAccount({ accountNumber, bankCode: bank.code });
        if (!cancelled) setAccountName(r.accountName);
      } catch {
        if (!cancelled) setAccountName("");
      } finally {
        if (!cancelled) setResolving(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accountNumber, bank]);

  const filteredBanks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return banks;
    return banks.filter((b) => b.name.toLowerCase().includes(q));
  }, [banks, search]);

  const canSubmit =
    !!bank && accountNumber.length === 10 && accountName.length > 0;

  const onSave = async () => {
    if (!canSubmit || !bank) return;
    setSubmitting(true);
    try {
      await addBankAccount({
        bankCode: bank.code,
        bankName: bank.name,
        accountNumber,
        // Make this the default if it's the first account they add.
        isDefault: bankAccounts.length === 0,
      });
      await refreshBankAccounts();
      // Reset the add-form so the next add starts clean.
      setBank(null);
      setAccountNumber("");
      setAccountName("");
      setAdding(false);
    } catch (err) {
      Alert.alert(
        "Couldn't save account",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const onDelete = (a: SavedBankAccount) => {
    Alert.alert(
      "Remove account?",
      `${a.accountName} · ${a.bankName} ••••${a.accountNumber.slice(-4)}`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteBankAccount(a.id);
              await refreshBankAccounts();
            } catch (err) {
              Alert.alert(
                "Couldn't remove account",
                err instanceof Error ? err.message : "Please try again.",
              );
            }
          },
        },
      ],
    );
  };

  const onMakeDefault = async (a: SavedBankAccount) => {
    try {
      await setDefaultBankAccount(a.id);
      await refreshBankAccounts();
    } catch (err) {
      Alert.alert(
        "Couldn't set default",
        err instanceof Error ? err.message : "Please try again.",
      );
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8, borderBottomColor: colors.border },
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.iconBtn}>
          <Feather name="x" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>
          Payout accounts
        </Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 60 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
        ) : !kycVerified ? (
          <Pressable
            onPress={() => router.replace("/kyc")}
            style={[
              styles.gateCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.accent,
                borderRadius: colors.radius,
              },
            ]}
          >
            <Feather name="shield" size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.gateTitle, { color: colors.foreground }]}>
                Verify your identity first
              </Text>
              <Text
                style={[styles.gateBody, { color: colors.mutedForeground }]}
              >
                Payout accounts can only be saved after KYC. We check the
                account name against your verified ID before sending money.
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.accent} />
          </Pressable>
        ) : (
          <>
            <Text style={[styles.intro, { color: colors.mutedForeground }]}>
              Save up to 3 Nigerian bank or wallet accounts. The account name
              must match the name on your verified KYC — payouts to a third
              party will be refused.
            </Text>

            {bankAccounts.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderRadius: colors.radius,
                  },
                ]}
              >
                <Feather name="credit-card" size={28} color={colors.mutedForeground} />
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                  No payout accounts yet
                </Text>
                <Text
                  style={[styles.emptyBody, { color: colors.mutedForeground }]}
                >
                  Add one to start receiving royalty payouts in naira.
                </Text>
              </View>
            ) : (
              bankAccounts.map((a) => (
                <View
                  key={a.id}
                  style={[
                    styles.acctCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: a.isDefault ? colors.primary : colors.border,
                      borderRadius: colors.radius,
                    },
                  ]}
                >
                  <View style={styles.acctHead}>
                    <Text
                      style={[styles.acctBank, { color: colors.foreground }]}
                      numberOfLines={1}
                    >
                      {a.bankName}
                    </Text>
                    {a.isDefault ? (
                      <View
                        style={[
                          styles.defaultBadge,
                          { backgroundColor: colors.primary + "22" },
                        ]}
                      >
                        <Text
                          style={[styles.defaultText, { color: colors.primary }]}
                        >
                          DEFAULT
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.acctName, { color: colors.foreground }]}>
                    {a.accountName}
                  </Text>
                  <Text
                    style={[styles.acctNumber, { color: colors.mutedForeground }]}
                  >
                    ••••{a.accountNumber.slice(-4)}
                  </Text>
                  <View style={styles.acctActions}>
                    {!a.isDefault ? (
                      <Pressable onPress={() => onMakeDefault(a)} hitSlop={6}>
                        <Text
                          style={[styles.acctActionPri, { color: colors.primary }]}
                        >
                          Make default
                        </Text>
                      </Pressable>
                    ) : (
                      <View />
                    )}
                    <Pressable onPress={() => onDelete(a)} hitSlop={6}>
                      <Text
                        style={[styles.acctActionDel, { color: colors.accent }]}
                      >
                        Remove
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}

            {!adding && bankAccounts.length < 3 ? (
              <PrimaryButton
                label="Add bank account"
                icon="plus"
                onPress={() => {
                  setAdding(true);
                  void ensureBanks();
                }}
                style={{ marginTop: 16 }}
              />
            ) : null}

            {adding ? (
              <View style={{ marginTop: 24 }}>
                <Label colors={colors}>Bank</Label>
                <Pressable
                  onPress={() => setPickerOpen(true)}
                  style={[
                    styles.field,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      borderRadius: colors.radius,
                    },
                  ]}
                >
                  <Feather name="credit-card" size={16} color={colors.mutedForeground} />
                  <Text
                    style={[
                      styles.fieldText,
                      { color: bank ? colors.foreground : colors.mutedForeground },
                    ]}
                  >
                    {bank
                      ? bank.name
                      : banksLoading
                        ? "Loading banks…"
                        : "Choose your bank or wallet"}
                  </Text>
                  <Feather name="chevron-down" size={16} color={colors.mutedForeground} />
                </Pressable>

                <Label colors={colors}>Account number</Label>
                <View
                  style={[
                    styles.field,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      borderRadius: colors.radius,
                    },
                  ]}
                >
                  <Feather name="hash" size={16} color={colors.mutedForeground} />
                  <TextInput
                    value={accountNumber}
                    onChangeText={(s) =>
                      setAccountNumber(s.replace(/[^\d]/g, "").slice(0, 10))
                    }
                    keyboardType="number-pad"
                    placeholder="10-digit account number"
                    placeholderTextColor={colors.mutedForeground}
                    style={[styles.fieldInput, { color: colors.foreground }]}
                    maxLength={10}
                  />
                </View>

                {accountNumber.length === 10 && bank ? (
                  <View
                    style={[
                      styles.resolved,
                      {
                        backgroundColor: accountName
                          ? colors.success + "18"
                          : colors.card,
                        borderColor: accountName ? colors.success : colors.border,
                        borderRadius: colors.radius,
                      },
                    ]}
                  >
                    {resolving ? (
                      <>
                        <ActivityIndicator size="small" color={colors.primary} />
                        <Text
                          style={[
                            styles.resolvedText,
                            { color: colors.mutedForeground },
                          ]}
                        >
                          Verifying account…
                        </Text>
                      </>
                    ) : accountName ? (
                      <>
                        <Feather name="check-circle" size={16} color={colors.success} />
                        <Text
                          style={[styles.resolvedText, { color: colors.foreground }]}
                        >
                          {accountName}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Feather name="alert-circle" size={16} color={colors.accent} />
                        <Text
                          style={[
                            styles.resolvedText,
                            { color: colors.mutedForeground },
                          ]}
                        >
                          Couldn't verify — check the number and bank.
                        </Text>
                      </>
                    )}
                  </View>
                ) : null}

                <PrimaryButton
                  label={submitting ? "Saving…" : "Save account"}
                  icon="check"
                  onPress={onSave}
                  disabled={!canSubmit || submitting}
                  loading={submitting}
                  style={{ marginTop: 24 }}
                />
                <Pressable
                  onPress={() => {
                    setAdding(false);
                    setBank(null);
                    setAccountNumber("");
                    setAccountName("");
                  }}
                  style={{ alignSelf: "center", marginTop: 14 }}
                  hitSlop={6}
                >
                  <Text style={[styles.cancelLink, { color: colors.mutedForeground }]}>
                    Cancel
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Bank picker */}
      <Modal
        visible={pickerOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          <View
            style={[
              styles.header,
              { paddingTop: 16, borderBottomColor: colors.border },
            ]}
          >
            <Pressable
              onPress={() => setPickerOpen(false)}
              hitSlop={10}
              style={styles.iconBtn}
            >
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.title, { color: colors.foreground }]}>
              Choose bank
            </Text>
            <View style={styles.iconBtn} />
          </View>
          <View style={{ padding: 16 }}>
            <View
              style={[
                styles.field,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderRadius: colors.radius,
                },
              ]}
            >
              <Feather name="search" size={16} color={colors.mutedForeground} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search banks & wallets (Opay, GTBank, Kuda…)"
                placeholderTextColor={colors.mutedForeground}
                style={[styles.fieldInput, { color: colors.foreground }]}
              />
            </View>
          </View>
          <FlatList
            data={filteredBanks}
            keyExtractor={(b) => b.code}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  setBank(item);
                  setPickerOpen(false);
                  setSearch("");
                }}
                style={({ pressed }) => [
                  styles.bankRow,
                  {
                    borderBottomColor: colors.border,
                    backgroundColor: pressed ? colors.input : "transparent",
                  },
                ]}
              >
                <Text style={[styles.bankName, { color: colors.foreground }]}>
                  {item.name}
                </Text>
                {bank?.code === item.code ? (
                  <Feather name="check" size={18} color={colors.primary} />
                ) : null}
              </Pressable>
            )}
            ListEmptyComponent={
              banksLoading ? (
                <ActivityIndicator style={{ marginTop: 32 }} color={colors.primary} />
              ) : (
                <Text style={[styles.empty, { color: colors.mutedForeground }]}>
                  No banks match "{search}".
                </Text>
              )
            }
          />
        </View>
      </Modal>
    </View>
  );
}

function Label({
  children,
  colors,
}: {
  children: React.ReactNode;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <Text style={[styles.label, { color: colors.mutedForeground }]}>{children}</Text>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  iconBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: "Inter_700Bold", fontSize: 16 },
  scroll: { padding: 20 },
  intro: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  gateCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderWidth: 1,
  },
  gateTitle: { fontFamily: "Inter_700Bold", fontSize: 14 },
  gateBody: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2, lineHeight: 17 },
  emptyCard: {
    padding: 24,
    borderWidth: 1,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: { fontFamily: "Inter_700Bold", fontSize: 15, marginTop: 6 },
  emptyBody: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  acctCard: {
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  acctHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  acctBank: { fontFamily: "Inter_700Bold", fontSize: 15, flex: 1 },
  defaultBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  defaultText: { fontFamily: "Inter_700Bold", fontSize: 9, letterSpacing: 0.6 },
  acctName: { fontFamily: "Inter_600SemiBold", fontSize: 14, marginTop: 4 },
  acctNumber: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2 },
  acctActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
  },
  acctActionPri: { fontFamily: "Inter_700Bold", fontSize: 12 },
  acctActionDel: { fontFamily: "Inter_700Bold", fontSize: 12 },
  label: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginTop: 14,
    marginBottom: 6,
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
  fieldText: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 15 },
  fieldInput: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 15, padding: 0 },
  resolved: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderWidth: 1,
    marginTop: 10,
  },
  resolvedText: { fontFamily: "Inter_600SemiBold", fontSize: 13, flex: 1 },
  cancelLink: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  bankRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  bankName: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  empty: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    textAlign: "center",
    marginTop: 32,
  },
});
