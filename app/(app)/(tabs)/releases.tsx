import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/components/EmptyState";
import { Pill } from "@/components/Pill";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { TrackRow } from "@/components/TrackRow";
import { UploadTrackModal } from "@/components/UploadTrackModal";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import type { TrackStatus } from "@/lib/types";

const FILTERS: { label: string; value: TrackStatus | "all" }[] = [
  { label: "All", value: "all" },
  { label: "Live", value: "live" },
  { label: "In Review", value: "distributing" },
  { label: "Ready", value: "ready" },
  { label: "Drafts", value: "draft" },
];

export default function ReleasesScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tracks, releases, subscription } = useApp();
  const [filter, setFilter] = useState<TrackStatus | "all">("all");
  const [uploadVisible, setUploadVisible] = useState(false);
  const isWeb = Platform.OS === "web";

  const isMogul = subscription.tier === "Mogul";

  const filtered = useMemo(
    () =>
      filter === "all"
        ? tracks
        : tracks.filter((t) => t.status === filter),
    [tracks, filter],
  );

  function handleUploadPress() {
    if (isMogul) {
      setUploadVisible(true);
    } else {
      router.push("/subscription");
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: "transparent" }]}>
      <ScreenHeader
        title="Releases"
        subtitle="Distribute to Spotify, Apple Music, Boomplay, Audiomack & more"
        rightLabel="Catalog"
        onRightPress={() => {}}
      />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: (isWeb ? 100 : 30) + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Upload a track row */}
        <Pressable
          style={[
            styles.uploadBtn,
            {
              backgroundColor: isMogul
                ? colors.glassFill
                : colors.glassFill + "80",
              borderColor: isMogul
                ? colors.primary + "60"
                : colors.border,
              borderRadius: colors.radius,
              opacity: isMogul ? 1 : 0.85,
            },
          ]}
          onPress={handleUploadPress}
        >
          <View
            style={[
              styles.uploadBtnIcon,
              {
                backgroundColor: isMogul
                  ? colors.primary + "22"
                  : colors.glassFill,
              },
            ]}
          >
            <Feather
              name={isMogul ? "upload-cloud" : "lock"}
              size={18}
              color={isMogul ? colors.primary : colors.mutedForeground}
            />
          </View>

          <View style={{ flex: 1 }}>
            <View style={styles.uploadBtnTitleRow}>
              <Text
                style={[
                  styles.uploadBtnTitle,
                  { color: isMogul ? colors.foreground : colors.mutedForeground },
                ]}
              >
                Upload a track
              </Text>
              {!isMogul && (
                <View
                  style={[
                    styles.mogulBadge,
                    { backgroundColor: colors.primary + "22", borderColor: colors.primary + "50" },
                  ]}
                >
                  <Text style={[styles.mogulBadgeText, { color: colors.primary }]}>
                    Mogul
                  </Text>
                </View>
              )}
            </View>
            <Text
              style={[styles.uploadBtnSub, { color: colors.mutedForeground }]}
            >
              {isMogul
                ? "MP3, WAV, FLAC, OGG or AAC"
                : "Upgrade to Mogul to upload your own files"}
            </Text>
          </View>

          <Feather
            name={isMogul ? "chevron-right" : "chevron-right"}
            size={16}
            color={colors.mutedForeground}
          />
        </Pressable>

        {/* Distribution highlight */}
        <View
          style={[
            styles.banner,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <View style={styles.bannerHead}>
            <View
              style={[
                styles.bannerIcon,
                { backgroundColor: colors.primary + "22" },
              ]}
            >
              <Feather name="globe" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.bannerTitle, { color: colors.foreground }]}>
                Releases live on {releases.length + 1} platform
                {releases.length !== 0 ? "s" : ""}
              </Text>
              <Text
                style={[
                  styles.bannerCaption,
                  { color: colors.mutedForeground },
                ]}
              >
                Average review time: 2 days · Royalties paid weekly via Flutterwave
              </Text>
            </View>
          </View>
          <View style={styles.platformDots}>
            {[
              "#1DB954",
              "#FA243C",
              "#FFA200",
              "#FF6600",
              "#FF0000",
              "#A238FF",
            ].map((c, i) => (
              <View
                key={c}
                style={[
                  styles.platformDot,
                  {
                    backgroundColor: c,
                    marginLeft: i === 0 ? 0 : -8,
                    borderColor: colors.card,
                  },
                ]}
              />
            ))}
            <Text
              style={[styles.platformMore, { color: colors.mutedForeground }]}
            >
              +2 more
            </Text>
          </View>
        </View>

        {/* Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((f) => (
            <Pill
              key={f.value}
              label={f.label}
              selected={filter === f.value}
              onPress={() => setFilter(f.value)}
            />
          ))}
        </ScrollView>

        {/* Track list */}
        {filtered.length === 0 ? (
          <EmptyState
            icon="music"
            title="Nothing here yet"
            description="Create a track in the Studio to get started."
            action={
              <PrimaryButton
                label="Open Studio"
                icon="zap"
                onPress={() => router.push("/create")}
              />
            }
          />
        ) : (
          <View style={{ gap: 10 }}>
            {filtered.map((t) => (
              <TrackRow key={t.id} track={t} />
            ))}
          </View>
        )}
      </ScrollView>

      {isMogul && (
        <UploadTrackModal
          visible={uploadVisible}
          onClose={() => setUploadVisible(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, gap: 18 },

  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
  },
  uploadBtnIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadBtnTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  uploadBtnTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
  },
  mogulBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  mogulBadgeText: {
    fontFamily: "Inter_700Bold",
    fontSize: 10,
    letterSpacing: 0.4,
  },
  uploadBtnSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    marginTop: 2,
  },

  banner: {
    padding: 16,
    borderWidth: 1,
    gap: 14,
  },
  bannerHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  bannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  bannerTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  bannerCaption: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  platformDots: {
    flexDirection: "row",
    alignItems: "center",
  },
  platformDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
  },
  platformMore: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    marginLeft: 8,
  },
  filterRow: {
    gap: 8,
    paddingRight: 12,
  },
});
