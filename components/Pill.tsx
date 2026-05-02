import React from "react";
import { Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useColors } from "@/hooks/useColors";

interface PillProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  variant?: "default" | "accent" | "ghost";
  style?: ViewStyle;
}

export function Pill({ label, selected, onPress, variant = "default", style }: PillProps) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const bg = selected
    ? variant === "accent"
      ? colors.accent
      : colors.primary
    : variant === "ghost"
      ? "transparent"
      : colors.glassFill;
  const fg = selected
    ? variant === "accent"
      ? colors.accentForeground
      : colors.primaryForeground
    : colors.foreground;
  const borderColor = selected
    ? "transparent"
    : variant === "ghost"
      ? colors.glassBorder
      : colors.glassBorderStrong;

  const pillStyle = [
    styles.pill,
    { backgroundColor: bg, borderColor },
    selected && {
      shadowColor: variant === "accent" ? colors.accent : colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.4,
      shadowRadius: 10,
    },
    style,
  ];

  if (onPress) {
    return (
      <Animated.View style={aStyle}>
        <Pressable
          onPress={onPress}
          onPressIn={() => { scale.value = withSpring(0.93); }}
          onPressOut={() => { scale.value = withSpring(1); }}
          style={pillStyle}
        >
          <Text style={[styles.text, { color: fg }]}>{label}</Text>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <View style={pillStyle}>
      <Text style={[styles.text, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  text: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    letterSpacing: 0.2,
  },
});
