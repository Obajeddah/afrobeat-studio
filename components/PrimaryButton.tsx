import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useColors } from "@/hooks/useColors";

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Feather.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "gold" | "ghost" | "outline" | "glass";
  size?: "sm" | "md" | "lg";
  style?: ViewStyle;
}

export function PrimaryButton({
  label,
  onPress,
  icon,
  loading,
  disabled,
  variant = "primary",
  size = "md",
  style,
}: PrimaryButtonProps) {
  const colors = useColors();
  const scale = useSharedValue(1);

  const heightPad = size === "lg" ? 19 : size === "sm" ? 10 : 14;
  const fontSize = size === "lg" ? 17 : size === "sm" ? 13 : 15;

  const handlePressIn = () => {
    scale.value = withSpring(0.96, { damping: 16, stiffness: 350 });
  };
  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 16, stiffness: 350 });
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    onPress();
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const gradientColors =
    variant === "gold"
      ? ([colors.goldGradientStart, colors.goldGradientEnd] as const)
      : ([colors.gradientStart, colors.gradientMid] as const);

  if (variant === "ghost") {
    return (
      <Animated.View style={animatedStyle}>
        <Pressable
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={disabled || loading}
          style={({ pressed }) => [
            {
              paddingVertical: heightPad,
              paddingHorizontal: 18,
              opacity: pressed ? 0.6 : disabled ? 0.4 : 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            },
            style,
          ]}
        >
          {icon ? <Feather name={icon} size={16} color={colors.primary} /> : null}
          <Text style={{ fontFamily: "Inter_600SemiBold", fontSize, color: colors.primary }}>
            {label}
          </Text>
        </Pressable>
      </Animated.View>
    );
  }

  if (variant === "outline") {
    return (
      <Animated.View style={animatedStyle}>
        <Pressable
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={disabled || loading}
          style={({ pressed }) => [
            {
              paddingVertical: heightPad,
              paddingHorizontal: 22,
              borderRadius: 999,
              borderWidth: 1.5,
              borderColor: colors.glassBorderStrong,
              backgroundColor: colors.glassFill,
              opacity: pressed ? 0.7 : disabled ? 0.4 : 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
            },
            style,
          ]}
        >
          {icon ? <Feather name={icon} size={16} color={colors.foreground} /> : null}
          <Text style={{ fontFamily: "Inter_600SemiBold", fontSize, color: colors.foreground }}>
            {label}
          </Text>
        </Pressable>
      </Animated.View>
    );
  }

  if (variant === "glass") {
    return (
      <Animated.View style={[animatedStyle, { borderRadius: 999 }, style]}>
        <Pressable
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={disabled || loading}
          style={{
            paddingVertical: heightPad,
            paddingHorizontal: 22,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: colors.glassBorderStrong,
            backgroundColor: colors.glassFillStrong,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            opacity: disabled ? 0.4 : 1,
          }}
        >
          {loading ? (
            <ActivityIndicator color={colors.foreground} />
          ) : (
            <>
              {icon ? <Feather name={icon} size={16} color={colors.foreground} /> : null}
              <Text style={{ fontFamily: "Inter_600SemiBold", fontSize, color: colors.foreground }}>
                {label}
              </Text>
            </>
          )}
        </Pressable>
      </Animated.View>
    );
  }

  const shadowColor = variant === "gold" ? colors.accent : colors.primary;

  return (
    <Animated.View
      style={[
        animatedStyle,
        {
          borderRadius: 999,
          overflow: "hidden",
          shadowColor,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: disabled ? 0 : 0.5,
          shadowRadius: 20,
          elevation: 14,
        },
        style,
      ]}
    >
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || loading}
        style={{ opacity: disabled ? 0.45 : 1 }}
      >
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ paddingVertical: heightPad, paddingHorizontal: 22 }}
        >
          {/* Gloss sweep */}
          <LinearGradient
            colors={["rgba(255,255,255,0.36)", "rgba(255,255,255,0)"] as const}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: "50%",
              pointerEvents: "none",
            }}
          />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}>
            {loading ? (
              <ActivityIndicator color={variant === "gold" ? colors.accentForeground : colors.primaryForeground} />
            ) : (
              <>
                {icon ? (
                  <Feather
                    name={icon}
                    size={size === "lg" ? 18 : 16}
                    color={variant === "gold" ? colors.accentForeground : colors.primaryForeground}
                  />
                ) : null}
                <Text
                  style={{
                    fontFamily: "Inter_700Bold",
                    fontSize,
                    color: variant === "gold" ? colors.accentForeground : colors.primaryForeground,
                    letterSpacing: 0.2,
                  }}
                >
                  {label}
                </Text>
              </>
            )}
          </View>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

export const styles = StyleSheet.create({});
