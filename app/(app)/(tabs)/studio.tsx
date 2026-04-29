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

import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { useApp, useTierLimits } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { GENRES, TRENDING_PROMPTS } from "@/lib/seed";

const QUICK_TEMPLATES = [
  {
    title: "Lagos Dancefloor",
    desc: "Up-tempo Afrobeats with talking drum & punchy bass",
    icon: "disc" as const,
    genre: "Afrobeats",
    mood: "Hype",
  },
  {
    title: "Late Night Amapiano",
    desc: "Smooth log drum, soft pads, romantic vocal feel",
    icon: "moon" as const,
    genre: "Amapiano",
    mood: "Romantic",
  },
  {
    title: "Sunday Anointing",
    desc: "Triumphant gospel chorale with Yoruba choir",
    icon: "sun" as const,
    genre: "Gospel",
    mood: "Spiritual",
  },
  {
    title: "Alte Daydream",
    desc: "Hazy R&B with dusty drums and dreamy keys",
    icon: "cloud" as const,
    genre: "Alte",
    mood: "Chilled",
  },
];

export default function StudioScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { subscription } = useApp();
  const tier = useTierLimits();
  const isWeb = Platform.OS === "web";

  const tracksLeft = Math.max(0, tier.tracksPerMonth - subscription.monthlyTracksUsed);
  const usagePct = Math.min(
    100,
    (subscription.monthlyTracksUsed / tier.tracksPerMonth) * 100,
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Studio"
        subtitle="Where ideas turn into songs"
      />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: (isWeb ? 100 : 30) + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Quota card */}
        <View
          style={[
            styles.quotaCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <View style={styles.quotaHead}>
            <View>
              <Text style={[styles.quotaLabel, { color: colors.mutedForeground }]}>
                THIS MONTH
              </Text>
              <Text style={[styles.quotaValue, { color: colors.foreground }]}>
                {subscription.monthlyTracksUsed} / {tier.tracksPerMonth} tracks
              </Text>
            </View>
            <View
              style={[
                styles.tierTag,
                { backgroundColor: colors.accent + "20" },
              ]}
            >
              <Feather name="award" size={12} color={colors.accent} />
              <Text style={[styles.tierTagText, { color: colors.accent }]}>
                {tier.tier}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.bar,
              { backgroundColor: colors.input },
            ]}
          >
            <LinearGradient
              colors={[colors.gradientStart, colors.gradientMid]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.barFill, { width: `${usagePct}%` }]}
            />
          </View>
          <Text style={[styles.quotaFoot, { color: colors.mutedForeground }]}>
            {tracksLeft} generations left · resets in 18 days
          </Text>
          {tier.tier === "Free" ? (
            <Pressable
              onPress={() => router.push("/subscription")}
              style={styles.upgradeRow}
            >
              <Feather name="zap" size={14} color={colors.accent} />
              <Text style={[styles.upgradeText, { color: colors.accent }]}>
                Upgrade for more tracks & higher payouts
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Big create button */}
        <PrimaryButton
          label="New AI Generation"
          icon="zap"
          size="lg"
          onPress={() => router.push("/create")}
        />

        {/* Templates */}
        <View style={styles.section}>
          <SectionHeader
            title="Start from a template"
            caption="One tap to a starting point"
          />
          <View style={styles.templateGrid}>
            {QUICK_TEMPLATES.map((t) => (
              <Pressable
                key={t.title}
                onPress={() =>
                  router.push({
                    pathname: "/create",
                    params: { genre: t.genre, mood: t.mood, prompt: t.desc },
                  })
                }
                style={({ pressed }) => [
                  styles.templateCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderRadius: colors.radius,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.templateIcon,
                    { backgroundColor: colors.primary + "22" },
                  ]}
                >
                  <Feather name={t.icon} size={20} color={colors.primary} />
                </View>
                <Text
                  style={[styles.templateTitle, { color: colors.foreground }]}
                >
                  {t.title}
                </Text>
                <Text
                  style={[
                    styles.templateDesc,
                    { color: colors.mutedForeground },
                  ]}
                  numberOfLines={2}
                >
                  {t.desc}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Inspirations */}
        <View style={styles.section}>
          <SectionHeader title="Inspiration" />
          <View style={{ gap: 8 }}>
            {TRENDING_PROMPTS.slice(0, 4).map((p, i) => (
              <Pressable
                key={p}
                onPress={() =>
                  router.push({ pathname: "/create", params: { prompt: p } })
                }
                style={[
                  styles.inspirationRow,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderRadius: colors.radius,
                  },
                ]}
              >
                <View
                  style={[
                    styles.inspirationNum,
                    { backgroundColor: colors.primary + "22" },
                  ]}
                >
                  <Text
                    style={[styles.inspirationNumText, { color: colors.primary }]}
                  >
                    {(i + 1).toString().padStart(2, "0")}
                  </Text>
                </View>
                <Text
                  style={[styles.inspirationText, { color: colors.foreground }]}
                  numberOfLines={2}
                >
                  {p}
                </Text>
                <Feather name="arrow-right" size={16} color={colors.mutedForeground} />
              </Pressable>
            ))}
          </View>
        </View>

        {/* Genre browse */}
        <View style={styles.section}>
          <SectionHeader title="Browse by genre" />
          <View style={styles.genreGrid}>
            {GENRES.map((g) => (
              <Pressable
                key={g}
                onPress={() =>
                  router.push({ pathname: "/create", params: { genre: g } })
                }
                style={({ pressed }) => [
                  styles.genreChip,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderRadius: 12,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Text style={[styles.genreText, { color: colors.foreground }]}>
                  {g}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, gap: 24 },
  quotaCard: {
    padding: 18,
    borderWidth: 1,
    gap: 12,
  },
  quotaHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  quotaLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.6,
  },
  quotaValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    marginTop: 4,
  },
  tierTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  tierTagText: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    letterSpacing: 0.4,
  },
  bar: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
  },
  quotaFoot: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
  upgradeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  upgradeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
  },
  section: { gap: 8 },
  templateGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  templateCard: {
    width: "48%",
    flexGrow: 1,
    minWidth: 150,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  templateIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  templateTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  templateDesc: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 17,
  },
  inspirationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  inspirationNum: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  inspirationNumText: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    letterSpacing: 0.5,
  },
  inspirationText: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    lineHeight: 18,
  },
  genreGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  genreChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  genreText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
  },
});
