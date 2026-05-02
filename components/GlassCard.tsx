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

import { useColors } from "@/hooks/useColors";

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  tone?: "subtle" | "default" | "strong";
  padding?: number;
  radius?: number;
  glow?: boolean;
  onPress?: () => void;
  /**
   * Skip the native BlurView and use a translucent fill instead.
   *
   * Use this for items that render many times in a list (e.g., TrackRow
   * inside a long releases list) — running BlurView per row is expensive,
   * especially on Android. The visual still reads as "glass" because of
   * the inner gloss + hairline border + the global aurora drifting
   * behind it.
   */
  noBlur?: boolean;
}

/**
 * Frosted-glass surface used across the app.
 *
 * - On iOS/Android renders a real native blur via `expo-blur`.
 * - On web (and as a graceful fallback) renders a translucent fill so the
 *   underlying AuroraBackground still bleeds through.
 * - Adds an inner gloss highlight (top-left → transparent) for that
 *   "lit-from-above glass" feel and a hairline border on the outside.
 * - Optional `glow` enables a colored outer drop shadow tied to the
 *   primary brand color.
 */
export function GlassCard({
  children,
  style,
  intensity = 40,
  tone = "default",
  padding = 16,
  radius,
  glow = false,
  onPress,
  noBlur = false,
}: GlassCardProps) {
  const colors = useColors();
  const useNativeBlur = Platform.OS !== "web" && !noBlur;

  const fill =
    tone === "strong"
      ? colors.glassFillStrong
      : tone === "subtle"
        ? colors.glassFillSubtle
        : colors.glassFill;
  const borderColor =
    tone === "strong" ? colors.glassBorderStrong : colors.glassBorder;
  const cornerRadius = radius ?? colors.radius;

  const containerStyle: StyleProp<ViewStyle> = [
    styles.container,
    {
      borderRadius: cornerRadius,
      borderColor,
    },
    glow && {
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.35,
      shadowRadius: 20,
      elevation: 12,
    },
    style,
  ];

  const innerHighlightColors = [
    colors.glassHighlight,
    "rgba(255,255,255,0)",
  ] as const;

  const inner = (
    <>
      {/* Translucent fill so the blur picks up the aurora colors. */}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: fill,
            borderRadius: cornerRadius,
            pointerEvents: "none",
          },
        ]}
      />
      {/* Inner gloss highlight gives the "lit glass" depth. */}
      <LinearGradient
        colors={innerHighlightColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: cornerRadius,
            opacity: 0.6,
            pointerEvents: "none",
          },
        ]}
      />
      <View style={{ padding }}>{children}</View>
    </>
  );

  const Wrapper: React.ComponentType<{
    children: React.ReactNode;
    style?: StyleProp<ViewStyle>;
  }> = onPress
    ? ({ children: c, style: s }) => (
        <Pressable
          onPress={onPress}
          style={({ pressed }) => [s, pressed && { opacity: 0.85 }]}
        >
          {c}
        </Pressable>
      )
    : ({ children: c, style: s }) => <View style={s}>{c}</View>;

  if (useNativeBlur) {
    return (
      <Wrapper style={containerStyle}>
        <BlurView
          intensity={intensity}
          tint="dark"
          style={[
            styles.blur,
            { borderRadius: cornerRadius, borderColor },
          ]}
        >
          {inner}
        </BlurView>
      </Wrapper>
    );
  }

  // Web / fallback: solid translucent surface (still over the aurora).
  return (
    <Wrapper
      style={[
        containerStyle,
        {
          backgroundColor: "rgba(15, 5, 28, 0.55)",
          backdropFilter: "blur(20px)" as unknown as undefined,
        } as ViewStyle,
      ]}
    >
      {inner}
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    borderWidth: 1,
  },
  blur: {
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
  },
});
