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
  noBlur?: boolean;
  /** Show a thin iridescent gradient border for hero cards */
  iridescent?: boolean;
}

export function GlassCard({
  children,
  style,
  intensity = 55,
  tone = "default",
  padding = 16,
  radius,
  glow = false,
  glowColor,
  onPress,
  noBlur = false,
  iridescent = false,
}: GlassCardProps) {
  const colors = useColors();
  const useNativeBlur = Platform.OS !== "web" && !noBlur;
  const scale = useSharedValue(1);

  const fill =
    tone === "xstrong"
      ? colors.glassFillXStrong
      : tone === "strong"
        ? colors.glassFillStrong
        : tone === "subtle"
          ? colors.glassFillSubtle
          : colors.glassFill;
  const borderColor =
    iridescent
      ? "transparent"
      : tone === "strong" || tone === "xstrong"
        ? colors.glassBorderStrong
        : colors.glassBorder;
  const cornerRadius = radius ?? colors.radius;
  const resolvedGlowColor = glowColor ?? colors.primary;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (onPress) scale.value = withSpring(0.97, { damping: 15, stiffness: 300 });
  };
  const handlePressOut = () => {
    if (onPress) scale.value = withSpring(1, { damping: 15, stiffness: 300 });
  };

  const containerStyle: StyleProp<ViewStyle> = [
    styles.container,
    {
      borderRadius: cornerRadius,
      borderColor: iridescent ? "transparent" : borderColor,
      borderWidth: iridescent ? 0 : 1,
    },
    glow && {
      shadowColor: resolvedGlowColor,
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.45,
      shadowRadius: 24,
      elevation: 14,
    },
    style,
  ];

  const innerHighlightColors = [colors.glassHighlightStrong, "rgba(255,255,255,0)"] as const;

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

  const content = useNativeBlur ? (
    <BlurView
      intensity={intensity}
      tint="dark"
      style={[styles.blur, { borderRadius: cornerRadius }]}
    >
      {inner}
    </BlurView>
  ) : (
    <View
      style={[
        { backgroundColor: "rgba(12, 4, 24, 0.60)", backdropFilter: "blur(28px)" } as ViewStyle,
        { borderRadius: cornerRadius },
      ]}
    >
      {inner}
    </View>
  );

  if (iridescent) {
    const iridescentWrap = (
      <LinearGradient
        colors={["#ff1a85", "#9333ea", "#00ffe0", "#ffba00", "#ff1a85"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          containerStyle,
          { padding: 1, borderRadius: cornerRadius + 1 },
          glow && {
            shadowColor: resolvedGlowColor,
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 0.45,
            shadowRadius: 24,
          },
        ]}
      >
        <View style={{ borderRadius: cornerRadius, overflow: "hidden" }}>
          {content}
        </View>
      </LinearGradient>
    );

    if (onPress) {
      return (
        <Animated.View style={animatedStyle}>
          <Pressable onPress={onPress} onPressIn={handlePressIn} onPressOut={handlePressOut}>
            {iridescentWrap}
          </Pressable>
        </Animated.View>
      );
    }
    return <Animated.View style={animatedStyle}>{iridescentWrap}</Animated.View>;
  }

  if (onPress) {
    return (
      <Animated.View style={animatedStyle}>
        <Pressable
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={containerStyle}
        >
          {content}
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[containerStyle, animatedStyle]}>
      {content}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: "hidden", borderWidth: 1 },
  blur: { overflow: "hidden" },
});
