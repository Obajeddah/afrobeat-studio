import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Cover } from "@/components/Cover";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { formatDuration, formatNgn, formatPlays, timeAgo } from "@/lib/format";

export default function TrackDetailScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tracks, releases, deleteTrack } = useApp();

  const track = tracks.find((t) => t.id === id);
  if (!track) {
    return (
      <View
        style={[
          styles.empty,
          { backgroundColor: colors.background, paddingTop: insets.top + 80 },
        ]}
      >
        <Feather name="music" size={32} color={colors.mutedForeground} />
        <Text style={{ color: colors.foreground, fontFamily: "Inter_600SemiBold" }}>
          Track not found
        </Text>
      </View>
    );
  }

  const release = releases.find((r) => r.trackId === track.id);

  const statusInfo = {
    draft: { label: "Draft", color: colors.mutedForeground, icon: "edit-2" as const },
    ready: { label: "Ready to release", color: colors.accent, icon: "check-circle" as const },
    distributing: { label: "In platform review", color: colors.primary, icon: "clock" as const },
    live: { label: "Live worldwide", color: colors.success, icon: "globe" as const },
  }[track.status];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Track" showBack />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Cover */}
        <View style={{ alignItems: "center", gap: 16 }}>
          <Cover index={track.coverIndex} size={260} radius={22} glow />
          <View style={{ alignItems: "center", gap: 6 }}>
            <Text style={[styles.title, { color: colors.foreground }]}>
              {track.title}
            </Text>
            <Text style={[styles.artist, { color: colors.mutedForeground }]}>
              {track.artistName}
            </Text>
            <View
              style={[
                styles.statusChip,
                { backgroundColor: statusInfo.color + "22" },
              ]}
            >
              <Feather
                name={statusInfo.icon}
                size={12}
                color={statusInfo.color}
              />
              <Text style={[styles.statusText, { color: statusInfo.color }]}>
                {statusInfo.label}
              </Text>
            </View>
          </View>
        </View>

        {/* Player */}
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
          <View style={[styles.waveform, { backgroundColor: colors.input }]}>
            {Array.from({ length: 50 }).map((_, i) => {
              const h = 6 + Math.abs(Math.sin(i * 0.5) * 22) + (i % 4) * 2;
              return (
                <View
                  key={i}
                  style={{
                    width: 3,
                    height: h,
                    borderRadius: 2,
                    backgroundColor:
                      i < 18 ? colors.primary : colors.mutedForeground + "55",
                  }}
                />
              );
            })}
          </View>
          <View style={styles.playerCtrl}>
            <Feather name="shuffle" size={20} color={colors.mutedForeground} />
            <Feather name="skip-back" size={22} color={colors.foreground} />
            <View style={[styles.playBtn, { backgroundColor: colors.primary }]}>
              <Feather name="play" size={22} color="white" />
            </View>
            <Feather name="skip-forward" size={22} color={colors.foreground} />
            <Feather name="repeat" size={20} color={colors.mutedForeground} />
          </View>
          <View style={styles.timeRow}>
            <Text style={[styles.timeText, { color: colors.mutedForeground }]}>
              0:00
            </Text>
            <Text style={[styles.timeText, { color: colors.mutedForeground }]}>
              {formatDuration(track.durationSec)}
            </Text>
          </View>
        </View>

        {/* Performance card */}
        {track.status === "live" ? (
          <LinearGradient
            colors={[colors.gradientStart, colors.gradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.perfCard, { borderRadius: colors.radius }]}
          >
            <View style={styles.perfRow}>
              <View style={styles.perfStat}>
                <Text style={styles.perfLabel}>Streams</Text>
                <Text style={styles.perfValue}>{formatPlays(track.plays)}</Text>
              </View>
              <View style={styles.perfDivider} />
              <View style={styles.perfStat}>
                <Text style={styles.perfLabel}>Earned</Text>
                <Text style={styles.perfValue}>{formatNgn(track.earningsNgn)}</Text>
              </View>
              <View style={styles.perfDivider} />
              <View style={styles.perfStat}>
                <Text style={styles.perfLabel}>Released</Text>
                <Text style={styles.perfValue}>{timeAgo(track.createdAt)}</Text>
              </View>
            </View>
          </LinearGradient>
        ) : null}

        {/* Details list */}
        <View
          style={[
            styles.list,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <DetailRow icon="music" label="Genre" value={track.genre} />
          <Divider />
          <DetailRow icon="heart" label="Mood" value={track.mood} />
          <Divider />
          <DetailRow icon="activity" label="BPM" value={track.bpm.toString()} />
          <Divider />
          <DetailRow
            icon="clock"
            label="Duration"
            value={formatDuration(track.durationSec)}
          />
          {release ? (
            <>
              <Divider />
              <DetailRow
                icon="hash"
                label="ISRC"
                value={release.isrc}
                mono
              />
              <Divider />
              <DetailRow
                icon="globe"
                label="Platforms"
                value={`${release.platforms.length} active`}
              />
            </>
          ) : null}
        </View>

        {/* Hook quote */}
        {track.lyricsHook ? (
          <View
            style={[
              styles.quote,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <Feather name="message-square" size={16} color={colors.accent} />
            <Text style={[styles.quoteText, { color: colors.foreground }]}>
              "{track.lyricsHook}"
            </Text>
          </View>
        ) : null}

        {/* Full AI lyrics */}
        {track.lyrics ? (
          <View
            style={[
              styles.lyricsCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <View style={styles.sectionHead}>
              <Feather name="edit-3" size={16} color={colors.primary} />
              <Text style={[styles.sectionHeadText, { color: colors.foreground }]}>
                Lyrics
              </Text>
            </View>
            <LyricBlock label="Verse 1" text={track.lyrics.verse1} />
            <LyricBlock label="Chorus" text={track.lyrics.chorus} highlight />
            <LyricBlock label="Verse 2" text={track.lyrics.verse2} />
            <LyricBlock label="Bridge" text={track.lyrics.bridge} />
          </View>
        ) : null}

        {/* Producer notes */}
        {track.arrangement ? (
          <View
            style={[
              styles.lyricsCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <View style={styles.sectionHead}>
              <Feather name="sliders" size={16} color={colors.accent} />
              <Text style={[styles.sectionHeadText, { color: colors.foreground }]}>
                Producer's notes
              </Text>
            </View>
            <Text style={[styles.notesText, { color: colors.foreground }]}>
              {track.arrangement}
            </Text>
            {track.instrumentation && track.instrumentation.length > 0 ? (
              <View style={styles.instrumentRow}>
                {track.instrumentation.map((inst) => (
                  <View
                    key={inst}
                    style={[styles.instrumentChip, { borderColor: colors.border }]}
                  >
                    <Feather name="music" size={10} color={colors.accent} />
                    <Text style={[styles.instrumentText, { color: colors.foreground }]}>
                      {inst}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Marketing blurb */}
        {track.marketingBlurb ? (
          <View
            style={[
              styles.lyricsCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <View style={styles.sectionHead}>
              <Feather name="volume-2" size={16} color={colors.success} />
              <Text style={[styles.sectionHeadText, { color: colors.foreground }]}>
                Release blurb
              </Text>
            </View>
            <Text
              style={[styles.notesText, { color: colors.mutedForeground, fontStyle: "italic" }]}
            >
              {track.marketingBlurb}
            </Text>
          </View>
        ) : null}

        {/* Action */}
        {track.status === "ready" ? (
          <PrimaryButton
            label="Distribute Worldwide"
            icon="upload-cloud"
            variant="gold"
            size="lg"
            onPress={() => router.push(`/distribute/${track.id}`)}
          />
        ) : null}

        {track.status === "distributing" ? (
          <View
            style={[
              styles.reviewCard,
              {
                backgroundColor: colors.primary + "15",
                borderRadius: colors.radius,
                borderColor: colors.primary + "44",
              },
            ]}
          >
            <Feather name="clock" size={18} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.reviewTitle, { color: colors.foreground }]}>
                Distribution in progress
              </Text>
              <Text style={[styles.reviewSub, { color: colors.mutedForeground }]}>
                Spotify and Apple Music typically approve within 48 hours. You'll get
                a notification the moment it goes live.
              </Text>
            </View>
          </View>
        ) : null}

        <Pressable
          onPress={() => {
            deleteTrack(track.id);
            router.back();
          }}
          style={styles.deleteRow}
        >
          <Feather name="trash-2" size={14} color={colors.destructive} />
          <Text style={{ color: colors.destructive, fontFamily: "Inter_600SemiBold", fontSize: 13 }}>
            Delete track
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function LyricBlock({
  label,
  text,
  highlight,
}: {
  label: string;
  text: string;
  highlight?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text
        style={{
          fontFamily: "Inter_700Bold",
          fontSize: 11,
          letterSpacing: 1,
          textTransform: "uppercase",
          color: highlight ? colors.primary : colors.mutedForeground,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          fontSize: 14,
          lineHeight: 22,
          color: colors.foreground,
          fontFamily: highlight ? "Inter_700Bold" : "Inter_500Medium",
        }}
      >
        {text}
      </Text>
    </View>
  );
}

function DetailRow({
  icon,
  label,
  value,
  mono,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string;
  mono?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={styles.detailRow}>
      <View style={[styles.detailIcon, { backgroundColor: colors.primary + "22" }]}>
        <Feather name={icon} size={14} color={colors.primary} />
      </View>
      <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>
        {label}
      </Text>
      <Text
        style={[
          styles.detailValue,
          {
            color: colors.foreground,
            fontFamily: mono ? "Inter_500Medium" : "Inter_600SemiBold",
            letterSpacing: mono ? 0.3 : 0,
          },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function Divider() {
  const colors = useColors();
  return (
    <View style={{ height: 1, backgroundColor: colors.border, marginLeft: 50 }} />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  empty: { flex: 1, alignItems: "center", gap: 12 },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 20 },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    letterSpacing: -0.5,
    textAlign: "center",
  },
  artist: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginTop: 4,
  },
  statusText: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    letterSpacing: 0.4,
  },
  player: {
    padding: 18,
    gap: 14,
    borderWidth: 1,
  },
  waveform: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 60,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  playerCtrl: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 22,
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
  timeText: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
  perfCard: {
    padding: 18,
  },
  perfRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  perfStat: { flex: 1, alignItems: "center" },
  perfLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: "rgba(255,255,255,0.85)",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  perfValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: "white",
    marginTop: 4,
  },
  perfDivider: {
    width: 1,
    height: 28,
    backgroundColor: "rgba(255,255,255,0.25)",
  },
  list: {
    borderWidth: 1,
    overflow: "hidden",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  detailIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  detailLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    flex: 1,
  },
  detailValue: {
    fontSize: 13,
  },
  quote: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    borderWidth: 1,
  },
  quoteText: {
    flex: 1,
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    fontStyle: "italic",
    lineHeight: 21,
  },
  reviewCard: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderWidth: 1,
    alignItems: "flex-start",
  },
  reviewTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  reviewSub: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
  deleteRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },
  lyricsCard: {
    padding: 18,
    borderWidth: 1,
    gap: 16,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionHeadText: {
    fontFamily: "Inter_700Bold",
    fontSize: 15,
  },
  notesText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 21,
  },
  instrumentRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  instrumentChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  instrumentText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
  },
});
