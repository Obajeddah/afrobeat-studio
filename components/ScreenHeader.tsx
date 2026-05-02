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
    <View style={[styles.wrap, { paddingTop: topPad + 10 }]}>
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
                },
              ]}
            >
              <Feather name="chevron-left" size={22} color="#ffffff" />
            </Pressable>
          </Animated.View>
        ) : null}
        <View style={{ flex: 1 }}>
          {gradient ? (
            <LinearGradient
              colors={[colors.gradientStart, colors.gradientMid, colors.auroraCyan] as const}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.titleChip}
            >
              <Text style={styles.title}>{title}</Text>
            </LinearGradient>
          ) : (
            <View style={styles.titleChip}>
              <Text style={styles.title}>{title}</Text>
            </View>
          )}
          {subtitle ? (
            <Text style={styles.sub}>{subtitle}</Text>
          ) : null}
        </View>
        {rightLabel && onRightPress ? (
          <Pressable
            onPress={onRightPress}
            style={[styles.rightBtn, { backgroundColor: colors.glassFill, borderColor: colors.glassBorder }]}
          >
            <Text style={[styles.right, { color: colors.primary }]}>{rightLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    backgroundColor: "rgba(4,0,16,0.85)",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  titleChip: {
    alignSelf: "flex-start",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    letterSpacing: -0.8,
    color: "#ffffff",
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
