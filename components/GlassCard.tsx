import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import {
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useColors } from "@/hooks/useColors";

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  tone?: "subtle" | "default" | "strong" | "xstrong";
  padding?: number;
  radius?: number;
  glow?: boolean;
  glowColor?: string;
  onPress?: () => void;
  /**
   * Renders a 1.5 px iridescent (rainbow) gradient hairline border.
   * Ideal for hero / subscription cards.
   */
  iridescent?: boolean;
  /**
   * Skip native BlurView for list items rendered many times
   * (e.g., TrackRow) — BlurView per-row is expensive on Android.
   */
  noBlur?: boolean;
}

const IRIDESCENT_COLORS = [
  "#ff2d92",
  "#a855f7",
  "#00e5ff",
  "#ff8800",
  "#ff2d92",
] as const;

export function GlassCard({
  children,
  style,
  intensity = 40,
  tone = "default",
  padding = 16,
  radius,
  glow = false,
  glowColor,
  onPress,
  iridescent = false,
  noBlur = false,
}: GlassCardProps) {
  const colors = useColors();
  const useNativeBlur = Platform.OS !== "web" && !noBlur;
  const cornerRadius = radius ?? colors.radius;

  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const onPressIn = () => {
    if (onPress) scale.value = withSpring(0.975, { damping: 18, stiffness: 320 });
  };
  const onPressOut = () => {
    if (onPress) scale.value = withSpring(1, { damping: 18, stiffness: 320 });
  };

  const fill =
    tone === "xstrong"
      ? colors.glassFillXStrong
      : tone === "strong"
        ? colors.glassFillStrong
        : tone === "subtle"
          ? colors.glassFillSubtle
          : colors.glassFill;

  const borderColor = iridescent
    ? "transparent"
    : tone === "strong" || tone === "xstrong"
      ? colors.glassBorderStrong
      : colors.glassBorder;

  const resolvedGlowColor = glowColor ?? colors.primary;

  const shadowStyle: ViewStyle = glow
    ? {
        shadowColor: resolvedGlowColor,
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.45,
        shadowRadius: 24,
        elevation: 16,
      }
    : {};

  const innerHighlightColors = [colors.glassHighlight, "rgba(255,255,255,0)"] as const;

  const inner = (
    <>
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: fill, borderRadius: cornerRadius, pointerEvents: "none" },
        ]}
      />
      <LinearGradient
        colors={innerHighlightColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: cornerRadius, opacity: 0.55, pointerEvents: "none" },
        ]}
      />
      <View style={{ padding }}>{children}</View>
    </>
  );

  // The actual surface — blur or solid fallback.
  const surface = useNativeBlur ? (
    <BlurView
      intensity={intensity}
      tint="dark"
      style={[
        styles.surface,
        { borderRadius: cornerRadius, borderColor, borderWidth: StyleSheet.hairlineWidth },
        !iridescent && { borderWidth: 1, borderColor },
        !iridescent && shadowStyle,
      ]}
    >
      {inner}
    </BlurView>
  ) : (
    <View
      style={[
        styles.surface,
        {
          borderRadius: cornerRadius,
          borderColor,
          borderWidth: 1,
          backgroundColor: "rgba(15,5,28,0.55)",
        } as ViewStyle,
        !iridescent && shadowStyle,
      ]}
    >
      {inner}
    </View>
  );

  // When iridescent, the gradient wrapping becomes the border shell.
  const card = iridescent ? (
    <LinearGradient
      colors={IRIDESCENT_COLORS}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[{ borderRadius: cornerRadius + 2, padding: 1.5, overflow: "hidden" }, shadowStyle]}
    >
      {surface}
    </LinearGradient>
  ) : (
    surface
  );

  if (onPress) {
    return (
      <Animated.View style={[animatedStyle, style]}>
        <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut}>
          {card}
        </Pressable>
      </Animated.View>
    );
  }

  return <View style={style}>{card}</View>;
}

const styles = StyleSheet.create({
  surface: {
    overflow: "hidden",
  },
});
