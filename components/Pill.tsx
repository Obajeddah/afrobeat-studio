import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";

import { useColors } from "@/hooks/useColors";

interface PillProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  variant?: "default" | "accent" | "ghost";
  style?: ViewStyle;
}

export function Pill({
  label,
  selected,
  onPress,
  variant = "default",
  style,
}: PillProps) {
  const colors = useColors();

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

  const Container = onPress ? Pressable : View;

  return (
    <Container
      onPress={onPress}
      style={({ pressed }: { pressed?: boolean } = {}) => [
        styles.pill,
        {
          backgroundColor: bg,
          borderColor,
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Text style={[styles.text, { color: fg }]}>{label}</Text>
    </Container>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  text: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    letterSpacing: 0.2,
  },
});
