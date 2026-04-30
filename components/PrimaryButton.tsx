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

import { useColors } from "@/hooks/useColors";

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Feather.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "gold" | "ghost" | "outline";
  size?: "md" | "lg";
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

  const heightPad = size === "lg" ? 18 : 14;
  const fontSize = size === "lg" ? 16 : 15;

  const handlePress = () => {
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    onPress();
  };

  // LinearGradient requires a readonly tuple of at least 2 ColorValues, not
  // a plain string[]. Build each branch as a `const`-asserted tuple so the
  // ternary's inferred type satisfies the prop signature.
  const gradientColors =
    variant === "gold"
      ? ([colors.goldGradientStart, colors.goldGradientEnd] as const)
      : ([colors.gradientStart, colors.gradientMid] as const);

  if (variant === "ghost") {
    return (
      <Pressable
        onPress={handlePress}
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
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize,
            color: colors.primary,
          }}
        >
          {label}
        </Text>
      </Pressable>
    );
  }

  if (variant === "outline") {
    return (
      <Pressable
        onPress={handlePress}
        disabled={disabled || loading}
        style={({ pressed }) => [
          {
            paddingVertical: heightPad,
            paddingHorizontal: 22,
            borderRadius: 999,
            borderWidth: 1.5,
            borderColor: colors.border,
            backgroundColor: "transparent",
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
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize,
            color: colors.foreground,
          }}
        >
          {label}
        </Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          borderRadius: 999,
          overflow: "hidden",
          opacity: pressed ? 0.85 : disabled ? 0.5 : 1,
          shadowColor: variant === "gold" ? colors.accent : colors.primary,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.4,
          shadowRadius: 14,
        },
        style,
      ]}
    >
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingVertical: heightPad,
          paddingHorizontal: 22,
        }}
      >
        {/* Inner gloss highlight: top-edge sheen for the "lit glass" feel. */}
        <LinearGradient
          colors={["rgba(255,255,255,0.32)", "rgba(255,255,255,0)"] as const}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            pointerEvents: "none",
          }}
        />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
          }}
        >
          {loading ? (
            <ActivityIndicator
              color={
                variant === "gold"
                  ? colors.accentForeground
                  : colors.primaryForeground
              }
            />
          ) : (
            <>
              {icon ? (
                <Feather
                  name={icon}
                  size={16}
                  color={
                    variant === "gold"
                      ? colors.accentForeground
                      : colors.primaryForeground
                  }
                />
              ) : null}
              <Text
                style={{
                  fontFamily: "Inter_700Bold",
                  fontSize,
                  color:
                    variant === "gold"
                      ? colors.accentForeground
                      : colors.primaryForeground,
                  letterSpacing: 0.3,
                }}
              >
                {label}
              </Text>
            </>
          )}
        </View>
      </LinearGradient>
    </Pressable>
  );
}

export const styles = StyleSheet.create({});
