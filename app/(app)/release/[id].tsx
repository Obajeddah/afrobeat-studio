import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ScreenHeader } from "@/components/ScreenHeader";
import { useColors } from "@/hooks/useColors";
import { getReleaseById } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type {
  DspStatus,
  ReleaseDsp,
  ReleaseEarningsMonth,
  ServerRelease,
} from "@/lib/types";

const DSP_STATUS_LABEL: Record<DspStatus, string> = {
  pending: "Pending",
  delivered: "Delivered",
  live: "Live",
  rejected: "Rejected",
};

export default function ReleaseDetailScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [release, setRelease] = useState<ServerRelease | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!id) return;
    try {
      const r = await getReleaseById(id);
      setRelease(r);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load release");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Release" showBack />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </View>
    );
  }

  if (error || !release) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Release" showBack />
        <View style={{ padding: 24, gap: 16 }}>
          <Text style={{ color: colors.foreground, fontFamily: "Inter_700Bold", fontSize: 16 }}>
            {error ?? "Release not found"}
          </Text>
          <Pressable onPress={() => router.back()}>
            <Text style={{ color: colors.primary, fontFamily: "Inter_600SemiBold" }}>
              Go back
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const totalNgn = release.earningsByMonth.reduce((sum, m) => sum + m.totalNgn, 0);
  const totalStreams = release.earningsByMonth.reduce((s, m) => s + m.totalStreams, 0);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title={release.title} showBack />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* Status banner */}
        <View
          style={[
            styles.banner,
            {
              backgroundColor: bannerColor(release.status, colors).bg,
              borderColor: bannerColor(release.status, colors).border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <Feather
            name={statusIcon(release.status)}
            size={18}
            color={bannerColor(release.status, colors).fg}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: "Inter_700Bold", color: bannerColor(release.status, colors).fg }}>
              {humanStatus(release.status)}
            </Text>
            {release.rejectionReason ? (
              <Text style={{ fontFamily: "Inter_500Medium", fontSize: 12, color: colors.foreground, marginTop: 4 }}>
                {release.rejectionReason}
              </Text>
            ) : (
              <Text style={{ fontFamily: "Inter_500Medium", fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>
                Release date {formatDate(release.releaseDate)} · ISRC {release.isrc}
                {release.providerName ? ` · via ${release.providerName}` : ""}
              </Text>
            )}
          </View>
        </View>

        {/* Per-DSP table */}
        <SectionTitle text="Distribution status" />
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
          {release.dsps.map((d, i) => (
            <DspRow key={d.dsp} d={d} last={i === release.dsps.length - 1} />
          ))}
        </View>

        {/* Earnings */}
        <SectionTitle
          text="Earnings"
          caption={
            totalStreams > 0
              ? `${totalStreams.toLocaleString()} streams · ₦${totalNgn.toLocaleString("en-NG", { maximumFractionDigits: 0 })} lifetime`
              : "No earnings reported yet. DSPs typically report monthly, 30–60 days in arrears."
          }
        />
        {release.earningsByMonth.length === 0 ? (
          <View
            style={[
              styles.empty,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <Feather name="bar-chart-2" size={18} color={colors.mutedForeground} />
            <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 13 }}>
              Once DSPs deliver their first DSR, your monthly stream and royalty
              breakdown will appear here.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {release.earningsByMonth
              .slice()
              .sort((a, b) => b.month.localeCompare(a.month))
              .map((m) => (
                <MonthCard key={m.month} m={m} />
              ))}
          </View>
        )}

        {/* Timeline */}
        <SectionTitle text="Activity" />
        <View style={{ gap: 8 }}>
          {release.timeline.map((entry, i) => (
            <View key={`${entry.at}-${i}`} style={styles.timelineRow}>
              <View
                style={[
                  styles.timelineDot,
                  { backgroundColor: colors.primary + "55", borderColor: colors.primary },
                ]}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: "Inter_700Bold", fontSize: 13, color: colors.foreground }}>
                  {entry.label}
                </Text>
                <Text
                  style={{
                    fontFamily: "Inter_500Medium",
                    fontSize: 11,
                    color: colors.mutedForeground,
                  }}
                >
                  {new Date(entry.at).toLocaleString()}
                  {entry.note ? ` · ${entry.note}` : ""}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function DspRow({ d, last }: { d: ReleaseDsp; last: boolean }) {
  const colors = useColors();
  const { fg, bg } = dspStatusColor(d.status, colors);
  return (
    <View
      style={[
        styles.dspRow,
        last ? null : { borderBottomColor: colors.border, borderBottomWidth: 1 },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: "Inter_700Bold", color: colors.foreground }}>
          {d.dsp}
        </Text>
        {d.liveAt ? (
          <Text style={{ fontFamily: "Inter_500Medium", fontSize: 11, color: colors.mutedForeground }}>
            Live since {formatDate(d.liveAt)}
          </Text>
        ) : d.rejectionReason ? (
          <Text style={{ fontFamily: "Inter_500Medium", fontSize: 11, color: colors.destructive }}>
            {d.rejectionReason}
          </Text>
        ) : null}
      </View>
      <View style={[styles.statusPill, { backgroundColor: bg }]}>
        <Text style={{ color: fg, fontFamily: "Inter_700Bold", fontSize: 11 }}>
          {DSP_STATUS_LABEL[d.status]}
        </Text>
      </View>
    </View>
  );
}

function MonthCard({ m }: { m: ReleaseEarningsMonth }) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.monthCard,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: colors.radius,
        },
      ]}
    >
      <View style={styles.monthHead}>
        <Text style={{ fontFamily: "Inter_700Bold", fontSize: 14, color: colors.foreground }}>
          {m.month}
        </Text>
        <Text style={{ fontFamily: "Inter_700Bold", fontSize: 14, color: colors.success }}>
          ₦{m.totalNgn.toLocaleString("en-NG", { maximumFractionDigits: 0 })}
        </Text>
      </View>
      <Text style={{ fontFamily: "Inter_500Medium", fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>
        {m.totalStreams.toLocaleString()} streams
      </Text>
      <View style={{ marginTop: 10, gap: 6 }}>
        {Object.entries(m.byDsp).map(([dsp, v]) => (
          <View key={dsp} style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontFamily: "Inter_500Medium", fontSize: 12, color: colors.foreground }}>
              {dsp}
            </Text>
            <Text style={{ fontFamily: "Inter_500Medium", fontSize: 12, color: colors.mutedForeground }}>
              {v.streams.toLocaleString()} · ₦{v.netNgn.toLocaleString("en-NG", { maximumFractionDigits: 0 })}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function SectionTitle({ text, caption }: { text: string; caption?: string }) {
  const colors = useColors();
  return (
    <View style={{ marginTop: 18, marginBottom: 8 }}>
      <Text style={{ fontFamily: "Inter_700Bold", fontSize: 18, color: colors.foreground }}>
        {text}
      </Text>
      {caption ? (
        <Text
          style={{
            fontFamily: "Inter_500Medium",
            fontSize: 12,
            color: colors.mutedForeground,
            marginTop: 2,
          }}
        >
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

function bannerColor(status: ServerRelease["status"], colors: ReturnType<typeof useColors>) {
  switch (status) {
    case "live":
      return { fg: colors.success, bg: colors.success + "15", border: colors.success + "44" };
    case "rejected":
      return { fg: colors.destructive, bg: colors.destructive + "15", border: colors.destructive + "44" };
    case "takedown":
      return { fg: colors.destructive, bg: colors.destructive + "15", border: colors.destructive + "44" };
    case "delivering":
      return { fg: colors.accent, bg: colors.accent + "15", border: colors.accent + "44" };
    case "in_qc":
      return { fg: colors.accent, bg: colors.accent + "15", border: colors.accent + "44" };
    default:
      return { fg: colors.primary, bg: colors.primary + "15", border: colors.primary + "44" };
  }
}

function statusIcon(status: ServerRelease["status"]): keyof typeof Feather.glyphMap {
  if (status === "live") return "check-circle";
  if (status === "rejected" || status === "takedown") return "alert-triangle";
  if (status === "delivering") return "upload-cloud";
  return "clock";
}

function humanStatus(status: ServerRelease["status"]): string {
  switch (status) {
    case "submitted":
      return "Submitted — waiting for QC";
    case "in_qc":
      return "In QC review";
    case "delivering":
      return "Delivering to DSPs";
    case "live":
      return "Live across all DSPs";
    case "rejected":
      return "Rejected by QC";
    case "takedown":
      return "Taken down";
  }
}

function dspStatusColor(status: DspStatus, colors: ReturnType<typeof useColors>) {
  switch (status) {
    case "live":
      return { fg: colors.success, bg: colors.success + "22" };
    case "rejected":
      return { fg: colors.destructive, bg: colors.destructive + "22" };
    case "delivered":
      return { fg: colors.accent, bg: colors.accent + "22" };
    default:
      return { fg: colors.mutedForeground, bg: colors.mutedForeground + "22" };
  }
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 8 },
  banner: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    borderWidth: 1,
    alignItems: "flex-start",
  },
  list: { borderWidth: 1, overflow: "hidden" },
  dspRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  statusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  empty: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 16,
    borderWidth: 1,
  },
  monthCard: { padding: 14, borderWidth: 1 },
  monthHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  timelineRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  timelineDot: { width: 12, height: 12, borderRadius: 6, marginTop: 4, borderWidth: 2 },
});
