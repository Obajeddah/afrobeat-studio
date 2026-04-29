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
  Bank,
  initiateTransfer,
  listBanks,
  resolveAccount,
} from "@/lib/api";

const NAIRA = (n: number) =>
  `₦${n.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;

export default function WithdrawScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { availableBalanceNgn, subscription, recordWithdrawal } = useApp();

  const [banks, setBanks] = useState<Bank[]>([]);
  const [bank, setBank] = useState<Bank | null>(
    subscription.payoutBank
      ? { code: subscription.payoutBank.code, name: subscription.payoutBank.name }
      : null,
  );
  const [accountNumber, setAccountNumber] = useState(
    subscription.payoutBank?.accountNumber ?? "",
  );
  const [accountName, setAccountName] = useState(
    subscription.payoutBank?.accountName ?? "",
  );
  const [resolving, setResolving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [amount, setAmount] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [banksLoading, setBanksLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await listBanks();
        if (!cancelled) setBanks(list);
      } catch {
        /* fallback served by API */
      } finally {
        if (!cancelled) setBanksLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-resolve account name when both account# and bank are valid.
  useEffect(() => {
    if (!bank || accountNumber.length !== 10) {
      setAccountName(
        subscription.payoutBank?.accountNumber === accountNumber
          ? subscription.payoutBank.accountName
          : "",
      );
      return;
    }
    let cancelled = false;
    setResolving(true);
    (async () => {
      try {
        const r = await resolveAccount({ accountNumber, bankCode: bank.code });
        if (!cancelled) setAccountName(r.accountName);
      } catch (err) {
        if (!cancelled) setAccountName("");
        if (!cancelled) {
          // Subtle inline; don't pop a modal on every keystroke.
          // The submit handler will surface the error if user proceeds.
          console.warn("Resolve failed", err);
        }
      } finally {
        if (!cancelled) setResolving(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accountNumber, bank, subscription.payoutBank]);

  const amountN = parseInt(amount.replace(/[^\d]/g, ""), 10) || 0;
  const valid =
    bank !== null &&
    accountNumber.length === 10 &&
    accountName.length > 0 &&
    amountN >= 500 &&
    amountN <= availableBalanceNgn;

  const filteredBanks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return banks;
    return banks.filter((b) => b.name.toLowerCase().includes(q));
  }, [banks, search]);

  const onWithdraw = async () => {
    if (!valid || !bank) return;
    setSubmitting(true);
    try {
      const r = await initiateTransfer({
        amountNgn: amountN,
        accountNumber,
        bankCode: bank.code,
        accountName,
        narration: "Afrobeat Studio royalty",
      });
      recordWithdrawal(amountN, {
        code: bank.code,
        name: bank.name,
        accountNumber,
        accountName,
      });
      Alert.alert(
        "Withdrawal queued",
        `${NAIRA(amountN)} → ${accountName} (${bank.name}). ${r.message}`,
        [{ text: "Done", onPress: () => router.back() }],
      );
    } catch (err) {
      Alert.alert(
        "Withdrawal failed",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setSubmitting(false);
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
          Withdraw funds
        </Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 60 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.balanceCard,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <Text style={[styles.balanceLabel, { color: colors.mutedForeground }]}>
            Available balance
          </Text>
          <Text style={[styles.balanceValue, { color: colors.foreground }]}>
            {NAIRA(availableBalanceNgn)}
          </Text>
          {(subscription.withdrawnNgn ?? 0) > 0 ? (
            <Text style={[styles.balanceFoot, { color: colors.mutedForeground }]}>
              {NAIRA(subscription.withdrawnNgn ?? 0)} withdrawn lifetime
            </Text>
          ) : null}
        </View>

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
            {bank ? bank.name : banksLoading ? "Loading banks…" : "Choose your bank or wallet"}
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
            onChangeText={(s) => setAccountNumber(s.replace(/[^\d]/g, "").slice(0, 10))}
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
                backgroundColor: accountName ? colors.success + "18" : colors.card,
                borderColor: accountName ? colors.success : colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            {resolving ? (
              <>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.resolvedText, { color: colors.mutedForeground }]}>
                  Verifying account…
                </Text>
              </>
            ) : accountName ? (
              <>
                <Feather name="check-circle" size={16} color={colors.success} />
                <Text style={[styles.resolvedText, { color: colors.foreground }]}>
                  {accountName}
                </Text>
              </>
            ) : (
              <>
                <Feather name="alert-circle" size={16} color={colors.accent} />
                <Text style={[styles.resolvedText, { color: colors.mutedForeground }]}>
                  Couldn't verify — check the number and bank.
                </Text>
              </>
            )}
          </View>
        ) : null}

        <Label colors={colors}>Amount</Label>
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
          <Text style={[styles.naira, { color: colors.mutedForeground }]}>₦</Text>
          <TextInput
            value={amount}
            onChangeText={(s) => setAmount(s.replace(/[^\d]/g, ""))}
            keyboardType="number-pad"
            placeholder="Min 500"
            placeholderTextColor={colors.mutedForeground}
            style={[styles.fieldInput, { color: colors.foreground }]}
          />
          <Pressable onPress={() => setAmount(String(availableBalanceNgn))} hitSlop={6}>
            <Text style={[styles.maxBtn, { color: colors.primary }]}>MAX</Text>
          </Pressable>
        </View>
        {amountN > 0 && amountN > availableBalanceNgn ? (
          <Text style={[styles.errText, { color: colors.accent }]}>
            More than your available balance.
          </Text>
        ) : amountN > 0 && amountN < 500 ? (
          <Text style={[styles.errText, { color: colors.accent }]}>
            Minimum withdrawal is ₦500.
          </Text>
        ) : null}

        <PrimaryButton
          label={submitting ? "Processing…" : `Withdraw ${amountN > 0 ? NAIRA(amountN) : ""}`}
          icon="arrow-up-right"
          onPress={onWithdraw}
          disabled={!valid || submitting}
          loading={submitting}
          style={{ marginTop: 28 }}
        />
        <Text style={[styles.fineprint, { color: colors.mutedForeground }]}>
          Powered by Flutterwave. Funds typically land within minutes for major banks
          and instant for OPay, PalmPay, Kuda, Moniepoint and Paga wallets.
        </Text>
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
            <Pressable onPress={() => setPickerOpen(false)} hitSlop={10} style={styles.iconBtn}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.title, { color: colors.foreground }]}>Choose bank</Text>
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

function Label({ children, colors }: { children: React.ReactNode; colors: ReturnType<typeof useColors> }) {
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
  balanceCard: {
    padding: 18,
    borderWidth: 1,
    marginBottom: 24,
  },
  balanceLabel: { fontFamily: "Inter_500Medium", fontSize: 12, letterSpacing: 0.4 },
  balanceValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    marginTop: 4,
  },
  balanceFoot: { fontFamily: "Inter_500Medium", fontSize: 11, marginTop: 6 },
  label: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginTop: 8,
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
  naira: { fontFamily: "Inter_700Bold", fontSize: 16 },
  maxBtn: { fontFamily: "Inter_700Bold", fontSize: 12, letterSpacing: 0.5 },
  errText: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 6 },
  resolved: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderWidth: 1,
    marginTop: 10,
  },
  resolvedText: { fontFamily: "Inter_600SemiBold", fontSize: 13, flex: 1 },
  fineprint: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    marginTop: 14,
    textAlign: "center",
    lineHeight: 16,
  },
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
