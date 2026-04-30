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
}

export function StatCard({
  label,
  value,
  icon,
  trend,
  highlight,
}: StatCardProps) {
  const colors = useColors();

  if (highlight) {
    const heroColors = [colors.gradientStart, colors.gradientMid] as const;
    return (
      <View style={[styles.cardWrap]}>
        <LinearGradient
          colors={heroColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.card, { borderRadius: colors.radius }]}
        >
          {/* Inner gloss highlight to keep parity with glass surfaces. */}
          <LinearGradient
            colors={["rgba(255,255,255,0.32)", "rgba(255,255,255,0)"] as const}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              StyleSheet.absoluteFill,
              {
                borderRadius: colors.radius,
                opacity: 0.5,
                pointerEvents: "none",
              },
            ]}
          />
          <View style={styles.row}>
            <Text style={[styles.label, { color: "rgba(255,255,255,0.85)" }]}>
              {label}
            </Text>
            {icon ? <Feather name={icon} size={18} color="white" /> : null}
          </View>
          <Text style={[styles.value, { color: "white" }]}>{value}</Text>
          {trend ? (
            <Text style={[styles.trend, { color: "rgba(255,255,255,0.85)" }]}>
              {trend}
            </Text>
          ) : null}
        </LinearGradient>
      </View>
    );
  }

  return (
    <GlassCard style={styles.cardWrap} padding={16}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.mutedForeground }]}>
          {label}
        </Text>
        {icon ? (
          <Feather name={icon} size={16} color={colors.mutedForeground} />
        ) : null}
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
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  value: {
    fontFamily: "Inter_700Bold",
    fontSize: 24,
    marginTop: 12,
  },
  trend: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 4,
  },
});
