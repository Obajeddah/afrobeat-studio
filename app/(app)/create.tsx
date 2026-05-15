import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AudioPlayer } from "@/components/AudioPlayer";
import { Cover, CoverCount } from "@/components/Cover";
import { Pill } from "@/components/Pill";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useApp, useTierLimits } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import {
  composeMusic,
  FormatLockedError,
  generateSongwriterPayload,
  getAbsoluteAudioUrl,
  getMyVoiceprint,
  getVoiceLibrary,
  getPrTeaser,
  QuotaExceededError,
  type PrTeaserResponse,
  type SongwriterPayload,
} from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { GENRES, MOODS } from "@/lib/seed";
import {
  AudioFormat,
  FORMAT_LABELS,
  FORMATS_BY_TIER,
  Genre,
  Mood,
  VoiceLibraryItem,
  Voiceprint,
} from "@/lib/types";

type Step = "brief" | "generating" | "preview";
type Stage = "writing" | "producing";

export default function CreateScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addTrack, profile, subscription } = useApp();
  const tier = useTierLimits();
  const params = useLocalSearchParams<{
    prompt?: string;
    genre?: string;
    mood?: string;
  }>();

  const [step, setStep] = useState<Step>("brief");
  const [genre, setGenre] = useState<Genre>(
    (params.genre as Genre) || "Afrobeats",
  );
  const [mood, setMood] = useState<Mood>((params.mood as Mood) || "Vibey");
  const [prompt, setPrompt] = useState(params.prompt || "");
  const [hook, setHook] = useState("");
  const [coverIndex, setCoverIndex] = useState(0);
  const [stage, setStage] = useState<Stage>("writing");
  const [progress, setProgress] = useState(0);
  const [generated, setGenerated] = useState<SongwriterPayload | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Soft warning surfaced to the user when the server delivered an MP3
  // preview but the lossless transcode (WAV/AIFF) failed. The user still
  // gets a usable take but should know the master they asked for is not
  // the one they will save into their library.
  const [formatNotice, setFormatNotice] = useState<string | null>(null);

  // Teaser Analysis for Free users — shown after generation completes
  const [teaserData, setTeaserData] = useState<PrTeaserResponse | null>(null);
  const [showTeaser, setShowTeaser] = useState(false);
  const [teaserLoading, setTeaserLoading] = useState(false);

  // Voice + master format pickers. We hydrate the curated voice library and
  // the user's voiceprint (if cloned) on mount so the "Voice" picker shows
  // the right options for their plan.
  const [library, setLibrary] = useState<VoiceLibraryItem[]>([]);
  const [voiceprint, setVoiceprint] = useState<Voiceprint | null>(null);
  // voiceKey is either "default" or a string id matching a library voice or
  // the cloned voiceprint. We keep it as a string so it round-trips cleanly
  // through state and into the compose-music API call.
  const [voiceKey, setVoiceKey] = useState<string>("default");
  const tierFormats = FORMATS_BY_TIER[subscription.tier] ?? ["mp3"];
  const [format, setFormat] = useState<AudioFormat>(
    tierFormats[tierFormats.length - 1] ?? "mp3",
  );

  useEffect(() => {
    void (async () => {
      try {
        const [lib, vp] = await Promise.all([
          getVoiceLibrary(),
          getMyVoiceprint().catch(() => null),
        ]);
        setLibrary(lib);
        setVoiceprint(vp);
      } catch (e) {
        // Non-fatal: the user just falls back to the default voice. The
        // Studio engine will still produce audio.
        console.warn("voice library load failed", e);
      }
    })();
  }, []);

  const totalCovers = CoverCount();
  const insetBottom = insets.bottom;
  const requestRef = useRef(0);

  useEffect(() => {
    if (step !== "generating") return;
    setStage("writing");
    setProgress(0);
    setError(null);
    setFormatNotice(null);
    setAudioUrl(null);
    const myRequest = ++requestRef.current;

    let stageStart = Date.now();
    const interval = setInterval(() => {
      const elapsed = (Date.now() - stageStart) / 1000;
      const eased = 1 - Math.exp(-elapsed / 12);
      setProgress(Math.min(0.92, eased));
    }, 150);

    (async () => {
      try {
        // Stage 1: write the song
        const songwriterPayload = await generateSongwriterPayload({
          prompt,
          genre,
          mood,
          hook: hook || undefined,
          artistName: profile.stageName,
        });
        if (myRequest !== requestRef.current) return;

        setGenerated(songwriterPayload);
        if (Platform.OS !== "web") {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }

        // Stage 2: produce the audio
        setStage("producing");
        setProgress(0);
        stageStart = Date.now();

        // Map our local voiceKey state into composeMusic params. "default"
        // means no override; anything else is either the user's cloned
        // voiceprint id or one of the curated library voices.
        let voiceId: string | undefined;
        let voiceLabel: string | undefined;
        if (voiceKey !== "default") {
          if (voiceprint && voiceKey === voiceprint.voiceId) {
            voiceId = voiceprint.voiceId;
            voiceLabel = voiceprint.voiceName;
          } else {
            const libVoice = library.find((v) => v.id === voiceKey);
            if (libVoice) {
              voiceId = libVoice.id;
              voiceLabel = libVoice.name;
            }
          }
        }

        const compose = await composeMusic({
          prompt,
          genre,
          mood,
          bpm: songwriterPayload.bpm,
          arrangement: songwriterPayload.arrangement,
          instrumentation: songwriterPayload.instrumentation,
          lyrics: songwriterPayload.lyrics,
          durationMs: 30000,
          // Server reads the user's tier + monthly quota from the DB now;
          // the client used to forward it as a header but that was trivially
          // spoofable.
          format,
          voiceId,
          voiceLabel,
        });
        if (myRequest !== requestRef.current) return;

        // Prefer the explicit MP3 preview URL when the server provides it.
        // Lossless masters (WAV/AIFF) cannot be streamed inline by every
        // platform, so the server hands us a sibling MP3 just for preview.
        const playableUrl = compose.previewMp3Url ?? compose.audioUrl;
        setAudioUrl(getAbsoluteAudioUrl(playableUrl));
        if (compose.transcodeFailed && compose.message) {
          setFormatNotice(compose.message);
        }
        setProgress(1);
        if (Platform.OS !== "web") {
          void Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success,
          );
        }
        setTimeout(() => {
          if (myRequest === requestRef.current) {
            setStep("preview");
            // For Free users, automatically trigger the Teaser Analysis
            // to show them their Viral Potential Score.
            if (subscription.tier === "Free") {
              setTeaserLoading(true);
              setShowTeaser(true);
              void getPrTeaser({
                trackId: compose.songId,
                genre,
                mood,
                bpm: songwriterPayload.bpm,
              })
                .then((data) => {
                  setTeaserData(data);
                })
                .catch(() => {
                  // Teaser is non-critical — close on failure
                  setShowTeaser(false);
                })
                .finally(() => {
                  setTeaserLoading(false);
                });
            }
          }
        }, 400);
      } catch (err) {
        if (myRequest !== requestRef.current) return;
        const message =
          err instanceof QuotaExceededError
            ? `${err.message} Upgrade your plan to keep creating.`
            : err instanceof FormatLockedError
              ? `${err.message} Pick MP3 or upgrade your plan.`
              : err instanceof Error
                ? err.message
                : "Generation failed";
        setError(message);
        setProgress(0);
        if (Platform.OS !== "web") {
          void Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Error,
          );
        }
        if (err instanceof QuotaExceededError) {
          setTimeout(() => {
            if (myRequest === requestRef.current) {
              setStep("brief");
              router.push("/subscription");
            }
          }, 1800);
        } else {
          setTimeout(() => {
            if (myRequest === requestRef.current) setStep("brief");
          }, 2000);
        }
      }
    })();

    return () => {
      clearInterval(interval);
    };
  }, [step, prompt, genre, mood, hook, profile.stageName]);

  const handleGenerate = () => {
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }
    setCoverIndex(Math.floor(Math.random() * totalCovers));
    setGenerated(null);
    setStep("generating");
  };

  const handleSave = () => {
    if (!generated) return;
    const t = addTrack({
      title: generated.title,
      artistName: profile.stageName,
      genre,
      mood,
      bpm: generated.bpm,
      durationSec: generated.durationSec,
      coverIndex,
      lyricsHook: generated.lyrics.chorus.split("\n")[0],
      lyrics: generated.lyrics,
      arrangement: generated.arrangement,
      instrumentation: generated.instrumentation,
      marketingBlurb: generated.marketingBlurb,
      audioUrl: audioUrl ?? undefined,
    });
    router.replace(`/track/${t.id}`);
  };

  const handleRegen = () => {
    setCoverIndex((coverIndex + 1) % totalCovers);
    setGenerated(null);
    setAudioUrl(null);
    setStep("generating");
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={
          step === "preview"
            ? "Your new track"
            : step === "generating"
              ? "Producing..."
              : "New AI Track"
        }
        showBack
      />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insetBottom + 40 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {step === "brief" ? (
          <BriefStep
            genre={genre}
            setGenre={setGenre}
            mood={mood}
            setMood={setMood}
            prompt={prompt}
            setPrompt={setPrompt}
            hook={hook}
            setHook={setHook}
            tierLabel={tier.tier}
            error={error}
            voiceKey={voiceKey}
            setVoiceKey={setVoiceKey}
            voiceprint={voiceprint}
            library={library}
            format={format}
            setFormat={setFormat}
            tierFormats={tierFormats}
            userTier={subscription.tier}
            onVoiceLocked={() => router.push("/subscription")}
          />
        ) : null}

        {step === "generating" ? (
          <GeneratingStep
            stage={stage}
            progress={progress}
            genre={genre}
            mood={mood}
            prompt={prompt}
            error={error}
          />
        ) : null}

        {step === "preview" && generated ? (
          <PreviewStep
            payload={generated}
            genre={genre}
            mood={mood}
            coverIndex={coverIndex}
            artistName={profile.stageName}
            audioUrl={audioUrl}
            formatNotice={formatNotice}
          />
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.border,
            paddingBottom: insetBottom + 12,
          },
        ]}
      >
        {step === "brief" ? (
          <PrimaryButton
            label="Generate Track"
            icon="zap"
            size="lg"
            onPress={handleGenerate}
            disabled={!prompt.trim()}
          />
        ) : null}
        {step === "preview" && generated ? (
          <View style={{ gap: 10 }}>
            {/* For Free users — show the Teaser Analysis chip when available */}
            {subscription.tier === "Free" && teaserData ? (
              <Pressable
                onPress={() => setShowTeaser(true)}
                style={teaserStyles.teaserChip}
              >
                <LinearGradient
                  colors={["#ec4899", "#a855f7"]}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                />
                <Feather name="trending-up" size={14} color="#fff" />
                <Text style={teaserStyles.chipText}>
                  Viral Score: {teaserData.viralPotentialScore}/100 · Tap to unlock full report
                </Text>
                <Feather name="chevron-up" size={14} color="#fff" />
              </Pressable>
            ) : null}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <PrimaryButton
                label="Regenerate"
                icon="refresh-cw"
                variant="outline"
                onPress={handleRegen}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                label="Save & Distribute"
                icon="check"
                variant="gold"
                onPress={handleSave}
                style={{ flex: 1.5 }}
              />
            </View>
          </View>
        ) : null}
      </View>

      {/* Teaser Analysis Modal — shown to Free users after generation */}
      <TeaserSheet
        visible={showTeaser}
        loading={teaserLoading}
        data={teaserData}
        onClose={() => setShowTeaser(false)}
        onUpgrade={() => {
          setShowTeaser(false);
          router.push("/subscription");
        }}
      />
    </View>
  );
}

function BriefStep({
  genre,
  setGenre,
  mood,
  setMood,
  prompt,
  setPrompt,
  hook,
  setHook,
  tierLabel,
  error,
  voiceKey,
  setVoiceKey,
  voiceprint,
  library,
  format,
  setFormat,
  tierFormats,
  userTier,
  onVoiceLocked,
}: {
  genre: Genre;
  setGenre: (g: Genre) => void;
  mood: Mood;
  setMood: (m: Mood) => void;
  prompt: string;
  setPrompt: (p: string) => void;
  hook: string;
  setHook: (h: string) => void;
  tierLabel: string;
  error: string | null;
  voiceKey: string;
  setVoiceKey: (v: string) => void;
  voiceprint: Voiceprint | null;
  library: VoiceLibraryItem[];
  format: AudioFormat;
  setFormat: (f: AudioFormat) => void;
  tierFormats: readonly AudioFormat[];
  userTier: string;
  onVoiceLocked: () => void;
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 24 }}>
      {error ? (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.destructive + "20",
              borderColor: colors.destructive + "55",
              borderRadius: colors.radius,
            },
          ]}
        >
          <Feather
            name="alert-triangle"
            size={16}
            color={colors.destructive}
          />
          <Text style={{ color: colors.destructive, flex: 1, fontFamily: "Inter_600SemiBold", fontSize: 13 }}>
            {error}
          </Text>
        </View>
      ) : null}
      <View
        style={[
          styles.brandPanel,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius,
          },
        ]}
      >
        <View
          style={[
            styles.brandIcon,
            { backgroundColor: colors.primary + "22" },
          ]}
        >
          <Feather name="zap" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.brandTitle, { color: colors.foreground }]}>
            Studio engine · {tierLabel}
          </Text>
          <Text style={[styles.brandSub, { color: colors.mutedForeground }]}>
            Real AI writes your title, lyrics, arrangement notes, and a
            release-ready blurb. Take it straight into your studio session.
          </Text>
        </View>
      </View>

      <Field label="Describe the song">
        <TextInput
          value={prompt}
          onChangeText={setPrompt}
          placeholder="e.g. Smooth Amapiano with log drum, soulful Afrobeats vocals, late-night Lagos vibe"
          placeholderTextColor={colors.mutedForeground}
          multiline
          style={[
            styles.textarea,
            {
              backgroundColor: colors.input,
              borderColor: colors.border,
              borderRadius: colors.radius,
              color: colors.foreground,
            },
          ]}
        />
      </Field>

      <Field label="Genre" caption="Pick the sonic foundation">
        <View style={styles.pillWrap}>
          {GENRES.map((g) => (
            <Pill
              key={g}
              label={g}
              selected={genre === g}
              onPress={() => setGenre(g)}
            />
          ))}
        </View>
      </Field>

      <Field label="Mood" caption="The feeling listeners should walk away with">
        <View style={styles.pillWrap}>
          {MOODS.map((m) => (
            <Pill
              key={m}
              label={m}
              selected={mood === m}
              variant="accent"
              onPress={() => setMood(m)}
            />
          ))}
        </View>
      </Field>

      <Field
        label="Hook line (optional)"
        caption="A lyric line you want the AI to build the chorus around"
      >
        <TextInput
          value={hook}
          onChangeText={setHook}
          placeholder="e.g. All I want is the soft life baby"
          placeholderTextColor={colors.mutedForeground}
          style={[
            styles.input,
            {
              backgroundColor: colors.input,
              borderColor: colors.border,
              borderRadius: colors.radius,
              color: colors.foreground,
            },
          ]}
        />
      </Field>

      <Field
        label="Lead vocal"
        caption={
          voiceprint
            ? "Pick a voice or use your cloned voice saved to your profile."
            : userTier === "Free"
              ? "1 voice included. Upgrade to Riser or Pro for more voices."
              : "Pick a voice. Clone your personal voice on Pro or Mogul."
        }
      >
        <View style={styles.pillWrap}>
          <Pill
            label="Studio default"
            selected={voiceKey === "default"}
            variant="accent"
            onPress={() => setVoiceKey("default")}
          />
          {voiceprint ? (
            <Pill
              label={`My voice · ${voiceprint.voiceName}`}
              selected={voiceKey === voiceprint.voiceId}
              variant="accent"
              onPress={() => setVoiceKey(voiceprint.voiceId)}
            />
          ) : null}
          {library.map((v) => (
            <Pill
              key={v.id}
              label={v.locked ? `${v.name} · locked` : `${v.name} · ${v.kind}`}
              selected={!v.locked && voiceKey === v.id}
              variant="accent"
              onPress={() => {
                if (!v.locked) setVoiceKey(v.id);
                else onVoiceLocked();
              }}
            />
          ))}
        </View>
      </Field>

      <Field
        label="Master format"
        caption={`Available on ${tierLabel}: ${tierFormats
          .map((f) => FORMAT_LABELS[f])
          .join(" · ")}`}
      >
        <View style={styles.pillWrap}>
          {(["mp3", "wav16", "wav24", "aiff"] as AudioFormat[]).map((f) => {
            const allowed = tierFormats.includes(f);
            return (
              <Pill
                key={f}
                label={
                  allowed ? FORMAT_LABELS[f] : `${FORMAT_LABELS[f]} · locked`
                }
                selected={format === f}
                variant="accent"
                onPress={() => {
                  if (allowed) setFormat(f);
                }}
              />
            );
          })}
        </View>
      </Field>
    </View>
  );
}

function GeneratingStep({
  stage,
  progress,
  genre,
  mood,
  prompt,
  error,
}: {
  stage: Stage;
  progress: number;
  genre: Genre;
  mood: Mood;
  prompt: string;
  error: string | null;
}) {
  const colors = useColors();
  const writingStages = [
    "Studying your brief",
    "Sketching melody & BPM",
    "Writing verses & chorus",
    "Producing arrangement notes",
  ];
  const producingStages = [
    "Loading instruments",
    "Recording the groove",
    "Layering vocals",
    "Mixing & mastering",
  ];
  const stages = stage === "writing" ? writingStages : producingStages;
  const currentStage = Math.min(
    stages.length - 1,
    Math.floor(progress * stages.length),
  );
  const stageHeading = stage === "writing" ? "Writing your song" : "Producing the audio";

  return (
    <View style={{ alignItems: "center", paddingVertical: 30, gap: 24 }}>
      <View style={styles.genRing}>
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientMid, colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.genRingFill,
            { transform: [{ rotate: `${progress * 360}deg` }] },
          ]}
        />
        <View
          style={[
            styles.genRingInner,
            { backgroundColor: colors.background },
          ]}
        >
          <Text style={[styles.genPct, { color: colors.foreground }]}>
            {Math.round(progress * 100)}%
          </Text>
          <ActivityIndicator color={colors.primary} style={{ marginTop: 8 }} />
        </View>
      </View>
      <View style={{ alignItems: "center", gap: 6 }}>
        <Text style={[styles.genStageHead, { color: colors.primary }]}>
          {error ? "" : stageHeading}
        </Text>
        <Text style={[styles.genTitle, { color: colors.foreground }]}>
          {error ? "Something went wrong" : stages[currentStage]}
        </Text>
        <Text style={[styles.genCaption, { color: colors.mutedForeground }]}>
          {genre} · {mood}
        </Text>
      </View>
      <View
        style={[
          styles.brief,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius,
          },
        ]}
      >
        <Feather name="message-circle" size={14} color={colors.primary} />
        <Text
          style={[styles.briefText, { color: colors.mutedForeground }]}
          numberOfLines={3}
        >
          "{prompt}"
        </Text>
      </View>
      <View style={styles.stageList}>
        {stages.map((s, i) => (
          <View key={s} style={styles.stageRow}>
            <View
              style={[
                styles.stageDot,
                {
                  backgroundColor:
                    i < currentStage
                      ? colors.success
                      : i === currentStage
                        ? colors.primary
                        : colors.input,
                },
              ]}
            >
              {i < currentStage ? (
                <Feather name="check" size={10} color="white" />
              ) : null}
            </View>
            <Text
              style={[
                styles.stageLabel,
                {
                  color:
                    i <= currentStage
                      ? colors.foreground
                      : colors.mutedForeground,
                },
              ]}
            >
              {s}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function PreviewStep({
  payload,
  genre,
  mood,
  coverIndex,
  artistName,
  audioUrl,
  formatNotice,
}: {
  payload: SongwriterPayload;
  genre: Genre;
  mood: Mood;
  coverIndex: number;
  artistName: string;
  audioUrl: string | null;
  formatNotice: string | null;
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 20, alignItems: "center" }}>
      <Cover index={coverIndex} size={220} radius={20} glow />
      <View style={{ alignItems: "center", gap: 6 }}>
        <Text style={[styles.previewTitle, { color: colors.foreground }]}>
          {payload.title}
        </Text>
        <Text style={[styles.previewArtist, { color: colors.mutedForeground }]}>
          {artistName}
        </Text>
      </View>

      {formatNotice ? (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
              alignSelf: "stretch",
            },
          ]}
        >
          <Feather name="alert-triangle" size={16} color={colors.accent} />
          <Text
            style={{
              color: colors.foreground,
              fontFamily: "Inter_500Medium",
              fontSize: 12,
              flex: 1,
            }}
          >
            {formatNotice}
          </Text>
        </View>
      ) : null}

      {/* Real audio player */}
      {audioUrl ? (
        <AudioPlayer audioUrl={audioUrl} />
      ) : (
        <View
          style={[
            styles.player,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
              alignItems: "center",
              justifyContent: "center",
            },
          ]}
        >
          <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium" }}>
            Audio unavailable
          </Text>
        </View>
      )}

      {/* Stats */}
      <View
        style={[
          styles.statsCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius,
          },
        ]}
      >
        <Stat label="Genre" value={genre} />
        <Divider />
        <Stat label="Mood" value={mood} />
        <Divider />
        <Stat label="BPM" value={payload.bpm.toString()} />
        <Divider />
        <Stat label="Length" value={formatDuration(payload.durationSec)} />
      </View>

      {/* Lyrics */}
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
        <View style={styles.lyricsHead}>
          <Feather name="edit-3" size={16} color={colors.primary} />
          <Text style={[styles.lyricsHeadText, { color: colors.foreground }]}>
            Lyrics
          </Text>
        </View>
        <LyricSection label="Verse 1" text={payload.lyrics.verse1} />
        <LyricSection
          label="Chorus"
          text={payload.lyrics.chorus}
          highlight
        />
        <LyricSection label="Verse 2" text={payload.lyrics.verse2} />
        <LyricSection label="Bridge" text={payload.lyrics.bridge} />
      </View>

      {/* Arrangement */}
      <View
        style={[
          styles.notesCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius,
          },
        ]}
      >
        <View style={styles.lyricsHead}>
          <Feather name="sliders" size={16} color={colors.accent} />
          <Text style={[styles.lyricsHeadText, { color: colors.foreground }]}>
            Producer's notes
          </Text>
        </View>
        <Text style={[styles.notesText, { color: colors.foreground }]}>
          {payload.arrangement}
        </Text>
        <View style={styles.instrumentRow}>
          {payload.instrumentation.map((inst) => (
            <View
              key={inst}
              style={[styles.instrumentChip, { borderColor: colors.border }]}
            >
              <Feather name="music" size={10} color={colors.accent} />
              <Text
                style={[styles.instrumentText, { color: colors.foreground }]}
              >
                {inst}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Marketing blurb */}
      <View
        style={[
          styles.blurbCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius,
          },
        ]}
      >
        <View style={styles.lyricsHead}>
          <Feather name="volume-2" size={16} color={colors.success} />
          <Text style={[styles.lyricsHeadText, { color: colors.foreground }]}>
            Release blurb
          </Text>
        </View>
        <Text style={[styles.blurbText, { color: colors.mutedForeground }]}>
          {payload.marketingBlurb}
        </Text>
      </View>
    </View>
  );
}

function LyricSection({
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
    <View style={styles.lyricSection}>
      <Text
        style={[
          styles.lyricLabel,
          { color: highlight ? colors.primary : colors.mutedForeground },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.lyricText,
          {
            color: highlight ? colors.foreground : colors.foreground,
            fontFamily: highlight ? "Inter_700Bold" : "Inter_500Medium",
          },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

function Field({
  label,
  caption,
  children,
}: {
  label: string;
  caption?: string;
  children: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 8 }}>
      <View>
        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
          {label}
        </Text>
        {caption ? (
          <Text style={[styles.fieldCaption, { color: colors.mutedForeground }]}>
            {caption}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
        {label}
      </Text>
      <Text style={[styles.statValue, { color: colors.foreground }]}>
        {value}
      </Text>
    </View>
  );
}

function Divider() {
  const colors = useColors();
  return (
    <View style={{ width: 1, height: 28, backgroundColor: colors.border }} />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 24 },
  errorBanner: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    padding: 12,
    borderWidth: 1,
  },
  brandPanel: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    borderWidth: 1,
    alignItems: "center",
  },
  brandIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  brandSub: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  fieldLabel: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    letterSpacing: -0.2,
  },
  fieldCaption: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    marginTop: 2,
  },
  textarea: {
    minHeight: 110,
    padding: 14,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    borderWidth: 1,
    textAlignVertical: "top",
    lineHeight: 20,
  },
  input: {
    padding: 14,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    borderWidth: 1,
  },
  pillWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  footer: {
    padding: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  // Generating
  genRing: {
    width: 180,
    height: 180,
    borderRadius: 90,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  genRingFill: {
    ...StyleSheet.absoluteFillObject,
  },
  genRingInner: {
    width: 156,
    height: 156,
    borderRadius: 78,
    alignItems: "center",
    justifyContent: "center",
  },
  genPct: {
    fontFamily: "Inter_700Bold",
    fontSize: 36,
    letterSpacing: -1,
  },
  genTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
  },
  genCaption: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
  genStageHead: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  brief: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderWidth: 1,
    alignItems: "flex-start",
    alignSelf: "stretch",
  },
  briefText: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    lineHeight: 18,
    fontStyle: "italic",
  },
  stageList: {
    alignSelf: "stretch",
    gap: 12,
    paddingHorizontal: 8,
  },
  stageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stageDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  stageLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
  // Preview
  previewTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    letterSpacing: -0.5,
    textAlign: "center",
  },
  previewArtist: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
  },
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
  playerCtrl: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
  },
  playBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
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
  statsCard: {
    alignSelf: "stretch",
    flexDirection: "row",
    paddingVertical: 14,
    borderWidth: 1,
    alignItems: "center",
  },
  statLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  statValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    marginTop: 4,
  },
  // Lyrics
  lyricsCard: {
    alignSelf: "stretch",
    padding: 18,
    borderWidth: 1,
    gap: 16,
  },
  lyricsHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  lyricsHeadText: {
    fontFamily: "Inter_700Bold",
    fontSize: 15,
  },
  lyricSection: {
    gap: 6,
  },
  lyricLabel: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  lyricText: {
    fontSize: 14,
    lineHeight: 22,
  },
  // Notes
  notesCard: {
    alignSelf: "stretch",
    padding: 18,
    borderWidth: 1,
    gap: 12,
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
  // Blurb
  blurbCard: {
    alignSelf: "stretch",
    padding: 18,
    borderWidth: 1,
    gap: 10,
  },
  blurbText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    fontStyle: "italic",
    lineHeight: 19,
  },
});

// ---------------------------------------------------------------------------
// Teaser Analysis Sheet
// Shown to Free users immediately after a track is generated.
// Reveals the Viral Potential Score; strategy/hashtags are blurred.
// ---------------------------------------------------------------------------
function TeaserSheet({
  visible,
  loading,
  data,
  onClose,
  onUpgrade,
}: {
  visible: boolean;
  loading: boolean;
  data: PrTeaserResponse | null;
  onClose: () => void;
  onUpgrade: () => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={teaserStyles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[teaserStyles.sheet, { paddingBottom: insets.bottom + 24 }]}>

          {/* Handle */}
          <View style={teaserStyles.handle} />

          {/* Loading state */}
          {loading && !data ? (
            <View style={teaserStyles.loadingWrap}>
              <ActivityIndicator color="#ec4899" size="large" />
              <Text style={teaserStyles.loadingText}>Running Viral DNA scan…</Text>
            </View>
          ) : null}

          {/* Data ready */}
          {data ? (
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Score badge */}
              <View style={teaserStyles.scoreBadgeWrap}>
                <View style={teaserStyles.scoreBadge}>
                  <LinearGradient
                    colors={["#ec4899", "#a855f7"]}
                    style={StyleSheet.absoluteFill}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  />
                  <Text style={teaserStyles.scoreNumber}>{data.viralPotentialScore}</Text>
                  <Text style={teaserStyles.scoreOutOf}>/100</Text>
                </View>
                <Text style={teaserStyles.scoreLabel}>{data.scoreLabel}</Text>
                <Text style={teaserStyles.vibePreview}>"{data.vibePreview}"</Text>
              </View>

              {/* Locked: Full Strategy */}
              <View style={teaserStyles.lockedSection}>
                <View style={teaserStyles.lockedHeader}>
                  <Feather name="lock" size={13} color="#a855f7" />
                  <Text style={teaserStyles.lockedTitle}>Full Viral Strategy</Text>
                </View>
                <View style={teaserStyles.blurredContent}>
                  <Text style={teaserStyles.blurredText}>{data.lockedFields.fullStrategy}</Text>
                </View>
              </View>

              {/* Locked: Hashtag Pack */}
              <View style={teaserStyles.lockedSection}>
                <View style={teaserStyles.lockedHeader}>
                  <Feather name="lock" size={13} color="#a855f7" />
                  <Text style={teaserStyles.lockedTitle}>Hashtag Pack (5 tags)</Text>
                </View>
                <View style={teaserStyles.blurredRow}>
                  {data.lockedFields.hashtags.map((h, i) => (
                    <View key={i} style={teaserStyles.hashtagChip}>
                      <Text style={teaserStyles.blurredText}>{h}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Locked: Audience Clusters */}
              <View style={teaserStyles.lockedSection}>
                <View style={teaserStyles.lockedHeader}>
                  <Feather name="lock" size={13} color="#a855f7" />
                  <Text style={teaserStyles.lockedTitle}>Target Audience Clusters</Text>
                </View>
                {data.lockedFields.audienceClusters.map((c, i) => (
                  <View key={i} style={teaserStyles.blurredRow}>
                    <View style={teaserStyles.blurredContent}>
                      <Text style={teaserStyles.blurredText}>{c}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Locked: 7-day Content Schedule */}
              <View style={teaserStyles.lockedSection}>
                <View style={teaserStyles.lockedHeader}>
                  <Feather name="lock" size={13} color="#a855f7" />
                  <Text style={teaserStyles.lockedTitle}>7-Day Content Calendar</Text>
                </View>
                <View style={teaserStyles.blurredContent}>
                  <Text style={teaserStyles.blurredText}>{data.lockedFields.contentSchedule}</Text>
                </View>
              </View>

              {/* Upgrade CTA */}
              <Pressable
                onPress={onUpgrade}
                style={({ pressed }) => [
                  teaserStyles.upgradeBtn,
                  pressed && { opacity: 0.9 },
                ]}
              >
                <LinearGradient
                  colors={["#ec4899", "#a855f7"]}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                />
                <Feather name="zap" size={16} color="#fff" />
                <Text style={teaserStyles.upgradeBtnText}>Unlock Full Report — Upgrade</Text>
              </Pressable>

              <Text style={teaserStyles.upgradeNote}>{data.upgradeMessage}</Text>

              <Pressable onPress={onClose} style={teaserStyles.closeBtn}>
                <Text style={teaserStyles.closeBtnText}>Continue with free preview</Text>
              </Pressable>
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const teaserStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#070018",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: "85%",
    borderTopWidth: 1,
    borderTopColor: "rgba(124,58,237,0.4)",
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignSelf: "center",
    marginBottom: 20,
  },
  loadingWrap: {
    alignItems: "center",
    paddingVertical: 40,
    gap: 14,
  },
  loadingText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: "rgba(255,255,255,0.55)",
  },
  // Score
  scoreBadgeWrap: {
    alignItems: "center",
    marginBottom: 24,
    gap: 8,
  },
  scoreBadge: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    flexDirection: "row",
    alignContent: "center",
    marginBottom: 4,
  },
  scoreNumber: {
    fontFamily: "Inter_700Bold",
    fontSize: 42,
    color: "#fff",
    lineHeight: 50,
  },
  scoreOutOf: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: "rgba(255,255,255,0.7)",
    alignSelf: "flex-end",
    marginBottom: 8,
  },
  scoreLabel: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    color: "#fff",
  },
  vibePreview: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: "#a855f7",
    fontStyle: "italic",
  },
  // Locked sections
  lockedSection: {
    marginBottom: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(168,85,247,0.2)",
    padding: 14,
    backgroundColor: "rgba(168,85,247,0.05)",
  },
  lockedHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  lockedTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: "#a855f7",
  },
  blurredContent: {
    backgroundColor: "rgba(168,85,247,0.1)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  blurredRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  blurredText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: "rgba(168,85,247,0.5)",
    letterSpacing: 1,
  },
  hashtagChip: {
    backgroundColor: "rgba(168,85,247,0.1)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(168,85,247,0.2)",
  },
  // Upgrade CTA
  upgradeBtn: {
    height: 54,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    overflow: "hidden",
    marginTop: 8,
    marginBottom: 12,
  },
  upgradeBtnText: {
    fontFamily: "Inter_700Bold",
    fontSize: 15,
    color: "#fff",
  },
  upgradeNote: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: "rgba(255,255,255,0.4)",
    textAlign: "center",
    marginBottom: 16,
    lineHeight: 18,
  },
  closeBtn: {
    alignItems: "center",
    paddingVertical: 8,
    marginBottom: 8,
  },
  closeBtnText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: "rgba(255,255,255,0.4)",
  },
  // Teaser chip on the footer
  teaserChip: {
    height: 42,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    overflow: "hidden",
    paddingHorizontal: 14,
  },
  chipText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: "#fff",
    flex: 1,
    textAlign: "center",
  },
});
