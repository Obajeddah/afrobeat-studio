import * as Clipboard from "expo-clipboard";
import { Feather } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PrimaryButton } from "@/components/PrimaryButton";
import { useApp, useTierLimits } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import {
  getPrDashboard,
  runPrAnalysis,
  renderVisualizer,
  launchAdBoost,
  PrDashboardResponse,
  PrCampaignItem,
} from "@/lib/api";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function creditCost(spendUsd: number): number {
  return Math.ceil(spendUsd * 10 * 1.15);
}

const AD_PLATFORMS = [
  { key: "tiktok" as const, label: "TikTok Ads", icon: "music" as const },
  { key: "google" as const, label: "YouTube Shorts", icon: "youtube" as const },
];

// ---------------------------------------------------------------------------
// Schedule Modal — 7-day content plan with per-item copy buttons
// ---------------------------------------------------------------------------
type ScheduleDay = {
  day: number;
  tweet: string;
  reelIdea: string;
  tiktokScript: string;
};

function ScheduleModal({
  visible,
  schedule,
  vibeProfile,
  onClose,
  colors,
  insets,
}: {
  visible: boolean;
  schedule: ScheduleDay[];
  vibeProfile: string;
  onClose: () => void;
  colors: ReturnType<typeof useColors>;
  insets: { top: number; bottom: number };
}) {
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (text: string, key: string) => {
    await Clipboard.setStringAsync(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1800);
  };

  const shareAll = async (day: ScheduleDay) => {
    const msg = [
      `Day ${day.day} Content Plan`,
      `\n🐦 Tweet:\n${day.tweet}`,
      `\n🎬 Reel Idea:\n${day.reelIdea}`,
      `\n🎵 TikTok Script:\n${day.tiktokScript}`,
    ].join("\n");
    await Share.share({ message: msg });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View
        style={[
          schedStyles.root,
          { backgroundColor: colors.background, paddingTop: insets.top + 8 },
        ]}
      >
        {/* Header */}
        <View
          style={[schedStyles.header, { borderBottomColor: colors.border }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[schedStyles.title, { color: colors.foreground }]}>
              7-Day Content Plan
            </Text>
            <Text
              style={[schedStyles.vibe, { color: colors.mutedForeground }]}
              numberOfLines={1}
            >
              {vibeProfile}
            </Text>
          </View>
          <Pressable onPress={onClose} style={schedStyles.closeBtn} hitSlop={8}>
            <Feather name="x" size={20} color={colors.foreground} />
          </Pressable>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            padding: 16,
            paddingBottom: insets.bottom + 32,
          }}
        >
          {schedule.map((day) => (
            <View
              key={day.day}
              style={[
                schedStyles.dayCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              {/* Day badge + share */}
              <View style={schedStyles.dayHeader}>
                <View
                  style={[
                    schedStyles.dayBadge,
                    { backgroundColor: colors.primary + "22" },
                  ]}
                >
                  <Text
                    style={[schedStyles.dayNum, { color: colors.primary }]}
                  >
                    Day {day.day}
                  </Text>
                </View>
                <Pressable
                  onPress={() => shareAll(day)}
                  style={schedStyles.shareBtn}
                  hitSlop={8}
                >
                  <Feather
                    name="share-2"
                    size={14}
                    color={colors.mutedForeground}
                  />
                  <Text
                    style={[
                      schedStyles.shareTxt,
                      { color: colors.mutedForeground },
                    ]}
                  >
                    Share all
                  </Text>
                </Pressable>
              </View>

              {/* Tweet */}
              <ContentBlock
                icon="twitter"
                label="Tweet"
                content={day.tweet}
                copyKey={`tweet-${day.day}`}
                copied={copied}
                onCopy={copy}
                accentColor="#1d9bf0"
                colors={colors}
              />

              {/* Reel */}
              <ContentBlock
                icon="film"
                label="Reel Idea"
                content={day.reelIdea}
                copyKey={`reel-${day.day}`}
                copied={copied}
                onCopy={copy}
                accentColor="#e1306c"
                colors={colors}
              />

              {/* TikTok */}
              <ContentBlock
                icon="music"
                label="TikTok Script"
                content={day.tiktokScript}
                copyKey={`tiktok-${day.day}`}
                copied={copied}
                onCopy={copy}
                accentColor="#69c9d0"
                colors={colors}
              />
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

function ContentBlock({
  icon,
  label,
  content,
  copyKey,
  copied,
  onCopy,
  accentColor,
  colors,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  content: string;
  copyKey: string;
  copied: string | null;
  onCopy: (text: string, key: string) => void;
  accentColor: string;
  colors: ReturnType<typeof useColors>;
}) {
  const isCopied = copied === copyKey;
  return (
    <View
      style={[schedStyles.block, { borderTopColor: colors.border }]}
    >
      <View style={schedStyles.blockHeader}>
        <View style={schedStyles.blockLabel}>
          <Feather name={icon} size={13} color={accentColor} />
          <Text style={[schedStyles.blockLabelText, { color: accentColor }]}>
            {label}
          </Text>
        </View>
        <Pressable
          onPress={() => onCopy(content, copyKey)}
          style={[
            schedStyles.copyBtn,
            {
              backgroundColor: isCopied
                ? colors.success + "22"
                : colors.background,
              borderColor: isCopied ? colors.success : colors.border,
            },
          ]}
          hitSlop={6}
        >
          <Feather
            name={isCopied ? "check" : "copy"}
            size={12}
            color={isCopied ? colors.success : colors.mutedForeground}
          />
          <Text
            style={[
              schedStyles.copyTxt,
              { color: isCopied ? colors.success : colors.mutedForeground },
            ]}
          >
            {isCopied ? "Copied!" : "Copy"}
          </Text>
        </Pressable>
      </View>
      <Text style={[schedStyles.blockContent, { color: colors.foreground }]}>
        {content}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------
function StatCard({
  label,
  value,
  icon,
  colors,
  accent,
}: {
  label: string;
  value: string;
  icon: keyof typeof Feather.glyphMap;
  colors: ReturnType<typeof useColors>;
  accent?: string;
}) {
  return (
    <View
      style={[
        styles.statCard,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View
        style={[
          styles.statIcon,
          { backgroundColor: (accent ?? colors.primary) + "22" },
        ]}
      >
        <Feather name={icon} size={18} color={accent ?? colors.primary} />
      </View>
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

function CampaignRow({
  item,
  colors,
  onViewSchedule,
}: {
  item: PrCampaignItem;
  colors: ReturnType<typeof useColors>;
  onViewSchedule?: () => void;
}) {
  const statusColor =
    item.status === "done"
      ? colors.success
      : item.status === "refunded"
        ? "#f59e0b"
        : item.status === "failed"
          ? colors.destructive
          : colors.mutedForeground;

  const stepLabel =
    item.step === "analysis"
      ? "PR Brain"
      : item.step === "visualizer"
        ? "Visualizer"
        : "Ad Boost";

  const hasSchedule =
    item.step === "analysis" &&
    item.status === "done" &&
    (item.sonicDna?.contentSchedule?.length ?? 0) > 0;

  return (
    <View
      style={[
        styles.campaignRow,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View style={styles.campaignLeft}>
        <Text style={[styles.campaignStep, { color: colors.foreground }]}>
          {stepLabel}
        </Text>
        {item.sonicDna?.vibeProfile ? (
          <Text
            style={[styles.campaignMeta, { color: colors.mutedForeground }]}
            numberOfLines={1}
          >
            {item.sonicDna.vibeProfile}
          </Text>
        ) : item.adPlatform ? (
          <Text
            style={[styles.campaignMeta, { color: colors.mutedForeground }]}
          >
            {item.adPlatform === "tiktok" ? "TikTok" : "YouTube Shorts"} ·{" "}
            {item.adSpendUsd != null ? `$${item.adSpendUsd.toFixed(0)}` : ""}
          </Text>
        ) : null}
        {item.errorMessage && item.status === "refunded" ? (
          <Text
            style={[styles.campaignError, { color: "#f59e0b" }]}
            numberOfLines={1}
          >
            Refunded — {item.errorMessage.slice(0, 60)}
          </Text>
        ) : null}
        {hasSchedule && onViewSchedule ? (
          <Pressable
            onPress={onViewSchedule}
            style={[
              styles.viewScheduleBtn,
              { backgroundColor: colors.primary + "18", borderColor: colors.primary + "44" },
            ]}
            hitSlop={4}
          >
            <Feather name="calendar" size={12} color={colors.primary} />
            <Text style={[styles.viewScheduleTxt, { color: colors.primary }]}>
              View 7-day schedule
            </Text>
            <Feather name="chevron-right" size={12} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.campaignRight}>
        <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
        <Text style={[styles.statusText, { color: statusColor }]}>
          {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
        </Text>
        <Text
          style={[styles.campaignCredits, { color: colors.mutedForeground }]}
        >
          {item.creditsDeducted} cr
        </Text>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------
export default function MogulScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tracks, profile } = useApp();
  const tier = useTierLimits();

  const isMogul = tier.tier === "Mogul";

  const [dashboard, setDashboard] = useState<PrDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Panel state
  const [activePanel, setActivePanel] = useState<
    "none" | "analyze" | "visualizer" | "adboost"
  >("none");

  // Analyze form
  const [selectedTrackId, setSelectedTrackId] = useState<string>("");
  const [analyzing, setAnalyzing] = useState(false);

  // Visualizer form
  const [hookText, setHookText] = useState("");
  const [rendering, setRendering] = useState(false);

  // Ad Boost form
  const [adPlatform, setAdPlatform] = useState<"tiktok" | "google">("tiktok");
  const [spendUsd, setSpendUsd] = useState("10");
  const [boosting, setBoosting] = useState(false);

  // Schedule modal
  const [scheduleItem, setScheduleItem] = useState<PrCampaignItem | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const data = await getPrDashboard();
      setDashboard(data);
    } catch {
      /* ignore on pull-to-refresh */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isMogul) load();
    else setLoading(false);
  }, [isMogul, load]);

  // ---- Handlers ----

  const handleAnalyze = async () => {
    const track = tracks.find((t) => t.id === selectedTrackId) ?? tracks[0];
    if (!track) {
      Alert.alert("No tracks", "Generate a track first in the Studio.");
      return;
    }
    setAnalyzing(true);
    try {
      const result = await runPrAnalysis({
        trackId: track.id,
        genre: track.genre,
        mood: track.mood,
        bpm: track.bpm,
      });
      Alert.alert(
        "Sonic DNA complete!",
        `Vibe: ${result.sonicDna?.vibeProfile ?? "Unknown"}\n\n${result.creditsDeducted} usage credits deducted.`,
      );
      await load();
      setActivePanel("none");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed";
      const wasRefunded = msg.toLowerCase().includes("refund");
      Alert.alert(
        wasRefunded ? "Analysis failed — credits refunded" : "Analysis failed",
        msg,
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleVisualizer = async () => {
    const track = tracks.find((t) => t.id === selectedTrackId) ?? tracks[0];
    if (!track) {
      Alert.alert("No tracks", "Generate a track first in the Studio.");
      return;
    }
    const dna = dashboard?.campaigns.find(
      (c) => c.step === "analysis" && c.status === "done" && c.trackId === track.id,
    );
    setRendering(true);
    try {
      const result = await renderVisualizer({
        trackId: track.id,
        bpm: track.bpm,
        vibeProfile: dna?.sonicDna?.vibeProfile ?? "Afrobeats Energy",
        hookText: hookText.trim() || undefined,
        captionsEnabled: true,
      });
      Alert.alert(
        "Visualizer ready!",
        `Your 15-second clip has been rendered.\n\n${result.creditsDeducted} ad credits deducted.`,
      );
      await load();
      setActivePanel("none");
      setHookText("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Render failed";
      const wasRefunded = msg.toLowerCase().includes("refund");
      Alert.alert(
        wasRefunded ? "Render failed — credits refunded" : "Render failed",
        msg,
      );
    } finally {
      setRendering(false);
    }
  };

  const handleAdBoost = async () => {
    const track = tracks.find((t) => t.id === selectedTrackId) ?? tracks[0];
    if (!track) {
      Alert.alert("No tracks", "Generate a track first in the Studio.");
      return;
    }
    const spend = parseFloat(spendUsd);
    if (isNaN(spend) || spend <= 0) {
      Alert.alert("Invalid spend", "Enter a valid USD spend amount.");
      return;
    }
    const cost = creditCost(spend);
    Alert.alert(
      "Confirm Ad Boost",
      `Platform: ${adPlatform === "tiktok" ? "TikTok" : "YouTube Shorts"}\nSpend: $${spend.toFixed(2)}\nCost: ${cost} ad credits\n\nIf flagged after retries, credits are auto-refunded.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Launch",
          onPress: async () => {
            setBoosting(true);
            try {
              const result = await launchAdBoost({
                trackId: track.id,
                platform: adPlatform,
                spendUsd: spend,
              });
              Alert.alert(
                "Ad Live!",
                `${result.message}\n\nEstimated reach: ${fmt(result.estimatedReach)} people.\n${result.creditsDeducted} ad credits deducted.`,
              );
              await load();
              setActivePanel("none");
            } catch (err) {
              const msg = err instanceof Error ? err.message : "Boost failed";
              const r = (err as Error & { refunded?: number }).refunded;
              Alert.alert(
                "Ad Flagged — Credits Refunded",
                `${msg}${r ? `\n\n${r} credits returned to your account.` : ""}`,
              );
            } finally {
              setBoosting(false);
            }
          },
        },
      ],
    );
  };

  // ---- Gate ----
  if (!isMogul) {
    return (
      <View
        style={[
          styles.gateContainer,
          { backgroundColor: colors.background, paddingTop: insets.top + 16 },
        ]}
      >
        <Stack.Screen options={{ title: "Mogul Dashboard", headerShown: true }} />
        <Feather name="lock" size={48} color={colors.mutedForeground} />
        <Text style={[styles.gateTitle, { color: colors.foreground }]}>
          Mogul Plan Required
        </Text>
        <Text style={[styles.gateSub, { color: colors.mutedForeground }]}>
          The PR Manager and Mogul Dashboard are exclusive to the $79/month
          Mogul plan.
        </Text>
        <PrimaryButton
          label="Upgrade to Mogul"
          onPress={() => router.push("/subscription")}
        />
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: "Mogul Dashboard", headerShown: true }} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const usageCredits = dashboard?.usageCredits ?? 0;
  const adCredits = dashboard?.adCredits ?? 0;
  const campaignReach = dashboard?.campaignReach ?? 0;
  const campaigns = dashboard?.campaigns ?? [];
  const trackOptions = tracks.slice(0, 10);

  const activeTrack =
    tracks.find((t) => t.id === selectedTrackId) ?? tracks[0] ?? null;

  return (
    <>
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load(true);
          }}
          tintColor={colors.primary}
        />
      }
    >
      <Stack.Screen options={{ title: "Mogul Dashboard", headerShown: true }} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Text style={[styles.heroTitle, { color: colors.foreground }]}>
          PR Manager
        </Text>
        <Text style={[styles.heroSub, { color: colors.mutedForeground }]}>
          AI-powered promotion · Honest Ledger · Auto-refund on flag
        </Text>
      </View>

      {/* Stats row */}
      <View style={styles.statsRow}>
        <StatCard
          label="Usage Credits"
          value={fmt(usageCredits)}
          icon="zap"
          colors={colors}
          accent="#a855f7"
        />
        <StatCard
          label="Ad Credits"
          value={fmt(adCredits)}
          icon="dollar-sign"
          colors={colors}
          accent="#22c55e"
        />
        <StatCard
          label="Campaign Reach"
          value={fmt(campaignReach)}
          icon="users"
          colors={colors}
          accent="#f59e0b"
        />
      </View>

      {/* Track picker */}
      {trackOptions.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Select Track
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {trackOptions.map((t) => {
              const active = (selectedTrackId || tracks[0]?.id) === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setSelectedTrackId(t.id)}
                  style={[
                    styles.trackChip,
                    {
                      backgroundColor: active
                        ? colors.primary
                        : colors.card,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.trackChipText,
                      { color: active ? "#fff" : colors.foreground },
                    ]}
                    numberOfLines={1}
                  >
                    {t.title}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Action buttons */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          One-Click Actions
        </Text>
        <View style={styles.actionRow}>
          <Pressable
            style={[
              styles.actionBtn,
              {
                backgroundColor:
                  activePanel === "analyze" ? "#a855f7" : colors.card,
                borderColor:
                  activePanel === "analyze" ? "#a855f7" : colors.border,
              },
            ]}
            onPress={() =>
              setActivePanel(activePanel === "analyze" ? "none" : "analyze")
            }
          >
            <Feather
              name="cpu"
              size={20}
              color={activePanel === "analyze" ? "#fff" : colors.primary}
            />
            <Text
              style={[
                styles.actionLabel,
                {
                  color: activePanel === "analyze" ? "#fff" : colors.foreground,
                },
              ]}
            >
              PR Brain
            </Text>
            <Text
              style={[
                styles.actionCost,
                {
                  color:
                    activePanel === "analyze" ? "#ffffff88" : colors.mutedForeground,
                },
              ]}
            >
              10 usage cr
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.actionBtn,
              {
                backgroundColor:
                  activePanel === "visualizer" ? "#06b6d4" : colors.card,
                borderColor:
                  activePanel === "visualizer" ? "#06b6d4" : colors.border,
              },
            ]}
            onPress={() =>
              setActivePanel(
                activePanel === "visualizer" ? "none" : "visualizer",
              )
            }
          >
            <Feather
              name="video"
              size={20}
              color={activePanel === "visualizer" ? "#fff" : colors.primary}
            />
            <Text
              style={[
                styles.actionLabel,
                {
                  color:
                    activePanel === "visualizer" ? "#fff" : colors.foreground,
                },
              ]}
            >
              Visualizer
            </Text>
            <Text
              style={[
                styles.actionCost,
                {
                  color:
                    activePanel === "visualizer"
                      ? "#ffffff88"
                      : colors.mutedForeground,
                },
              ]}
            >
              50 ad cr
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.actionBtn,
              {
                backgroundColor:
                  activePanel === "adboost" ? "#22c55e" : colors.card,
                borderColor:
                  activePanel === "adboost" ? "#22c55e" : colors.border,
              },
            ]}
            onPress={() =>
              setActivePanel(activePanel === "adboost" ? "none" : "adboost")
            }
          >
            <Feather
              name="trending-up"
              size={20}
              color={activePanel === "adboost" ? "#fff" : colors.primary}
            />
            <Text
              style={[
                styles.actionLabel,
                {
                  color:
                    activePanel === "adboost" ? "#fff" : colors.foreground,
                },
              ]}
            >
              Ad Boost
            </Text>
            <Text
              style={[
                styles.actionCost,
                {
                  color:
                    activePanel === "adboost"
                      ? "#ffffff88"
                      : colors.mutedForeground,
                },
              ]}
            >
              250+ ad cr
            </Text>
          </Pressable>
        </View>
      </View>

      {/* PR Brain panel */}
      {activePanel === "analyze" && (
        <View
          style={[
            styles.panel,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.panelTitle, { color: colors.foreground }]}>
            PR Brain — Sonic DNA Scan
          </Text>
          <Text style={[styles.panelDesc, { color: colors.mutedForeground }]}>
            AI analyses your track and returns a Vibe Profile, Audience
            Clusters, and a 7-day content schedule across X, Reels, and TikTok.
            Costs 10 usage credits.
          </Text>
          {activeTrack && (
            <Text style={[styles.panelTrack, { color: colors.primary }]}>
              Track: {activeTrack.title} · {activeTrack.bpm} BPM
            </Text>
          )}
          <View style={{ marginTop: 12 }}>
            <PrimaryButton
              label={analyzing ? "Scanning…" : "Run Sonic DNA Scan (10 cr)"}
              onPress={handleAnalyze}
              disabled={analyzing}
            />
          </View>
        </View>
      )}

      {/* Visualizer panel */}
      {activePanel === "visualizer" && (
        <View
          style={[
            styles.panel,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.panelTitle, { color: colors.foreground }]}>
            Creative Studio — 15-Second Visualizer
          </Text>
          <Text style={[styles.panelDesc, { color: colors.mutedForeground }]}>
            Generates a BPM-synced video clip with pattern-interrupt hook text
            and auto-captions. Costs 50 ad credits. Credits auto-refunded if
            the render fails.
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                color: colors.foreground,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
            placeholder="Hook text (e.g. This one slaps 🔥)"
            placeholderTextColor={colors.mutedForeground}
            value={hookText}
            onChangeText={setHookText}
            maxLength={80}
          />
          <View style={{ marginTop: 12 }}>
            <PrimaryButton
              label={rendering ? "Rendering…" : "Render Visualizer (50 cr)"}
              onPress={handleVisualizer}
              disabled={rendering}
            />
          </View>
        </View>
      )}

      {/* Ad Boost panel */}
      {activePanel === "adboost" && (
        <View
          style={[
            styles.panel,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.panelTitle, { color: colors.foreground }]}>
            Ad Manager — Boost on Social
          </Text>
          <Text style={[styles.panelDesc, { color: colors.mutedForeground }]}>
            10:1 credit-to-dollar ratio + 15% service fee. Minimum 250 ad
            credits to launch. If the platform flags your ad after 3 automatic
            retries, every credit is refunded instantly — that's the Honest
            Ledger guarantee.
          </Text>

          {/* Platform selector */}
          <View style={styles.platformRow}>
            {AD_PLATFORMS.map((p) => (
              <Pressable
                key={p.key}
                onPress={() => setAdPlatform(p.key)}
                style={[
                  styles.platformBtn,
                  {
                    backgroundColor:
                      adPlatform === p.key ? colors.primary : colors.background,
                    borderColor:
                      adPlatform === p.key ? colors.primary : colors.border,
                  },
                ]}
              >
                <Feather
                  name={p.icon}
                  size={16}
                  color={adPlatform === p.key ? "#fff" : colors.foreground}
                />
                <Text
                  style={[
                    styles.platformLabel,
                    {
                      color:
                        adPlatform === p.key ? "#fff" : colors.foreground,
                    },
                  ]}
                >
                  {p.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Spend input */}
          <View style={styles.spendRow}>
            <Text style={[styles.spendPrefix, { color: colors.foreground }]}>
              $
            </Text>
            <TextInput
              style={[
                styles.spendInput,
                {
                  color: colors.foreground,
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
              keyboardType="decimal-pad"
              value={spendUsd}
              onChangeText={setSpendUsd}
              placeholder="10"
              placeholderTextColor={colors.mutedForeground}
            />
            <Text
              style={[styles.spendCalc, { color: colors.mutedForeground }]}
            >
              = {creditCost(parseFloat(spendUsd) || 0)} ad credits
            </Text>
          </View>

          {adCredits < 250 && (
            <View
              style={[
                styles.warningBanner,
                { backgroundColor: "#f59e0b22", borderColor: "#f59e0b" },
              ]}
            >
              <Feather name="alert-triangle" size={14} color="#f59e0b" />
              <Text style={[styles.warningText, { color: "#f59e0b" }]}>
                You need at least 250 ad credits to launch a boost. You have{" "}
                {adCredits}.
              </Text>
            </View>
          )}

          <View style={{ marginTop: 12 }}>
            <PrimaryButton
              label={boosting ? "Launching…" : "Launch Ad Boost"}
              onPress={handleAdBoost}
              disabled={boosting || adCredits < 250}
            />
          </View>
        </View>
      )}

      {/* Campaign history */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Campaign History
        </Text>
        {campaigns.length === 0 ? (
          <Text style={[styles.empty, { color: colors.mutedForeground }]}>
            No campaigns yet. Run your first PR Brain scan above.
          </Text>
        ) : (
          campaigns.map((c) => (
            <CampaignRow
              key={c.id}
              item={c}
              colors={colors}
              onViewSchedule={
                c.step === "analysis" &&
                c.status === "done" &&
                (c.sonicDna?.contentSchedule?.length ?? 0) > 0
                  ? () => setScheduleItem(c)
                  : undefined
              }
            />
          ))
        )}
      </View>

      {/* Honest Ledger explainer */}
      <View
        style={[
          styles.ledgerBanner,
          { backgroundColor: colors.success + "18", borderColor: colors.success + "55" },
        ]}
      >
        <Feather name="shield" size={16} color={colors.success} />
        <Text style={[styles.ledgerText, { color: colors.foreground }]}>
          <Text style={{ fontWeight: "700" }}>Honest Ledger</Text> — Every
          credit transaction is recorded. If an ad is flagged by TikTok or
          Google after 3 automatic retries, your full spend is refunded
          instantly. No support ticket required.
        </Text>
      </View>
    </ScrollView>

    {/* 7-Day Schedule Modal */}
    {scheduleItem?.sonicDna?.contentSchedule && (
      <ScheduleModal
        visible={!!scheduleItem}
        schedule={scheduleItem.sonicDna.contentSchedule}
        vibeProfile={scheduleItem.sonicDna.vibeProfile}
        onClose={() => setScheduleItem(null)}
        colors={colors}
        insets={insets}
      />
    )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { paddingHorizontal: 20, paddingBottom: 12 },
  heroTitle: { fontSize: 28, fontFamily: "Inter_700Bold", marginBottom: 4 },
  heroSub: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },

  statsRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    gap: 4,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  statValue: { fontSize: 20, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 10, fontFamily: "Inter_400Regular", textAlign: "center" },

  section: { paddingHorizontal: 16, paddingTop: 16 },
  sectionTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 10,
  },
  empty: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 4 },

  trackChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  trackChipText: { fontSize: 13, fontFamily: "Inter_500Medium", maxWidth: 120 },

  actionRow: { flexDirection: "row", gap: 10 },
  actionBtn: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    gap: 4,
  },
  actionLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  actionCost: { fontSize: 10, fontFamily: "Inter_400Regular", textAlign: "center" },

  panel: {
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  panelTitle: { fontSize: 16, fontFamily: "Inter_700Bold", marginBottom: 6 },
  panelDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 19,
    marginBottom: 8,
  },
  panelTrack: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 4 },

  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },

  platformRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  platformBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  platformLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold" },

  spendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  spendPrefix: { fontSize: 20, fontFamily: "Inter_700Bold" },
  spendInput: {
    width: 80,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  spendCalc: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },

  warningBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 4,
  },
  warningText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1, lineHeight: 17 },

  campaignRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
  },
  campaignLeft: { flex: 1, marginRight: 8 },
  campaignStep: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  campaignMeta: { fontSize: 12, fontFamily: "Inter_400Regular" },
  campaignError: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  campaignRight: { alignItems: "flex-end", gap: 2 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 2 },
  statusText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  campaignCredits: { fontSize: 11, fontFamily: "Inter_400Regular" },
  viewScheduleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  viewScheduleTxt: { fontSize: 11, fontFamily: "Inter_600SemiBold" },

  ledgerBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    margin: 16,
    marginTop: 20,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  ledgerText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
    flex: 1,
  },

  gateContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 12,
  },
  gateTitle: { fontSize: 22, fontFamily: "Inter_700Bold", textAlign: "center" },
  gateSub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 8,
  },
});

// ---------------------------------------------------------------------------
// Schedule modal stylesheet
// ---------------------------------------------------------------------------
const schedStyles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 18, fontFamily: "Inter_700Bold" },
  vibe: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  dayCard: {
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14,
    overflow: "hidden",
  },
  dayHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
  },
  dayBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  dayNum: { fontSize: 13, fontFamily: "Inter_700Bold" },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  shareTxt: { fontSize: 12, fontFamily: "Inter_400Regular" },
  block: {
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  blockHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  blockLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  blockLabelText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  copyTxt: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  blockContent: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 19,
  },
});
