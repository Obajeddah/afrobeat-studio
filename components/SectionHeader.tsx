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
  accent?: boolean;
}

export function SectionHeader({ title, caption, actionLabel, onAction, accent }: SectionHeaderProps) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <View style={styles.titleRow}>
          {accent ? (
            <LinearGradient
              colors={[colors.gradientStart, colors.gradientMid, colors.auroraCyan] as const}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.accentDot}
            />
          ) : null}
          <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
        </View>
        {caption ? (
          <Text style={[styles.caption, { color: colors.mutedForeground }]}>{caption}</Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Animated.View style={aStyle}>
          <Pressable
            onPress={onAction}
            onPressIn={() => { scale.value = withSpring(0.93, { damping: 15, stiffness: 320 }); }}
            onPressOut={() => { scale.value = withSpring(1, { damping: 15, stiffness: 320 }); }}
            style={[
              styles.actionBtn,
              {
                backgroundColor: colors.glassFill,
                borderColor: colors.glassBorderStrong,
              },
            ]}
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
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  accentDot: {
    width: 4,
    height: 20,
    borderRadius: 2,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 20,
    letterSpacing: -0.5,
  },
  caption: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 2,
    letterSpacing: 0.1,
  },
  actionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  action: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
});
