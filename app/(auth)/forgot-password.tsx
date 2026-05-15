import { useSignIn } from "@clerk/expo";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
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
import { SafeAreaView } from "react-native-safe-area-context";

import { AuroraBackground } from "@/components/AuroraBackground";
import { useColors } from "@/hooks/useColors";

export default function ForgotPasswordScreen() {
  const { signIn, fetchStatus } = useSignIn();
  const router = useRouter();
  const colors = useColors();

  const [stage, setStage] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [sending, setSending] = useState(false);
  const [resetting, setResetting] = useState(false);

  const submitting = sending || resetting || fetchStatus === "fetching";

  const handleSendCode = async () => {
    setError(null);
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    setSending(true);
    try {
      const { error: createError } = await signIn.create({ identifier: email.trim().toLowerCase() });
      if (createError) {
        setError(createError.message ?? "Could not find an account with that email address.");
        return;
      }
      const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
      if (sendError) {
        setError(sendError.message ?? "Could not send reset email. Try again.");
        return;
      }
      setStage("reset");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not send reset email. Check the address and try again.",
      );
    } finally {
      setSending(false);
    }
  };

  const handleReset = async () => {
    setError(null);
    if (!code.trim()) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    setResetting(true);
    try {
      const { error: verifyError } = await signIn.resetPasswordEmailCode.verifyCode({
        code: code.trim(),
      });
      if (verifyError) {
        setError(verifyError.message ?? "Invalid code. Check your email and try again.");
        return;
      }
      const { error: submitError } = await signIn.resetPasswordEmailCode.submitPassword({
        password: newPassword,
        signOutOfOtherSessions: false,
      });
      if (submitError) {
        setError(submitError.message ?? "Could not set password. Try again.");
        return;
      }
      if (signIn.status === "complete") {
        setSuccess(true);
        await signIn.finalize({
          navigate: () => {
            setTimeout(() => router.replace("/(app)/(tabs)"), 800);
          },
        });
      } else {
        setError("Reset didn't complete. Try requesting a new code.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Reset failed. Check your code and try again.",
      );
    } finally {
      setResetting(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setSending(true);
    try {
      const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
      if (sendError) {
        setError(sendError.message ?? "Could not resend the code. Try again.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend the code.");
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AuroraBackground />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
          >
            {/* Back button */}
            <Pressable
              onPress={() => (stage === "reset" ? setStage("email") : router.back())}
              style={[styles.backBtn, { backgroundColor: colors.glassFill, borderColor: colors.glassBorder }]}
              hitSlop={12}
            >
              <Feather name="arrow-left" size={20} color={colors.foreground} />
            </Pressable>

            {/* Icon */}
            <View style={styles.iconWrap}>
              <LinearGradient
                colors={[colors.gradientStart, colors.gradientMid]}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
              <View style={styles.iconGlow} />
              <Feather name="lock" size={28} color={colors.primaryForeground} />
            </View>

            {/* Accent line under icon */}
            <LinearGradient
              colors={[colors.gradientStart, colors.gradientMid, "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.accentLine}
            />

            <Text style={[styles.title, { color: colors.foreground }]}>
              {stage === "email" ? "Forgot password?" : "Set new password"}
            </Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              {stage === "email"
                ? "Enter the email address linked to your account and we'll send you a reset code."
                : `We sent a 6-digit code to ${email}. Enter it below with your new password.`}
            </Text>

            {stage === "email" && (
              <View style={styles.form}>
                <Text style={[styles.label, { color: colors.foreground }]}>Email address</Text>
                <View style={[styles.inputWrap, { backgroundColor: colors.glassFill, borderColor: colors.glassBorder }]}>
                  <Feather name="mail" size={16} color={colors.mutedForeground} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: colors.foreground }]}
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    placeholder="you@example.com"
                    placeholderTextColor={colors.mutedForeground}
                    editable={!submitting}
                    autoFocus
                  />
                </View>

                {error ? (
                  <View style={[styles.errorBox, { backgroundColor: colors.destructive + "22", borderColor: colors.destructive + "55" }]}>
                    <Feather name="alert-circle" size={13} color={colors.destructive} />
                    <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={handleSendCode}
                  disabled={!email.trim() || submitting}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    (!email.trim() || submitting) && { opacity: 0.5 },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <LinearGradient
                    colors={[colors.gradientStart, colors.gradientMid]}
                    style={StyleSheet.absoluteFill}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  />
                  <View style={styles.primaryBtnGloss} />
                  {sending ? (
                    <ActivityIndicator color={colors.primaryForeground} />
                  ) : (
                    <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Send reset code</Text>
                  )}
                </Pressable>

                <Pressable
                  onPress={() => router.back()}
                  style={styles.secondaryBtn}
                  hitSlop={8}
                >
                  <Text style={[styles.secondaryTxt, { color: colors.mutedForeground }]}>Back to sign in</Text>
                </Pressable>
              </View>
            )}

            {stage === "reset" && !success && (
              <View style={styles.form}>
                <Text style={[styles.label, { color: colors.foreground }]}>Reset code</Text>
                <TextInput
                  style={[styles.codeInput, { backgroundColor: colors.glassFill, borderColor: colors.primary, color: colors.foreground }]}
                  value={code}
                  onChangeText={setCode}
                  keyboardType="number-pad"
                  placeholder="123456"
                  placeholderTextColor={colors.mutedForeground}
                  editable={!submitting}
                  maxLength={6}
                  autoFocus
                />

                <Text style={[styles.label, { color: colors.foreground }]}>New password</Text>
                <View style={[styles.inputWrap, { backgroundColor: colors.glassFill, borderColor: colors.glassBorder }]}>
                  <Feather name="lock" size={16} color={colors.mutedForeground} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: colors.foreground }]}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry={!showPassword}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    placeholderTextColor={colors.mutedForeground}
                    editable={!submitting}
                  />
                  <Pressable
                    onPress={() => setShowPassword((v) => !v)}
                    style={styles.eyeBtn}
                    hitSlop={8}
                  >
                    <Feather name={showPassword ? "eye-off" : "eye"} size={18} color={colors.mutedForeground} />
                  </Pressable>
                </View>

                <Text style={[styles.label, { color: colors.foreground }]}>Confirm password</Text>
                <View style={[styles.inputWrap, { backgroundColor: colors.glassFill, borderColor: colors.glassBorder }]}>
                  <Feather name="lock" size={16} color={colors.mutedForeground} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: colors.foreground }]}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry={!showPassword}
                    autoComplete="new-password"
                    placeholder="Repeat your new password"
                    placeholderTextColor={colors.mutedForeground}
                    editable={!submitting}
                  />
                </View>

                {error ? (
                  <View style={[styles.errorBox, { backgroundColor: colors.destructive + "22", borderColor: colors.destructive + "55" }]}>
                    <Feather name="alert-circle" size={13} color={colors.destructive} />
                    <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={handleReset}
                  disabled={!code || !newPassword || !confirmPassword || submitting}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    (!code || !newPassword || !confirmPassword || submitting) && { opacity: 0.5 },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <LinearGradient
                    colors={[colors.gradientStart, colors.gradientMid]}
                    style={StyleSheet.absoluteFill}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  />
                  <View style={styles.primaryBtnGloss} />
                  {resetting ? (
                    <ActivityIndicator color={colors.primaryForeground} />
                  ) : (
                    <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Reset password</Text>
                  )}
                </Pressable>

                <Pressable
                  onPress={handleResend}
                  style={styles.secondaryBtn}
                  hitSlop={8}
                  disabled={submitting}
                >
                  <Text style={[styles.secondaryTxt, { color: colors.mutedForeground }]}>Didn't get a code? Resend</Text>
                </Pressable>
              </View>
            )}

            {success && (
              <View style={styles.successWrap}>
                <View style={[styles.successIcon, { backgroundColor: colors.success + "22" }]}>
                  <Feather name="check" size={32} color={colors.success} />
                </View>
                <Text style={[styles.successTitle, { color: colors.foreground }]}>Password updated!</Text>
                <Text style={[styles.successSub, { color: colors.mutedForeground }]}>Signing you in now…</Text>
                <ActivityIndicator color={colors.gradientMid} style={{ marginTop: 16 }} />
              </View>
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
  scroll: { paddingHorizontal: 24, paddingBottom: 48, paddingTop: 8 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    marginBottom: 28,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 16,
  },
  iconGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  accentLine: {
    height: 2,
    width: 60,
    borderRadius: 1,
    marginBottom: 20,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    marginBottom: 32,
    lineHeight: 21,
  },
  form: { gap: 6 },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    marginTop: 14,
    marginBottom: 6,
  },
  inputWrap: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 10,
  },
  inputIcon: {},
  input: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
  },
  codeInput: {
    height: 56,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    letterSpacing: 8,
    textAlign: "center",
  },
  eyeBtn: { paddingLeft: 8 },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
  },
  errorText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  primaryBtn: {
    height: 54,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginTop: 24,
  },
  primaryBtnGloss: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "50%",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  primaryBtnText: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
  },
  secondaryBtn: {
    alignItems: "center",
    marginTop: 18,
    paddingVertical: 4,
  },
  secondaryTxt: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
  },
  successWrap: { alignItems: "center", paddingTop: 24 },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  successTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    marginBottom: 8,
  },
  successSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
  },
});
