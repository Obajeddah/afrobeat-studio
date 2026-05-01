import { Feather } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AudioRecorder } from "@/components/AudioRecorder";
import { PrimaryButton } from "@/components/PrimaryButton";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import {
  cloneVoice,
  deleteMyVoiceprint,
  deleteSample,
  getMyVoiceprint,
  getVoiceLibrary,
  listSamples,
  uploadSample,
} from "@/lib/api";
import type {
  SampleKind,
  VoiceLibraryItem,
  VoiceSample,
  Voiceprint,
} from "@/lib/types";

const SAMPLE_LIMITS: Record<string, number> = {
  Free: 2,
  Riser: 5,
  Pro: 20,
  Mogul: 9999,
};

export default function VoiceScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { subscription } = useApp();

  const tier = subscription.tier;
  const isMogul = tier === "Mogul";
  const canRecordVoice = tier === "Pro" || tier === "Mogul";

  const [library, setLibrary] = useState<VoiceLibraryItem[]>([]);
  const [voiceprint, setVoiceprint] = useState<Voiceprint | null>(null);
  const [samples, setSamples] = useState<VoiceSample[]>([]);
  const [loading, setLoading] = useState(true);
  const [voiceName, setVoiceName] = useState("");
  const [consentChecked, setConsentChecked] = useState(false);
  const [cloning, setCloning] = useState(false);
  const [recordKind, setRecordKind] = useState<SampleKind>("voice");
  const [sampleName, setSampleName] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const [lib, vp, sm] = await Promise.all([
          getVoiceLibrary(),
          getMyVoiceprint(),
          listSamples(),
        ]);
        setLibrary(lib);
        setVoiceprint(vp);
        setSamples(sm);
      } catch (e) {
        console.warn("voice load failed", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const sampleLimit = SAMPLE_LIMITS[tier] ?? 2;
  const sampleQuotaText =
    tier === "Mogul"
      ? `${samples.length} saved · unlimited on Mogul`
      : `${samples.length} / ${sampleLimit} saved on ${tier}`;

  const handleClone = async (rec: { base64: string; mimeType: "audio/wav" | "audio/m4a" | "audio/mpeg"; durationMs: number }) => {
    if (!voiceName.trim()) {
      Alert.alert("Name your voice", "Add a name (e.g. 'My voice') before cloning.");
      return;
    }
    if (!consentChecked) {
      Alert.alert(
        "Consent required",
        "Please confirm the recording is your own voice and you consent to it being used for AI generation.",
      );
      return;
    }
    if (rec.durationMs < 8000) {
      Alert.alert("Too short", "ElevenLabs needs at least ~10 seconds of clean speech to learn your voice.");
      return;
    }
    setCloning(true);
    try {
      const vp = await cloneVoice({
        voiceName: voiceName.trim(),
        consentText: "I confirm this is my own voice and I consent to its use for AI generation.",
        audioBase64: rec.base64,
        mimeType: rec.mimeType,
        subscriptionTier: tier,
      });
      setVoiceprint(vp);
      setVoiceName("");
      setConsentChecked(false);
      Alert.alert("Voice cloned", "Your voiceprint is ready to use in Studio.");
    } catch (e) {
      Alert.alert("Clone failed", e instanceof Error ? e.message : String(e));
    } finally {
      setCloning(false);
    }
  };

  const handleSample = async (rec: { base64: string; format: "wav" | "m4a" | "mp3"; durationMs: number }) => {
    if (samples.length >= sampleLimit && tier !== "Mogul") {
      Alert.alert(
        "Sample limit reached",
        `Your ${tier} plan stores up to ${sampleLimit} samples. Upgrade to keep more, or delete an old one.`,
      );
      return;
    }
    setUploading(true);
    try {
      const created = await uploadSample({
        name: sampleName.trim() || `${recordKind === "beat" ? "Beat" : "Vocal"} ${samples.length + 1}`,
        kind: recordKind,
        durationSec: Math.round(rec.durationMs / 1000),
        format: rec.format,
        audioBase64: rec.base64,
        subscriptionTier: tier,
      });
      setSamples((prev) => [created, ...prev]);
      setSampleName("");
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : String(e));
    } finally {
      setUploading(false);
    }
  };

  const removeSample = async (id: string) => {
    try {
      await deleteSample(id);
      setSamples((prev) => prev.filter((s) => s.id !== id));
    } catch (e) {
      Alert.alert("Delete failed", e instanceof Error ? e.message : String(e));
    }
  };

  const removeVoiceprint = () => {
    Alert.alert(
      "Delete voiceprint?",
      "Your cloned voice will be permanently removed from Afrobeat Studio and ElevenLabs.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteMyVoiceprint();
              setVoiceprint(null);
            } catch (e) {
              Alert.alert("Delete failed", e instanceof Error ? e.message : String(e));
            }
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: "Voice & samples", headerShown: false }} />
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8, borderBottomColor: colors.border },
        ]}
      >
        <Pressable onPress={() => router.back()} style={styles.iconBtn} hitSlop={10}>
          <Feather name="x" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>Voice & samples</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 40 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <View style={{ paddingVertical: 60, alignItems: "center" }}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <>
            {/* ----- Voiceprint ---------------------------------------- */}
            <SectionTitle text="Your voiceprint" />
            {!canRecordVoice ? (
              <UpsellCard
                label="Pro & Mogul feature"
                body="Record your voice once and have the AI sing in your voice on every track. Your voice is saved to your profile and locked to your account for copyright protection."
                cta="Upgrade — from £19"
                onPress={() => router.push("/subscription")}
              />
            ) : voiceprint ? (
              <View
                style={[
                  styles.voiceCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderRadius: colors.radius,
                  },
                ]}
              >
                <View style={[styles.voiceIcon, { backgroundColor: colors.primary + "22" }]}>
                  <Feather name="user-check" size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.voiceName, { color: colors.foreground }]}>
                    {voiceprint.voiceName}
                  </Text>
                  <Text style={[styles.voiceMeta, { color: colors.mutedForeground }]}>
                    Cloned {new Date(voiceprint.createdAt).toLocaleDateString()}
                  </Text>
                </View>
                <Pressable onPress={removeVoiceprint} hitSlop={8}>
                  <Feather name="trash-2" size={18} color={colors.destructive} />
                </Pressable>
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                <Field label="Voice name">
                  <TextInput
                    value={voiceName}
                    onChangeText={setVoiceName}
                    placeholder="e.g. My main voice"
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
                <Pressable
                  onPress={() => setConsentChecked((v) => !v)}
                  style={styles.consentRow}
                  hitSlop={6}
                >
                  <View
                    style={[
                      styles.checkbox,
                      {
                        backgroundColor: consentChecked ? colors.primary : "transparent",
                        borderColor: consentChecked ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    {consentChecked ? (
                      <Feather name="check" size={12} color="white" />
                    ) : null}
                  </View>
                  <Text style={[styles.consentText, { color: colors.foreground }]}>
                    This is my own voice and I consent to its use for AI generation.
                  </Text>
                </Pressable>
                <AudioRecorder
                  hintLabel="Record 30–60 seconds of clean speech in a quiet room."
                  maxDurationMs={60_000}
                  busy={cloning}
                  onRecorded={handleClone}
                />
                {cloning ? (
                  <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 12 }}>
                    Cloning your voice with ElevenLabs… this can take 10–30 seconds.
                  </Text>
                ) : null}
              </View>
            )}

            {/* ----- Curated voice library ---------------------------- */}
            <SectionTitle text="Curated voices" caption="Available to all plans" />
            <View style={{ gap: 8 }}>
              {library.map((v) => (
                <View
                  key={v.id}
                  style={[
                    styles.libRow,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      borderRadius: colors.radius,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.libIcon,
                      {
                        backgroundColor:
                          (v.kind === "female" ? colors.accent : colors.primary) + "22",
                      },
                    ]}
                  >
                    <Feather
                      name="mic"
                      size={16}
                      color={v.kind === "female" ? colors.accent : colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.libName, { color: colors.foreground }]}>
                      {v.name}
                    </Text>
                    <Text style={[styles.libDesc, { color: colors.mutedForeground }]}>
                      {v.description} · {v.language}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {/* ----- Saved samples ----------------------------------- */}
            <SectionTitle text="Saved samples" caption={sampleQuotaText} />
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["voice", "beat"] as SampleKind[]).map((k) => (
                <Pressable
                  key={k}
                  onPress={() => setRecordKind(k)}
                  style={[
                    styles.kindPill,
                    {
                      backgroundColor: recordKind === k ? colors.primary : colors.card,
                      borderColor: recordKind === k ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Feather
                    name={k === "voice" ? "mic" : "disc"}
                    size={12}
                    color={recordKind === k ? "white" : colors.foreground}
                  />
                  <Text
                    style={{
                      fontFamily: "Inter_700Bold",
                      fontSize: 12,
                      color: recordKind === k ? "white" : colors.foreground,
                    }}
                  >
                    {k === "voice" ? "Vocal take" : "Beat / loop"}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Field label="Name (optional)">
              <TextInput
                value={sampleName}
                onChangeText={setSampleName}
                placeholder={recordKind === "voice" ? "e.g. Hook idea" : "e.g. Amapiano log drum"}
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
            <AudioRecorder
              hintLabel={
                recordKind === "voice"
                  ? "Up to 60s. Use this to seed the AI with your phrasing."
                  : "Up to 60s. Hum or beatbox a groove for the AI to build on."
              }
              maxDurationMs={60_000}
              busy={uploading}
              onRecorded={handleSample}
            />

            <View style={{ gap: 8 }}>
              {samples.length === 0 ? (
                <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 12 }}>
                  No samples yet. Record something above to get started.
                </Text>
              ) : (
                samples.map((s) => (
                  <View
                    key={s.id}
                    style={[
                      styles.sampleRow,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        borderRadius: colors.radius,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.libIcon,
                        {
                          backgroundColor:
                            (s.kind === "beat" ? colors.accent : colors.primary) + "22",
                        },
                      ]}
                    >
                      <Feather
                        name={s.kind === "beat" ? "disc" : "mic"}
                        size={14}
                        color={s.kind === "beat" ? colors.accent : colors.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.libName, { color: colors.foreground }]}>
                        {s.name}
                      </Text>
                      <Text style={[styles.libDesc, { color: colors.mutedForeground }]}>
                        {s.kind === "beat" ? "Beat" : "Vocal"} · {s.durationSec}s · {s.format.toUpperCase()}
                      </Text>
                    </View>
                    <Pressable onPress={() => removeSample(s.id)} hitSlop={6}>
                      <Feather name="trash-2" size={16} color={colors.destructive} />
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function SectionTitle({ text, caption }: { text: string; caption?: string }) {
  const colors = useColors();
  return (
    <View style={{ marginTop: 18, marginBottom: 10 }}>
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

function UpsellCard({
  label,
  body,
  cta,
  onPress,
}: {
  label: string;
  body: string;
  cta: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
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
      <Feather name="award" size={18} color={colors.accent} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontFamily: "Inter_700Bold", fontSize: 13, color: colors.accent }}>
          {label}
        </Text>
        <Text style={{ fontFamily: "Inter_500Medium", fontSize: 12, color: colors.foreground }}>
          {body}
        </Text>
      </View>
      <PrimaryButton label={cta} onPress={onPress} variant="gold" />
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
  scroll: { padding: 20, gap: 12 },
  voiceCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderWidth: 1 },
  voiceIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  voiceName: { fontFamily: "Inter_700Bold", fontSize: 15 },
  voiceMeta: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2 },
  input: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
  consentRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  consentText: { fontFamily: "Inter_500Medium", fontSize: 12, flex: 1 },
  libRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderWidth: 1 },
  libIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  libName: { fontFamily: "Inter_700Bold", fontSize: 14 },
  libDesc: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2 },
  kindPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  sampleRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderWidth: 1 },
  upsell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
  },
});
