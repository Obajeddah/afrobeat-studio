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
import { SafeAreaView } from "react-native-safe-area-context";

export default function SignUpScreen() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const router = useRouter();

  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [genericError, setGenericError] = useState<string | null>(null);
  // Local step controls which screen to show, independent of Clerk status
  const [step, setStep] = useState<"form" | "verify">("form");

  const submitting = fetchStatus === "fetching";

  const needsVerification =
    step === "verify" ||
    (signUp.status === "missing_requirements" &&
      signUp.unverifiedFields.includes("email_address") &&
      signUp.missingFields.length === 0);

  const handleSubmit = async () => {
    setGenericError(null);
    try {
      const { error } = await signUp.password({ emailAddress, password });
      if (error) return;
      await signUp.verifications.sendEmailCode();
      setStep("verify");
    } catch (err) {
      setGenericError(
        err instanceof Error ? err.message : "Couldn't start sign-up.",
      );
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
      setGenericError(
        err instanceof Error ? err.message : "Verification failed.",
      );
    }
  };

  const handleChangeEmail = () => {
    setStep("form");
    setCode("");
    setGenericError(null);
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
              onPress={needsVerification ? handleChangeEmail : () => router.back()}
              style={styles.backBtn}
              hitSlop={12}
            >
              <Feather name="arrow-left" size={22} color="#fff" />
            </Pressable>

            {needsVerification ? (
              <>
                <Text style={styles.title}>Verify your email</Text>
                <Text style={styles.subtitle}>
                  We&apos;ve sent a 6-digit code to{" "}
                  <Text style={{ color: "#fff" }}>{emailAddress}</Text>. Enter
                  it below to finish creating your account.
                </Text>

                <View style={styles.form}>
                  <Text style={styles.label}>Verification code</Text>
                  <TextInput
                    style={styles.input}
                    value={code}
                    onChangeText={setCode}
                    keyboardType="number-pad"
                    placeholder="123456"
                    placeholderTextColor="#64748b"
                    editable={!submitting}
                    maxLength={6}
                    autoFocus
                  />
                  {errors.fields.code ? (
                    <Text style={styles.fieldError}>
                      {errors.fields.code.message}
                    </Text>
                  ) : null}
                  {genericError ? (
                    <Text style={styles.fieldError}>{genericError}</Text>
                  ) : null}

                  <Pressable
                    onPress={handleVerify}
                    disabled={code.length < 6 || submitting}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      (code.length < 6 || submitting) && { opacity: 0.5 },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <LinearGradient
                      colors={["#ec4899", "#a855f7"]}
                      style={StyleSheet.absoluteFill}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    />
                    {submitting ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Verify & continue</Text>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={() => signUp.verifications.sendEmailCode()}
                    style={({ pressed }) => [styles.linkBtn, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={styles.linkBtnText}>Send a new code</Text>
                  </Pressable>

                  {/* Change email button */}
                  <Pressable
                    onPress={handleChangeEmail}
                    style={({ pressed }) => [styles.changeEmailBtn, pressed && { opacity: 0.7 }]}
                  >
                    <Feather name="mail" size={14} color="#a855f7" style={{ marginRight: 6 }} />
                    <Text style={styles.changeEmailTxt}>Wrong email? Change it</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.title}>Create your account</Text>
                <Text style={styles.subtitle}>
                  Free to start. Upgrade to Riser, Pro or Mogul any time.
                </Text>

                <View style={styles.form}>
                  <Text style={styles.label}>Email address</Text>
                  <TextInput
                    style={styles.input}
                    value={emailAddress}
                    onChangeText={setEmailAddress}
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    placeholder="you@example.com"
                    placeholderTextColor="#64748b"
                    editable={!submitting}
                  />
                  {errors.fields.emailAddress ? (
                    <Text style={styles.fieldError}>
                      {errors.fields.emailAddress.message}
                    </Text>
                  ) : null}

                  <Text style={styles.label}>Password</Text>
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    placeholderTextColor="#64748b"
                    editable={!submitting}
                  />
                  {errors.fields.password ? (
                    <Text style={styles.fieldError}>
                      {errors.fields.password.message}
                    </Text>
                  ) : null}

                  {genericError ? (
                    <Text style={styles.fieldError}>{genericError}</Text>
                  ) : null}

                  <Pressable
                    onPress={handleSubmit}
                    disabled={!emailAddress || !password || submitting}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      (!emailAddress || !password || submitting) && { opacity: 0.5 },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <LinearGradient
                      colors={["#ec4899", "#a855f7"]}
                      style={StyleSheet.absoluteFill}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    />
                    {submitting ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Create account</Text>
                    )}
                  </Pressable>

                  <View style={styles.footerRow}>
                    <Text style={styles.footerText}>Already have an account? </Text>
                    <Link href="/(auth)/sign-in" replace asChild>
                      <Pressable hitSlop={8}>
                        <Text style={styles.footerLink}>Sign in</Text>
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
  root: { flex: 1, backgroundColor: "#0a0014" },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingBottom: 32, paddingTop: 8 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
    marginBottom: 24,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    color: "#fff",
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: "#94a3b8",
    marginBottom: 32,
    lineHeight: 22,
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
  fieldError: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: "#f87171",
    marginTop: 6,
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
  linkBtn: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  linkBtnText: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: "#cbd5e1",
  },
  changeEmailBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    marginTop: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(168,85,247,0.3)",
    backgroundColor: "rgba(168,85,247,0.08)",
  },
  changeEmailTxt: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    color: "#a855f7",
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
  },
  footerText: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: "#94a3b8",
  },
  footerLink: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: "#ec4899",
  },
});
