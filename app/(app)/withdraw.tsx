import { Feather } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { initiateTransfer, type SavedBankAccount } from "@/lib/api";

const NAIRA = (n: number) =>
  `₦${n.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;

export default function WithdrawScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    availableBalanceNgn,
    subscription,
    bankAccounts,
    refreshBankAccounts,
    refreshEarnings,
    recordWithdrawal,
  } = useApp();

  // The server *always* pays out to the user's default saved account — the
  // client cannot pick one. We just show which account that is so the user
  // knows where the money is going.
  const defaultAccount: SavedBankAccount | undefined = useMemo(() => {
    if (bankAccounts.length === 0) return undefined;
    return bankAccounts.find((a) => a.isDefault) ?? bankAccounts[0];
  }, [bankAccounts]);

  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void (async () => {
      await refreshBankAccounts();
      setLoaded(true);
    })();
  }, [refreshBankAccounts]);

  const amountN = parseInt(amount.replace(/[^\d]/g, ""), 10) || 0;
  const valid =
    !!defaultAccount &&
    amountN >= 500 &&
    amountN <= availableBalanceNgn;

  const onWithdraw = async () => {
    if (!valid || !defaultAccount) return;
    setSubmitting(true);
    try {
      const r = await initiateTransfer({
        amountNgn: amountN,
        narration: "Afrobeat Studio royalty",
      });
      recordWithdrawal(amountN, {
        code: defaultAccount.bankCode,
        name: defaultAccount.bankName,
        accountNumber: defaultAccount.accountNumber,
        accountName: defaultAccount.accountName,
      });
      // Pull authoritative numbers from the server after the payout call.
      void refreshEarnings();
      Alert.alert(
        "Withdrawal queued",
        `${NAIRA(amountN)} → ${defaultAccount.accountName} (${defaultAccount.bankName}). ${r.message}`,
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

        <Label colors={colors}>Pay out to</Label>

        {!loaded ? (
          <View style={[styles.field, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius, justifyContent: "center" }]}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : bankAccounts.length === 0 ? (
          // Should normally be gated upstream, but render a friendly nudge
          // in case the user lands here directly.
          <Pressable
            onPress={() => router.replace("/profile/bank-accounts")}
            style={[
              styles.emptyCta,
              { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
            ]}
          >
            <Feather name="credit-card" size={18} color={colors.primary} />
            <Text style={[styles.emptyText, { color: colors.foreground }]}>
              Add a payout bank account to continue.
            </Text>
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </Pressable>
        ) : defaultAccount ? (
          // Read-only: the server always pays the user's default account.
          // We just show which one to set expectations.
          <View
            style={[
              styles.acctRow,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <Feather name="shield" size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.acctName, { color: colors.foreground }]}>
                {defaultAccount.accountName}
              </Text>
              <Text style={[styles.acctMeta, { color: colors.mutedForeground }]}>
                {defaultAccount.bankName} · ••••{defaultAccount.accountNumber.slice(-4)}
                {" · Default"}
              </Text>
            </View>
          </View>
        ) : null}

        <Pressable
          onPress={() => router.push("/profile/bank-accounts")}
          style={{ marginTop: 8, alignSelf: "flex-start" }}
          hitSlop={6}
        >
          <Text style={[styles.linkText, { color: colors.primary }]}>
            Manage payout accounts
          </Text>
        </Pressable>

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
          and instant for OPay, PalmPay, Kuda, Moniepoint and Paga wallets. Payouts
          can only be sent to a bank account in your verified KYC name.
        </Text>
      </ScrollView>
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
  fieldInput: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 15, padding: 0 },
  naira: { fontFamily: "Inter_700Bold", fontSize: 16 },
  maxBtn: { fontFamily: "Inter_700Bold", fontSize: 12, letterSpacing: 0.5 },
  errText: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 6 },
  acctRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
    marginTop: 8,
  },
  acctName: { fontFamily: "Inter_700Bold", fontSize: 14 },
  acctMeta: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2 },
  emptyCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
  },
  emptyText: { flex: 1, fontFamily: "Inter_600SemiBold", fontSize: 14 },
  linkText: { fontFamily: "Inter_700Bold", fontSize: 13 },
  fineprint: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    marginTop: 14,
    textAlign: "center",
    lineHeight: 16,
  },
});
