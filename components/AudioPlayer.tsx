import { Feather } from "@expo/vector-icons";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import * as Haptics from "expo-haptics";
import React, { useEffect } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";

function formatMs(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

interface Props {
  audioUrl: string;
  accentColor?: string;
}

export function AudioPlayer({ audioUrl, accentColor }: Props) {
  const colors = useColors();
  const player = useAudioPlayer({ uri: audioUrl });
  const status = useAudioPlayerStatus(player);

  const accent = accentColor ?? colors.primary;

  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch {
        // ignore
      }
    };
  }, [player]);

  const isPlaying = status.playing;
  const duration = status.duration ? status.duration * 1000 : 0;
  const position = status.currentTime ? status.currentTime * 1000 : 0;
  const progress = duration > 0 ? Math.min(1, position / duration) : 0;
  const loading = !status.isLoaded;

  const handleToggle = () => {
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    if (isPlaying) {
      player.pause();
    } else {
      if (status.didJustFinish || progress >= 0.999) {
        try {
          player.seekTo(0);
        } catch {
          // ignore seek errors
        }
      }
      player.play();
    }
  };

  return (
    <View
      style={[
        styles.player,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: colors.radius,
        },
      ]}
    >
      {/* Waveform progress bar */}
      <View style={[styles.waveform, { backgroundColor: colors.input }]}>
        {Array.from({ length: 48 }).map((_, i) => {
          const h = 8 + Math.abs(Math.sin(i * 0.55) * 28) + (i % 4) * 1.5;
          const filled = i / 48 < progress;
          return (
            <View
              key={i}
              style={{
                width: 3,
                height: h,
                borderRadius: 2,
                backgroundColor: filled
                  ? accent
                  : colors.mutedForeground + "55",
              }}
            />
          );
        })}
      </View>

      <View style={styles.controls}>
        <View style={{ width: 32 }} />
        <Pressable
          onPress={handleToggle}
          style={[styles.playBtn, { backgroundColor: accent }]}
          disabled={loading}
        >
          <Feather
            name={loading ? "loader" : isPlaying ? "pause" : "play"}
            size={22}
            color="white"
          />
        </Pressable>
        <View style={{ width: 32, alignItems: "flex-end" }}>
          {loading ? (
            <Feather name="loader" size={14} color={colors.mutedForeground} />
          ) : null}
        </View>
      </View>

      <View style={styles.timeRow}>
        <Text style={[styles.time, { color: colors.mutedForeground }]}>
          {formatMs(position)}
        </Text>
        <Text style={[styles.time, { color: colors.mutedForeground }]}>
          {formatMs(duration)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  player: {
    alignSelf: "stretch",
    padding: 18,
    gap: 14,
    borderWidth: 1,
  },
  waveform: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 56,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
  },
  playBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  time: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
});
