import { useSignIn } from "@clerk/expo";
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

// Email + password sign-in using Clerk Core v3 SDK (`signIn.password()` then
// `signIn.finalize()`). The `errors` object exposes field-level messages,
// which we surface inline beneath each input.
export default function SignInScreen() {
  const { signIn, errors, fetchStatus } = useSignIn();
  const router = useRouter();
  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [genericError, setGenericError] = useState<string | null>(null);

  const submitting = fetchStatus === "fetching";

  const handleSubmit = async () => {
    setGenericError(null);
    try {
      const { error } = await signIn.password({ emailAddress, password });
      if (error) {
        // Field-level errors are already surfaced via `errors.fields.*`
        // below; only set a generic banner if Clerk did not classify it.
        return;
      }
      if (signIn.status === "complete") {
        await signIn.finalize({
          navigate: ({ session }) => {
            if (session?.currentTask) return; // ignore pending tasks for now
            router.replace("/(app)/(tabs)");
          },
        });
      } else {
        setGenericError(
          "Couldn't sign you in. Try again or reset your password.",
        );
      }
    } catch (err) {
      setGenericError(
        err instanceof Error ? err.message : "Sign-in failed unexpectedly.",
      );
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
              onPress={() => router.back()}
              style={styles.backBtn}
              hitSlop={12}
            >
              <Feather name="arrow-left" size={22} color="#fff" />
            </Pressable>

            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>
              Sign in to keep making hits and tracking your royalties.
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
              {errors.fields.identifier ? (
                <Text style={styles.fieldError}>
                  {errors.fields.identifier.message}
                </Text>
              ) : null}

              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="password"
                placeholder="Your password"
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
                  <Text style={styles.primaryBtnText}>Sign in</Text>
                )}
              </Pressable>

              <View style={styles.forgotRow}>
                <Link href="/(auth)/forgot-password" asChild>
                  <Pressable hitSlop={10}>
                    <Text style={styles.forgotLink}>Forgot password?</Text>
                  </Pressable>
                </Link>
              </View>

              <View style={styles.footerRow}>
                <Text style={styles.footerText}>Don&apos;t have an account? </Text>
                <Link href="/(auth)/sign-up" replace asChild>
                  <Pressable hitSlop={8}>
                    <Text style={styles.footerLink}>Create one</Text>
                  </Pressable>
                </Link>
              </View>
            </View>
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
  forgotRow: {
    alignItems: "flex-end",
    marginTop: 10,
  },
  forgotLink: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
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
