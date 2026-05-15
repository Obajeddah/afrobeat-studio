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
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuroraBackground } from "@/components/AuroraBackground";
import { useColors } from "@/hooks/useColors";

export default function SignInScreen() {
  const { signIn, errors, fetchStatus } = useSignIn();
  const router = useRouter();
  const colors = useColors();
  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [genericError, setGenericError] = useState<string | null>(null);

  const submitting = fetchStatus === "fetching";

  const backScale = useSharedValue(1);
  const backStyle = useAnimatedStyle(() => ({ transform: [{ scale: backScale.value }] }));

  const handleSubmit = async () => {
    setGenericError(null);
    try {
      const { error } = await signIn.password({ emailAddress, password });
      if (error) return;
      if (signIn.status === "complete") {
        await signIn.finalize({
          navigate: ({ session }) => {
            if (session?.currentTask) return;
            router.replace("/(app)/(tabs)");
          },
        });
      } else {
        setGenericError("Couldn't sign you in. Try again or reset your password.");
      }
    } catch (err) {
      setGenericError(err instanceof Error ? err.message : "Sign-in failed unexpectedly.");
    }
  };

  const accentColors = [colors.gradientStart, colors.gradientMid, colors.auroraCyan] as const;
  const btnColors = [colors.gradientStart, colors.gradientMid] as const;
  const canSubmit = !!emailAddress && !!password && !submitting;

  const btnScale = useSharedValue(1);
  const btnStyle = useAnimatedStyle(() => ({ transform: [{ scale: btnScale.value }] }));

  return (
    <View style={[styles.root, { backgroundColor: colors.auroraDeep }]}>
      <AuroraBackground />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {/* Back button */}
            <Animated.View style={[backStyle, { alignSelf: "flex-start", marginBottom: 28 }]}>
              <Pressable
                onPress={() => router.back()}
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

            {/* Title */}
            <Text style={[styles.title, { color: colors.foreground }]}>Welcome back</Text>
            <LinearGradient colors={accentColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.accentLine} />
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              Sign in to keep making hits and tracking your royalties.
            </Text>

            {/* Form */}
            <View style={styles.form}>
              <Text style={[styles.label, { color: colors.foreground }]}>Email address</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.glassFillStrong, borderColor: colors.glassBorderStrong, color: colors.foreground }]}
                value={emailAddress}
                onChangeText={setEmailAddress}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                placeholder="you@example.com"
                placeholderTextColor={colors.mutedForeground}
                editable={!submitting}
              />
              {errors.fields.identifier ? (
                <Text style={[styles.fieldError, { color: colors.destructive }]}>{errors.fields.identifier.message}</Text>
              ) : null}

              <Text style={[styles.label, { color: colors.foreground }]}>Password</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.glassFillStrong, borderColor: colors.glassBorderStrong, color: colors.foreground }]}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="password"
                placeholder="Your password"
                placeholderTextColor={colors.mutedForeground}
                editable={!submitting}
              />
              {errors.fields.password ? (
                <Text style={[styles.fieldError, { color: colors.destructive }]}>{errors.fields.password.message}</Text>
              ) : null}
              {genericError ? (
                <Text style={[styles.fieldError, { color: colors.destructive }]}>{genericError}</Text>
              ) : null}

              {/* Submit */}
              <Animated.View
                style={[
                  btnStyle,
                  styles.btnWrap,
                  {
                    shadowColor: colors.glowPink,
                    shadowOffset: { width: 0, height: 10 },
                    shadowOpacity: canSubmit ? 1 : 0,
                    shadowRadius: 22,
                    elevation: 14,
                  },
                ]}
              >
                <Pressable
                  onPress={handleSubmit}
                  onPressIn={() => { btnScale.value = withSpring(0.96, { damping: 16, stiffness: 350 }); }}
                  onPressOut={() => { btnScale.value = withSpring(1, { damping: 16, stiffness: 350 }); }}
                  disabled={!canSubmit}
                  style={[styles.primaryBtn, { opacity: canSubmit ? 1 : 0.45 }]}
                >
                  <LinearGradient colors={btnColors} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
                  <LinearGradient
                    colors={["rgba(255,255,255,0.28)", "rgba(255,255,255,0)"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    style={[StyleSheet.absoluteFill, { borderRadius: 16 }]}
                  />
                  {submitting ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Sign in</Text>
                  )}
                </Pressable>
              </Animated.View>

              <View style={styles.forgotRow}>
                <Link href="/(auth)/forgot-password" asChild>
                  <Pressable hitSlop={10}>
                    <Text style={[styles.forgotLink, { color: colors.gradientMid }]}>Forgot password?</Text>
                  </Pressable>
                </Link>
              </View>

              <View style={styles.footerRow}>
                <Text style={[styles.footerText, { color: colors.mutedForeground }]}>Don&apos;t have an account? </Text>
                <Link href="/(auth)/sign-up" replace asChild>
                  <Pressable hitSlop={8}>
                    <Text style={[styles.footerLink, { color: colors.primary }]}>Create one</Text>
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
  forgotRow: { alignItems: "flex-end", marginTop: 12 },
  forgotLink: { fontFamily: "Inter_500Medium", fontSize: 13 },
  footerRow: { flexDirection: "row", justifyContent: "center", marginTop: 28 },
  footerText: { fontFamily: "Inter_400Regular", fontSize: 14 },
  footerLink: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
});
