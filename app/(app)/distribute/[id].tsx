import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Cover } from "@/components/Cover";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useApp, useTierLimits } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import {
  getCoverUploadUrl,
  submitRelease,
  uploadCoverArt,
} from "@/lib/api";
import { formatDate } from "@/lib/format";
import { GENRES, MOODS, PLATFORMS } from "@/lib/seed";
import {
  AudioFormat,
  DSP_MIN_FORMATS,
  FORMAT_LABELS,
  FORMATS_BY_TIER,
  Platform as Plat,
  ServerRelease,
  SocialLink,
} from "@/lib/types";

// Steps in the distribute wizard. Linear ordering — the user can go back and
// forward, but each step gates the next via `canAdvance()`.
type Step = "track" | "cover" | "dsps" | "socials" | "review";
const STEPS: Step[] = ["track", "cover", "dsps", "socials", "review"];

export default function DistributeWizard() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    tracks,
    profile,
    subscription,
    socials,
    refreshSocials,
    registerServerRelease,
  } = useApp();
  const tier = useTierLimits();

  const track = tracks.find((t) => t.id === id);
  const allowedDspCount = tier.platformsCount;

  // ---- Step state -------------------------------------------------------
  const [step, setStep] = useState<Step>("track");

  // ---- Form fields ------------------------------------------------------
  const [title, setTitle] = useState(track?.title ?? "");
  const [primaryArtist, setPrimaryArtist] = useState(profile.stageName);
  const [features, setFeatures] = useState("");
  const [genre, setGenre] = useState<string>(track?.genre ?? GENRES[0]);
  const [mood, setMood] = useState<string>(track?.mood ?? MOODS[0]);
  const [language, setLanguage] = useState("English");
  const [explicit, setExplicit] = useState(false);
  const [labelName, setLabelName] = useState(profile.stageName);
  const [copyright, setCopyright] = useState(`${new Date().getFullYear()} ${profile.stageName}`);

  const [coverObjectPath, setCoverObjectPath] = useState<string | null>(null);
  const [coverPreviewUri, setCoverPreviewUri] = useState<string | null>(null);
  const [coverUploading, setCoverUploading] = useState(false);

  const [audioFormat, setAudioFormat] = useState<AudioFormat>(
    pickBestDspFormat((FORMATS_BY_TIER[tier.tier] ?? ["mp3"])),
  );

  const [selectedDsps, setSelectedDsps] = useState<Plat[]>(
    PLATFORMS.slice(0, Math.min(3, allowedDspCount)).map((p) => p.name as Plat),
  );

  const [release, setRelease] = useState<"now" | "schedule">("schedule");
  const scheduleDate = Date.now() + 1000 * 60 * 60 * 24 * 7;

  const [selectedSocialIds, setSelectedSocialIds] = useState<Set<string>>(
    new Set(socials.slice(0, 5).map((s) => s.id)),
  );

  const [submitting, setSubmitting] = useState(false);

  // Refresh socials from server when entering the socials step so the wizard
  // always shows the freshest profile links the user might have edited
  // moments earlier.
  useEffect(() => {
    if (step === "socials") {
      void refreshSocials();
    }
  }, [step, refreshSocials]);

  // Re-seed selected social IDs when the socials list changes (e.g. after a
  // refresh from the server). We only seed if the user hasn't yet picked any.
  useEffect(() => {
    if (selectedSocialIds.size === 0 && socials.length > 0) {
      setSelectedSocialIds(new Set(socials.slice(0, 5).map((s) => s.id)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socials.length]);

  if (!track) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Distribute" showBack />
        <Text style={{ color: colors.foreground, padding: 24 }}>Track not found.</Text>
      </View>
    );
  }

  const stepIndex = STEPS.indexOf(step);
  const goNext = () => setStep(STEPS[Math.min(STEPS.length - 1, stepIndex + 1)]);
  const goBack = () => setStep(STEPS[Math.max(0, stepIndex - 1)]);

  const canAdvance: boolean = (() => {
    if (step === "track") {
      return title.trim().length >= 2 && primaryArtist.trim().length >= 1 && labelName.trim().length >= 1;
    }
    if (step === "cover") {
      return !!coverObjectPath && DSP_MIN_FORMATS.includes(audioFormat);
    }
    if (step === "dsps") {
      return selectedDsps.length > 0;
    }
    if (step === "socials") {
      return true;
    }
    return true;
  })();

  // ---- Cover upload ----------------------------------------------------
  const pickCover = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Photos access needed", "Allow access to your photos to pick cover art.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      setCoverPreviewUri(asset.uri);
      setCoverUploading(true);
      const uploadUrl = await getCoverUploadUrl();
      // Convert the local file:// URI to a Blob via fetch — RN's fetch
      // happily reads file:// when no special scheme handling is needed.
      const fileRes = await fetch(asset.uri);
      const blob = await fileRes.blob();
      await uploadCoverArt(uploadUrl, blob);
      // The submit endpoint normalises full https://storage.googleapis.com URLs
      // back to /objects/<entityId> server-side via trySetObjectEntityAclPolicy,
      // so we can pass the raw upload URL straight through.
      setCoverObjectPath(uploadUrl);
    } catch (e) {
      Alert.alert("Cover upload failed", e instanceof Error ? e.message : String(e));
      setCoverObjectPath(null);
      setCoverPreviewUri(null);
    } finally {
      setCoverUploading(false);
    }
  };

  // ---- DSP toggle -------------------------------------------------------
  const toggleDsp = (name: Plat) => {
    if (Platform.OS !== "web") void Haptics.selectionAsync();
    setSelectedDsps((prev) => {
      if (prev.includes(name)) return prev.filter((p) => p !== name);
      if (prev.length >= allowedDspCount) return prev;
      return [...prev, name];
    });
  };

  // ---- Socials toggle (cap 5) ------------------------------------------
  const toggleSocial = (id: string) => {
    setSelectedSocialIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 5) next.add(id);
      return next;
    });
  };

  // ---- Submit ----------------------------------------------------------
  const submit = async () => {
    if (!coverObjectPath) {
      Alert.alert("Cover required", "Add cover art before submitting.");
      return;
    }
    if (!track.audioUrl) {
      Alert.alert("Master not ready", "Re-export this track in Studio before distributing.");
      return;
    }
    if (!DSP_MIN_FORMATS.includes(audioFormat)) {
      Alert.alert(
        "Master format too low",
        "DSPs require WAV or AIFF masters. Re-export this track at WAV 16-bit or higher.",
      );
      return;
    }
    setSubmitting(true);
    try {
      // The track.audioUrl is the streaming URL; we derive the masterObjectKey
      // from it. Compose-music returns an absolute URL like
      // /api/songs/<file>.<ext>. The server's submit route accepts the
      // object key our transcoder produced (`songs/<file>.<ext>`).
      const audioObjectKey = deriveObjectKey(track.audioUrl, audioFormat);

      const overrides = socials
        .filter((s) => selectedSocialIds.has(s.id))
        .map((s) => ({ label: s.label, url: s.url }));

      const released = await submitRelease({
        trackId: track.id,
        title: title.trim(),
        primaryArtist: primaryArtist.trim(),
        featuredArtists: features
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        genre,
        language,
        mood,
        explicit,
        releaseDate: release === "now" ? Date.now() : scheduleDate,
        labelName: labelName.trim(),
        copyright: copyright.trim(),
        coverObjectPath,
        audioObjectKey,
        audioFormat,
        dsps: selectedDsps,
        socialsOverride: overrides,
        subscriptionTier: subscription.tier,
      });

      registerServerRelease({
        trackId: track.id,
        releaseDate: released.releaseDate,
        platforms: selectedDsps,
        isrc: released.isrc,
      });
      router.replace(`/release/${released.id}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const name = (e as { name?: string })?.name;
      if (name === "KycRequiredError") {
        Alert.alert(
          "KYC required",
          "Complete identity verification before distributing.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Verify now", onPress: () => router.push("/kyc") },
          ],
        );
      } else if (name === "FormatRequiredError") {
        Alert.alert(
          "Re-export required",
          "DSPs require WAV/AIFF masters. Open the track in Studio and re-export at a higher format.",
        );
      } else {
        Alert.alert("Submission failed", msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Distribute" showBack />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + 120 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <ProgressBar step={stepIndex} total={STEPS.length} />

        {step === "track" ? (
          <View style={{ gap: 16 }}>
            <SectionTitle title="Track info" />
            <Field label="Track title">
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="My new single"
                placeholderTextColor={colors.mutedForeground}
                style={styleInput(colors)}
              />
            </Field>
            <Field label="Primary artist">
              <TextInput
                value={primaryArtist}
                onChangeText={setPrimaryArtist}
                placeholder="Your artist name"
                placeholderTextColor={colors.mutedForeground}
                style={styleInput(colors)}
              />
            </Field>
            <Field label="Features (comma-separated)">
              <TextInput
                value={features}
                onChangeText={setFeatures}
                placeholder="e.g. Asake, Ayra Starr"
                placeholderTextColor={colors.mutedForeground}
                style={styleInput(colors)}
              />
            </Field>
            <Field label="Genre">
              <PillRow values={GENRES} selected={genre} onSelect={setGenre} />
            </Field>
            <Field label="Mood">
              <PillRow values={MOODS} selected={mood} onSelect={setMood} accent />
            </Field>
            <Field label="Language">
              <TextInput
                value={language}
                onChangeText={setLanguage}
                placeholder="English"
                placeholderTextColor={colors.mutedForeground}
                style={styleInput(colors)}
              />
            </Field>
            <Field label="Label / publisher">
              <TextInput
                value={labelName}
                onChangeText={setLabelName}
                placeholder="Self-released"
                placeholderTextColor={colors.mutedForeground}
                style={styleInput(colors)}
              />
            </Field>
            <Field label="Copyright line (P/C)">
              <TextInput
                value={copyright}
                onChangeText={setCopyright}
                placeholder="2025 Your Name"
                placeholderTextColor={colors.mutedForeground}
                style={styleInput(colors)}
              />
            </Field>
            <Pressable
              onPress={() => setExplicit((v) => !v)}
              style={[styles.consentRow]}
              hitSlop={6}
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    backgroundColor: explicit ? colors.destructive : "transparent",
                    borderColor: explicit ? colors.destructive : colors.border,
                  },
                ]}
              >
                {explicit ? <Feather name="check" size={12} color="white" /> : null}
              </View>
              <Text style={{ color: colors.foreground, fontFamily: "Inter_500Medium", fontSize: 13 }}>
                Mark as explicit (DSPs flag with E badge)
              </Text>
            </Pressable>
          </View>
        ) : null}

        {step === "cover" ? (
          <View style={{ gap: 16 }}>
            <SectionTitle title="Cover art & master" />
            <Pressable
              onPress={pickCover}
              disabled={coverUploading}
              style={[
                styles.coverPicker,
                { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
              ]}
            >
              {coverPreviewUri ? (
                <Image
                  source={{ uri: coverPreviewUri }}
                  style={{ width: "100%", aspectRatio: 1, borderRadius: colors.radius }}
                />
              ) : (
                <View style={{ alignItems: "center", padding: 40, gap: 8 }}>
                  <Feather name="image" size={28} color={colors.primary} />
                  <Text style={{ color: colors.foreground, fontFamily: "Inter_700Bold" }}>
                    Pick cover art
                  </Text>
                  <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 12, textAlign: "center" }}>
                    Square 3000×3000 px or larger. PNG or JPEG.
                  </Text>
                </View>
              )}
              {coverUploading ? (
                <View style={styles.coverOverlay}>
                  <ActivityIndicator color="white" size="large" />
                  <Text style={{ color: "white", fontFamily: "Inter_700Bold", marginTop: 8 }}>
                    Uploading…
                  </Text>
                </View>
              ) : null}
            </Pressable>

            <SectionTitle title="Master format" />
            <View style={{ gap: 8 }}>
              {(["mp3", "wav16", "wav24", "aiff"] as AudioFormat[]).map((f) => {
                const allowed = (FORMATS_BY_TIER[tier.tier] ?? ["mp3"]).includes(f);
                const selected = audioFormat === f;
                const dspOk = DSP_MIN_FORMATS.includes(f);
                return (
                  <Pressable
                    key={f}
                    onPress={() => allowed && setAudioFormat(f)}
                    disabled={!allowed}
                    style={[
                      styles.formatRow,
                      {
                        backgroundColor: colors.card,
                        borderColor: selected ? colors.primary : colors.border,
                        borderWidth: selected ? 1.5 : 1,
                        borderRadius: colors.radius,
                        opacity: allowed ? 1 : 0.45,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        {
                          backgroundColor: selected ? colors.primary : "transparent",
                          borderColor: selected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      {selected ? <Feather name="check" size={12} color="white" /> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.foreground, fontFamily: "Inter_700Bold", fontSize: 14 }}>
                        {FORMAT_LABELS[f]}
                      </Text>
                      <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2 }}>
                        {dspOk
                          ? "DSP-ready · accepted by Spotify, Apple Music, etc."
                          : "Streaming preview quality only — DSPs reject MP3 masters."}
                        {allowed ? "" : ` · ${tierForFormat(f)}+ plan`}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {!DSP_MIN_FORMATS.includes(audioFormat) ? (
              <View
                style={[
                  styles.warn,
                  { backgroundColor: colors.destructive + "15", borderColor: colors.destructive + "44", borderRadius: colors.radius },
                ]}
              >
                <Feather name="alert-triangle" size={14} color={colors.destructive} />
                <Text style={{ flex: 1, color: colors.destructive, fontFamily: "Inter_600SemiBold", fontSize: 12 }}>
                  Re-export this track at WAV 16-bit or higher in Studio. DSPs reject MP3 masters.
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {step === "dsps" ? (
          <View style={{ gap: 12 }}>
            <SectionTitle title={`Choose stores (${selectedDsps.length} / ${allowedDspCount})`} />
            {PLATFORMS.map((p) => {
              const isSel = selectedDsps.includes(p.name as Plat);
              const disabled = !isSel && selectedDsps.length >= allowedDspCount;
              return (
                <Pressable
                  key={p.name}
                  onPress={() => toggleDsp(p.name as Plat)}
                  disabled={disabled}
                  style={[
                    styles.platformRow,
                    {
                      backgroundColor: colors.card,
                      borderColor: isSel ? colors.primary : colors.border,
                      borderWidth: isSel ? 1.5 : 1,
                      borderRadius: colors.radius,
                      opacity: disabled ? 0.45 : 1,
                    },
                  ]}
                >
                  <View style={[styles.platformIcon, { backgroundColor: p.color + "22" }]}>
                    <Feather
                      name={p.icon as keyof typeof Feather.glyphMap}
                      size={18}
                      color={p.color}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.foreground, fontFamily: "Inter_700Bold" }}>{p.name}</Text>
                    <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2 }}>
                      {p.name === "Boomplay" || p.name === "Audiomack"
                        ? "Africa-first · same-day"
                        : p.name === "Spotify" || p.name === "Apple Music"
                          ? "Global · 1-2 day review"
                          : "Global · 2-3 day review"}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.checkbox,
                      {
                        backgroundColor: isSel ? colors.primary : "transparent",
                        borderColor: isSel ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    {isSel ? <Feather name="check" size={12} color="white" /> : null}
                  </View>
                </Pressable>
              );
            })}
            <SectionTitle title="Release date" />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TimingCard label="Release ASAP" caption="Live in 1-2 days" icon="zap" selected={release === "now"} onPress={() => setRelease("now")} />
              <TimingCard label="Schedule" caption={formatDate(scheduleDate)} icon="calendar" selected={release === "schedule"} onPress={() => setRelease("schedule")} />
            </View>
          </View>
        ) : null}

        {step === "socials" ? (
          <View style={{ gap: 12 }}>
            <SectionTitle
              title={`Socials & artist links (${selectedSocialIds.size}/5)`}
              caption="DSPs surface these on your artist page. Pick up to 5 from your profile."
            />
            {socials.length === 0 ? (
              <View
                style={[
                  styles.empty,
                  { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
                ]}
              >
                <Feather name="link" size={18} color={colors.mutedForeground} />
                <Text style={{ flex: 1, color: colors.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 13 }}>
                  No socials saved on your profile yet. Add up to 5 from{" "}
                  <Text style={{ color: colors.primary }} onPress={() => router.push("/profile/edit")}>
                    Edit profile
                  </Text>
                  .
                </Text>
              </View>
            ) : (
              socials.map((s) => {
                const isSel = selectedSocialIds.has(s.id);
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => toggleSocial(s.id)}
                    style={[
                      styles.socialRow,
                      {
                        backgroundColor: colors.card,
                        borderColor: isSel ? colors.primary : colors.border,
                        borderWidth: isSel ? 1.5 : 1,
                        borderRadius: colors.radius,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        {
                          backgroundColor: isSel ? colors.primary : "transparent",
                          borderColor: isSel ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      {isSel ? <Feather name="check" size={12} color="white" /> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.foreground, fontFamily: "Inter_700Bold", fontSize: 14 }}>
                        {s.label}
                      </Text>
                      <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2 }} numberOfLines={1}>
                        {s.url}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        ) : null}

        {step === "review" ? (
          <ReviewSummary
            track={track}
            title={title}
            primaryArtist={primaryArtist}
            features={features}
            genre={genre}
            mood={mood}
            language={language}
            explicit={explicit}
            labelName={labelName}
            copyright={copyright}
            coverPreviewUri={coverPreviewUri}
            audioFormat={audioFormat}
            selectedDsps={selectedDsps}
            release={release}
            scheduleDate={scheduleDate}
            socialCount={selectedSocialIds.size}
          />
        ) : null}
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
        <View style={{ flexDirection: "row", gap: 10 }}>
          {stepIndex > 0 ? (
            <PrimaryButton label="Back" icon="chevron-left" variant="outline" onPress={goBack} style={{ flex: 1 }} />
          ) : null}
          {step !== "review" ? (
            <PrimaryButton
              label="Continue"
              icon="chevron-right"
              variant="gold"
              onPress={goNext}
              disabled={!canAdvance}
              style={{ flex: 2 }}
            />
          ) : (
            <PrimaryButton
              label={`Submit to ${selectedDsps.length} store${selectedDsps.length === 1 ? "" : "s"}`}
              icon="upload-cloud"
              variant="gold"
              size="lg"
              onPress={submit}
              loading={submitting}
              disabled={submitting || !coverObjectPath || selectedDsps.length === 0}
              style={{ flex: 2 }}
            />
          )}
        </View>
      </View>
    </View>
  );
}

// --- helpers ---------------------------------------------------------------

function pickBestDspFormat(allowed: readonly AudioFormat[]): AudioFormat {
  // Prefer the highest DSP-ready format the user's plan allows. Falls back to
  // mp3 when the user is on Free/Riser; the Cover step will surface a warning.
  const wanted: AudioFormat[] = ["wav24", "aiff", "wav16"];
  for (const w of wanted) if (allowed.includes(w)) return w;
  return "mp3";
}

function tierForFormat(f: AudioFormat): string {
  if (f === "wav24" || f === "aiff") return "Mogul";
  if (f === "wav16") return "Pro";
  return "Free";
}

function deriveObjectKey(audioUrl: string, format: AudioFormat): string {
  // audioUrl looks like `/api/songs/<file>.<ext>`; the server stores the
  // master under `songs/<file>.<ext>`. We swap the extension if the user
  // re-picked a different format than the streaming preview.
  const file = audioUrl.split("/").pop() ?? "";
  const base = file.replace(/\.(mp3|wav|aif|aiff)$/i, "");
  const ext = format === "mp3" ? "mp3" : format === "aiff" ? "aif" : "wav";
  return `songs/${base}.${ext}`;
}

// --- subcomponents ---------------------------------------------------------

function ProgressBar({ step, total }: { step: number; total: number }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", gap: 6, marginBottom: 18 }}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 4,
            borderRadius: 2,
            backgroundColor: i <= step ? colors.primary : colors.input,
          }}
        />
      ))}
    </View>
  );
}

function SectionTitle({ title, caption }: { title: string; caption?: string }) {
  const colors = useColors();
  return (
    <View>
      <Text style={{ fontFamily: "Inter_700Bold", fontSize: 18, color: colors.foreground }}>
        {title}
      </Text>
      {caption ? (
        <Text style={{ fontFamily: "Inter_500Medium", fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text
        style={{
          fontFamily: "Inter_600SemiBold",
          fontSize: 12,
          letterSpacing: 0.4,
          textTransform: "uppercase",
          color: colors.mutedForeground,
        }}
      >
        {label}
      </Text>
      {children}
    </View>
  );
}

function PillRow({
  values,
  selected,
  onSelect,
  accent,
}: {
  values: readonly string[];
  selected: string;
  onSelect: (v: string) => void;
  accent?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {values.map((v) => {
        const sel = selected === v;
        return (
          <Pressable
            key={v}
            onPress={() => onSelect(v)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              borderWidth: 1,
              backgroundColor: sel ? (accent ? colors.accent : colors.primary) : colors.card,
              borderColor: sel ? "transparent" : colors.border,
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 13,
                color: sel ? (accent ? colors.accentForeground : colors.primaryForeground) : colors.foreground,
              }}
            >
              {v}
            </Text>
          </Pressable>
        );
      })}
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
      style={{
        flex: 1,
        padding: 16,
        backgroundColor: colors.card,
        borderColor: selected ? colors.primary : colors.border,
        borderWidth: selected ? 1.5 : 1,
        borderRadius: colors.radius,
        gap: 8,
      }}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: selected ? colors.primary : colors.primary + "22",
        }}
      >
        <Feather name={icon} size={16} color={selected ? "white" : colors.primary} />
      </View>
      <Text style={{ fontFamily: "Inter_700Bold", fontSize: 14, color: colors.foreground }}>{label}</Text>
      <Text style={{ fontFamily: "Inter_500Medium", fontSize: 12, color: colors.mutedForeground }}>{caption}</Text>
    </Pressable>
  );
}

function ReviewSummary(props: {
  track: { title: string; coverIndex: number };
  title: string;
  primaryArtist: string;
  features: string;
  genre: string;
  mood: string;
  language: string;
  explicit: boolean;
  labelName: string;
  copyright: string;
  coverPreviewUri: string | null;
  audioFormat: AudioFormat;
  selectedDsps: Plat[];
  release: "now" | "schedule";
  scheduleDate: number;
  socialCount: number;
}) {
  const colors = useColors();
  const items: { label: string; value: string }[] = [
    { label: "Track", value: props.title },
    { label: "Artist", value: props.primaryArtist + (props.features ? ` ft. ${props.features}` : "") },
    { label: "Genre / mood", value: `${props.genre} · ${props.mood}` },
    { label: "Language", value: props.language },
    { label: "Explicit", value: props.explicit ? "Yes" : "No" },
    { label: "Label", value: props.labelName },
    { label: "Copyright", value: props.copyright },
    { label: "Master format", value: FORMAT_LABELS[props.audioFormat] },
    { label: "Stores", value: props.selectedDsps.join(", ") },
    {
      label: "Release",
      value: props.release === "now" ? "ASAP (1-2 days)" : formatDate(props.scheduleDate),
    },
    { label: "Socials attached", value: `${props.socialCount}/5` },
  ];
  return (
    <View style={{ gap: 12 }}>
      <SectionTitle title="Review & submit" caption="Check everything carefully — once delivered, takedowns can take days." />
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        {props.coverPreviewUri ? (
          <Image
            source={{ uri: props.coverPreviewUri }}
            style={{ width: 88, height: 88, borderRadius: 12 }}
          />
        ) : (
          <Cover index={props.track.coverIndex} size={88} />
        )}
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.foreground, fontFamily: "Inter_700Bold", fontSize: 18 }}>
            {props.title}
          </Text>
          <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium" }}>
            {props.primaryArtist}
          </Text>
        </View>
      </View>
      <View
        style={{
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: colors.radius,
          borderWidth: 1,
          padding: 14,
          gap: 8,
        }}
      >
        {items.map((it) => (
          <View key={it.label} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
            <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 12 }}>
              {it.label}
            </Text>
            <Text
              style={{
                flex: 1,
                color: colors.foreground,
                fontFamily: "Inter_600SemiBold",
                fontSize: 12,
                textAlign: "right",
              }}
              numberOfLines={2}
            >
              {it.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function styleInput(colors: ReturnType<typeof useColors>) {
  return {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    backgroundColor: colors.input,
    borderColor: colors.border,
    borderRadius: colors.radius,
    color: colors.foreground,
  } as const;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 8 },
  consentRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  coverPicker: { borderWidth: 1, overflow: "hidden", position: "relative" },
  coverOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  formatRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderWidth: 1 },
  warn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderWidth: 1,
  },
  platformRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderWidth: 1 },
  platformIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  socialRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderWidth: 1 },
  empty: { flexDirection: "row", alignItems: "center", gap: 10, padding: 16, borderWidth: 1 },
  footer: {
    padding: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
});
