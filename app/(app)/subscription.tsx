import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import {
  getPricing,
  initiatePayment,
  initiatePaystack,
  PaymentNotConfiguredError,
  verifyPayment,
  verifyPaystack,
  type PricingResponse,
  type TierPriceDTO,
} from "@/lib/api";
import { SUB_TIERS } from "@/lib/seed";
import type { SubscriptionTier } from "@/lib/types";

const PAYMENT_RETURN_URL = "https://afrobeat-studio.replit.app/payment-return";

function notify(title: string, message: string) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

export default function SubscriptionScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { subscription, setSubscriptionTier, profile } = useApp();
  const [selectedTier, setSelectedTier] = useState<SubscriptionTier>(
    subscription.tier === "Free" ? "Riser" : subscription.tier,
  );
  const [submitting, setSubmitting] = useState(false);
  const [pricing, setPricing] = useState<PricingResponse | null>(null);
  const [currency, setCurrency] = useState<string | null>(null);

  // Pull localised pricing once on mount, then refresh when the user picks a
  // different currency from the chip row below the price card.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getPricing(currency ? { currency } : undefined);
        if (cancelled) return;
        setPricing(data);
        if (!currency) setCurrency(data.currency);
      } catch {
        // Network failures are non-fatal — we fall back to the USD copy on the
        // tier objects.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currency]);

  const priceMap = useMemo(() => {
    const m: Record<string, TierPriceDTO> = {};
    if (pricing) for (const p of pricing.tiers) m[p.tier] = p;
    return m;
  }, [pricing]);

  const tier = SUB_TIERS.find((t) => t.tier === selectedTier)!;
  const tierPrice = priceMap[selectedTier];
  const tierPriceLabel = tierPrice?.display ?? tier.fallbackPrice;

  const activateLocally = (next: SubscriptionTier) => {
    setSubscriptionTier(next);
    if (Platform.OS !== "web") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    router.back();
  };

  const handleSubscribe = async () => {
    if (submitting) return;
    if (selectedTier === "Free") {
      activateLocally("Free");
      return;
    }

    setSubmitting(true);
    try {
      // Provider selection is hidden from the UI — try the primary processor
      // first and silently fall back to the alternate if it isn't configured.
      try {
        const init = await initiatePaystack({
          tier: selectedTier,
          email: profile.email || "artist@example.com",
          fullName: profile.stageName || "Artist",
          currency: currency ?? undefined,
          redirectUrl: PAYMENT_RETURN_URL,
        });
        const result = await WebBrowser.openAuthSessionAsync(
          init.checkoutUrl,
          PAYMENT_RETURN_URL,
        );
        if (result.type !== "success" || !result.url) {
          notify("Payment cancelled", "You closed the checkout before paying.");
          return;
        }
        const url = new URL(result.url);
        const reference =
          url.searchParams.get("reference") ?? url.searchParams.get("trxref");
        if (!reference) {
          notify(
            "Payment not completed",
            "We didn't receive a payment reference. If you were charged, contact support.",
          );
          return;
        }
        const verify = await verifyPaystack(reference);
        if (!verify.verified || verify.tier !== selectedTier) {
          notify(
            "Verification failed",
            "We couldn't confirm the payment. If you were charged, contact support and we'll fix it.",
          );
          return;
        }
        activateLocally(selectedTier);
        return;
      } catch (primaryErr) {
        if (!(primaryErr instanceof PaymentNotConfiguredError)) throw primaryErr;
      }

      // Fallback path
      const init = await initiatePayment({
        tier: selectedTier,
        email: profile.email || "artist@example.com",
        fullName: profile.stageName || "Artist",
        redirectUrl: PAYMENT_RETURN_URL,
      });

      const result = await WebBrowser.openAuthSessionAsync(
        init.checkoutUrl,
        PAYMENT_RETURN_URL,
      );
      if (result.type !== "success" || !result.url) {
        notify("Payment cancelled", "You closed the checkout before paying.");
        return;
      }

      const url = new URL(result.url);
      const status = url.searchParams.get("status");
      const transactionId = url.searchParams.get("transaction_id");

      if (status !== "successful" || !transactionId) {
        notify("Payment not completed", "The payment didn't finish.");
        return;
      }

      const verify = await verifyPayment(transactionId);
      if (!verify.verified || verify.tier !== selectedTier) {
        notify(
          "Verification failed",
          "We couldn't confirm the payment. If you were charged, contact support and we'll fix it.",
        );
        return;
      }
      activateLocally(selectedTier);
    } catch (err) {
      if (err instanceof PaymentNotConfiguredError) {
        notify(
          "Payments not connected yet",
          "Card payments aren't connected on this build. We'll activate the plan locally so you can keep testing.",
        );
        activateLocally(selectedTier);
        return;
      }
      const message = err instanceof Error ? err.message : "Subscription failed";
      notify("Subscription failed", message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Subscription" showBack />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Geo notice for international users */}
        {pricing && pricing.currency !== "NGN" && pricing.currency !== "GHS" &&
         pricing.currency !== "KES" && pricing.currency !== "ZAR" &&
         pricing.currency !== "XOF" && pricing.currency !== "XAF" &&
         pricing.currency !== "EGP" ? (
          <View style={[styles.geoNotice, { backgroundColor: colors.accent + "18", borderColor: colors.accent + "44" }]}>
            <Feather name="globe" size={14} color={colors.accent} />
            <Text style={[styles.geoNoticeText, { color: colors.accent }]}>
              International payments (US, EU) are coming soon. Nigerian & African cards work now.
            </Text>
          </View>
        ) : null}

        {/* Hero */}
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientMid, colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { borderRadius: colors.radius * 1.25 }]}
        >
          <View style={styles.heroBadge}>
            <Feather name="zap" size={11} color="white" />
            <Text style={styles.heroBadgeText}>UNLOCK YOUR SOUND</Text>
          </View>
          <Text style={styles.heroTitle}>
            Make more.{"\n"}Earn more.{"\n"}Own more.
          </Text>
          <Text style={styles.heroSub}>
            Built for African artists going global. £79/mo Mogul plan — keep 100% of royalties. No setup fees, no hidden cuts.
          </Text>
        </LinearGradient>

        {/* Plan switcher */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12 }}
        >
          {SUB_TIERS.map((t) => {
            const isSelected = selectedTier === t.tier;
            const isCurrent = subscription.tier === t.tier;
            const localPrice = priceMap[t.tier];
            const display = localPrice?.display ?? t.fallbackPrice;
            return (
              <Pressable
                key={t.tier}
                onPress={() => setSelectedTier(t.tier)}
                style={[
                  styles.tierCard,
                  {
                    backgroundColor: isSelected
                      ? colors.primary + "15"
                      : colors.card,
                    borderColor: isSelected ? colors.primary : colors.border,
                    borderWidth: isSelected ? 1.5 : 1,
                    borderRadius: colors.radius,
                  },
                ]}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Text style={[styles.tierName, { color: colors.foreground }]}>
                    {t.tier}
                  </Text>
                  {isCurrent ? (
                    <View
                      style={[
                        styles.currentChip,
                        { backgroundColor: colors.success + "22" },
                      ]}
                    >
                      <Text
                        style={[
                          styles.currentChipText,
                          { color: colors.success },
                        ]}
                      >
                        CURRENT
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.tierPrice, { color: colors.foreground }]}>
                  {display}
                </Text>
                <Text
                  style={[
                    styles.tierCadence,
                    { color: colors.mutedForeground },
                  ]}
                >
                  {t.usd > 0 ? `${t.cadence} · ~£${t.usd} GBP` : t.cadence}
                </Text>
                <View
                  style={[
                    styles.tierStatRow,
                    { borderTopColor: colors.border },
                  ]}
                >
                  <Feather name="music" size={12} color={colors.mutedForeground} />
                  <Text
                    style={[styles.tierStat, { color: colors.mutedForeground }]}
                  >
                    {t.tracksPerMonth >= 9999
                      ? "Unlimited tracks"
                      : `${t.tracksPerMonth} tracks/mo`}
                  </Text>
                </View>
                {t.royaltySplit > 0 ? (
                  <View style={styles.tierStatRow}>
                    <Feather
                      name="percent"
                      size={12}
                      color={colors.mutedForeground}
                    />
                    <Text
                      style={[styles.tierStat, { color: colors.mutedForeground }]}
                    >
                      Keep {t.royaltySplit}%
                    </Text>
                  </View>
                ) : (
                  <View style={styles.tierStatRow}>
                    <Feather name="headphones" size={12} color={colors.mutedForeground} />
                    <Text style={[styles.tierStat, { color: colors.mutedForeground }]}>
                      Listen-only
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Currency picker */}
        {pricing && pricing.supported.length > 1 ? (
          <View>
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
              Show prices in
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingTop: 8 }}
            >
              {pricing.supported.map((c) => {
                const active = (currency ?? pricing.currency) === c.code;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => setCurrency(c.code)}
                    style={[
                      styles.currencyChip,
                      {
                        backgroundColor: active ? colors.primary : colors.card,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.currencyChipText,
                        { color: active ? "white" : colors.foreground },
                      ]}
                    >
                      {c.symbol} {c.code}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Selected plan details */}
        <View
          style={[
            styles.detailCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <Text style={[styles.detailTitle, { color: colors.foreground }]}>
            {tier.tier} includes
          </Text>
          <View style={{ gap: 12, marginTop: 14 }}>
            {tier.perks.map((p) => (
              <View key={p} style={styles.perkRow}>
                <View
                  style={[
                    styles.perkCheck,
                    { backgroundColor: colors.success + "22" },
                  ]}
                >
                  <Feather name="check" size={12} color={colors.success} />
                </View>
                <Text style={[styles.perkText, { color: colors.foreground }]}>
                  {p}
                </Text>
              </View>
            ))}
            {"locked" in tier && (tier.locked as string[]).length > 0 ? (
              <>
                <View style={[styles.lockedDivider, { backgroundColor: colors.border }]} />
                {(tier.locked as string[]).map((l) => (
                  <View key={l} style={styles.perkRow}>
                    <View
                      style={[
                        styles.perkCheck,
                        { backgroundColor: colors.mutedForeground + "22" },
                      ]}
                    >
                      <Feather name="lock" size={12} color={colors.mutedForeground} />
                    </View>
                    <Text style={[styles.perkText, { color: colors.mutedForeground }]}>
                      {l}
                    </Text>
                  </View>
                ))}
              </>
            ) : null}
          </View>
        </View>

        {/* Payment methods — provider-neutral copy */}
        <View
          style={[
            styles.payCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <View style={styles.payHead}>
            <View
              style={[
                styles.providerIcon,
                { backgroundColor: colors.primary + "22" },
              ]}
            >
              <Feather name="credit-card" size={16} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.providerLabel, { color: colors.foreground }]}>
                Secure card payment
              </Text>
              <Text
                style={[styles.providerSub, { color: colors.mutedForeground }]}
              >
                Card, bank transfer, USSD or mobile money — billed in your local
                currency.
              </Text>
            </View>
          </View>
          <View style={styles.payBadges}>
            {["Verve", "Visa", "Mastercard", "USSD", "Mobile Money"].map((b) => (
              <View
                key={b}
                style={[
                  styles.payBadge,
                  {
                    backgroundColor: colors.input,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[styles.payBadgeText, { color: colors.foreground }]}
                >
                  {b}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={[styles.fineprint, { color: colors.mutedForeground }]}>
          Cancel anytime. Renews monthly. Royalty payouts processed weekly to
          your linked verified account.
        </Text>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.border,
            paddingBottom: insets.bottom + 12,
          },
        ]}
      >
        <PrimaryButton
          label={
            submitting
              ? "Opening checkout..."
              : subscription.tier === selectedTier
                ? `You're on ${selectedTier}`
                : selectedTier === "Free"
                  ? "Switch to Free"
                  : `Subscribe · ${tierPriceLabel}/mo`
          }
          icon={selectedTier === "Free" ? "check" : "credit-card"}
          variant="gold"
          size="lg"
          onPress={() => {
            void handleSubscribe();
          }}
          disabled={subscription.tier === selectedTier || submitting}
        />
        {submitting ? (
          <ActivityIndicator
            color={colors.primary}
            style={{ marginTop: 8 }}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 20 },
  hero: {
    padding: 24,
    shadowColor: "#ff2d92",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  heroBadgeText: {
    fontFamily: "Inter_700Bold",
    fontSize: 10,
    color: "white",
    letterSpacing: 1,
  },
  heroTitle: {
    fontFamily: "Inter_700Bold",
    color: "white",
    fontSize: 32,
    letterSpacing: -0.6,
    lineHeight: 36,
    marginTop: 14,
  },
  heroSub: {
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.85)",
    fontSize: 14,
    marginTop: 12,
    lineHeight: 20,
  },
  sectionLabel: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  tierCard: {
    width: 200,
    padding: 16,
    borderWidth: 1,
    gap: 4,
  },
  tierName: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    letterSpacing: -0.2,
  },
  currentChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  currentChipText: {
    fontFamily: "Inter_700Bold",
    fontSize: 9,
    letterSpacing: 0.5,
  },
  tierPrice: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    letterSpacing: -0.5,
    marginTop: 6,
  },
  tierCadence: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
  tierStatRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 0,
  },
  tierStat: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
  },
  currencyChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  currencyChipText: {
    fontFamily: "Inter_700Bold",
    fontSize: 12,
  },
  detailCard: {
    padding: 18,
    borderWidth: 1,
  },
  detailTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    letterSpacing: -0.3,
  },
  perkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  perkCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  perkText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    flex: 1,
    lineHeight: 19,
  },
  payCard: {
    padding: 16,
    borderWidth: 1,
    gap: 14,
  },
  payHead: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  payBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  payBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  payBadgeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
  },
  providerIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  providerLabel: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  providerSub: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 17,
  },
  fineprint: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    textAlign: "center",
    lineHeight: 16,
    paddingHorizontal: 8,
  },
  footer: {
    padding: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  geoNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  geoNoticeText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
  },
  lockedDivider: {
    height: 1,
    marginVertical: 4,
  },
});
