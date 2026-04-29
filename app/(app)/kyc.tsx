import { Feather } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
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
import { getKycStatus, KycStatus, KycStatusResponse, submitKyc } from "@/lib/api";

export default function KycScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useApp();

  const [status, setStatus] = useState<KycStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [fullName, setFullName] = useState(profile.stageName);
  const [dob, setDob] = useState("");
  const [idType, setIdType] = useState<"BVN" | "NIN">("BVN");
  const [idNumber, setIdNumber] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setStatus(await getKycStatus());
      } catch {
        setStatus({ status: "not_started" });
      } finally {
        setStatusLoading(false);
      }
    })();
  }, []);

  const dobValid = /^\d{4}-\d{2}-\d{2}$/.test(dob);
  const idValid = /^\d{11}$/.test(idNumber);
  const valid =
    fullName.trim().length >= 3 &&
    dobValid &&
    idValid &&
    address.trim().length >= 8;

  const onSubmit = async () => {
    if (!valid) return;
    setSubmitting(true);
    try {
      const r = await submitKyc({
        fullName: fullName.trim(),
        dob,
        idType,
        idNumber,
        address: address.trim(),
        phone: phone.trim() || undefined,
      });
      const fresh = await getKycStatus();
      setStatus(fresh);
      Alert.alert(
        r.status === "verified"
          ? "You're verified"
          : r.status === "rejected"
            ? "Verification failed"
            : "Submitted for review",
        r.message,
        [{ text: "OK", onPress: () => r.status === "verified" && router.back() }],
      );
    } catch (err) {
      Alert.alert("Submission error", err instanceof Error ? err.message : "Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const showForm = !status || status.status === "not_started" || status.status === "rejected";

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
        <Text style={[styles.title, { color: colors.foreground }]}>Verify identity</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 60 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        {!statusLoading && status ? (
          <StatusBanner status={status.status} info={status} />
        ) : null}

        {showForm ? (
          <>
            <Text style={[styles.intro, { color: colors.mutedForeground }]}>
              Required to withdraw above ₦50,000/month and to distribute to Spotify
              and Apple Music. BVN verifies instantly; NIN takes up to 24 hours.
            </Text>

            <Label colors={colors}>Full legal name</Label>
            <Field
              colors={colors}
              icon="user"
              value={fullName}
              onChangeText={setFullName}
              placeholder="As shown on your ID"
              autoCapitalize="words"
            />

            <Label colors={colors}>Date of birth</Label>
            <Field
              colors={colors}
              icon="calendar"
              value={dob}
              onChangeText={(s) => setDob(s.replace(/[^\d-]/g, "").slice(0, 10))}
              placeholder="YYYY-MM-DD"
              keyboardType="numbers-and-punctuation"
            />

            <Label colors={colors}>ID type</Label>
            <View style={styles.segment}>
              {(["BVN", "NIN"] as const).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setIdType(t)}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor: idType === t ? colors.primary : colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: idType === t ? "white" : colors.foreground },
                    ]}
                  >
                    {t}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Label colors={colors}>{idType} number</Label>
            <Field
              colors={colors}
              icon="hash"
              value={idNumber}
              onChangeText={(s) => setIdNumber(s.replace(/[^\d]/g, "").slice(0, 11))}
              placeholder="11 digits"
              keyboardType="number-pad"
            />

            <Label colors={colors}>Residential address</Label>
            <Field
              colors={colors}
              icon="map-pin"
              value={address}
              onChangeText={setAddress}
              placeholder="Street, city, state"
              multiline
            />

            <Label colors={colors}>Phone (optional)</Label>
            <Field
              colors={colors}
              icon="phone"
              value={phone}
              onChangeText={setPhone}
              placeholder="+234…"
              keyboardType="phone-pad"
            />

            <PrimaryButton
              label={submitting ? "Submitting…" : `Verify with ${idType}`}
              icon="shield"
              onPress={onSubmit}
              disabled={!valid || submitting}
              loading={submitting}
              style={{ marginTop: 28 }}
            />
            <Text style={[styles.fineprint, { color: colors.mutedForeground }]}>
              We use Flutterwave for verification. Your {idType} is checked against
              the official registry. We never store your full number — only the
              last 4 digits for your records.
            </Text>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function StatusBanner({
  status,
  info,
}: {
  status: KycStatus;
  info: KycStatusResponse;
}) {
  const colors = useColors();
  const map: Record<KycStatus, { color: string; icon: keyof typeof Feather.glyphMap; title: string; body: string }> = {
    not_started: {
      color: colors.mutedForeground,
      icon: "info",
      title: "Identity not verified",
      body: "Submit your details below to unlock unlimited withdrawals and distribution.",
    },
    pending_review: {
      color: colors.accent,
      icon: "clock",
      title: "Pending review",
      body: "We'll let you know within 24 hours. You can keep using the app.",
    },
    verified: {
      color: colors.success,
      icon: "check-circle",
      title: "Identity verified",
      body: `${info.idType ?? "ID"} ending ${info.idNumberLast4 ?? "••••"} verified${info.verifiedAt ? " on " + new Date(info.verifiedAt).toLocaleDateString() : ""}.`,
    },
    rejected: {
      color: colors.accent,
      icon: "alert-triangle",
      title: "Verification failed",
      body: info.rejectionReason ?? "Please resubmit with correct details.",
    },
  };
  const m = map[status];
  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: m.color + "15", borderColor: m.color, borderRadius: 12 },
      ]}
    >
      <Feather name={m.icon} size={20} color={m.color} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.bannerTitle, { color: colors.foreground }]}>{m.title}</Text>
        <Text style={[styles.bannerBody, { color: colors.mutedForeground }]}>{m.body}</Text>
      </View>
    </View>
  );
}

function Field({
  colors,
  icon,
  ...rest
}: React.ComponentProps<typeof TextInput> & {
  colors: ReturnType<typeof useColors>;
  icon: keyof typeof Feather.glyphMap;
}) {
  return (
    <View
      style={[
        styles.fieldWrap,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: colors.radius,
          alignItems: rest.multiline ? "flex-start" : "center",
        },
      ]}
    >
      <Feather
        name={icon}
        size={16}
        color={colors.mutedForeground}
        style={{ marginTop: rest.multiline ? 4 : 0 }}
      />
      <TextInput
        {...rest}
        placeholderTextColor={colors.mutedForeground}
        style={[
          styles.fieldInput,
          { color: colors.foreground, minHeight: rest.multiline ? 70 : 22 },
        ]}
      />
    </View>
  );
}

function Label({ children, colors }: { children: React.ReactNode; colors: ReturnType<typeof useColors> }) {
  return <Text style={[styles.label, { color: colors.mutedForeground }]}>{children}</Text>;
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
  intro: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  banner: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    borderWidth: 1,
    marginBottom: 20,
    alignItems: "flex-start",
  },
  bannerTitle: { fontFamily: "Inter_700Bold", fontSize: 14 },
  bannerBody: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2, lineHeight: 17 },
  label: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginTop: 14,
    marginBottom: 6,
  },
  fieldWrap: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
  fieldInput: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    padding: 0,
  },
  segment: {
    flexDirection: "row",
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
  },
  segmentText: { fontFamily: "Inter_700Bold", fontSize: 14, letterSpacing: 0.5 },
  fineprint: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    marginTop: 14,
    textAlign: "center",
    lineHeight: 16,
  },
});
