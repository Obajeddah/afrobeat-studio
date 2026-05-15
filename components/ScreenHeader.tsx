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
  /** Renders title text over an iridescent gradient background pill. */
  gradient?: boolean;
  /** Renders a thin neon gradient accent line below the title. */
  accentLine?: boolean;
}

export function ScreenHeader({
  title,
  subtitle,
  showBack,
  rightLabel,
  onRightPress,
  gradient = false,
  accentLine = false,
}: ScreenHeaderProps) {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? Math.max(insets.top, 67) : insets.top;
  const backScale = useSharedValue(1);
  const backAnimStyle = useAnimatedStyle(() => ({ transform: [{ scale: backScale.value }] }));

  const accentColors = [colors.gradientStart, colors.gradientMid, colors.auroraCyan] as const;

  return (
    <View style={[styles.wrap, { paddingTop: topPad + 10, backgroundColor: "transparent" }]}>
      <View style={styles.row}>
        {showBack ? (
          <Animated.View style={backAnimStyle}>
            <Pressable
              onPress={() => router.back()}
              onPressIn={() => { backScale.value = withSpring(0.88, { damping: 14, stiffness: 340 }); }}
              onPressOut={() => { backScale.value = withSpring(1, { damping: 14, stiffness: 340 }); }}
              hitSlop={14}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: colors.glassFillStrong,
                  borderWidth: 1,
                  borderColor: colors.glassBorderStrong,
                  shadowColor: colors.glowViolet,
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.6,
                  shadowRadius: 10,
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
              colors={accentColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ borderRadius: 6, alignSelf: "flex-start" }}
            >
              <Text style={[styles.title, { color: "#ffffff", paddingHorizontal: 6 }]}>
                {title}
              </Text>
            </LinearGradient>
          ) : (
            <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
          )}

          {accentLine && !gradient ? (
            <LinearGradient
              colors={accentColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.accentLine}
            />
          ) : null}

          {subtitle ? (
            <Text style={[styles.sub, { color: colors.mutedForeground }]}>{subtitle}</Text>
          ) : null}
        </View>

        {rightLabel && onRightPress ? (
          <Pressable
            onPress={onRightPress}
            style={[
              styles.rightBtn,
              { backgroundColor: colors.glassFillStrong, borderColor: colors.glassBorderStrong },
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
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    letterSpacing: -0.8,
  },
  accentLine: {
    height: 2.5,
    borderRadius: 2,
    marginTop: 5,
    width: 40,
  },
  sub: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    marginTop: 3,
    letterSpacing: 0.1,
  },
  rightBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  right: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
});
