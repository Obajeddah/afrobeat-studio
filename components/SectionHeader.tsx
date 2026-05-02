import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useColors } from "@/hooks/useColors";

interface SectionHeaderProps {
  title: string;
  caption?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function SectionHeader({ title, caption, actionLabel, onAction }: SectionHeaderProps) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        {/* Brand gradient chip behind the title for guaranteed contrast */}
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientMid]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.titleChip}
        >
          <Text style={styles.title}>{title}</Text>
        </LinearGradient>
        {caption ? (
          <Text style={styles.caption}>{caption}</Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Animated.View style={aStyle}>
          <Pressable
            onPress={onAction}
            onPressIn={() => { scale.value = withSpring(0.93); }}
            onPressOut={() => { scale.value = withSpring(1); }}
            style={[styles.actionBtn, { backgroundColor: colors.glassFill, borderColor: colors.glassBorder }]}
          >
            <Text style={[styles.action, { color: colors.primary }]}>{actionLabel}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  titleChip: {
    alignSelf: "flex-start",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 4,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    letterSpacing: -0.5,
    color: "#ffffff",
  },
  caption: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 2,
    letterSpacing: 0.1,
    color: "rgba(255,255,255,0.65)",
  },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  action: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
});
