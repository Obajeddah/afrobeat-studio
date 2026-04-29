import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Cover } from "@/components/Cover";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { useApp, useTierLimits } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { formatNgn, formatPlays, timeAgo } from "@/lib/format";
import { getKycStatus, type KycStatus } from "@/lib/api";

const PLATFORM_BREAKDOWN = [
  { name: "Spotify", color: "#1DB954", pct: 38 },
  { name: "Apple Music", color: "#FA243C", pct: 22 },
  { name: "Audiomack", color: "#FFA200", pct: 18 },
  { name: "Boomplay", color: "#FF6600", pct: 12 },
  { name: "YouTube Music", color: "#FF0000", pct: 6 },
  { name: "Other", color: "#A238FF", pct: 4 },
];

export default function EarningsScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    tracks,
    totalEarningsNgn,
    availableBalanceNgn,
    totalPlays,
    bankAccounts,
  } = useApp();
  const tier = useTierLimits();
  const isWeb = Platform.OS === "web";

  // Mirror the gating used on the Profile tab: KYC first, then bank, then
  // withdraw. We re-fetch on mount so the screen reflects the latest review
  // outcome.
  const [kycStatus, setKycStatus] = React.useState<KycStatus>("not_started");
  React.useEffect(() => {
    void (async () => {
      try {
        const r = await getKycStatus();
        setKycStatus(r.status);
      } catch {
        /* keep "not_started" */
      }
    })();
  }, []);
  const kycVerified = kycStatus === "verified";
  const defaultBank =
    bankAccounts.find((a) => a.isDefault) ?? bankAccounts[0];

  const sortedByEarnings = [...tracks].sort(
    (a, b) => b.earningsNgn - a.earningsNgn,
  );
  const topTracks = sortedByEarnings.slice(0, 3);

  // Show "this month" as a 30-day window of streams from real tracks rather
  // than a hard-coded fraction of total earnings (which on a fresh account
  // is just zero).
  const monthEarnings = tracks
    .filter((t) => Date.now() - t.createdAt < 30 * 24 * 60 * 60 * 1000)
    .reduce((s, t) => s + t.earningsNgn, 0);
  const pendingPayout = availableBalanceNgn;

  const onWithdraw = () => {
    if (!kycVerified) {
      router.push("/kyc");
    } else if (bankAccounts.length === 0) {
      router.push("/profile/bank-accounts");
    } else {
      router.push("/withdraw");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Earnings" subtitle="Royalties from your catalog" />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: (isWeb ? 100 : 30) + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Total earnings hero */}
        <LinearGradient
          colors={[colors.goldGradientStart, colors.goldGradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { borderRadius: colors.radius * 1.25 }]}
        >
          <View style={styles.heroBadge}>
            <Feather name="trending-up" size={11} color={colors.accentForeground} />
            <Text style={[styles.heroBadgeText, { color: colors.accentForeground }]}>
              ALL TIME · {tier.royaltySplit}% PAYOUT RATE
            </Text>
          </View>
          <Text style={styles.heroValue}>{formatNgn(totalEarningsNgn)}</Text>
          <View style={styles.heroBreakdown}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>This month</Text>
              <Text style={styles.heroStatValue}>{formatNgn(monthEarnings)}</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>Streams</Text>
              <Text style={styles.heroStatValue}>{formatPlays(totalPlays)}</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>RPM</Text>
              <Text style={styles.heroStatValue}>
                ₦
                {totalPlays > 0
                  ? ((totalEarningsNgn / totalPlays) * 1000).toFixed(2)
                  : "0.00"}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* Pending payout — gated on KYC + saved bank account */}
        <View
          style={[
            styles.payoutCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.payoutLabel, { color: colors.mutedForeground }]}
            >
              AVAILABLE TO WITHDRAW
            </Text>
            <Text style={[styles.payoutValue, { color: colors.foreground }]}>
              {formatNgn(pendingPayout)}
            </Text>
            {!kycVerified ? (
              <View style={styles.warnRow}>
                <Feather name="alert-circle" size={12} color={colors.accent} />
                <Text style={[styles.warnText, { color: colors.accent }]}>
                  Verify your identity to enable payouts
                </Text>
              </View>
            ) : bankAccounts.length === 0 ? (
              <View style={styles.warnRow}>
                <Feather name="alert-circle" size={12} color={colors.accent} />
                <Text style={[styles.warnText, { color: colors.accent }]}>
                  Add a Nigerian bank account on your profile
                </Text>
              </View>
            ) : (
              <View style={styles.warnRow}>
                <Feather name="check-circle" size={12} color={colors.success} />
                <Text style={[styles.warnText, { color: colors.success }]}>
                  {defaultBank!.bankName} ••••{defaultBank!.accountNumber.slice(-4)}
                </Text>
              </View>
            )}
          </View>
          <PrimaryButton
            label={
              !kycVerified
                ? "Verify"
                : bankAccounts.length === 0
                  ? "Add bank"
                  : "Withdraw"
            }
            icon={
              !kycVerified
                ? "shield"
                : bankAccounts.length === 0
                  ? "credit-card"
                  : "send"
            }
            variant={
              kycVerified && bankAccounts.length > 0 ? "gold" : "primary"
            }
            onPress={onWithdraw}
          />
        </View>

        {!kycVerified ? (
          <Pressable
            onPress={() => router.push("/kyc")}
            style={[
              styles.callout,
              {
                backgroundColor: colors.primary + "12",
                borderColor: colors.primary,
                borderRadius: colors.radius,
              },
            ]}
          >
            <View
              style={[
                styles.calloutIcon,
                { backgroundColor: colors.primary + "22" },
              ]}
            >
              <Feather name="zap" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.calloutTitle, { color: colors.foreground }]}>
                Earn from your music
              </Text>
              <Text
                style={[styles.calloutSub, { color: colors.mutedForeground }]}
              >
                Verify BVN, TIN and a Government ID to start receiving royalty
                payouts.
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.primary} />
          </Pressable>
        ) : null}

        {/* Platform breakdown */}
        <View style={styles.section}>
          <SectionHeader
            title="Where streams happen"
            caption="Platform share of streams this month"
          />
          <View
            style={[
              styles.breakdownCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            {/* Bar */}
            <View style={styles.bar}>
              {PLATFORM_BREAKDOWN.map((p) => (
                <View
                  key={p.name}
                  style={{
                    backgroundColor: p.color,
                    width: `${p.pct}%`,
                    height: "100%",
                  }}
                />
              ))}
            </View>
            <View style={styles.legendGrid}>
              {PLATFORM_BREAKDOWN.map((p) => (
                <View key={p.name} style={styles.legendItem}>
                  <View
                    style={[styles.legendDot, { backgroundColor: p.color }]}
                  />
                  <Text
                    style={[
                      styles.legendName,
                      { color: colors.foreground },
                    ]}
                    numberOfLines={1}
                  >
                    {p.name}
                  </Text>
                  <Text
                    style={[
                      styles.legendPct,
                      { color: colors.mutedForeground },
                    ]}
                  >
                    {p.pct}%
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Top earners */}
        <View style={styles.section}>
          <SectionHeader
            title="Top earners"
            caption="Your highest-paying tracks"
          />
          {topTracks.length === 0 ? (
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
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                Release a track to start earning royalties
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {topTracks.map((t, i) => (
                <View
                  key={t.id}
                  style={[
                    styles.earnerRow,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      borderRadius: colors.radius,
                    },
                  ]}
                >
                  <Text style={[styles.earnerRank, { color: colors.accent }]}>
                    #{i + 1}
                  </Text>
                  <Cover index={t.coverIndex} size={48} />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.earnerTitle, { color: colors.foreground }]}
                      numberOfLines={1}
                    >
                      {t.title}
                    </Text>
                    <Text
                      style={[
                        styles.earnerMeta,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      {formatPlays(t.plays)} streams · {timeAgo(t.createdAt)}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text
                      style={[styles.earnerValue, { color: colors.foreground }]}
                    >
                      {formatNgn(t.earningsNgn)}
                    </Text>
                    <Text
                      style={[styles.earnerSub, { color: colors.success }]}
                    >
                      +12.4%
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Tier upsell */}
        {tier.royaltySplit < 100 ? (
          <Pressable
            onPress={() => {}}
            style={[
              styles.upsell,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <View
              style={[styles.upsellIcon, { backgroundColor: colors.accent + "22" }]}
            >
              <Feather name="award" size={18} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.upsellTitle, { color: colors.foreground }]}>
                Keep 100% of your royalties
              </Text>
              <Text
                style={[styles.upsellSub, { color: colors.mutedForeground }]}
              >
                Pro tier — every naira streamed comes home to you.
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.foreground} />
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, gap: 24 },
  hero: {
    padding: 24,
    minHeight: 200,
    justifyContent: "space-between",
    shadowColor: "#ffb800",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.18)",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  heroBadgeText: {
    fontFamily: "Inter_700Bold",
    fontSize: 10,
    letterSpacing: 1,
  },
  heroValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 44,
    color: "#0a0014",
    letterSpacing: -1,
    marginTop: 8,
  },
  heroBreakdown: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    backgroundColor: "rgba(0,0,0,0.15)",
    borderRadius: 14,
    padding: 12,
  },
  heroStat: {
    flex: 1,
    alignItems: "center",
  },
  heroStatLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 10,
    letterSpacing: 0.5,
    color: "rgba(10,0,20,0.7)",
    textTransform: "uppercase",
  },
  heroStatValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: "#0a0014",
    marginTop: 4,
  },
  heroDivider: {
    width: 1,
    height: 28,
    backgroundColor: "rgba(0,0,0,0.18)",
  },
  payoutCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderWidth: 1,
  },
  payoutLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
    letterSpacing: 0.6,
  },
  payoutValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    marginTop: 4,
  },
  warnRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  warnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
  },
  section: { gap: 8 },
  breakdownCard: {
    padding: 16,
    borderWidth: 1,
    gap: 14,
  },
  bar: {
    height: 10,
    flexDirection: "row",
    borderRadius: 5,
    overflow: "hidden",
  },
  legendGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 8,
  },
  legendItem: {
    width: "50%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendName: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    flex: 1,
  },
  legendPct: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
  emptyCard: {
    padding: 20,
    borderWidth: 1,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
  earnerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  earnerRank: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    width: 28,
  },
  earnerTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  earnerMeta: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    marginTop: 2,
  },
  earnerValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  earnerSub: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    marginTop: 2,
  },
  upsell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderWidth: 1,
  },
  upsellIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  upsellTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  upsellSub: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 2,
  },
  callout: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
  },
  calloutIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  calloutTitle: { fontFamily: "Inter_700Bold", fontSize: 14 },
  calloutSub: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2, lineHeight: 16 },
});
