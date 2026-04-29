import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, View, ViewStyle } from "react-native";

import { useColors } from "@/hooks/useColors";

const COVERS = [
  require("../assets/images/cover-1.png"),
  require("../assets/images/cover-2.png"),
  require("../assets/images/cover-3.png"),
];

interface CoverProps {
  index: number;
  size?: number;
  radius?: number;
  style?: ViewStyle;
  glow?: boolean;
}

export function Cover({
  index,
  size = 64,
  radius,
  style,
  glow = false,
}: CoverProps) {
  const colors = useColors();
  const r = radius ?? Math.min(colors.radius, size / 4);
  const safeIndex = ((index % COVERS.length) + COVERS.length) % COVERS.length;

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: r,
          overflow: "hidden",
        },
        glow && {
          shadowColor: colors.primary,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.45,
          shadowRadius: 18,
        },
        style,
      ]}
    >
      <Image
        source={COVERS[safeIndex]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      <LinearGradient
        colors={["transparent", "rgba(10,0,20,0.35)"]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

export function CoverCount() {
  return COVERS.length;
}
