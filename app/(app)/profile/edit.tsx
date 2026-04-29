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

import { PrimaryButton } from "@/components/PrimaryButton";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import {
  SOCIAL_PLATFORM_META,
  SocialLink,
  SocialPlatform,
} from "@/lib/types";

const PLATFORM_OPTIONS: SocialPlatform[] = [
  "instagram",
  "tiktok",
  "x",
  "youtube",
  "spotify_artist",
  "soundcloud",
  "custom",
];

export default function EditProfileScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, updateProfile, socials, refreshSocials, saveSocialsRemote } = useApp();

  const [stageName, setStageName] = useState(profile.stageName);
  const [city, setCity] = useState(profile.city);
  const [bio, setBio] = useState(profile.bio);

  // Local working copy of socials. We mirror the server list on mount so the
  // user can re-order, add, or delete without partial saves until they commit
  // via "Save changes". We trim/validate before sending to the server.
  const [draftSocials, setDraftSocials] = useState<SocialLink[]>(socials);
  const [savingSocials, setSavingSocials] = useState(false);

  useEffect(() => {
    void refreshSocials();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Whenever the canonical socials list changes (e.g. after first hydration),
  // re-seed our draft as long as the user hasn't made local edits yet.
  useEffect(() => {
    setDraftSocials((prev) => (prev.length === 0 ? socials : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socials.length]);

  const dirtyProfile =
    stageName.trim() !== profile.stageName ||
    city.trim() !== profile.city ||
    bio.trim() !== profile.bio;

  const sameSocials =
    draftSocials.length === socials.length &&
    draftSocials.every((d, i) => {
      const s = socials[i];
      return s && s.platform === d.platform && s.url === d.url && s.label === d.label;
    });

  const dirty = dirtyProfile || !sameSocials;

  const onAdd = (platform: SocialPlatform) => {
    if (draftSocials.length >= 5) return;
    const meta = SOCIAL_PLATFORM_META[platform];
    setDraftSocials((prev) => [
      ...prev,
      {
        id: `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        platform,
        url: "",
        label: meta.label,
      },
    ]);
  };

  const onRemove = (id: string) => {
    setDraftSocials((prev) => prev.filter((s) => s.id !== id));
  };

  const onChangeUrl = (id: string, url: string) => {
    setDraftSocials((prev) => prev.map((s) => (s.id === id ? { ...s, url } : s)));
  };

  const onSave = async () => {
    if (!stageName.trim()) return;

    // Strip empty rows; the server enforces max 5 and a basic URL check.
    const cleaned = draftSocials
      .map((s) => ({ ...s, url: s.url.trim() }))
      .filter((s) => s.url.length > 0);
    const invalid = cleaned.find((s) => !/^https?:\/\//i.test(s.url));
    if (invalid) {
      Alert.alert("Bad URL", `${invalid.label} link must start with http:// or https://`);
      return;
    }

    if (dirtyProfile) {
      updateProfile({
        stageName: stageName.trim(),
        city: city.trim() || profile.city,
        bio: bio.trim(),
      });
    }
    if (!sameSocials) {
      setSavingSocials(true);
      try {
        await saveSocialsRemote(cleaned);
      } catch (e) {
        Alert.alert("Saving socials failed", e instanceof Error ? e.message : String(e));
        setSavingSocials(false);
        return;
      }
      setSavingSocials(false);
    }
    router.back();
  };

  const usedPlatforms = new Set(draftSocials.map((s) => s.platform));

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: "Edit profile", headerShown: false }} />
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8, borderBottomColor: colors.border },
        ]}
      >
        <Pressable onPress={() => router.back()} style={styles.iconBtn} hitSlop={10}>
          <Feather name="x" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>Edit profile</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 40 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <Field
          label="Stage name"
          value={stageName}
          onChangeText={setStageName}
          placeholder="e.g. Rema, Tems, Asake"
          maxLength={40}
        />
        <Field
          label="City"
          value={city}
          onChangeText={setCity}
          placeholder="e.g. Lagos, Accra, Nairobi"
          maxLength={40}
        />
        <Field
          label="Bio"
          value={bio}
          onChangeText={setBio}
          placeholder="Tell fans what you make."
          maxLength={160}
          multiline
        />

        {/* ---------- Socials editor ---------- */}
        <View style={{ marginTop: 18, gap: 12 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: "Inter_700Bold", fontSize: 16, color: colors.foreground }}>
                Socials & artist links
              </Text>
              <Text style={{ fontFamily: "Inter_500Medium", fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>
                Up to 5. We auto-fill these into every distribution submission.
              </Text>
            </View>
            <Text style={{ fontFamily: "Inter_700Bold", fontSize: 12, color: colors.mutedForeground }}>
              {draftSocials.length}/5
            </Text>
          </View>

          {draftSocials.map((s) => {
            const meta = SOCIAL_PLATFORM_META[s.platform];
            return (
              <View
                key={s.id}
                style={[
                  styles.socialRow,
                  { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
                ]}
              >
                <View style={[styles.socialIcon, { backgroundColor: colors.accent + "22" }]}>
                  <Feather
                    name={meta.icon as keyof typeof Feather.glyphMap}
                    size={16}
                    color={colors.accent}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: "Inter_700Bold", fontSize: 13, color: colors.foreground }}>
                    {meta.label}
                  </Text>
                  <TextInput
                    value={s.url}
                    onChangeText={(t) => onChangeUrl(s.id, t)}
                    placeholder={meta.placeholder}
                    placeholderTextColor={colors.mutedForeground}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    style={{
                      fontFamily: "Inter_500Medium",
                      fontSize: 13,
                      color: colors.foreground,
                      marginTop: 2,
                      paddingVertical: 0,
                    }}
                  />
                </View>
                <Pressable onPress={() => onRemove(s.id)} hitSlop={8}>
                  <Feather name="trash-2" size={18} color={colors.destructive} />
                </Pressable>
              </View>
            );
          })}

          {draftSocials.length < 5 ? (
            <View style={{ gap: 6 }}>
              <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 12, letterSpacing: 0.4, textTransform: "uppercase", color: colors.mutedForeground }}>
                Add platform
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {PLATFORM_OPTIONS.filter((p) => !usedPlatforms.has(p)).map((p) => {
                  const meta = SOCIAL_PLATFORM_META[p];
                  return (
                    <Pressable
                      key={p}
                      onPress={() => onAdd(p)}
                      style={[
                        styles.platChip,
                        { backgroundColor: colors.card, borderColor: colors.border, borderRadius: 999 },
                      ]}
                    >
                      <Feather
                        name={meta.icon as keyof typeof Feather.glyphMap}
                        size={12}
                        color={colors.accent}
                      />
                      <Text style={{ color: colors.foreground, fontFamily: "Inter_700Bold", fontSize: 12 }}>
                        {meta.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        <PrimaryButton
          label={savingSocials ? "Saving…" : dirty ? "Save changes" : "Saved"}
          onPress={onSave}
          disabled={!dirty || !stageName.trim() || savingSocials}
          style={{ marginTop: 24 }}
        />
        {savingSocials ? (
          <View style={{ marginTop: 12, alignItems: "center" }}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  maxLength,
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (s: string) => void;
  placeholder: string;
  maxLength?: number;
  multiline?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 6, marginBottom: 18 }}>
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        maxLength={maxLength}
        multiline={!!multiline}
        style={[
          styles.input,
          {
            color: colors.foreground,
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius,
            minHeight: multiline ? 96 : 48,
            textAlignVertical: multiline ? "top" : "center",
          },
        ]}
      />
      {maxLength ? (
        <Text style={[styles.fieldHint, { color: colors.mutedForeground }]}>
          {value.length}/{maxLength}
        </Text>
      ) : null}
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
  scroll: { padding: 20 },
  fieldLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  input: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
  fieldHint: { fontFamily: "Inter_500Medium", fontSize: 11, textAlign: "right" },
  socialRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  socialIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  platChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
});
