import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";

import { GlassCard } from "./GlassCard";

interface StatCardProps {
  label: string;
  value: string;
  icon?: keyof typeof Feather.glyphMap;
  trend?: string;
  highlight?: boolean;
  glowColor?: string;
}

export function StatCard({
  label,
  value,
  icon,
  trend,
  highlight,
  glowColor,
}: StatCardProps) {
  const colors = useColors();

  if (highlight) {
    const heroColors = [colors.gradientStart, colors.gradientMid] as const;
    const shadowColor = glowColor ?? colors.glowPink;
    return (
      <View
        style={[
          styles.cardWrap,
          {
            borderRadius: colors.radius,
            shadowColor,
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 1,
            shadowRadius: 24,
            elevation: 16,
          },
        ]}
      >
        <LinearGradient
          colors={heroColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.card, { borderRadius: colors.radius }]}
        >
          {/* Top gloss */}
          <LinearGradient
            colors={["rgba(255,255,255,0.36)", "rgba(255,255,255,0)"] as const}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: colors.radius, opacity: 0.5, pointerEvents: "none" },
            ]}
          />
          {/* Side shimmer */}
          <LinearGradient
            colors={["rgba(255,255,255,0.18)", "rgba(255,255,255,0)"] as const}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.4, y: 1 }}
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: colors.radius, opacity: 1, pointerEvents: "none" },
            ]}
          />
          <View style={styles.row}>
            <Text style={[styles.label, { color: "rgba(255,255,255,0.85)" }]}>{label}</Text>
            {icon ? <Feather name={icon} size={18} color="white" /> : null}
          </View>
          <Text style={[styles.value, { color: "white" }]}>{value}</Text>
          {trend ? (
            <Text style={[styles.trend, { color: "rgba(255,255,255,0.85)" }]}>{trend}</Text>
          ) : null}
        </LinearGradient>
      </View>
    );
  }

  return (
    <GlassCard style={styles.cardWrap} padding={16} glow={!!glowColor} glowColor={glowColor}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
        {icon ? <Feather name={icon} size={16} color={colors.mutedForeground} /> : null}
      </View>
      <Text style={[styles.value, { color: colors.foreground }]}>{value}</Text>
      {trend ? (
        <Text style={[styles.trend, { color: colors.success }]}>{trend}</Text>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    flex: 1,
  },
  card: {
    padding: 16,
    flex: 1,
    minHeight: 100,
    justifyContent: "space-between",
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  value: {
    fontFamily: "Inter_700Bold",
    fontSize: 24,
    marginTop: 12,
    letterSpacing: -0.5,
  },
  trend: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 4,
  },
});
