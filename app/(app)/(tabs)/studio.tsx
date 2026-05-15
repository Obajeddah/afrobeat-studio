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
} from "react-native-reanimated";

import { GlassCard } from "@/components/GlassCard";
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
    accent: "#ff1a85",
  },
  {
    title: "Late Night Amapiano",
    desc: "Smooth log drum, soft pads, romantic vocal feel",
    icon: "moon" as const,
    genre: "Amapiano",
    mood: "Romantic",
    accent: "#9333ea",
  },
  {
    title: "Sunday Anointing",
    desc: "Triumphant gospel chorale with Yoruba choir",
    icon: "sun" as const,
    genre: "Gospel",
    mood: "Spiritual",
    accent: "#ffba00",
  },
  {
    title: "Alte Daydream",
    desc: "Hazy R&B with dusty drums and dreamy keys",
    icon: "cloud" as const,
    genre: "Alte",
    mood: "Chilled",
    accent: "#00ffe0",
  },
];

export default function StudioScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { subscription } = useApp();
  const tier = useTierLimits();
  const isWeb = Platform.OS === "web";

  const isUnlimited = tier.tracksPerMonth === 9999;
  const tracksLeft = Math.max(0, tier.tracksPerMonth - subscription.monthlyTracksUsed);
  const usagePct = isUnlimited
    ? 0
    : Math.min(100, (subscription.monthlyTracksUsed / tier.tracksPerMonth) * 100);

  // Ring arc params
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDash = circumference * (1 - usagePct / 100);

  return (
    <View style={[styles.container, { backgroundColor: "transparent" }]}>
      <ScreenHeader title="Studio" subtitle="Where ideas turn into songs" />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: (isWeb ? 100 : 30) + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Quota card — glass with ring meter */}
        <GlassCard tone="strong" glow padding={20}>
          <View style={styles.quotaInner}>
            {/* Ring meter */}
            <View style={styles.ringWrap}>
              <View style={styles.ringInner}>
                <Text style={[styles.ringValue, { color: colors.foreground }]}>
                  {isUnlimited ? "∞" : tracksLeft}
                </Text>
                <Text style={[styles.ringLabel, { color: colors.mutedForeground }]}>left</Text>
              </View>
              {/* Simulated arc using layered views — works cross-platform */}
              <View style={[styles.ringBg, { borderColor: colors.border }]} />
              <LinearGradient
                colors={[colors.gradientStart, colors.gradientMid] as const}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.ringFill,
                  {
                    // clip by transforming the fill arc
                    opacity: isUnlimited ? 0.3 : 1,
                  },
                ]}
              />
            </View>

            <View style={styles.quotaText}>
              <View style={styles.quotaRow}>
                <View style={[styles.tierTag, { backgroundColor: colors.accent + "20" }]}>
                  <Feather name="award" size={12} color={colors.accent} />
                  <Text style={[styles.tierTagText, { color: colors.accent }]}>{tier.tier}</Text>
                </View>
                <Text style={[styles.quotaTitle, { color: colors.foreground }]}>
                  {subscription.monthlyTracksUsed} / {isUnlimited ? "∞" : tier.tracksPerMonth} tracks
                </Text>
              </View>

              {/* Bar */}
              {!isUnlimited ? (
                <View style={[styles.bar, { backgroundColor: colors.input }]}>
                  <LinearGradient
                    colors={[colors.gradientStart, colors.gradientMid] as const}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.barFill, { width: `${usagePct}%` }]}
                  />
                </View>
              ) : (
                <LinearGradient
                  colors={[colors.gradientStart, colors.gradientMid, colors.auroraCyan] as const}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.unlimitedBar}
                />
              )}

              <Text style={[styles.quotaFoot, { color: colors.mutedForeground }]}>
                {isUnlimited ? "Unlimited generations · Mogul plan" : `Resets in ~18 days`}
              </Text>
              {tier.tier === "Free" ? (
                <Pressable onPress={() => router.push("/subscription")} style={styles.upgradeRow}>
                  <Feather name="zap" size={14} color={colors.accent} />
                  <Text style={[styles.upgradeText, { color: colors.accent }]}>
                    Upgrade for more tracks & higher payouts
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </GlassCard>

        {/* Big create button */}
        <PrimaryButton
          label="New AI Generation"
          icon="zap"
          size="lg"
          onPress={() => router.push("/create")}
        />

        {/* Templates */}
        <View style={styles.section}>
          <SectionHeader title="Start from a template" caption="One tap to a starting point" />
          <View style={styles.templateGrid}>
            {QUICK_TEMPLATES.map((t) => (
              <TemplateCard key={t.title} template={t} onPress={() =>
                router.push({ pathname: "/create", params: { genre: t.genre, mood: t.mood, prompt: t.desc } })
              } />
            ))}
          </View>
        </View>

        {/* Inspirations */}
        <View style={styles.section}>
          <SectionHeader title="Inspiration" />
          <View style={{ gap: 10 }}>
            {TRENDING_PROMPTS.slice(0, 4).map((p, i) => (
              <InspirationRow key={p} prompt={p} num={i + 1} onPress={() =>
                router.push({ pathname: "/create", params: { prompt: p } })
              } />
            ))}
          </View>
        </View>

        {/* Genre browse */}
        <View style={styles.section}>
          <SectionHeader title="Browse by genre" />
          <View style={styles.genreGrid}>
            {GENRES.map((g) => (
              <GenreChip key={g} genre={g} onPress={() =>
                router.push({ pathname: "/create", params: { genre: g } })
              } />
            ))}
          </View>
        </View>

        {/* Studio tools — Mogul */}
        <View style={styles.section}>
          <SectionHeader title="Studio tools" caption="Mogul plan" />
          <Pressable
            onPress={() => {
              if (subscription.tier === "Mogul") {
                router.push("/profile/voice");
              } else {
                router.push("/subscription");
              }
            }}
            style={[
              styles.toolRow,
              {
                backgroundColor: colors.glassFill,
                borderColor: subscription.tier === "Mogul" ? colors.primary + "50" : colors.border,
                borderRadius: colors.radius,
                opacity: subscription.tier === "Mogul" ? 1 : 0.8,
              },
            ]}
          >
            <View
              style={[
                styles.toolIcon,
                {
                  backgroundColor: subscription.tier === "Mogul"
                    ? colors.primary + "22"
                    : colors.glassFill,
                },
              ]}
            >
              <Feather
                name={subscription.tier === "Mogul" ? "mic" : "lock"}
                size={20}
                color={subscription.tier === "Mogul" ? colors.primary : colors.mutedForeground}
              />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.toolTitleRow}>
                <Text style={[styles.toolTitle, { color: subscription.tier === "Mogul" ? colors.foreground : colors.mutedForeground }]}>
                  Voice &amp; Samples
                </Text>
                {subscription.tier !== "Mogul" && (
                  <View style={[styles.mogulBadge, { backgroundColor: colors.primary + "22", borderColor: colors.primary + "50" }]}>
                    <Text style={[styles.mogulBadgeText, { color: colors.primary }]}>Mogul</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.toolSub, { color: colors.mutedForeground }]}>
                {subscription.tier === "Mogul"
                  ? "Clone your voice · manage beat & vocal samples"
                  : "Upgrade to clone your voice and save samples"}
              </Text>
            </View>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function TemplateCard({
  template,
  onPress,
}: {
  template: (typeof QUICK_TEMPLATES)[0];
  onPress: () => void;
}) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[aStyle, styles.templateCard]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => { scale.value = withSpring(0.96); }}
        onPressOut={() => { scale.value = withSpring(1); }}
        style={[
          styles.templateInner,
          { backgroundColor: colors.glassFill, borderColor: colors.glassBorder, borderRadius: colors.radius },
        ]}
      >
        <View style={[styles.templateIcon, { backgroundColor: `${template.accent}22` }]}>
          <Feather name={template.icon} size={22} color={template.accent} />
        </View>
        <Text style={[styles.templateTitle, { color: colors.foreground }]}>{template.title}</Text>
        <Text style={[styles.templateDesc, { color: colors.mutedForeground }]} numberOfLines={2}>
          {template.desc}
        </Text>
        <Text style={[styles.templateCta, { color: template.accent }]}>Generate →</Text>
      </Pressable>
    </Animated.View>
  );
}

function InspirationRow({ prompt, num, onPress }: { prompt: string; num: number; onPress: () => void }) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={aStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => { scale.value = withSpring(0.98); }}
        onPressOut={() => { scale.value = withSpring(1); }}
        style={[
          styles.inspirationRow,
          { backgroundColor: colors.glassFill, borderColor: colors.glassBorder, borderRadius: colors.radius },
        ]}
      >
        <View style={[styles.inspirationNum, { backgroundColor: colors.primary + "22" }]}>
          <Text style={[styles.inspirationNumText, { color: colors.primary }]}>
            {num.toString().padStart(2, "0")}
          </Text>
        </View>
        <Text style={[styles.inspirationText, { color: colors.foreground }]} numberOfLines={2}>
          {prompt}
        </Text>
        <Feather name="arrow-right" size={16} color={colors.mutedForeground} />
      </Pressable>
    </Animated.View>
  );
}

function GenreChip({ genre, onPress }: { genre: string; onPress: () => void }) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={aStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => { scale.value = withSpring(0.92); }}
        onPressOut={() => { scale.value = withSpring(1); }}
        style={[
          styles.genreChip,
          { backgroundColor: colors.glassFill, borderColor: colors.glassBorder, borderRadius: 14 },
        ]}
      >
        <Text style={[styles.genreText, { color: colors.foreground }]}>{genre}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, gap: 24 },
  quotaInner: { flexDirection: "row", gap: 18, alignItems: "center" },
  ringWrap: { width: 90, height: 90, position: "relative", alignItems: "center", justifyContent: "center" },
  ringBg: { position: "absolute", width: 80, height: 80, borderRadius: 40, borderWidth: 6 },
  ringFill: {
    position: "absolute",
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 6,
    borderColor: "transparent",
    borderTopColor: "#ff1a85",
    borderRightColor: "#9333ea",
  },
  ringInner: { alignItems: "center" },
  ringValue: { fontFamily: "Inter_700Bold", fontSize: 20, letterSpacing: -0.5 },
  ringLabel: { fontFamily: "Inter_500Medium", fontSize: 10, letterSpacing: 0.4 },
  quotaText: { flex: 1, gap: 10 },
  quotaRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  tierTag: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  tierTagText: { fontFamily: "Inter_700Bold", fontSize: 11, letterSpacing: 0.4 },
  quotaTitle: { fontFamily: "Inter_700Bold", fontSize: 15 },
  bar: { height: 5, borderRadius: 3, overflow: "hidden" },
  barFill: { height: "100%" },
  unlimitedBar: { height: 5, borderRadius: 3 },
  quotaFoot: { fontFamily: "Inter_500Medium", fontSize: 12 },
  upgradeRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  upgradeText: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
  section: { gap: 0 },
  templateGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  templateCard: { width: "48%", flexGrow: 1, minWidth: 150 },
  templateInner: { padding: 16, borderWidth: 1, gap: 10 },
  templateIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  templateTitle: { fontFamily: "Inter_700Bold", fontSize: 14 },
  templateDesc: { fontFamily: "Inter_500Medium", fontSize: 12, lineHeight: 17 },
  templateCta: { fontFamily: "Inter_700Bold", fontSize: 12 },
  inspirationRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderWidth: 1 },
  inspirationNum: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  inspirationNumText: { fontFamily: "Inter_700Bold", fontSize: 11, letterSpacing: 0.5 },
  inspirationText: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 13, lineHeight: 18 },
  genreGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  genreChip: { paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1 },
  genreText: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  toolRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderWidth: 1 },
  toolIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  toolTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2 },
  toolTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  toolSub: { fontFamily: "Inter_400Regular", fontSize: 12 },
  mogulBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, borderWidth: 1 },
  mogulBadgeText: { fontFamily: "Inter_700Bold", fontSize: 10, letterSpacing: 0.4 },
});
