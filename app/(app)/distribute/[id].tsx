import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Platform,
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
import { useApp, useTierLimits } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { formatDate } from "@/lib/format";
import { PLATFORMS } from "@/lib/seed";
import type { Platform as Plat } from "@/lib/types";

export default function DistributeScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tracks, releaseTrack, subscription } = useApp();
  const tier = useTierLimits();

  const track = tracks.find((t) => t.id === id);
  const allowed = tier.platformsCount;

  const [selected, setSelected] = useState<Plat[]>([
    "Spotify",
    "Apple Music",
    "Audiomack",
  ]);
  const [release, setRelease] = useState<"now" | "schedule">("now");
  const scheduleDate = Date.now() + 1000 * 60 * 60 * 24 * 7;
  const isWeb = Platform.OS === "web";

  if (!track) return null;

  const togglePlatform = (name: Plat) => {
    if (Platform.OS !== "web") {
      void Haptics.selectionAsync();
    }
    if (selected.includes(name)) {
      setSelected(selected.filter((p) => p !== name));
    } else {
      if (selected.length >= allowed) return;
      setSelected([...selected, name]);
    }
  };

  const handleSubmit = () => {
    const r = releaseTrack(
      track.id,
      selected,
      release === "now" ? Date.now() : scheduleDate,
    );
    router.replace(`/track/${track.id}`);
    void r;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Distribute" showBack />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Track summary */}
        <View
          style={[
            styles.summary,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <Cover index={track.coverIndex} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.summaryTitle, { color: colors.foreground }]}>
              {track.title}
            </Text>
            <Text style={[styles.summaryMeta, { color: colors.mutedForeground }]}>
              {track.artistName} · {track.genre}
            </Text>
          </View>
          <View
            style={[styles.readyChip, { backgroundColor: colors.success + "22" }]}
          >
            <Feather name="check-circle" size={11} color={colors.success} />
            <Text style={[styles.readyText, { color: colors.success }]}>
              Ready
            </Text>
          </View>
        </View>

        {/* Platforms */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Choose platforms
            </Text>
            <Text
              style={[styles.sectionCount, { color: colors.mutedForeground }]}
            >
              {selected.length} / {allowed} selected
            </Text>
          </View>
          <View style={{ gap: 10 }}>
            {PLATFORMS.map((p) => {
              const isSelected = selected.includes(p.name as Plat);
              const disabled = !isSelected && selected.length >= allowed;
              return (
                <Pressable
                  key={p.name}
                  onPress={() => togglePlatform(p.name as Plat)}
                  disabled={disabled}
                  style={[
                    styles.platformRow,
                    {
                      backgroundColor: colors.card,
                      borderColor: isSelected
                        ? colors.primary
                        : colors.border,
                      borderWidth: isSelected ? 1.5 : 1,
                      borderRadius: colors.radius,
                      opacity: disabled ? 0.4 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.platformIcon,
                      { backgroundColor: p.color + "22" },
                    ]}
                  >
                    <Feather
                      name={p.icon as keyof typeof Feather.glyphMap}
                      size={18}
                      color={p.color}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.platformName, { color: colors.foreground }]}
                    >
                      {p.name}
                    </Text>
                    <Text
                      style={[
                        styles.platformMeta,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      {p.name === "Spotify" || p.name === "Apple Music"
                        ? "Global · 1-2 day review"
                        : p.name === "Boomplay" || p.name === "Audiomack"
                          ? "Africa-first · same-day"
                          : "Global · 2-3 day review"}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.checkBox,
                      {
                        backgroundColor: isSelected
                          ? colors.primary
                          : "transparent",
                        borderColor: isSelected
                          ? colors.primary
                          : colors.border,
                      },
                    ]}
                  >
                    {isSelected ? (
                      <Feather name="check" size={14} color="white" />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
          {tier.platformsCount < 8 ? (
            <View
              style={[
                styles.upsell,
                {
                  backgroundColor: colors.accent + "15",
                  borderColor: colors.accent + "33",
                  borderRadius: colors.radius,
                },
              ]}
            >
              <Feather name="lock" size={14} color={colors.accent} />
              <Text style={[styles.upsellText, { color: colors.accent }]}>
                Upgrade to unlock {8 - tier.platformsCount} more platforms
              </Text>
            </View>
          ) : null}
        </View>

        {/* Release timing */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Release date
          </Text>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
            <TimingCard
              label="Release now"
              caption="Live in 1-2 days"
              icon="zap"
              selected={release === "now"}
              onPress={() => setRelease("now")}
            />
            <TimingCard
              label="Schedule"
              caption={formatDate(scheduleDate)}
              icon="calendar"
              selected={release === "schedule"}
              onPress={() => setRelease("schedule")}
            />
          </View>
        </View>

        {/* Royalty summary */}
        <View
          style={[
            styles.royaltyCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <View style={styles.royaltyRow}>
            <Text
              style={[styles.royaltyLabel, { color: colors.mutedForeground }]}
            >
              Your royalty rate
            </Text>
            <Text style={[styles.royaltyValue, { color: colors.foreground }]}>
              {tier.royaltySplit}%
            </Text>
          </View>
          <View
            style={[
              styles.royaltyDivider,
              { backgroundColor: colors.border },
            ]}
          />
          <View style={styles.royaltyRow}>
            <Text
              style={[styles.royaltyLabel, { color: colors.mutedForeground }]}
            >
              Distribution fee
            </Text>
            <Text style={[styles.royaltyValue, { color: colors.success }]}>
              ₦0 setup
            </Text>
          </View>
          <View
            style={[
              styles.royaltyDivider,
              { backgroundColor: colors.border },
            ]}
          />
          <View style={styles.royaltyRow}>
            <Text
              style={[styles.royaltyLabel, { color: colors.mutedForeground }]}
            >
              Payout method
            </Text>
            <Text
              style={[
                styles.royaltyValue,
                {
                  color: subscription.flutterwaveLinked
                    ? colors.success
                    : colors.accent,
                },
              ]}
            >
              {subscription.flutterwaveLinked
                ? "Flutterwave ✓"
                : "Setup needed"}
            </Text>
          </View>
        </View>

        {/* Compliance */}
        <View
          style={[
            styles.compliance,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <Feather name="shield" size={16} color={colors.primary} />
          <Text
            style={[styles.complianceText, { color: colors.mutedForeground }]}
          >
            By releasing, you confirm you own this composition and all rights to
            distribute it. Afrobeat Studio handles ISRC, UPC, and metadata
            registration with each platform.
          </Text>
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.border,
            paddingBottom: insets.bottom + 12,
          },
        ]}
      >
        <PrimaryButton
          label={`Submit to ${selected.length} platform${selected.length === 1 ? "" : "s"}`}
          icon="upload-cloud"
          variant="gold"
          size="lg"
          onPress={handleSubmit}
          disabled={selected.length === 0}
        />
      </View>
    </View>
  );
}

function TimingCard({
  label,
  caption,
  icon,
  selected,
  onPress,
}: {
  label: string;
  caption: string;
  icon: keyof typeof Feather.glyphMap;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.timingCard,
        {
          flex: 1,
          backgroundColor: colors.card,
          borderColor: selected ? colors.primary : colors.border,
          borderWidth: selected ? 1.5 : 1,
          borderRadius: colors.radius,
        },
      ]}
    >
      <View
        style={[
          styles.timingIcon,
          {
            backgroundColor: selected
              ? colors.primary
              : colors.primary + "22",
          },
        ]}
      >
        <Feather
          name={icon}
          size={16}
          color={selected ? "white" : colors.primary}
        />
      </View>
      <Text style={[styles.timingLabel, { color: colors.foreground }]}>
        {label}
      </Text>
      <Text style={[styles.timingCaption, { color: colors.mutedForeground }]}>
        {caption}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 24 },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
  },
  summaryTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
  },
  summaryMeta: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 2,
  },
  readyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  readyText: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
  },
  section: { gap: 12 },
  sectionHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  sectionTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    letterSpacing: -0.3,
  },
  sectionCount: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
  },
  platformRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
  },
  platformIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  platformName: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  platformMeta: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 2,
  },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  upsell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  upsellText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
  },
  timingCard: {
    padding: 16,
    borderWidth: 1,
    gap: 8,
  },
  timingIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  timingLabel: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  timingCaption: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
  royaltyCard: {
    padding: 16,
    borderWidth: 1,
  },
  royaltyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  royaltyLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
  royaltyValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  royaltyDivider: {
    height: 1,
  },
  compliance: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderWidth: 1,
    alignItems: "flex-start",
  },
  complianceText: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 17,
  },
  footer: {
    padding: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
});
