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
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { useEffect } from "react";

import { Cover } from "@/components/Cover";
import { EmptyState } from "@/components/EmptyState";
import { GlassCard } from "@/components/GlassCard";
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
  const { tracks, profile, totalEarningsNgn, totalPlays, subscription } = useApp();
  const tier = useTierLimits();
  const isWeb = Platform.OS === "web";

  const recentTracks = tracks.slice(0, 3);
  const tracksLeft =
    tier.tracksPerMonth === 9999
      ? "∞"
      : Math.max(0, tier.tracksPerMonth - subscription.monthlyTracksUsed).toString();
  const tracksTotal = tier.tracksPerMonth === 9999 ? "∞" : tier.tracksPerMonth.toString();

  // Pulsing glow on hero
  const glowOpacity = useSharedValue(0.4);
  useEffect(() => {
    glowOpacity.value = withRepeat(
      withTiming(0.75, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [glowOpacity]);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glowOpacity.value }));

  return (
    <View style={[styles.container, { backgroundColor: "transparent" }]}>
      <ScreenHeader
        title={`Hey, ${profile.stageName.split(" ")[0] ?? "Artist"}`}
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
          <View style={styles.heroOuter}>
            {/* Glow halo behind card */}
            <Animated.View
              style={[
                styles.heroGlow,
                { backgroundColor: colors.primary },
                glowStyle,
              ]}
            />
            <LinearGradient
              colors={[colors.gradientStart, colors.gradientMid, colors.gradientEnd] as const}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.hero, { borderRadius: colors.radius + 4 }]}
            >
              {/* Decorative overlays — pinned below content with zIndex:0 */}
              <LinearGradient
                colors={["rgba(255,255,255,0.28)", "rgba(255,255,255,0)"] as const}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[StyleSheet.absoluteFill, { borderRadius: colors.radius + 4, pointerEvents: "none", zIndex: 0 }]}
              />
              <View style={[StyleSheet.absoluteFill, styles.heroBorderMask, { borderRadius: colors.radius + 4, zIndex: 0 }]} />

              {/* Content — always above overlays */}
              <View style={styles.heroContent}>
                <View style={styles.heroBadge}>
                  <LinearGradient
                    colors={[colors.accent, colors.gradientStart] as const}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.heroBadgeGrad}
                  >
                    <Feather name="zap" size={11} color="white" />
                    <Text style={styles.heroBadgeText}>
                      AI STUDIO · {tier.tier.toUpperCase()}
                    </Text>
                  </LinearGradient>
                </View>

                <Text style={styles.heroTitle}>Generate your{"\n"}next hit</Text>
                <Text style={styles.heroSub}>
                  Any genre, any language — pick a vibe, drop a hook, and your track is ready in seconds.
                </Text>

                <View style={styles.heroFooter}>
                  <View style={styles.heroCta}>
                    <Text style={styles.heroCtaText}>Open Studio</Text>
                    <Feather name="arrow-right" size={16} color="white" />
                  </View>
                  <Text style={styles.heroQuota}>
                    {tracksLeft} / {tracksTotal} left this month
                  </Text>
                </View>
              </View>
            </LinearGradient>
          </View>
        </Pressable>

        {/* Quick stats */}
        <View style={styles.statRow}>
          <StatPill label="Streams" value={formatPlays(totalPlays)} icon="trending-up" accent={colors.auroraCyan} />
          <StatPill label="Earnings" value={formatNgn(totalEarningsNgn)} icon="dollar-sign" accent={colors.accent} />
          <StatPill
            label="Live"
            value={tracks.filter((t) => t.status === "live").length.toString()}
            icon="globe"
            accent={colors.success}
          />
        </View>

        {/* Trending prompts */}
        <View style={styles.section}>
          <SectionHeader title="Trending sounds" caption="What Naija is making this week" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.promptScroll}
          >
            {TRENDING_PROMPTS.map((p, i) => (
              <PromptCard key={p} prompt={p} index={i} onPress={() =>
                router.push({ pathname: "/create", params: { prompt: p } })
              } />
            ))}
          </ScrollView>
        </View>

        {/* Your tracks */}
        <View style={styles.section}>
          <SectionHeader
            title="Your studio"
            caption="Recent tracks and drafts"
            actionLabel="See all"
            onAction={() => router.push("/releases")}
          />
          {recentTracks.length === 0 ? (
            <EmptyState
              icon="music"
              title="No tracks yet"
              description="Start your first AI session in the Studio."
              action={
                <PrimaryButton label="Open Studio" icon="plus" onPress={() => router.push("/create")} />
              }
            />
          ) : (
            <View style={{ gap: 10 }}>
              {recentTracks.map((t) => <TrackRow key={t.id} track={t} />)}
            </View>
          )}
        </View>

        {/* Discover */}
        <View style={styles.section}>
          <SectionHeader
            title="Discover the new wave"
            caption="Independent artists from across Africa distributing globally"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.artistScroll}
          >
            {DISCOVER_ARTISTS.map((a) => (
              <GlassCard
                key={a.id}
                tone="default"
                padding={0}
                radius={colors.radius}
                style={styles.artistCard}
                noBlur
              >
                <Cover index={a.coverIndex} size={160} radius={0} />
                <View style={{ padding: 12, gap: 4 }}>
                  <Text style={[styles.artistName, { color: colors.foreground }]} numberOfLines={1}>
                    {a.name}
                  </Text>
                  <Text style={[styles.artistMeta, { color: colors.mutedForeground }]}>
                    {a.city} · {a.genre}
                  </Text>
                  <View style={styles.artistStat}>
                    <Feather name="users" size={11} color={colors.accent} />
                    <Text style={[styles.artistStatText, { color: colors.accent }]}>
                      {formatPlays(a.monthlyListeners)} monthly
                    </Text>
                  </View>
                </View>
              </GlassCard>
            ))}
          </ScrollView>
        </View>

        {/* Genres */}
        <View style={styles.section}>
          <SectionHeader title="Pick your sound" />
          <View style={styles.genreWrap}>
            {(["Afrobeats", "Amapiano", "Afro-Fusion", "Highlife", "Alte", "Afro-House", "Gospel", "Afro-Trap"] as const).map(
              (g) => (
                <Pill
                  key={g}
                  label={g}
                  onPress={() => router.push({ pathname: "/create", params: { genre: g } })}
                />
              ),
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const PROMPT_ICONS: Array<keyof typeof Feather.glyphMap> = [
  "headphones", "heart", "sun", "moon", "music", "disc",
];
const PROMPT_ACCENT = ["#ff1a85", "#ffba00", "#00ffe0", "#9333ea", "#ff5500", "#22c55e"];

function PromptCard({ prompt, index, onPress }: { prompt: string; index: number; onPress: () => void }) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const accent = PROMPT_ACCENT[index % PROMPT_ACCENT.length];
  return (
    <Animated.View style={aStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => { scale.value = withSpring(0.96); }}
        onPressOut={() => { scale.value = withSpring(1); }}
        style={[
          styles.promptCard,
          {
            backgroundColor: colors.glassFill,
            borderRadius: colors.radius,
            borderColor: colors.glassBorder,
            borderWidth: 1,
          },
        ]}
      >
        <View style={[styles.promptIcon, { backgroundColor: `${accent}25` }]}>
          <Feather name={PROMPT_ICONS[index % 6]} size={18} color={accent} />
        </View>
        <Text style={[styles.promptText, { color: colors.foreground }]} numberOfLines={3}>
          {prompt}
        </Text>
        <View style={styles.promptFooter}>
          <Text style={[styles.promptUse, { color: accent }]}>Use prompt →</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function StatPill({
  label, value, icon, accent,
}: {
  label: string; value: string; icon: keyof typeof Feather.glyphMap; accent: string;
}) {
  const colors = useColors();
  return (
    <GlassCard tone="default" padding={12} radius={colors.radius} style={styles.statPill} noBlur>
      <View style={[styles.statIconWrap, { backgroundColor: `${accent}20` }]}>
        <Feather name={icon} size={13} color={accent} />
      </View>
      <Text style={[styles.statPillValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.statPillLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, gap: 28 },
  heroOuter: { position: "relative" },
  heroGlow: {
    position: "absolute",
    top: 20,
    left: 30,
    right: 30,
    height: 60,
    borderRadius: 999,
    filter: "blur(30px)",
  } as any,
  heroBorderMask: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    pointerEvents: "none",
  },
  hero: {
    overflow: "hidden",
    minHeight: 250,
  },
  heroContent: {
    padding: 24,
    flex: 1,
    justifyContent: "space-between",
    position: "relative",
    zIndex: 1,
  },
  heroBadge: { alignSelf: "flex-start" },
  heroBadgeGrad: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  heroBadgeText: {
    fontFamily: "Inter_700Bold",
    fontSize: 10,
    color: "white",
    letterSpacing: 1.2,
  },
  heroTitle: {
    fontFamily: "Inter_700Bold",
    color: "white",
    fontSize: 30,
    letterSpacing: -0.8,
    lineHeight: 36,
    marginTop: 16,
  },
  heroSub: {
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.82)",
    fontSize: 14,
    marginTop: 10,
    lineHeight: 21,
  },
  heroFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 20,
  },
  heroCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  heroCtaText: { fontFamily: "Inter_700Bold", color: "white", fontSize: 14 },
  heroQuota: { fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.65)", fontSize: 11 },
  statRow: { flexDirection: "row", gap: 10 },
  statPill: { flex: 1, alignItems: "center", gap: 6 },
  statIconWrap: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  statPillValue: { fontFamily: "Inter_700Bold", fontSize: 15 },
  statPillLabel: { fontFamily: "Inter_500Medium", fontSize: 10, letterSpacing: 0.5, textTransform: "uppercase" },
  section: { gap: 0 },
  promptScroll: { gap: 12, paddingRight: 12 },
  promptCard: { width: 220, padding: 16, gap: 10, minHeight: 148, justifyContent: "space-between" },
  promptIcon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  promptText: { fontFamily: "Inter_600SemiBold", fontSize: 14, lineHeight: 20 },
  promptFooter: { flexDirection: "row" },
  promptUse: { fontFamily: "Inter_700Bold", fontSize: 12 },
  artistScroll: { gap: 12, paddingRight: 12 },
  artistCard: { width: 164, overflow: "hidden" },
  artistName: { fontFamily: "Inter_700Bold", fontSize: 14 },
  artistMeta: { fontFamily: "Inter_500Medium", fontSize: 11 },
  artistStat: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  artistStatText: { fontFamily: "Inter_700Bold", fontSize: 11 },
  genreWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
