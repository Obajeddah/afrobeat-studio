import { Feather } from "@expo/vector-icons";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useColors } from "@/hooks/useColors";

type Recorded = {
  uri: string;
  durationMs: number;
  base64: string;
  /** lower-case extension, e.g. "wav", "m4a" */
  format: "wav" | "m4a" | "mp3";
  mimeType: "audio/wav" | "audio/m4a" | "audio/mpeg";
};

interface Props {
  /** Suggested recording duration shown in the helper line. */
  hintLabel?: string;
  /** Cap the recording at this many milliseconds (auto-stop). */
  maxDurationMs?: number;
  /** Cap the recording at this many bytes (auto-stop). Default 8 MB. */
  maxBytes?: number;
  /** Disable controls while parent is uploading. */
  busy?: boolean;
  onRecorded: (rec: Recorded) => void | Promise<void>;
}

/**
 * Self-contained microphone recorder. Asks for permission, runs the
 * `expo-audio` recorder, lets the user preview the take, then hands a
 * base64 payload to the parent for upload.
 *
 * The base64 payload exists so callers can POST the audio over our
 * existing JSON API surface (the server's `/api/voice/clone` and
 * `/api/voice/samples` routes both accept base64). The component never
 * uploads on its own.
 */
export function AudioRecorder({
  hintLabel,
  maxDurationMs = 60_000,
  maxBytes = 8 * 1024 * 1024,
  busy,
  onRecorded,
}: Props) {
  const colors = useColors();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [previewDurationMs, setPreviewDurationMs] = useState<number>(0);
  const [encoding, setEncoding] = useState(false);
  const player = useAudioPlayer(previewUri ? { uri: previewUri } : null);
  const playerStatus = useAudioPlayerStatus(player);

  // Configure the audio session on mount; required by expo-audio so that
  // the OS routes mic input correctly and silences playback while recording.
  useEffect(() => {
    void setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
  }, []);

  const isRecording = recorderState.isRecording;
  const elapsedMs = recorderState.durationMillis ?? 0;

  // Auto-stop when the user runs over the time cap so the parent's payload
  // budget (e.g. ElevenLabs 11-min limit, our 8 MB JSON cap) stays safe.
  useEffect(() => {
    if (isRecording && elapsedMs >= maxDurationMs) {
      void stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, elapsedMs, maxDurationMs]);

  const start = async () => {
    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          "Microphone access needed",
          "Allow microphone access in your device settings to record samples.",
        );
        return;
      }
      if (Platform.OS !== "web") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
      setPreviewUri(null);
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (e: unknown) {
      Alert.alert("Could not start recording", e instanceof Error ? e.message : String(e));
    }
  };

  const stop = async () => {
    try {
      setEncoding(true);
      await recorder.stop();
      const uri = recorder.uri;
      const finalDur = recorderState.durationMillis ?? 0;
      if (!uri) {
        setEncoding(false);
        return;
      }
      setPreviewUri(uri);
      setPreviewDurationMs(finalDur);
    } catch (e) {
      Alert.alert("Recording failed", e instanceof Error ? e.message : String(e));
    } finally {
      setEncoding(false);
    }
  };

  const handleSubmit = async () => {
    if (!previewUri) return;
    try {
      setEncoding(true);
      // Read file once to inspect size, then again as base64. We could combine,
      // but FileSystem.getInfoAsync is cheap and lets us bail early on huge
      // takes before doing the slow base64 read on a big file.
      const info = await FileSystem.getInfoAsync(previewUri);
      const size = (info as { size?: number }).size ?? 0;
      if (size > maxBytes) {
        Alert.alert(
          "Recording too large",
          `Max upload is ${(maxBytes / (1024 * 1024)).toFixed(0)} MB. Your take was ${(
            size /
            (1024 * 1024)
          ).toFixed(1)} MB. Try a shorter sample.`,
        );
        return;
      }
      const base64 = await FileSystem.readAsStringAsync(previewUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const lower = previewUri.toLowerCase();
      // expo-audio HIGH_QUALITY produces .m4a on iOS/Android and .webm/.wav
      // depending on the browser on web. We probe the actual extension and
      // map to the MIME types our server's voice routes accept.
      let format: Recorded["format"] = "m4a";
      let mimeType: Recorded["mimeType"] = "audio/m4a";
      if (lower.endsWith(".wav")) {
        format = "wav";
        mimeType = "audio/wav";
      } else if (lower.endsWith(".mp3") || lower.endsWith(".mpga")) {
        format = "mp3";
        mimeType = "audio/mpeg";
      }
      await onRecorded({
        uri: previewUri,
        durationMs: previewDurationMs,
        base64,
        format,
        mimeType,
      });
      // Caller decides whether to clear; reset preview so the user gets a
      // fresh slate for the next take.
      setPreviewUri(null);
      setPreviewDurationMs(0);
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : String(e));
    } finally {
      setEncoding(false);
    }
  };

  const togglePlay = () => {
    if (!previewUri) return;
    if (playerStatus.playing) {
      player.pause();
    } else {
      if (playerStatus.didJustFinish) {
        try {
          player.seekTo(0);
        } catch {
          /* ignore */
        }
      }
      player.play();
    }
  };

  const fmt = (ms: number) => {
    const total = Math.floor(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: colors.radius,
        },
      ]}
    >
      <View style={styles.statusRow}>
        <View
          style={[
            styles.dot,
            {
              backgroundColor: isRecording
                ? colors.destructive
                : previewUri
                  ? colors.success
                  : colors.mutedForeground + "55",
            },
          ]}
        />
        <Text style={[styles.statusText, { color: colors.foreground }]}>
          {isRecording
            ? "Recording…"
            : previewUri
              ? "Ready to upload"
              : "Idle"}
        </Text>
        <Text style={[styles.timer, { color: colors.mutedForeground }]}>
          {fmt(isRecording ? elapsedMs : previewDurationMs)}
          {" / "}
          {fmt(maxDurationMs)}
        </Text>
      </View>

      {hintLabel ? (
        <Text style={[styles.hint, { color: colors.mutedForeground }]}>
          {hintLabel}
        </Text>
      ) : null}

      <View style={styles.controls}>
        {!isRecording && !previewUri ? (
          <Pressable
            onPress={start}
            disabled={!!busy}
            style={[styles.recBtn, { backgroundColor: colors.destructive }]}
          >
            <Feather name="mic" size={22} color="white" />
          </Pressable>
        ) : null}
        {isRecording ? (
          <Pressable
            onPress={stop}
            style={[styles.recBtn, { backgroundColor: colors.foreground }]}
          >
            <Feather name="square" size={20} color={colors.background} />
          </Pressable>
        ) : null}
        {previewUri ? (
          <>
            <Pressable
              onPress={togglePlay}
              style={[styles.iconBtn, { backgroundColor: colors.primary }]}
            >
              <Feather
                name={playerStatus.playing ? "pause" : "play"}
                size={18}
                color="white"
              />
            </Pressable>
            <Pressable
              onPress={() => {
                setPreviewUri(null);
                setPreviewDurationMs(0);
              }}
              disabled={!!busy || encoding}
              style={[
                styles.iconBtn,
                { backgroundColor: colors.input },
              ]}
            >
              <Feather name="trash-2" size={18} color={colors.foreground} />
            </Pressable>
            <Pressable
              onPress={handleSubmit}
              disabled={!!busy || encoding}
              style={[
                styles.uploadBtn,
                {
                  backgroundColor: colors.success,
                  opacity: busy || encoding ? 0.7 : 1,
                },
              ]}
            >
              {busy || encoding ? (
                <ActivityIndicator color="white" />
              ) : (
                <>
                  <Feather name="upload-cloud" size={16} color="white" />
                  <Text style={styles.uploadText}>Use this take</Text>
                </>
              )}
            </Pressable>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderWidth: 1, padding: 14, gap: 12 },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  statusText: { fontFamily: "Inter_700Bold", fontSize: 13, flex: 1 },
  timer: { fontFamily: "Inter_500Medium", fontSize: 12 },
  hint: { fontFamily: "Inter_500Medium", fontSize: 12 },
  controls: { flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" },
  recBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  uploadText: { fontFamily: "Inter_700Bold", fontSize: 13, color: "white" },
});
