import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Cover, CoverCount } from "@/components/Cover";
import { Pill } from "@/components/Pill";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useApp, useTierLimits } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { formatDuration } from "@/lib/format";
import { GENRES, MOODS } from "@/lib/seed";
import type { Genre, Mood } from "@/lib/types";

type Step = "brief" | "generating" | "preview";

export default function CreateScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addTrack, profile } = useApp();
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
  const [bpm, setBpm] = useState(108);
  const [duration, setDuration] = useState(195);
  const [coverIndex, setCoverIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  const totalCovers = CoverCount();
  const isWeb = Platform.OS === "web";

  const generatedTitle = useMemo(() => {
    const adjectives = ["Soft", "Gold", "Lagos", "Cosmic", "Naija", "Velvet"];
    const nouns = ["Nights", "Dreams", "Sunrise", "Vibe", "Heart", "Run"];
    const seed = (prompt + genre + mood).length;
    return `${adjectives[seed % adjectives.length]} ${nouns[(seed * 3) % nouns.length]}`;
  }, [prompt, genre, mood]);

  useEffect(() => {
    if (step !== "generating") return;
    setProgress(0);
    const start = Date.now();
    const id = setInterval(() => {
      const elapsed = Date.now() - start;
      const p = Math.min(1, elapsed / 3500);
      setProgress(p);
      if (p >= 1) {
        clearInterval(id);
        setStep("preview");
        if (Platform.OS !== "web") {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      }
    }, 100);
    return () => clearInterval(id);
  }, [step]);

  const handleGenerate = () => {
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }
    setCoverIndex(Math.floor(Math.random() * totalCovers));
    setBpm(genre === "Amapiano" ? 112 : genre === "Afrobeats" ? 108 : 96);
    setStep("generating");
  };

  const handleSave = () => {
    const t = addTrack({
      title: generatedTitle,
      artistName: profile.stageName,
      genre,
      mood,
      bpm,
      durationSec: duration,
      coverIndex,
      lyricsHook: hook || undefined,
    });
    router.replace(`/track/${t.id}`);
  };

  const handleRegen = () => {
    setCoverIndex((coverIndex + 1) % totalCovers);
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
          { paddingBottom: insets.bottom + 40 },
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
          />
        ) : null}

        {step === "generating" ? (
          <GeneratingStep
            progress={progress}
            genre={genre}
            mood={mood}
            prompt={prompt}
          />
        ) : null}

        {step === "preview" ? (
          <PreviewStep
            title={generatedTitle}
            genre={genre}
            mood={mood}
            bpm={bpm}
            duration={duration}
            coverIndex={coverIndex}
            hook={hook}
            artistName={profile.stageName}
          />
        ) : null}
      </ScrollView>

      {/* Footer actions */}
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
        {step === "brief" ? (
          <PrimaryButton
            label="Generate Track"
            icon="zap"
            size="lg"
            onPress={handleGenerate}
            disabled={!prompt.trim()}
          />
        ) : null}
        {step === "preview" ? (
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
        ) : null}
      </View>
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
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 24 }}>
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
            Powered by an African-trained generative music model. Stems separated for
            vocals, drums, bass, and melody.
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

      <Field label="Hook line (optional)" caption="A lyric line to anchor the song">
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
    </View>
  );
}

function GeneratingStep({
  progress,
  genre,
  mood,
  prompt,
}: {
  progress: number;
  genre: Genre;
  mood: Mood;
  prompt: string;
}) {
  const colors = useColors();
  const stages = [
    "Translating your vibe",
    "Laying down the rhythm",
    "Crafting the melody",
    "Adding vocals & ad-libs",
    "Mastering for streaming",
  ];
  const currentStage = Math.min(stages.length - 1, Math.floor(progress * stages.length));

  return (
    <View style={{ alignItems: "center", paddingVertical: 30, gap: 24 }}>
      <View style={styles.genRing}>
        <LinearGradient
          colors={[colors.gradientStart, colors.gradientMid, colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.genRingFill, { transform: [{ rotate: `${progress * 360}deg` }] }]}
        />
        <View style={[styles.genRingInner, { backgroundColor: colors.background }]}>
          <Text style={[styles.genPct, { color: colors.foreground }]}>
            {Math.round(progress * 100)}%
          </Text>
          <ActivityIndicator color={colors.primary} style={{ marginTop: 8 }} />
        </View>
      </View>
      <View style={{ alignItems: "center", gap: 6 }}>
        <Text style={[styles.genTitle, { color: colors.foreground }]}>
          {stages[currentStage]}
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
  title,
  genre,
  mood,
  bpm,
  duration,
  coverIndex,
  hook,
  artistName,
}: {
  title: string;
  genre: Genre;
  mood: Mood;
  bpm: number;
  duration: number;
  coverIndex: number;
  hook: string;
  artistName: string;
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 20, alignItems: "center" }}>
      <Cover index={coverIndex} size={240} radius={20} glow />
      <View style={{ alignItems: "center", gap: 6 }}>
        <Text style={[styles.previewTitle, { color: colors.foreground }]}>
          {title}
        </Text>
        <Text style={[styles.previewArtist, { color: colors.mutedForeground }]}>
          {artistName}
        </Text>
      </View>

      {/* Player mock */}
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
          {Array.from({ length: 40 }).map((_, i) => {
            const h = 8 + Math.abs(Math.sin(i * 0.7) * 24) + (i % 5) * 2;
            return (
              <View
                key={i}
                style={{
                  width: 3,
                  height: h,
                  borderRadius: 2,
                  backgroundColor:
                    i < 12 ? colors.primary : colors.mutedForeground + "55",
                }}
              />
            );
          })}
        </View>
        <View style={styles.playerCtrl}>
          <Feather name="skip-back" size={22} color={colors.foreground} />
          <View
            style={[styles.playBtn, { backgroundColor: colors.primary }]}
          >
            <Feather name="play" size={22} color="white" />
          </View>
          <Feather name="skip-forward" size={22} color={colors.foreground} />
        </View>
        <View style={styles.timeRow}>
          <Text style={[styles.timeText, { color: colors.mutedForeground }]}>
            0:42
          </Text>
          <Text style={[styles.timeText, { color: colors.mutedForeground }]}>
            {formatDuration(duration)}
          </Text>
        </View>
      </View>

      {/* Track stats */}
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
        <Stat label="BPM" value={bpm.toString()} />
        <Divider />
        <Stat label="Length" value={formatDuration(duration)} />
      </View>

      {/* Stems */}
      <View
        style={[
          styles.stemsCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius,
          },
        ]}
      >
        <Text style={[styles.stemsTitle, { color: colors.foreground }]}>
          Stems available
        </Text>
        <View style={styles.stemsRow}>
          {[
            { label: "Vocals", icon: "mic" },
            { label: "Drums", icon: "circle" },
            { label: "Bass", icon: "minus" },
            { label: "Melody", icon: "music" },
          ].map((s) => (
            <View
              key={s.label}
              style={[styles.stemPill, { borderColor: colors.border }]}
            >
              <Feather
                name={s.icon as keyof typeof Feather.glyphMap}
                size={12}
                color={colors.primary}
              />
              <Text
                style={[styles.stemLabel, { color: colors.foreground }]}
              >
                {s.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {hook ? (
        <View
          style={[
            styles.hookCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <Feather name="message-square" size={16} color={colors.accent} />
          <Text style={[styles.hookText, { color: colors.foreground }]}>
            "{hook}"
          </Text>
        </View>
      ) : null}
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
  return <View style={{ width: 1, height: 28, backgroundColor: colors.border }} />;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 24 },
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

  // Generating step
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

  // Preview step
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
  stemsCard: {
    alignSelf: "stretch",
    padding: 16,
    borderWidth: 1,
    gap: 12,
  },
  stemsTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  stemsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  stemPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  stemLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
  },
  hookCard: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderWidth: 1,
  },
  hookText: {
    flex: 1,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    fontStyle: "italic",
    lineHeight: 19,
  },
});
