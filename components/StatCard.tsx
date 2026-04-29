import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";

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
    return (
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientMid]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.card, { borderRadius: colors.radius }]}
      >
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
    );
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderRadius: colors.radius,
          borderWidth: 1,
          borderColor: colors.border,
        },
      ]}
    >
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
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    flex: 1,
    minHeight: 100,
    justifyContent: "space-between",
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
