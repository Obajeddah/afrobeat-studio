import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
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
import { formatNgn } from "@/lib/format";
import { SUB_TIERS } from "@/lib/seed";

export default function SubscriptionScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { subscription, setSubscriptionTier } = useApp();
  const [selectedTier, setSelectedTier] = useState(
    subscription.tier === "Free" ? "Riser" : subscription.tier,
  );

  const tier = SUB_TIERS.find((t) => t.tier === selectedTier)!;

  const handleSubscribe = () => {
    if (Platform.OS !== "web") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setSubscriptionTier(selectedTier as "Free" | "Riser" | "Pro" | "Mogul");
    router.back();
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
            Built for African artists who plan to go global. No setup fees, no hidden
            cuts — just pure leverage for your music career.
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
                  {t.priceNgn === 0 ? "Free" : formatNgn(t.priceNgn)}
                </Text>
                <Text
                  style={[
                    styles.tierCadence,
                    { color: colors.mutedForeground },
                  ]}
                >
                  {t.cadence}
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
                <View style={styles.tierStatRow}>
                  <Feather
                    name="dollar-sign"
                    size={12}
                    color={colors.mutedForeground}
                  />
                  <Text
                    style={[styles.tierStat, { color: colors.mutedForeground }]}
                  >
                    Keep {t.royaltySplit}%
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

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
          </View>
        </View>

        {/* Flutterwave card */}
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
              style={[styles.payIcon, { backgroundColor: "#F5A623" + "22" }]}
            >
              <Feather name="credit-card" size={16} color="#F5A623" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.payTitle, { color: colors.foreground }]}>
                Pay with Flutterwave
              </Text>
              <Text style={[styles.paySub, { color: colors.mutedForeground }]}>
                Card, bank transfer, USSD, or mobile money — all in Naira
              </Text>
            </View>
          </View>
          <View style={styles.payBadges}>
            {["Verve", "Visa", "Mastercard", "USSD", "Mobile Money"].map(
              (b) => (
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
              ),
            )}
          </View>
        </View>

        <Text style={[styles.fineprint, { color: colors.mutedForeground }]}>
          Cancel anytime. Renews monthly. Royalty payouts processed weekly to
          your linked Flutterwave-verified account.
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
            subscription.tier === selectedTier
              ? `You're on ${selectedTier}`
              : tier.priceNgn === 0
                ? "Switch to Free"
                : `Subscribe · ${formatNgn(tier.priceNgn)}/mo`
          }
          icon={tier.priceNgn === 0 ? "check" : "credit-card"}
          variant="gold"
          size="lg"
          onPress={handleSubscribe}
          disabled={subscription.tier === selectedTier}
        />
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
  payIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  payTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  paySub: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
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
});
