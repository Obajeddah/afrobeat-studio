import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";
import { getUsage, type UsageResponse } from "@/lib/api";

import { GlassCard } from "./GlassCard";

interface Props {
  refreshKey?: number;
}

export function UsageCard({ refreshKey }: Props) {
  const colors = useColors();
  const [data, setData] = useState<UsageResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getUsage()
      .then((d) => {
        if (active) setData(d);
      })
      .catch((err: Error) => {
        if (active) setError(err.message || "Couldn't load usage");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (loading) {
    return (
      <GlassCard padding={16} style={{ alignItems: "center" }}>
        <ActivityIndicator color={colors.primary} />
      </GlassCard>
    );
  }
  if (error || !data) {
    return (
      <GlassCard padding={16}>
        <View style={styles.row}>
          <Feather
            name="alert-circle"
            size={16}
            color={colors.mutedForeground}
          />
          <Text style={[styles.headline, { color: colors.foreground }]}>
            Couldn't load usage
          </Text>
        </View>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          {error ?? "Try again in a moment."}
        </Text>
      </GlassCard>
    );
  }

  const accent =
    data.percentUsed >= 90
      ? colors.destructive ?? "#ff4d4d"
      : data.percentUsed >= 70
        ? colors.accent
        : colors.primary;
  const resetDate = new Date(data.resetsAt);
  const resetLabel = resetDate.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  return (
    <GlassCard padding={16} glow tone="default">
      <View style={styles.gap}>
        <View style={styles.row}>
          <Feather name="zap" size={16} color={accent} />
          <Text style={[styles.headline, { color: colors.foreground }]}>
            Music engine quota
          </Text>
        </View>
        <View style={styles.statRow}>
          <Text style={[styles.bigStat, { color: colors.foreground }]}>
            {data.songsRemainingApprox}
          </Text>
          <Text style={[styles.bigUnit, { color: colors.mutedForeground }]}>
            songs left
          </Text>
        </View>
        <View
          style={[
            styles.bar,
            { backgroundColor: "rgba(255,255,255,0.08)" },
          ]}
        >
          <View
            style={{
              height: "100%",
              width: `${Math.min(100, data.percentUsed)}%`,
              backgroundColor: accent,
              borderRadius: 999,
              shadowColor: accent,
              shadowOpacity: 0.7,
              shadowRadius: 6,
            }}
          />
        </View>
        <View style={styles.metaRow}>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            {data.charactersUsed.toLocaleString()} /{" "}
            {data.charactersLimit.toLocaleString()} credits used
          </Text>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            Resets {resetLabel}
          </Text>
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  headline: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  sub: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
  statRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  bigStat: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    letterSpacing: -0.5,
  },
  bigUnit: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
  bar: {
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  meta: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
  },
});
