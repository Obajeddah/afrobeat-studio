import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Stack, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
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
  getKycStatus,
  getKycUploadUrl,
  GovIdType,
  KycStatus,
  KycStatusResponse,
  submitKyc,
  uploadKycImage,
} from "@/lib/api";

const ID_TYPES: { value: GovIdType; label: string }[] = [
  { value: "NIN", label: "NIN slip" },
  { value: "DriversLicense", label: "Driver's License" },
  { value: "VotersCard", label: "Voter's Card" },
  { value: "Passport", label: "Passport" },
];

export default function KycScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useApp();

  const [status, setStatus] = useState<KycStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [fullName, setFullName] = useState(profile.stageName);
  const [dob, setDob] = useState("");
  const [bvn, setBvn] = useState("");
  const [tin, setTin] = useState("");
  const [govidType, setGovidType] = useState<GovIdType>("NIN");
  const [govidObjectPath, setGovidObjectPath] = useState<string>("");
  const [govidPreviewUri, setGovidPreviewUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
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
  const bvnValid = /^\d{11}$/.test(bvn);
  const tinValid = /^\d{8,14}$/.test(tin);
  const valid =
    fullName.trim().length >= 3 &&
    dobValid &&
    bvnValid &&
    tinValid &&
    govidObjectPath.length > 0 &&
    address.trim().length >= 8;

  const onPickGovId = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Permission required", "We need photo access to upload your ID.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsEditing: false,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      setUploading(true);
      // Get a one-time signed PUT URL, upload the bytes, then keep just the
      // object path the server returned (in the URL itself) so the submit
      // call can attach an ACL to it under our user.
      const uploadUrl = await getKycUploadUrl();
      // Convert the local file URI to bytes the upload PUT expects.
      const blob = await (await fetch(asset.uri)).blob();
      await uploadKycImage(uploadUrl, blob);
      // The signed URL is also the object's canonical path; the server
      // strips query params and ACLs the underlying object.
      setGovidObjectPath(uploadUrl);
      setGovidPreviewUri(asset.uri);
    } catch (err) {
      Alert.alert(
        "Upload failed",
        err instanceof Error ? err.message : "Could not upload your ID. Try again.",
      );
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async () => {
    if (!valid) return;
    setSubmitting(true);
    try {
      const r = await submitKyc({
        fullName: fullName.trim(),
        dob,
        address: address.trim(),
        phone: phone.trim() || undefined,
        bvn,
        tin,
        govidType,
        govidObjectPath,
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
            <View style={[styles.trustBanner, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather name="shield" size={14} color={colors.success} />
              <Text style={[styles.trustText, { color: colors.foreground }]}>
                Verified by{" "}
                <Text style={{ fontFamily: "Inter_700Bold" }}>Flutterwave</Text>
                {" "}— a licensed financial services company. Your data is encrypted
                and never shared with third parties.
              </Text>
            </View>
            <Text style={[styles.intro, { color: colors.mutedForeground }]}>
              Required by Nigerian regulations to receive payouts and distribute
              to Spotify, Apple Music, Boomplay and Audiomack. We need your BVN,
              your Tax Identification Number (TIN), and a photo of one government ID.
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

            <Label colors={colors}>BVN</Label>
            <Field
              colors={colors}
              icon="hash"
              value={bvn}
              onChangeText={(s) => setBvn(s.replace(/[^\d]/g, "").slice(0, 11))}
              placeholder="11-digit Bank Verification Number"
              keyboardType="number-pad"
            />

            <Label colors={colors}>Tax Identification Number (TIN)</Label>
            <Field
              colors={colors}
              icon="file-text"
              value={tin}
              onChangeText={(s) => setTin(s.replace(/[^\d]/g, "").slice(0, 14))}
              placeholder="8–14 digits, from FIRS"
              keyboardType="number-pad"
            />

            <Label colors={colors}>Government ID type</Label>
            <View style={styles.segment}>
              {ID_TYPES.map((t) => (
                <Pressable
                  key={t.value}
                  onPress={() => setGovidType(t.value)}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor:
                        govidType === t.value ? colors.primary : colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: govidType === t.value ? "white" : colors.foreground },
                    ]}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Label colors={colors}>Photo of your {ID_TYPES.find((t) => t.value === govidType)?.label}</Label>
            <Pressable
              onPress={uploading ? undefined : onPickGovId}
              style={[
                styles.uploader,
                {
                  backgroundColor: colors.card,
                  borderColor: govidObjectPath ? colors.success : colors.border,
                  borderRadius: colors.radius,
                },
              ]}
            >
              {govidPreviewUri ? (
                <Image
                  source={{ uri: govidPreviewUri }}
                  style={styles.uploaderPreview}
                  resizeMode="cover"
                />
              ) : (
                <Feather
                  name={uploading ? "upload-cloud" : "camera"}
                  size={28}
                  color={colors.mutedForeground}
                />
              )}
              <View style={{ flex: 1 }}>
                <Text style={[styles.uploaderTitle, { color: colors.foreground }]}>
                  {uploading
                    ? "Uploading…"
                    : govidObjectPath
                      ? "ID uploaded — tap to replace"
                      : "Tap to choose photo"}
                </Text>
                <Text style={[styles.uploaderHint, { color: colors.mutedForeground }]}>
                  Sharp, well-lit, all four corners visible. Stored privately.
                </Text>
              </View>
              {uploading ? <ActivityIndicator color={colors.primary} /> : null}
            </Pressable>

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
              label={submitting ? "Submitting…" : "Submit for verification"}
              icon="shield"
              onPress={onSubmit}
              disabled={!valid || submitting}
              loading={submitting}
              style={{ marginTop: 28 }}
            />
            <Text style={[styles.fineprint, { color: colors.mutedForeground }]}>
              We use Flutterwave to verify your BVN against the official registry.
              Your TIN format is checked against FIRS rules. The ID photo is
              stored privately and only used by our review team. The bank account
              you add later must match the name on this ID — we will refuse
              payouts to a third party.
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
  const map: Record<
    KycStatus,
    { color: string; icon: keyof typeof Feather.glyphMap; title: string; body: string }
  > = {
    not_started: {
      color: colors.mutedForeground,
      icon: "info",
      title: "Identity not verified",
      body: "Submit your details below to unlock withdrawals and distribution.",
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
      body: `BVN ending ${info.bvnLast4 ?? "••••"} · ${info.govidType ?? "ID"}${
        info.verifiedAt ? " · " + new Date(info.verifiedAt).toLocaleDateString() : ""
      }`,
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

function Label({
  children,
  colors,
}: {
  children: React.ReactNode;
  colors: ReturnType<typeof useColors>;
}) {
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
  trustBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderRadius: 10,
    marginBottom: 12,
  },
  trustText: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 17,
  },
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
    flexWrap: "wrap",
    gap: 8,
  },
  segmentBtn: {
    flexBasis: "48%",
    flexGrow: 1,
    paddingVertical: 11,
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
  },
  segmentText: { fontFamily: "Inter_700Bold", fontSize: 13, letterSpacing: 0.3 },
  uploader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderWidth: 1,
  },
  uploaderPreview: { width: 56, height: 56, borderRadius: 8 },
  uploaderTitle: { fontFamily: "Inter_700Bold", fontSize: 14 },
  uploaderHint: { fontFamily: "Inter_500Medium", fontSize: 12, marginTop: 2, lineHeight: 16 },
  fineprint: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    marginTop: 14,
    textAlign: "center",
    lineHeight: 16,
  },
});
