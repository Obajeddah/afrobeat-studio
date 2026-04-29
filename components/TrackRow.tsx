import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";
import { formatDuration, formatPlays, timeAgo } from "@/lib/format";
import type { Track } from "@/lib/types";

import { Cover } from "./Cover";

interface TrackRowProps {
  track: Track;
  showStats?: boolean;
}

export function TrackRow({ track, showStats = true }: TrackRowProps) {
  const colors = useColors();
  const router = useRouter();

  const statusColor = {
    draft: colors.mutedForeground,
    ready: colors.accent,
    distributing: colors.primary,
    live: colors.success,
  }[track.status];

  const statusLabel = {
    draft: "Draft",
    ready: "Ready",
    distributing: "In Review",
    live: "Live",
  }[track.status];

  return (
    <Pressable
      onPress={() => router.push(`/track/${track.id}`)}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? colors.cardElevated : colors.card,
          borderRadius: colors.radius,
          borderColor: colors.border,
        },
      ]}
    >
      <Cover index={track.coverIndex} size={56} />
      <View style={styles.info}>
        <View style={styles.titleRow}>
          <Text
            style={[styles.title, { color: colors.foreground }]}
            numberOfLines={1}
          >
            {track.title}
          </Text>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
        </View>
        <View style={styles.metaRow}>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            {track.genre} · {formatDuration(track.durationSec)}
          </Text>
        </View>
        {showStats ? (
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Feather name="play" size={11} color={colors.mutedForeground} />
              <Text style={[styles.statText, { color: colors.mutedForeground }]}>
                {formatPlays(track.plays)}
              </Text>
            </View>
            <Text style={[styles.statText, { color: statusColor }]}>
              {statusLabel}
            </Text>
            <Text style={[styles.statText, { color: colors.mutedForeground }]}>
              {timeAgo(track.createdAt)}
            </Text>
          </View>
        ) : null}
      </View>
      <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
    borderWidth: 1,
  },
  info: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 15,
    flexShrink: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  metaRow: {
    flexDirection: "row",
    gap: 8,
  },
  meta: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 2,
  },
  stat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  statText: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
  },
});
