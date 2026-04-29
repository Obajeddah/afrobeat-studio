import { Feather } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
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
  listSyncBriefs,
  listSyncSubmissions,
  submitToSyncBrief,
  SyncBrief,
  SyncSubmission,
} from "@/lib/api";

export default function SyncScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tracks, profile } = useApp();
  const tier = useTierLimits();

  const [briefs, setBriefs] = useState<SyncBrief[]>([]);
  const [subs, setSubs] = useState<SyncSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeBrief, setActiveBrief] = useState<SyncBrief | null>(null);
  const [trackId, setTrackId] = useState<string | null>(null);
  const [pitch, setPitch] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isMogul = tier.tier === "Mogul";

  useEffect(() => {
    (async () => {
      try {
        const [b, s] = await Promise.all([listSyncBriefs(), listSyncSubmissions()]);
        setBriefs(b);
        setSubs(s);
      } catch {
        /* ignore */
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const submittedSet = useMemo(
    () => new Set(subs.map((s) => s.briefId + ":" + s.trackId)),
    [subs],
  );

  const onOpenBrief = (b: SyncBrief) => {
    if (!isMogul) {
      Alert.alert(
        "Mogul plan required",
        "Sync licensing is part of the Mogul tier. Upgrade to license your tracks to film, TV, ads and games.",
        [
          { text: "Maybe later", style: "cancel" },
          { text: "See Mogul", onPress: () => router.push("/subscription") },
        ],
      );
      return;
    }
    if (tracks.length === 0) {
      Alert.alert(
        "No tracks yet",
        "Generate or upload at least one track before submitting to sync briefs.",
      );
      return;
    }
    setActiveBrief(b);
    setTrackId(tracks[0]?.id ?? null);
    setPitch("");
  };

  const onSubmit = async () => {
    if (!activeBrief || !trackId) return;
    const track = tracks.find((t) => t.id === trackId);
    if (!track) return;
    setSubmitting(true);
    try {
      const r = await submitToSyncBrief({
        briefId: activeBrief.id,
        trackId,
        trackTitle: track.title,
        artist: profile.stageName,
        pitchNote: pitch.trim() || undefined,
        subscriptionTier: tier.tier,
      });
      setSubs((prev) => [r.submission, ...prev]);
      setActiveBrief(null);
      Alert.alert("Submitted", r.message);
    } catch (err) {
      Alert.alert(
        "Submission failed",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8, borderBottomColor: colors.border },
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.iconBtn}>
          <Feather name="x" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>
          Sync licensing
        </Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 60 + insets.bottom }]}
      >
        {!isMogul ? (
          <View
            style={[
              styles.gateBanner,
              { backgroundColor: colors.accent + "15", borderColor: colors.accent, borderRadius: 14 },
            ]}
          >
            <Feather name="lock" size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.gateTitle, { color: colors.foreground }]}>
                Mogul tier unlocks sync
              </Text>
              <Text style={[styles.gateBody, { color: colors.mutedForeground }]}>
                Pitch to Netflix Africa, MTV Base, Guinness, EA Sports, EbonyLife
                and more. Average placement fee: $5k–$30k.
              </Text>
              <Pressable onPress={() => router.push("/subscription")}>
                <Text style={[styles.gateLink, { color: colors.accent }]}>
                  Upgrade to Mogul →
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <>
            <Text style={[styles.section, { color: colors.foreground }]}>
              Open briefs · {briefs.length}
            </Text>
            {briefs.map((b) => {
              const yourSubs = subs.filter((s) => s.briefId === b.id);
              return (
                <Pressable
                  key={b.id}
                  onPress={() => onOpenBrief(b)}
                  style={[
                    styles.brief,
                    { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
                  ]}
                >
                  <View style={styles.briefTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.briefClient, { color: colors.primary }]}>
                        {b.client}
                      </Text>
                      <Text style={[styles.briefTitle, { color: colors.foreground }]}>
                        {b.title}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.budget,
                        { backgroundColor: colors.success + "20", borderRadius: 999 },
                      ]}
                    >
                      <Text style={[styles.budgetText, { color: colors.success }]}>
                        {b.budgetLabel}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[styles.briefDesc, { color: colors.mutedForeground }]}
                    numberOfLines={2}
                  >
                    {b.description}
                  </Text>
                  <View style={styles.briefMeta}>
                    {b.vibes.slice(0, 3).map((v) => (
                      <View
                        key={v}
                        style={[
                          styles.chip,
                          { backgroundColor: colors.input, borderRadius: 999 },
                        ]}
                      >
                        <Text style={[styles.chipText, { color: colors.foreground }]}>{v}</Text>
                      </View>
                    ))}
                    <View style={{ flex: 1 }} />
                    <Text style={[styles.deadline, { color: colors.mutedForeground }]}>
                      <Feather name="clock" size={11} /> {b.daysLeft}d left
                    </Text>
                  </View>
                  {yourSubs.length > 0 ? (
                    <View
                      style={[
                        styles.youSub,
                        { backgroundColor: colors.success + "12", borderTopColor: colors.border },
                      ]}
                    >
                      <Feather name="check" size={12} color={colors.success} />
                      <Text style={[styles.youSubText, { color: colors.success }]}>
                        {yourSubs.length} of your tracks pitched · {yourSubs[0]!.status}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}

            {subs.length > 0 ? (
              <>
                <Text style={[styles.section, { color: colors.foreground, marginTop: 20 }]}>
                  Your submissions · {subs.length}
                </Text>
                {subs.map((s) => (
                  <View
                    key={s.id}
                    style={[
                      styles.subRow,
                      { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.subTitle, { color: colors.foreground }]}>
                        {s.trackTitle}
                      </Text>
                      <Text style={[styles.subMeta, { color: colors.mutedForeground }]}>
                        {briefs.find((b) => b.id === s.briefId)?.client ?? "Brief"} ·{" "}
                        {new Date(s.submittedAt).toLocaleDateString()}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor:
                            (s.status === "won"
                              ? colors.success
                              : s.status === "shortlisted"
                                ? colors.primary
                                : s.status === "passed"
                                  ? colors.mutedForeground
                                  : colors.accent) + "22",
                          borderRadius: 999,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          {
                            color:
                              s.status === "won"
                                ? colors.success
                                : s.status === "shortlisted"
                                  ? colors.primary
                                  : s.status === "passed"
                                    ? colors.mutedForeground
                                    : colors.accent,
                          },
                        ]}
                      >
                        {s.status}
                      </Text>
                    </View>
                  </View>
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Submit modal */}
      <Modal
        visible={!!activeBrief}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setActiveBrief(null)}
      >
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          <View
            style={[
              styles.header,
              { paddingTop: 16, borderBottomColor: colors.border },
            ]}
          >
            <Pressable onPress={() => setActiveBrief(null)} hitSlop={10} style={styles.iconBtn}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.title, { color: colors.foreground }]}>Submit track</Text>
            <View style={styles.iconBtn} />
          </View>
          {activeBrief ? (
            <ScrollView contentContainerStyle={{ padding: 20 }}>
              <Text style={[styles.modalClient, { color: colors.primary }]}>
                {activeBrief.client}
              </Text>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                {activeBrief.title}
              </Text>
              <Text style={[styles.modalDesc, { color: colors.mutedForeground }]}>
                {activeBrief.description}
              </Text>

              <Text style={[styles.label, { color: colors.mutedForeground }]}>Choose a track</Text>
              {tracks.map((t) => {
                const already = submittedSet.has(activeBrief.id + ":" + t.id);
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => !already && setTrackId(t.id)}
                    disabled={already}
                    style={[
                      styles.trackPick,
                      {
                        backgroundColor: trackId === t.id ? colors.primary + "20" : colors.card,
                        borderColor: trackId === t.id ? colors.primary : colors.border,
                        borderRadius: colors.radius,
                        opacity: already ? 0.5 : 1,
                      },
                    ]}
                  >
                    <Feather
                      name={trackId === t.id ? "check-circle" : "music"}
                      size={16}
                      color={trackId === t.id ? colors.primary : colors.mutedForeground}
                    />
                    <Text style={[styles.trackPickName, { color: colors.foreground }]} numberOfLines={1}>
                      {t.title}
                    </Text>
                    {already ? (
                      <Text style={[styles.alreadyTag, { color: colors.mutedForeground }]}>
                        already pitched
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}

              <Text style={[styles.label, { color: colors.mutedForeground }]}>
                Pitch note (optional)
              </Text>
              <TextInput
                value={pitch}
                onChangeText={setPitch}
                placeholder="One sentence on why this track fits the brief."
                placeholderTextColor={colors.mutedForeground}
                multiline
                maxLength={400}
                style={[
                  styles.pitchInput,
                  {
                    color: colors.foreground,
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderRadius: colors.radius,
                  },
                ]}
              />

              <PrimaryButton
                label={submitting ? "Submitting…" : "Submit pitch"}
                icon="send"
                onPress={onSubmit}
                disabled={!trackId || submitting}
                loading={submitting}
                style={{ marginTop: 24 }}
              />
            </ScrollView>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  iconBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: "Inter_700Bold", fontSize: 16 },
  scroll: { padding: 16, gap: 12 },
  gateBanner: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderWidth: 1,
    marginBottom: 8,
    alignItems: "flex-start",
  },
  gateTitle: { fontFamily: "Inter_700Bold", fontSize: 15 },
  gateBody: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 4, lineHeight: 17 },
  gateLink: { fontFamily: "Inter_700Bold", fontSize: 13, marginTop: 8 },
  section: {
    fontFamily: "Inter_700Bold",
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginTop: 8,
    marginBottom: 4,
  },
  brief: {
    padding: 14,
    borderWidth: 1,
    overflow: "hidden",
  },
  briefTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  briefClient: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  briefTitle: { fontFamily: "Inter_700Bold", fontSize: 16, marginTop: 2 },
  budget: { paddingHorizontal: 10, paddingVertical: 4 },
  budgetText: { fontFamily: "Inter_700Bold", fontSize: 11 },
  briefDesc: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 8, lineHeight: 17 },
  briefMeta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  chip: { paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontFamily: "Inter_500Medium", fontSize: 10 },
  deadline: { fontFamily: "Inter_500Medium", fontSize: 11 },
  youSub: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingTop: 10,
    paddingHorizontal: 0,
    marginTop: 10,
    marginHorizontal: -14,
    marginBottom: -14,
    paddingVertical: 8,
    paddingLeft: 14,
    borderTopWidth: 1,
  },
  youSubText: { fontFamily: "Inter_600SemiBold", fontSize: 11 },
  subRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  subTitle: { fontFamily: "Inter_700Bold", fontSize: 14 },
  subMeta: { fontFamily: "Inter_500Medium", fontSize: 11, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { fontFamily: "Inter_700Bold", fontSize: 11, textTransform: "capitalize" },
  modalClient: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  modalTitle: { fontFamily: "Inter_700Bold", fontSize: 20, marginTop: 4 },
  modalDesc: { fontFamily: "Inter_500Medium", fontSize: 13, marginTop: 8, lineHeight: 19 },
  label: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginTop: 18,
    marginBottom: 6,
  },
  trackPick: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderWidth: 1,
    marginBottom: 6,
  },
  trackPickName: { flex: 1, fontFamily: "Inter_600SemiBold", fontSize: 14 },
  alreadyTag: { fontFamily: "Inter_500Medium", fontSize: 10 },
  pitchInput: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    padding: 14,
    borderWidth: 1,
    minHeight: 90,
    textAlignVertical: "top",
  },
});
