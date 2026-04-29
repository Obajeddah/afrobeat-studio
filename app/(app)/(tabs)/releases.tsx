import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Platform,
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
  const { tracks, releases } = useApp();
  const [filter, setFilter] = useState<TrackStatus | "all">("all");
  const isWeb = Platform.OS === "web";

  const filtered = useMemo(
    () =>
      filter === "all"
        ? tracks
        : tracks.filter((t) => t.status === filter),
    [tracks, filter],
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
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

        {/* List */}
        {filtered.length === 0 ? (
          <EmptyState
            icon="upload-cloud"
            title="Nothing here yet"
            description="Tracks you create or import will appear here, ready to distribute worldwide."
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, gap: 18 },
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
