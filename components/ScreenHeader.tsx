import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useColors } from "@/hooks/useColors";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  rightLabel?: string;
  onRightPress?: () => void;
  /** Use a gradient text treatment on the title */
  gradient?: boolean;
}

export function ScreenHeader({
  title,
  subtitle,
  showBack,
  rightLabel,
  onRightPress,
  gradient = false,
}: ScreenHeaderProps) {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? Math.max(insets.top, 67) : insets.top;
  const backScale = useSharedValue(1);

  const backAnimStyle = useAnimatedStyle(() => ({ transform: [{ scale: backScale.value }] }));

  return (
    <View
      style={[
        styles.wrap,
        { paddingTop: topPad + 10, backgroundColor: "transparent" },
      ]}
    >
      <View style={styles.row}>
        {showBack ? (
          <Animated.View style={backAnimStyle}>
            <Pressable
              onPress={() => router.back()}
              onPressIn={() => { backScale.value = withSpring(0.9); }}
              onPressOut={() => { backScale.value = withSpring(1); }}
              hitSlop={14}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: colors.glassFillStrong,
                  borderWidth: 1,
                  borderColor: colors.glassBorderStrong,
                  shadowColor: colors.glowViolet,
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.5,
                  shadowRadius: 12,
                },
              ]}
            >
              <Feather name="chevron-left" size={22} color={colors.foreground} />
            </Pressable>
          </Animated.View>
        ) : null}
        <View style={{ flex: 1 }}>
          {gradient ? (
            <LinearGradient
              colors={[colors.gradientStart, colors.gradientMid, colors.auroraCyan] as const}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ borderRadius: 4 }}
            >
              <Text
                style={[styles.title, { color: "transparent" }]}
                // On web we can use background-clip; on native we overlay transparent text
              >
                {title}
              </Text>
            </LinearGradient>
          ) : (
            <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
          )}
          {subtitle ? (
            <Text style={[styles.sub, { color: colors.mutedForeground }]}>{subtitle}</Text>
          ) : null}
        </View>
        {rightLabel && onRightPress ? (
          <Pressable
            onPress={onRightPress}
            style={[
              styles.rightBtn,
              {
                backgroundColor: colors.glassFill,
                borderColor: colors.glassBorder,
              },
            ]}
          >
            <Text style={[styles.right, { color: colors.primary }]}>{rightLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    letterSpacing: -0.8,
    color: "#ffffff",
    ...Platform.select({
      web: { textShadow: "-1px -1px 0 rgba(255,26,133,0.55), 1px -1px 0 rgba(255,26,133,0.55), -1px 1px 0 rgba(255,26,133,0.55), 1px 1px 0 rgba(255,26,133,0.55)" } as object,
      default: { textShadowColor: "rgba(255,26,133,0.7)", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 6 },
    }),
  },
  sub: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    marginTop: 3,
    letterSpacing: 0.1,
    color: "rgba(255,255,255,0.65)",
  },
  rightBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  right: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
});
