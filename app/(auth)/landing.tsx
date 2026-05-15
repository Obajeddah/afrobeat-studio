import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuroraBackground } from "@/components/AuroraBackground";
import { GlassCard } from "@/components/GlassCard";
import { useColors } from "@/hooks/useColors";

export default function Landing() {
  const router = useRouter();
  const colors = useColors();

  return (
    <View style={[styles.root, { backgroundColor: colors.auroraDeep }]}>
      <AuroraBackground />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Hero ── */}
          <View style={styles.heroBlock}>
            {/* "Made for Africa" badge */}
            <View style={[styles.topBadge, { borderColor: colors.glassBorderStrong, backgroundColor: colors.glassFill }]}>
              <View style={[styles.badgeDot, { backgroundColor: colors.auroraCyan }]} />
              <Text style={[styles.badgeText, { color: colors.foreground }]}>
                Made for African Artists
              </Text>
            </View>

            {/* Logo badge with iridescent glow ring */}
            <LinearGradient
              colors={[colors.gradientStart, colors.gradientMid, colors.auroraCyan, colors.auroraGold, colors.gradientStart]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoRing}
            >
              <LinearGradient
                colors={[colors.gradientStart, colors.gradientMid]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoBadge}
              >
                {/* Gloss on badge */}
                <LinearGradient
                  colors={["rgba(255,255,255,0.35)", "rgba(255,255,255,0)"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <Feather name="music" size={44} color="#fff" />
              </LinearGradient>
            </LinearGradient>

            {/* Brand name */}
            <Text style={[styles.brand, { color: colors.foreground }]}>Afrobeat Studio</Text>

            {/* Gradient underline accent */}
            <LinearGradient
              colors={[colors.gradientStart, colors.gradientMid, colors.auroraCyan]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.brandAccentLine}
            />

            <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
              Make hits with AI. Drop them on Spotify, Apple Music, Boomplay
              and Audiomack — straight from your phone.
            </Text>
          </View>

          {/* ── Feature cards ── */}
          <View style={styles.featureBlock}>
            <FeatureCard
              icon="zap"
              iconColor={colors.primary}
              title="AI music generation"
              body="Type a vibe in any language — get a full Afrobeats, Amapiano, Highlife or Afropop track in seconds."
            />
            <FeatureCard
              icon="upload-cloud"
              iconColor={colors.auroraCyan}
              title="One-tap distribution"
              body="Push releases to every major streaming platform without the gatekeepers."
            />
            <FeatureCard
              icon="trending-up"
              iconColor={colors.auroraGold}
              title="Track your earnings"
              body="See royalties roll in and withdraw in naira to Opay, Kuda, GTBank or any Nigerian bank."
            />
          </View>

          {/* ── CTA ── */}
          <View style={styles.ctaBlock}>
            <GradientButton
              label="Create your account"
              onPress={() => router.push("/(auth)/sign-up")}
              colors={[colors.gradientStart, colors.gradientMid]}
              glowColor={colors.glowPink}
            />

            <GlassButton
              label="I already have an account"
              onPress={() => router.push("/(auth)/sign-in")}
            />

            <Text style={[styles.legal, { color: colors.mutedForeground }]}>
              By continuing you agree to our Terms and Privacy Policy.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function FeatureCard({
  icon,
  iconColor,
  title,
  body,
}: {
  icon: keyof typeof Feather.glyphMap;
  iconColor: string;
  title: string;
  body: string;
}) {
  const colors = useColors();
  return (
    <GlassCard padding={14} noBlur>
      <View style={styles.featureRow}>
        <View
          style={[
            styles.featureIconWrap,
            {
              backgroundColor: `${iconColor}18`,
              borderColor: `${iconColor}30`,
              shadowColor: iconColor,
              shadowOpacity: 0.35,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
            },
          ]}
        >
          <Feather name={icon} size={18} color={iconColor} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.featureTitle, { color: colors.foreground }]}>{title}</Text>
          <Text style={[styles.featureBody, { color: colors.mutedForeground }]}>{body}</Text>
        </View>
      </View>
    </GlassCard>
  );
}

function GradientButton({
  label,
  onPress,
  colors: gradColors,
  glowColor,
}: {
  label: string;
  onPress: () => void;
  colors: readonly [string, string];
  glowColor: string;
}) {
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View
      style={[
        aStyle,
        {
          borderRadius: 16,
          overflow: "hidden",
          shadowColor: glowColor,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 1,
          shadowRadius: 22,
          elevation: 16,
        },
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => { scale.value = withSpring(0.96, { damping: 16, stiffness: 350 }); }}
        onPressOut={() => { scale.value = withSpring(1, { damping: 16, stiffness: 350 }); }}
      >
        <LinearGradient
          colors={gradColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradBtn}
        >
          {/* Gloss sweep */}
          <LinearGradient
            colors={["rgba(255,255,255,0.30)", "rgba(255,255,255,0)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={[StyleSheet.absoluteFill, { borderRadius: 16 }]}
          />
          <Text style={styles.gradBtnText}>{label}</Text>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

function GlassButton({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={aStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => { scale.value = withSpring(0.96, { damping: 16, stiffness: 350 }); }}
        onPressOut={() => { scale.value = withSpring(1, { damping: 16, stiffness: 350 }); }}
        style={[
          styles.glassBtn,
          {
            backgroundColor: colors.glassFillStrong,
            borderColor: colors.glassBorderStrong,
          },
        ]}
      >
        <Text style={[styles.glassBtnText, { color: colors.foreground }]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingBottom: 36,
    justifyContent: "space-between",
  },

  // Hero
  heroBlock: { alignItems: "center", paddingTop: 44 },
  topBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 28,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  logoRing: {
    width: 108,
    height: 108,
    borderRadius: 30,
    padding: 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },
  logoBadge: {
    width: 104,
    height: 104,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  brand: {
    fontFamily: "Inter_700Bold",
    fontSize: 34,
    letterSpacing: -1.0,
    textAlign: "center",
  },
  brandAccentLine: {
    width: 60,
    height: 3,
    borderRadius: 2,
    marginTop: 8,
    marginBottom: 16,
  },
  tagline: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    textAlign: "center",
    lineHeight: 23,
    paddingHorizontal: 12,
    marginBottom: 4,
  },

  // Features
  featureBlock: { marginVertical: 28, gap: 10 },
  featureRow: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  featureIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  featureTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    marginBottom: 3,
    letterSpacing: -0.2,
  },
  featureBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 19,
  },

  // CTA
  ctaBlock: { gap: 12, marginTop: 8 },
  gradBtn: {
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  gradBtnText: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: "#fff",
    letterSpacing: 0.2,
  },
  glassBtn: {
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  glassBtnText: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
  },
  legal: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    textAlign: "center",
    marginTop: 4,
  },
});
