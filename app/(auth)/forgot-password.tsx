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

export default function ForgotPasswordScreen() {
  const { signIn, fetchStatus } = useSignIn();
  const router = useRouter();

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

  // Step 1: identify the user, then send the reset code to their email.
  const handleSendCode = async () => {
    setError(null);
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    setSending(true);
    try {
      // create() identifies the user without starting a specific strategy.
      const { error: createError } = await signIn.create({ identifier: email.trim().toLowerCase() });
      if (createError) {
        setError(createError.message ?? "Could not find an account with that email address.");
        return;
      }
      // Send the reset code to the identified user's email.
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

  // Step 2: verify the code, submit the new password, then finalize the session.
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
      // Verify the emailed code. On success, signIn.status → 'needs_new_password'.
      const { error: verifyError } = await signIn.resetPasswordEmailCode.verifyCode({
        code: code.trim(),
      });
      if (verifyError) {
        setError(verifyError.message ?? "Invalid code. Check your email and try again.");
        return;
      }

      // Submit the new password. On success, signIn.status → 'complete'.
      const { error: submitError } = await signIn.resetPasswordEmailCode.submitPassword({
        password: newPassword,
        signOutOfOtherSessions: false,
      });
      if (submitError) {
        setError(submitError.message ?? "Could not set password. Try again.");
        return;
      }

      // Activate the new session and navigate home.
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

  // Resend: send a fresh code without re-identifying.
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
    <View style={styles.root}>
      <LinearGradient
        colors={["#0a0014", "#1a0429", "#0a0014"]}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
          >
            <Pressable
              onPress={() => (stage === "reset" ? setStage("email") : router.back())}
              style={styles.backBtn}
              hitSlop={12}
            >
              <Feather name="arrow-left" size={22} color="#fff" />
            </Pressable>

            <View style={styles.iconWrap}>
              <LinearGradient
                colors={["#ec4899", "#a855f7"]}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
              <Feather name="lock" size={28} color="#fff" />
            </View>

            <Text style={styles.title}>
              {stage === "email" ? "Forgot password?" : "Set new password"}
            </Text>
            <Text style={styles.subtitle}>
              {stage === "email"
                ? "Enter the email address linked to your account and we'll send you a reset code."
                : `We sent a 6-digit code to ${email}. Enter it below with your new password.`}
            </Text>

            {stage === "email" && (
              <View style={styles.form}>
                <Text style={styles.label}>Email address</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  placeholder="you@example.com"
                  placeholderTextColor="#64748b"
                  editable={!submitting}
                  autoFocus
                />

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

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
                    colors={["#ec4899", "#a855f7"]}
                    style={StyleSheet.absoluteFill}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  />
                  {sending ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Send reset code</Text>
                  )}
                </Pressable>

                <Pressable
                  onPress={() => router.back()}
                  style={styles.secondaryBtn}
                  hitSlop={8}
                >
                  <Text style={styles.secondaryTxt}>Back to sign in</Text>
                </Pressable>
              </View>
            )}

            {stage === "reset" && !success && (
              <View style={styles.form}>
                <Text style={styles.label}>Reset code</Text>
                <TextInput
                  style={[styles.input, styles.codeInput]}
                  value={code}
                  onChangeText={setCode}
                  keyboardType="number-pad"
                  placeholder="123456"
                  placeholderTextColor="#64748b"
                  editable={!submitting}
                  maxLength={6}
                  autoFocus
                />

                <Text style={styles.label}>New password</Text>
                <View style={styles.passwordWrap}>
                  <TextInput
                    style={styles.passwordInput}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry={!showPassword}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    placeholderTextColor="#64748b"
                    editable={!submitting}
                  />
                  <Pressable
                    onPress={() => setShowPassword((v) => !v)}
                    style={styles.eyeBtn}
                    hitSlop={8}
                  >
                    <Feather name={showPassword ? "eye-off" : "eye"} size={18} color="#94a3b8" />
                  </Pressable>
                </View>

                <Text style={styles.label}>Confirm password</Text>
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showPassword}
                  autoComplete="new-password"
                  placeholder="Repeat your new password"
                  placeholderTextColor="#64748b"
                  editable={!submitting}
                />

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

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
                    colors={["#ec4899", "#a855f7"]}
                    style={StyleSheet.absoluteFill}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  />
                  {resetting ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Reset password</Text>
                  )}
                </Pressable>

                <Pressable
                  onPress={handleResend}
                  style={styles.secondaryBtn}
                  hitSlop={8}
                  disabled={submitting}
                >
                  <Text style={styles.secondaryTxt}>Didn't get a code? Resend</Text>
                </Pressable>
              </View>
            )}

            {success && (
              <View style={styles.successWrap}>
                <View style={styles.successIcon}>
                  <Feather name="check" size={32} color="#22c55e" />
                </View>
                <Text style={styles.successTitle}>Password updated!</Text>
                <Text style={styles.successSub}>Signing you in now…</Text>
                <ActivityIndicator color="#a855f7" style={{ marginTop: 16 }} />
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0014" },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingBottom: 48, paddingTop: 8 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
    marginBottom: 28,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 20,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: "#fff",
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: "#94a3b8",
    marginBottom: 32,
    lineHeight: 21,
  },
  form: { gap: 6 },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: "#cbd5e1",
    marginTop: 14,
    marginBottom: 6,
  },
  input: {
    height: 50,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 14,
    color: "#fff",
    fontFamily: "Inter_400Regular",
    fontSize: 15,
  },
  codeInput: {
    letterSpacing: 6,
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  passwordWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 50,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 14,
  },
  passwordInput: {
    flex: 1,
    color: "#fff",
    fontFamily: "Inter_400Regular",
    fontSize: 15,
  },
  eyeBtn: { paddingLeft: 8 },
  errorText: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: "#f87171",
    marginTop: 8,
    lineHeight: 18,
  },
  primaryBtn: {
    height: 54,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginTop: 24,
  },
  primaryBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: "#fff",
  },
  secondaryBtn: {
    alignItems: "center",
    marginTop: 18,
    paddingVertical: 4,
  },
  secondaryTxt: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: "#94a3b8",
  },
  successWrap: { alignItems: "center", paddingTop: 24 },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#22c55e22",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  successTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 22,
    color: "#fff",
    marginBottom: 8,
  },
  successSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: "#94a3b8",
  },
});
