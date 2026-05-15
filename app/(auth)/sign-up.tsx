import { useSignUp } from "@clerk/expo";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Link, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuroraBackground } from "@/components/AuroraBackground";
import { useColors } from "@/hooks/useColors";

export default function SignUpScreen() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const router = useRouter();
  const colors = useColors();

  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [genericError, setGenericError] = useState<string | null>(null);
  const [step, setStep] = useState<"form" | "verify">("form");

  const submitting = fetchStatus === "fetching";

  const needsVerification =
    step === "verify" ||
    (signUp.status === "missing_requirements" &&
      signUp.unverifiedFields.includes("email_address") &&
      signUp.missingFields.length === 0);

  const backScale = useSharedValue(1);
  const backStyle = useAnimatedStyle(() => ({ transform: [{ scale: backScale.value }] }));
  const btnScale = useSharedValue(1);
  const btnStyle = useAnimatedStyle(() => ({ transform: [{ scale: btnScale.value }] }));

  const handleSubmit = async () => {
    setGenericError(null);
    try {
      const { error } = await signUp.password({ emailAddress, password });
      if (error) return;
      await signUp.verifications.sendEmailCode();
      setStep("verify");
    } catch (err) {
      setGenericError(err instanceof Error ? err.message : "Couldn't start sign-up.");
    }
  };

  const handleVerify = async () => {
    setGenericError(null);
    try {
      await signUp.verifications.verifyEmailCode({ code });
      if (signUp.status === "complete") {
        await signUp.finalize({
          navigate: ({ session }) => {
            if (session?.currentTask) return;
            router.replace("/(app)/(tabs)");
          },
        });
      } else {
        setGenericError("Verification didn't complete. Try a fresh code.");
      }
    } catch (err) {
      setGenericError(err instanceof Error ? err.message : "Verification failed.");
    }
  };

  const handleChangeEmail = () => {
    setStep("form");
    setCode("");
    setGenericError(null);
  };

  const accentColors = [colors.gradientStart, colors.gradientMid, colors.auroraCyan] as const;
  const btnColors = [colors.gradientStart, colors.gradientMid] as const;
  const canSubmitForm = !!emailAddress && !!password && !submitting;
  const canSubmitCode = code.length >= 6 && !submitting;

  const inputStyle = [
    styles.input,
    {
      backgroundColor: colors.glassFillStrong,
      borderColor: colors.glassBorderStrong,
      color: colors.foreground,
    },
  ];

  const SubmitButton = ({
    onPress,
    label,
    enabled,
  }: { onPress: () => void; label: string; enabled: boolean }) => (
    <Animated.View
      style={[
        btnStyle,
        styles.btnWrap,
        {
          shadowColor: colors.glowPink,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: enabled ? 1 : 0,
          shadowRadius: 22,
          elevation: 14,
        },
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => { btnScale.value = withSpring(0.96, { damping: 16, stiffness: 350 }); }}
        onPressOut={() => { btnScale.value = withSpring(1, { damping: 16, stiffness: 350 }); }}
        disabled={!enabled}
        style={[styles.primaryBtn, { opacity: enabled ? 1 : 0.45 }]}
      >
        <LinearGradient colors={btnColors} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
        <LinearGradient
          colors={["rgba(255,255,255,0.28)", "rgba(255,255,255,0)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 16 }]}
        />
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>{label}</Text>}
      </Pressable>
    </Animated.View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.auroraDeep }]}>
      <AuroraBackground />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {/* Back button */}
            <Animated.View style={[backStyle, { alignSelf: "flex-start", marginBottom: 28 }]}>
              <Pressable
                onPress={needsVerification ? handleChangeEmail : () => router.back()}
                onPressIn={() => { backScale.value = withSpring(0.88, { damping: 14, stiffness: 340 }); }}
                onPressOut={() => { backScale.value = withSpring(1, { damping: 14, stiffness: 340 }); }}
                hitSlop={12}
                style={[
                  styles.backBtn,
                  {
                    backgroundColor: colors.glassFillStrong,
                    borderColor: colors.glassBorderStrong,
                    shadowColor: colors.glowViolet,
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.6,
                    shadowRadius: 10,
                  },
                ]}
              >
                <Feather name="chevron-left" size={22} color={colors.foreground} />
              </Pressable>
            </Animated.View>

            {needsVerification ? (
              <>
                <Text style={[styles.title, { color: colors.foreground }]}>Verify your email</Text>
                <LinearGradient colors={accentColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.accentLine} />
                <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                  We&apos;ve sent a 6-digit code to{" "}
                  <Text style={{ color: colors.foreground }}>{emailAddress}</Text>. Enter it below.
                </Text>

                <View style={styles.form}>
                  <Text style={[styles.label, { color: colors.foreground }]}>Verification code</Text>
                  <TextInput
                    style={inputStyle}
                    value={code}
                    onChangeText={setCode}
                    keyboardType="number-pad"
                    placeholder="123456"
                    placeholderTextColor={colors.mutedForeground}
                    editable={!submitting}
                    maxLength={6}
                    autoFocus
                  />
                  {errors.fields.code ? (
                    <Text style={[styles.fieldError, { color: colors.destructive }]}>{errors.fields.code.message}</Text>
                  ) : null}
                  {genericError ? (
                    <Text style={[styles.fieldError, { color: colors.destructive }]}>{genericError}</Text>
                  ) : null}

                  <SubmitButton onPress={handleVerify} label="Verify & continue" enabled={canSubmitCode} />

                  <Pressable
                    onPress={() => signUp.verifications.sendEmailCode()}
                    style={({ pressed }) => [styles.linkBtn, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={[styles.linkBtnText, { color: colors.foreground }]}>Send a new code</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleChangeEmail}
                    style={({ pressed }) => [
                      styles.changeEmailBtn,
                      {
                        borderColor: `${colors.gradientMid}50`,
                        backgroundColor: `${colors.gradientMid}10`,
                      },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Feather name="mail" size={14} color={colors.gradientMid} style={{ marginRight: 6 }} />
                    <Text style={[styles.changeEmailTxt, { color: colors.gradientMid }]}>Wrong email? Change it</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Text style={[styles.title, { color: colors.foreground }]}>Create your account</Text>
                <LinearGradient colors={accentColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.accentLine} />
                <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                  Free to start. Upgrade to Riser, Pro or Mogul any time.
                </Text>

                <View style={styles.form}>
                  <Text style={[styles.label, { color: colors.foreground }]}>Email address</Text>
                  <TextInput
                    style={inputStyle}
                    value={emailAddress}
                    onChangeText={setEmailAddress}
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    placeholder="you@example.com"
                    placeholderTextColor={colors.mutedForeground}
                    editable={!submitting}
                  />
                  {errors.fields.emailAddress ? (
                    <Text style={[styles.fieldError, { color: colors.destructive }]}>{errors.fields.emailAddress.message}</Text>
                  ) : null}

                  <Text style={[styles.label, { color: colors.foreground }]}>Password</Text>
                  <TextInput
                    style={inputStyle}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    placeholderTextColor={colors.mutedForeground}
                    editable={!submitting}
                  />
                  {errors.fields.password ? (
                    <Text style={[styles.fieldError, { color: colors.destructive }]}>{errors.fields.password.message}</Text>
                  ) : null}
                  {genericError ? (
                    <Text style={[styles.fieldError, { color: colors.destructive }]}>{genericError}</Text>
                  ) : null}

                  <SubmitButton onPress={handleSubmit} label="Create account" enabled={canSubmitForm} />

                  <View style={styles.footerRow}>
                    <Text style={[styles.footerText, { color: colors.mutedForeground }]}>Already have an account? </Text>
                    <Link href="/(auth)/sign-in" replace asChild>
                      <Pressable hitSlop={8}>
                        <Text style={[styles.footerLink, { color: colors.primary }]}>Sign in</Text>
                      </Pressable>
                    </Link>
                  </View>

                  <View nativeID="clerk-captcha" />
                </View>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingBottom: 40, paddingTop: 12 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 30,
    letterSpacing: -0.8,
    marginBottom: 10,
  },
  accentLine: {
    width: 48,
    height: 3,
    borderRadius: 2,
    marginBottom: 14,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    marginBottom: 32,
    lineHeight: 22,
  },
  form: { gap: 6 },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    marginTop: 16,
    marginBottom: 6,
    letterSpacing: 0.1,
  },
  input: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
  },
  fieldError: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    marginTop: 6,
  },
  btnWrap: {
    borderRadius: 16,
    overflow: "hidden",
    marginTop: 24,
  },
  primaryBtn: {
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  primaryBtnText: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    color: "#fff",
    letterSpacing: 0.2,
  },
  linkBtn: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  linkBtnText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
  },
  changeEmailBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    marginTop: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  changeEmailTxt: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
  },
  footerRow: { flexDirection: "row", justifyContent: "center", marginTop: 28 },
  footerText: { fontFamily: "Inter_400Regular", fontSize: 14 },
  footerLink: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
});
