import { Feather } from "@expo/vector-icons";
import { useRouter, Stack } from "expo-router";
import React, { useState } from "react";
import {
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

export default function EditProfileScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, updateProfile } = useApp();

  const [stageName, setStageName] = useState(profile.stageName);
  const [city, setCity] = useState(profile.city);
  const [bio, setBio] = useState(profile.bio);

  const dirty =
    stageName.trim() !== profile.stageName ||
    city.trim() !== profile.city ||
    bio.trim() !== profile.bio;

  const onSave = () => {
    if (!stageName.trim()) return;
    updateProfile({
      stageName: stageName.trim(),
      city: city.trim() || profile.city,
      bio: bio.trim(),
    });
    router.back();
  };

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
        <Text style={[styles.title, { color: colors.foreground }]}>
          Edit profile
        </Text>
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

        <PrimaryButton
          label={dirty ? "Save changes" : "Saved"}
          onPress={onSave}
          disabled={!dirty || !stageName.trim()}
          style={{ marginTop: 24 }}
        />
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
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
        {label}
      </Text>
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
});
