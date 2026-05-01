import { useAuth, useUser } from "@clerk/expo";
import { Feather } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ScreenHeader } from "@/components/ScreenHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { UsageCard } from "@/components/UsageCard";
import { useApp, useTierLimits } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { formatPlays, timeAgo } from "@/lib/format";
import { getKycStatus, type KycStatus } from "@/lib/api";

export default function ProfileScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    profile,
    subscription,
    tracks,
    totalPlays,
    liveTracksCount,
    availableBalanceNgn,
    bankAccounts,
    isAdmin,
  } = useApp();
  const tier = useTierLimits();
  const isWeb = Platform.OS === "web";

  // Track KYC state separately so the Withdraw row can route the user to
  // the right next step. Refreshed every time the screen mounts.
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

  const fmtNaira = (n: number) =>
    `₦${n.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;

  const accountAgeDays = tracks.length
    ? Math.floor(
        (Date.now() -
          Math.min(...tracks.map((t) => t.createdAt))) /
          (1000 * 60 * 60 * 24),
      )
    : 0;

  // ---- Action handlers for every row in the profile screen --------------
  const onEditProfile = () => router.push("/profile/edit");
  // Route the user to the next thing they need to do for a payout, so the
  // Withdraw button never silently 403s on a bare-bones account.
  const onWithdraw = () => {
    if (!kycVerified) {
      router.push("/kyc");
    } else if (bankAccounts.length === 0) {
      router.push("/profile/bank-accounts");
    } else {
      router.push("/withdraw");
    }
  };
  const onStartKYC = () => router.push("/kyc");
  const onManageBanks = () => router.push("/profile/bank-accounts");

  const onInviteCollaborators = async () => {
    try {
      await Share.share({
        message:
          `Come make music with me on Afrobeat Studio — ` +
          `we can split royalties and release together. ` +
          `Use my code: ${profile.stageName.replace(/\s+/g, "").toUpperCase()}`,
      });
    } catch {
      /* user dismissed */
    }
  };

  const onAnalytics = () => router.push("/earnings");
  const onSyncMarketplace = () => router.push("/sync");
  const onContactSupport = () => router.push("/support");
  const onTerms = () => router.push("/terms");

  const { signOut } = useAuth();
  const { user } = useUser();
  const onSignOut = () => {
    Alert.alert(
      "Sign out?",
      "You'll need to sign back in to access your tracks and earnings.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign out",
          style: "destructive",
          onPress: async () => {
            await signOut();
            // The (app) layout will detect the missing session on its next
            // render and redirect to /(auth)/landing automatically.
          },
        },
      ],
    );
  };

  const openLink = async (url: string, fallbackTitle: string) => {
    try {
      const ok = await Linking.canOpenURL(url);
      if (ok) {
        await Linking.openURL(url);
        return;
      }
    } catch {
      /* fall through to alert */
    }
    Alert.alert(fallbackTitle, url);
  };

  const onHelpCenter = () =>
    openLink("https://afrobeatstudio.app/help", "Help center");

  return (
    <View style={[styles.container, { backgroundColor: "transparent" }]}>
      <ScreenHeader title="Profile" />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: (isWeb ? 100 : 30) + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Identity card */}
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.identity, { borderRadius: colors.radius * 1.25 }]}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {profile.stageName
                .split(" ")
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </Text>
          </View>
          <Text style={styles.identityName}>{profile.stageName}</Text>
          <Text style={styles.identityCity}>
            <Feather name="map-pin" size={12} color="rgba(255,255,255,0.85)" />
            {"  "}
            {profile.city}, Nigeria
          </Text>
          <Text style={styles.identityBio} numberOfLines={2}>
            {profile.bio}
          </Text>

          <View style={styles.identityStats}>
            <View style={styles.identityStat}>
              <Text style={styles.identityStatValue}>
                {formatPlays(totalPlays)}
              </Text>
              <Text style={styles.identityStatLabel}>Streams</Text>
            </View>
            <View style={styles.identityDivider} />
            <View style={styles.identityStat}>
              <Text style={styles.identityStatValue}>{liveTracksCount}</Text>
              <Text style={styles.identityStatLabel}>Live tracks</Text>
            </View>
            <View style={styles.identityDivider} />
            <View style={styles.identityStat}>
              <Text style={styles.identityStatValue}>{accountAgeDays}d</Text>
              <Text style={styles.identityStatLabel}>On Studio</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Subscription */}
        <Pressable
          onPress={() => router.push("/subscription")}
          style={[
            styles.subCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <View
            style={[
              styles.subBadge,
              { backgroundColor: colors.accent + "22" },
            ]}
          >
            <Feather name="award" size={20} color={colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.subTier, { color: colors.foreground }]}>
              {tier.tier} plan
            </Text>
            <Text style={[styles.subDesc, { color: colors.mutedForeground }]}>
              {tier.tier === "Free"
                ? "Listen-only · Upgrade to download and distribute"
                : tier.tier === "Mogul"
                  ? `Renews ${subscription.renewsAt ? timeAgo(subscription.renewsAt) : "soon"} · Keep 100% royalties`
                  : `Renews ${subscription.renewsAt ? timeAgo(subscription.renewsAt) : "soon"} · Keep ${tier.royaltySplit}%`}
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
        </Pressable>

        {/* Live usage — only visible to subscribed (paid) users */}
        {tier.tier !== "Free" ? (
          <UsageCard refreshKey={tracks.length} />
        ) : null}

        {/* Account section */}
        <View style={styles.section}>
          <SectionHeader title="Account" />
          <View
            style={[
              styles.list,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <ListRow
              icon="user"
              label="Edit artist profile"
              caption={profile.stageName}
              onPress={onEditProfile}
            />
            <Divider />
            <ListRow
              icon="arrow-up-right"
              label="Withdraw funds"
              caption={
                !kycVerified
                  ? `${fmtNaira(availableBalanceNgn)} available · Verify identity first`
                  : bankAccounts.length === 0
                    ? `${fmtNaira(availableBalanceNgn)} available · Add a payout bank`
                    : `${fmtNaira(availableBalanceNgn)} available · ${defaultBank!.bankName} ••••${defaultBank!.accountNumber.slice(-4)}`
              }
              actionLabel={
                !kycVerified
                  ? "Verify"
                  : bankAccounts.length === 0
                    ? "Add bank"
                    : "Withdraw"
              }
              onPress={onWithdraw}
              statusColor={
                availableBalanceNgn > 0 && kycVerified && bankAccounts.length > 0
                  ? colors.success
                  : colors.mutedForeground
              }
            />
            <Divider />
            <ListRow
              icon="shield"
              label="Identity verification"
              caption={
                kycStatus === "verified"
                  ? "Verified via Flutterwave — payouts unlocked"
                  : kycStatus === "pending_review"
                    ? "Pending review — usually within 24 hours"
                    : kycStatus === "rejected"
                      ? "Rejected — please resubmit"
                      : "Powered by Flutterwave · Required to receive payouts"
              }
              actionLabel={kycVerified ? undefined : "Start"}
              onPress={onStartKYC}
              statusColor={kycVerified ? colors.success : undefined}
            />
            <Divider />
            <ListRow
              icon="credit-card"
              label="Payout bank accounts"
              caption={
                bankAccounts.length === 0
                  ? kycVerified
                    ? "Add a Nigerian bank account to receive royalties"
                    : "Available after identity verification"
                  : `${bankAccounts.length} saved · ${defaultBank!.bankName} is default`
              }
              actionLabel={kycVerified ? "Manage" : undefined}
              onPress={kycVerified ? onManageBanks : onStartKYC}
            />
            <Divider />
            <ListRow icon="bell" label="Notifications" toggle defaultOn />
            <Divider />
            <ListRow
              icon="mic"
              label="Voice & samples"
              caption={
                tier.tier === "Mogul"
                  ? "Clone your voice + manage beat/voice samples"
                  : "Save vocal & beat ideas · clone voice on Mogul"
              }
              onPress={() => router.push("/profile/voice")}
              badge={tier.tier === "Mogul" ? undefined : "Mogul"}
            />
            {isAdmin ? (
              <>
                <Divider />
                <ListRow
                  icon="shield"
                  label="Releases QC"
                  caption="Approve or reject pending releases"
                  onPress={() => router.push("/profile/admin")}
                />
              </>
            ) : null}
          </View>
        </View>

        {/* Billing — only shown to subscribed (paid) users */}
        {tier.tier !== "Free" ? (
          <View style={styles.section}>
            <SectionHeader title="Billing" />
            <View
              style={[
                styles.list,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderRadius: colors.radius,
                },
              ]}
            >
              <ListRow
                icon="credit-card"
                label="Payment method"
                caption="Powered by Flutterwave · Manage your card"
                onPress={() => router.push("/subscription")}
                actionLabel="Manage"
              />
              <Divider />
              <ListRow
                icon="zap"
                label="Usage this month"
                caption={`${tier.tier} plan · quota resets monthly`}
                onPress={() => router.push("/subscription")}
              />
              <Divider />
              <ListRow
                icon="refresh-cw"
                label="Change or cancel plan"
                caption="Switch tiers or cancel your subscription"
                onPress={() => router.push("/subscription")}
              />
            </View>
          </View>
        ) : null}

        {/* Career section */}
        <View style={styles.section}>
          <SectionHeader title="Grow your career" />
          <View
            style={[
              styles.list,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <ListRow
              icon="users"
              label="Invite collaborators"
              caption="Share splits with producers, writers & features"
              onPress={onInviteCollaborators}
            />
            <Divider />
            <ListRow
              icon="bar-chart-2"
              label="Analytics deep-dive"
              caption="Listener demographics, cities, retention"
              onPress={onAnalytics}
            />
            <Divider />
            <ListRow
              icon="briefcase"
              label="Sync licensing marketplace"
              caption="License your tracks for film, TV, ads"
              badge="Mogul"
              onPress={onSyncMarketplace}
            />
            <Divider />
            <ListRow
              icon="trending-up"
              label="PR Manager — Mogul Dashboard"
              caption="AI promo, visualizers, ad boosts & Honest Ledger"
              badge="Mogul"
              onPress={() => router.push("/mogul")}
            />
          </View>
        </View>

        {/* Support */}
        <View style={styles.section}>
          <SectionHeader title="Support" />
          <View
            style={[
              styles.list,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <ListRow icon="help-circle" label="Help center" onPress={onHelpCenter} />
            <Divider />
            <ListRow
              icon="message-circle"
              label="Contact support"
              onPress={onContactSupport}
            />
            <Divider />
            <ListRow
              icon="file-text"
              label="Terms & royalty policy"
              onPress={onTerms}
            />
            <Divider />
            <ListRow
              icon="log-out"
              label="Sign out"
              caption={user?.primaryEmailAddress?.emailAddress ?? undefined}
              onPress={onSignOut}
              statusColor="#f87171"
            />
          </View>
        </View>

        <Text style={[styles.footer, { color: colors.mutedForeground }]}>
          Afrobeat Studio · Made in Lagos · v1.0
        </Text>
      </ScrollView>
    </View>
  );
}

function ListRow({
  icon,
  label,
  caption,
  actionLabel,
  onPress,
  toggle,
  defaultOn,
  badge,
  statusColor,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  caption?: string;
  actionLabel?: string;
  onPress?: () => void;
  toggle?: boolean;
  defaultOn?: boolean;
  badge?: string;
  statusColor?: string;
}) {
  const colors = useColors();
  const [on, setOn] = React.useState(!!defaultOn);

  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: (statusColor ?? colors.primary) + "22" },
        ]}
      >
        <Feather name={icon} size={16} color={statusColor ?? colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.rowLabelLine}>
          <Text style={[styles.rowLabel, { color: colors.foreground }]}>
            {label}
          </Text>
          {badge ? (
            <View
              style={[
                styles.rowBadge,
                { backgroundColor: colors.accent + "22" },
              ]}
            >
              <Text style={[styles.rowBadgeText, { color: colors.accent }]}>
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        {caption ? (
          <Text style={[styles.rowCaption, { color: colors.mutedForeground }]}>
            {caption}
          </Text>
        ) : null}
      </View>
      {toggle ? (
        <Switch
          value={on}
          onValueChange={setOn}
          trackColor={{ true: colors.primary, false: colors.input }}
          thumbColor="#fff"
        />
      ) : actionLabel ? (
        <Text style={[styles.rowAction, { color: colors.primary }]}>
          {actionLabel}
        </Text>
      ) : (
        <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
      )}
    </Pressable>
  );
}

function Divider() {
  const colors = useColors();
  return (
    <View style={{ height: 1, backgroundColor: colors.border, marginLeft: 60 }} />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, gap: 24 },
  identity: {
    padding: 24,
    alignItems: "center",
    shadowColor: "#ff2d92",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.4)",
  },
  avatarText: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: "white",
  },
  identityName: {
    fontFamily: "Inter_700Bold",
    fontSize: 24,
    color: "white",
    marginTop: 14,
    letterSpacing: -0.4,
  },
  identityCity: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: "rgba(255,255,255,0.85)",
    marginTop: 4,
  },
  identityBio: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: "rgba(255,255,255,0.85)",
    marginTop: 10,
    textAlign: "center",
    maxWidth: 280,
    lineHeight: 18,
  },
  identityStats: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 18,
    backgroundColor: "rgba(0,0,0,0.25)",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignSelf: "stretch",
  },
  identityStat: { flex: 1, alignItems: "center" },
  identityStatValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: "white",
  },
  identityStatLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: "rgba(255,255,255,0.7)",
    marginTop: 2,
  },
  identityDivider: {
    width: 1,
    height: 28,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  subCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderWidth: 1,
  },
  subBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  subTier: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
  },
  subDesc: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 2,
  },
  section: { gap: 8 },
  list: {
    borderWidth: 1,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabelLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rowLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
  },
  rowCaption: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 2,
  },
  rowBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  rowBadgeText: {
    fontFamily: "Inter_700Bold",
    fontSize: 10,
    letterSpacing: 0.4,
  },
  rowAction: {
    fontFamily: "Inter_700Bold",
    fontSize: 13,
  },
  footer: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    textAlign: "center",
    marginTop: 8,
  },
});
