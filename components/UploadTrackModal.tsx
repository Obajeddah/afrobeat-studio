import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { GlassCard } from "@/components/GlassCard";
import { Pill } from "@/components/Pill";
import { PrimaryButton } from "@/components/PrimaryButton";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { createMyTrack, uploadAudioFile } from "@/lib/api";
import type { Genre, Mood } from "@/lib/types";

const GENRES: Genre[] = [
  "Afrobeats",
  "Amapiano",
  "Afro-Fusion",
  "Afro-Pop",
  "Highlife",
  "Alte",
  "Afro-House",
  "Afro-Trap",
  "Gospel",
];

const MOODS: Mood[] = [
  "Vibey",
  "Romantic",
  "Hype",
  "Chilled",
  "Spiritual",
  "Melancholy",
  "Triumphant",
];

const COVER_INDICES = [0, 1, 2, 3, 4, 5];

interface Props {
  visible: boolean;
  onClose: () => void;
}

type Step = "pick" | "details" | "uploading" | "done";

interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
}

function titleFromFilename(name: string): string {
  return name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");
}

export function UploadTrackModal({ visible, onClose }: Props) {
  const colors = useColors();
  const { profile, refreshTracks } = useApp();

  const [step, setStep] = useState<Step>("pick");
  const [pickedFile, setPickedFile] = useState<PickedFile | null>(null);
  const [title, setTitle] = useState("");
  const [artistName, setArtistName] = useState("");
  const [genre, setGenre] = useState<Genre>("Afrobeats");
  const [mood, setMood] = useState<Mood>("Vibey");
  const [coverIndex, setCoverIndex] = useState(0);
  const [uploadPct, setUploadPct] = useState(0);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setStep("pick");
    setPickedFile(null);
    setTitle("");
    setArtistName("");
    setGenre("Afrobeats");
    setMood("Vibey");
    setCoverIndex(0);
    setUploadPct(0);
    setError(null);
  }

  async function pickFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["audio/*"],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      void Haptics.selectionAsync();
      const picked: PickedFile = {
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType ?? "audio/mpeg",
        size: asset.size,
      };
      setPickedFile(picked);
      setTitle(titleFromFilename(asset.name));
      setArtistName(profile.stageName ?? "");
      setStep("details");
    } catch {
      setError("Could not open file picker. Please try again.");
    }
  }

  async function startUpload() {
    if (!pickedFile) return;
    if (!title.trim()) {
      setError("Please enter a track title.");
      return;
    }
    if (!artistName.trim()) {
      setError("Please enter an artist name.");
      return;
    }
    setError(null);
    setStep("uploading");
    setUploadPct(10);
    try {
      const uploaded = await uploadAudioFile(
        pickedFile.uri,
        pickedFile.name,
        pickedFile.mimeType,
        (pct) => setUploadPct(Math.max(10, pct * 0.8)),
      );
      setUploadPct(85);

      // Build the stream URL from the objectPath
      // objectPath = "/objects/uploads/<uuid>" → previewMp3Url = "/api/storage/objects/uploads/<uuid>"
      const previewMp3Url = `/api/storage${uploaded.objectPath}`;

      await createMyTrack({
        title: title.trim(),
        artistName: artistName.trim(),
        genre,
        mood,
        bpm: 100,
        durationSec: 180,
        coverIndex,
        previewMp3Url,
      });
      setUploadPct(100);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStep("done");
      await refreshTracks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
      setStep("details");
      setUploadPct(0);
    }
  }

  function handleClose() {
    reset();
    onClose();
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable style={styles.backdrop} onPress={handleClose} />
        <GlassCard
          style={styles.sheet}
          tone="strong"
          radius={24}
          padding={0}
        >
          {/* Handle bar */}
          <View style={styles.handleRow}>
            <View
              style={[
                styles.handle,
                { backgroundColor: colors.glassBorder },
              ]}
            />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>
              {step === "pick"
                ? "Upload a Track"
                : step === "details"
                  ? "Track Details"
                  : step === "uploading"
                    ? "Uploading…"
                    : "Track Added!"}
            </Text>
            <Pressable onPress={handleClose} style={styles.closeBtn}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* ── STEP: PICK ────────────────────────────────────────────── */}
            {step === "pick" && (
              <View style={styles.pickArea}>
                <View
                  style={[
                    styles.uploadIconDisc,
                    { backgroundColor: colors.primary + "22" },
                  ]}
                >
                  <Feather name="upload-cloud" size={36} color={colors.primary} />
                </View>
                <Text
                  style={[styles.pickTitle, { color: colors.foreground }]}
                >
                  Choose an audio file
                </Text>
                <Text
                  style={[styles.pickSub, { color: colors.mutedForeground }]}
                >
                  MP3, WAV, FLAC, OGG or AAC · Max 50 MB
                </Text>
                <PrimaryButton
                  label="Browse Files"
                  icon="folder"
                  onPress={pickFile}
                  style={{ marginTop: 8 }}
                />
              </View>
            )}

            {/* ── STEP: DETAILS ─────────────────────────────────────────── */}
            {step === "details" && pickedFile && (
              <View style={{ gap: 20 }}>
                {/* File chip */}
                <View
                  style={[
                    styles.fileChip,
                    {
                      backgroundColor: colors.primary + "18",
                      borderColor: colors.primary + "40",
                    },
                  ]}
                >
                  <Feather name="music" size={14} color={colors.primary} />
                  <Text
                    style={[styles.fileChipText, { color: colors.primary }]}
                    numberOfLines={1}
                  >
                    {pickedFile.name}
                  </Text>
                  {pickedFile.size !== undefined && (
                    <Text
                      style={[
                        styles.fileChipSize,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      {(pickedFile.size / 1024 / 1024).toFixed(1)} MB
                    </Text>
                  )}
                </View>

                {/* Title */}
                <View>
                  <Text style={[styles.label, { color: colors.mutedForeground }]}>
                    Title
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        color: colors.foreground,
                        backgroundColor: colors.glassFill,
                        borderColor: colors.glassBorder,
                      },
                    ]}
                    value={title}
                    onChangeText={setTitle}
                    placeholder="Track title"
                    placeholderTextColor={colors.mutedForeground}
                    returnKeyType="next"
                  />
                </View>

                {/* Artist name */}
                <View>
                  <Text style={[styles.label, { color: colors.mutedForeground }]}>
                    Artist Name
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        color: colors.foreground,
                        backgroundColor: colors.glassFill,
                        borderColor: colors.glassBorder,
                      },
                    ]}
                    value={artistName}
                    onChangeText={setArtistName}
                    placeholder="Your artist name"
                    placeholderTextColor={colors.mutedForeground}
                    returnKeyType="done"
                  />
                </View>

                {/* Genre */}
                <View>
                  <Text style={[styles.label, { color: colors.mutedForeground }]}>
                    Genre
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.pillRow}
                  >
                    {GENRES.map((g) => (
                      <Pill
                        key={g}
                        label={g}
                        selected={genre === g}
                        onPress={() => setGenre(g)}
                      />
                    ))}
                  </ScrollView>
                </View>

                {/* Mood */}
                <View>
                  <Text style={[styles.label, { color: colors.mutedForeground }]}>
                    Mood
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.pillRow}
                  >
                    {MOODS.map((m) => (
                      <Pill
                        key={m}
                        label={m}
                        selected={mood === m}
                        onPress={() => setMood(m)}
                      />
                    ))}
                  </ScrollView>
                </View>

                {/* Cover colour */}
                <View>
                  <Text style={[styles.label, { color: colors.mutedForeground }]}>
                    Cover Colour
                  </Text>
                  <View style={styles.coverRow}>
                    {COVER_INDICES.map((i) => (
                      <Pressable
                        key={i}
                        style={[
                          styles.coverSwatch,
                          {
                            backgroundColor:
                              COVER_COLORS[i % COVER_COLORS.length],
                            borderWidth: coverIndex === i ? 2 : 0,
                            borderColor: colors.foreground,
                          },
                        ]}
                        onPress={() => setCoverIndex(i)}
                      />
                    ))}
                  </View>
                </View>

                {error && (
                  <Text style={[styles.errorText, { color: "#ff6b6b" }]}>
                    {error}
                  </Text>
                )}

                <PrimaryButton
                  label="Upload Track"
                  icon="upload-cloud"
                  onPress={startUpload}
                />
                <PrimaryButton
                  label="Change File"
                  icon="folder"
                  variant="ghost"
                  onPress={() => setStep("pick")}
                />
              </View>
            )}

            {/* ── STEP: UPLOADING ───────────────────────────────────────── */}
            {step === "uploading" && (
              <View style={styles.centeredStep}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text
                  style={[styles.uploadingTitle, { color: colors.foreground }]}
                >
                  Uploading "{title}"
                </Text>
                <View
                  style={[
                    styles.progressTrack,
                    { backgroundColor: colors.glassFill },
                  ]}
                >
                  <View
                    style={[
                      styles.progressBar,
                      {
                        backgroundColor: colors.primary,
                        width: `${uploadPct}%`,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[styles.uploadingPct, { color: colors.mutedForeground }]}
                >
                  {uploadPct}%
                </Text>
              </View>
            )}

            {/* ── STEP: DONE ────────────────────────────────────────────── */}
            {step === "done" && (
              <View style={styles.centeredStep}>
                <View
                  style={[
                    styles.doneDisc,
                    { backgroundColor: colors.primary + "22" },
                  ]}
                >
                  <Feather
                    name="check-circle"
                    size={40}
                    color={colors.primary}
                  />
                </View>
                <Text
                  style={[styles.doneTitle, { color: colors.foreground }]}
                >
                  Added to your library!
                </Text>
                <Text
                  style={[styles.doneSub, { color: colors.mutedForeground }]}
                >
                  "{title}" is ready to distribute.
                </Text>
                <PrimaryButton
                  label="Done"
                  onPress={handleClose}
                  style={{ marginTop: 8 }}
                />
                <PrimaryButton
                  label="Upload Another"
                  icon="plus"
                  variant="ghost"
                  onPress={reset}
                />
              </View>
            )}
          </ScrollView>
        </GlassCard>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const COVER_COLORS = [
  "#6d22e8",
  "#ff0070",
  "#00ffe0",
  "#ff8800",
  "#1DB954",
  "#FA243C",
];

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  sheet: {
    maxHeight: "90%",
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    overflow: "hidden",
  },
  handleRow: {
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 4,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  headerTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
  },
  closeBtn: {
    padding: 4,
  },
  body: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 4,
  },

  // Pick step
  pickArea: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 12,
  },
  uploadIconDisc: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  pickTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
  },
  pickSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    textAlign: "center",
  },

  // File chip
  fileChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  fileChipText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    flex: 1,
  },
  fileChipSize: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
  },

  // Form
  label: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  input: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
  },
  pillRow: {
    gap: 8,
    paddingRight: 4,
  },
  coverRow: {
    flexDirection: "row",
    gap: 10,
  },
  coverSwatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  errorText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
  },

  // Uploading step
  centeredStep: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 16,
    width: "100%",
  },
  uploadingTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    textAlign: "center",
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    width: "80%",
    overflow: "hidden",
  },
  progressBar: {
    height: 6,
    borderRadius: 3,
  },
  uploadingPct: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },

  // Done step
  doneDisc: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  doneTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
  },
  doneSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    textAlign: "center",
  },
});
