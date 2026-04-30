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
import { EmptyState } from "@/components/EmptyState";
import { Pill } from "@/components/Pill";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { TrackRow } from "@/components/TrackRow";
import { useApp, useTierLimits } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { formatNgn, formatPlays } from "@/lib/format";
import { DISCOVER_ARTISTS, TRENDING_PROMPTS } from "@/lib/seed";

export default function HomeScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tracks, profile, totalEarningsNgn, totalPlays, subscription } =
    useApp();
  const tier = useTierLimits();
  const isWeb = Platform.OS === "web";

  const recentTracks = tracks.slice(0, 3);
  const tracksLeft = Math.max(0, tier.tracksPerMonth - subscription.monthlyTracksUsed);

  return (
    <View style={[styles.container, { backgroundColor: "transparent" }]}>
      <ScreenHeader
        title={`Welcome, ${profile.stageName.split(" ")[0] ?? "Artist"}`}
        subtitle="Build the sound. Own the future."
      />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: (isWeb ? 100 : 30) + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero create card */}
        <Pressable onPress={() => router.push("/create")}>
          <LinearGradient
            colors={
              [
                colors.gradientStart,
                colors.gradientMid,
                colors.gradientEnd,
              ] as const
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.hero, { borderRadius: colors.radius * 1.25 }]}
          >
            {/* Inner glass-style gloss for depth on the hero. */}
            <LinearGradient
              colors={
                ["rgba(255,255,255,0.28)", "rgba(255,255,255,0)"] as const
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                StyleSheet.absoluteFill,
                {
                  borderRadius: colors.radius * 1.25,
                  opacity: 0.7,
                  pointerEvents: "none",
                },
              ]}
            />
            <View style={styles.heroBadge}>
              <Feather name="zap" size={11} color={colors.accent} />
              <Text style={[styles.heroBadgeText, { color: colors.accent }]}>
                AI STUDIO · {tier.tier.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.heroTitle}>
              Generate your next{"\n"}Afrobeats hit
            </Text>
            <Text style={styles.heroSub}>
              Pick a vibe, drop a hook, and we'll produce a finished track in seconds.
            </Text>
            <View style={styles.heroFooter}>
              <View style={styles.heroCta}>
                <Text style={styles.heroCtaText}>Open Studio</Text>
                <Feather name="arrow-right" size={16} color="white" />
              </View>
              <Text style={styles.heroQuota}>
                {tracksLeft} of {tier.tracksPerMonth} left this month
              </Text>
            </View>
          </LinearGradient>
        </Pressable>

        {/* Quick stats */}
        <View style={styles.statRow}>
          <StatPill
            label="Streams"
            value={formatPlays(totalPlays)}
            icon="trending-up"
          />
          <StatPill
            label="Earnings"
            value={formatNgn(totalEarningsNgn)}
            icon="dollar-sign"
          />
          <StatPill
            label="Releases"
            value={tracks.filter((t) => t.status === "live").length.toString()}
            icon="globe"
          />
        </View>

        {/* Trending prompts */}
        <View style={styles.section}>
          <SectionHeader
            title="Trending sounds"
            caption="What Naija is making this week"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.promptScroll}
          >
            {TRENDING_PROMPTS.map((p, i) => (
              <Pressable
                key={p}
                onPress={() => router.push({ pathname: "/create", params: { prompt: p } })}
                style={[
                  styles.promptCard,
                  {
                    backgroundColor: colors.glassFill,
                    borderRadius: colors.radius,
                    borderColor: colors.glassBorder,
                  },
                ]}
              >
                <View style={styles.promptIcon}>
                  <Feather
                    name={
                      ["headphones", "heart", "sun", "moon", "music", "disc"][
                        i % 6
                      ] as keyof typeof Feather.glyphMap
                    }
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <Text
                  style={[styles.promptText, { color: colors.foreground }]}
                  numberOfLines={3}
                >
                  {p}
                </Text>
                <View style={styles.promptFooter}>
                  <Text style={[styles.promptUse, { color: colors.primary }]}>
                    Use prompt →
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Your tracks */}
        <View style={styles.section}>
          <SectionHeader
            title="Your studio"
            caption="Recent tracks and drafts"
            actionLabel="See all"
            onAction={() => router.push("/(tabs)/releases")}
          />
          {recentTracks.length === 0 ? (
            <EmptyState
              icon="music"
              title="No tracks yet"
              description="Start your first AI session in the Studio."
              action={
                <PrimaryButton
                  label="Open Studio"
                  icon="plus"
                  onPress={() => router.push("/create")}
                />
              }
            />
          ) : (
            <View style={{ gap: 10 }}>
              {recentTracks.map((t) => (
                <TrackRow key={t.id} track={t} />
              ))}
            </View>
          )}
        </View>

        {/* Discover artists */}
        <View style={styles.section}>
          <SectionHeader
            title="Discover the new wave"
            caption="Independent African artists distributing through Afrobeat Studio"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.artistScroll}
          >
            {DISCOVER_ARTISTS.map((a) => (
              <View
                key={a.id}
                style={[
                  styles.artistCard,
                  {
                    backgroundColor: colors.glassFill,
                    borderRadius: colors.radius,
                    borderColor: colors.glassBorder,
                  },
                ]}
              >
                <Cover index={a.coverIndex} size={140} radius={12} />
                <View style={{ padding: 12, gap: 4 }}>
                  <Text
                    style={[styles.artistName, { color: colors.foreground }]}
                    numberOfLines={1}
                  >
                    {a.name}
                  </Text>
                  <Text
                    style={[
                      styles.artistMeta,
                      { color: colors.mutedForeground },
                    ]}
                  >
                    {a.city} · {a.genre}
                  </Text>
                  <View style={styles.artistStat}>
                    <Feather name="users" size={11} color={colors.accent} />
                    <Text
                      style={[styles.artistStatText, { color: colors.accent }]}
                    >
                      {formatPlays(a.monthlyListeners)} monthly
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Genres rail */}
        <View style={styles.section}>
          <SectionHeader title="Pick your sound" />
          <View style={styles.genreWrap}>
            {(
              [
                "Afrobeats",
                "Amapiano",
                "Afro-Fusion",
                "Highlife",
                "Alte",
                "Afro-House",
                "Gospel",
                "Afro-Trap",
              ] as const
            ).map((g) => (
              <Pill
                key={g}
                label={g}
                onPress={() =>
                  router.push({ pathname: "/create", params: { genre: g } })
                }
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function StatPill({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: keyof typeof Feather.glyphMap;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.statPill,
        {
          backgroundColor: colors.glassFill,
          borderRadius: colors.radius,
          borderColor: colors.glassBorder,
        },
      ]}
    >
      <Feather name={icon} size={14} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.statPillValue, { color: colors.foreground }]}>
          {value}
        </Text>
        <Text style={[styles.statPillLabel, { color: colors.mutedForeground }]}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, gap: 24 },
  hero: {
    padding: 24,
    overflow: "hidden",
    minHeight: 230,
    justifyContent: "space-between",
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
    letterSpacing: 1,
  },
  heroTitle: {
    fontFamily: "Inter_700Bold",
    color: "white",
    fontSize: 28,
    letterSpacing: -0.5,
    lineHeight: 33,
    marginTop: 12,
  },
  heroSub: {
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.85)",
    fontSize: 14,
    marginTop: 8,
    lineHeight: 20,
  },
  heroFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 16,
  },
  heroCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  heroCtaText: {
    fontFamily: "Inter_700Bold",
    color: "white",
    fontSize: 14,
  },
  heroQuota: {
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.7)",
    fontSize: 11,
  },
  statRow: {
    flexDirection: "row",
    gap: 10,
  },
  statPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderWidth: 1,
  },
  statPillValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  statPillLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 10,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  section: { gap: 8 },
  promptScroll: { gap: 12, paddingRight: 12 },
  promptCard: {
    width: 220,
    padding: 16,
    borderWidth: 1,
    gap: 10,
    minHeight: 140,
    justifyContent: "space-between",
  },
  promptIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,45,146,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  promptText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 19,
  },
  promptFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  promptUse: {
    fontFamily: "Inter_700Bold",
    fontSize: 12,
  },
  artistScroll: { gap: 12, paddingRight: 12 },
  artistCard: {
    width: 160,
    borderWidth: 1,
    overflow: "hidden",
  },
  artistName: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  artistMeta: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
  },
  artistStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  artistStatText: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
  },
  genreWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});
