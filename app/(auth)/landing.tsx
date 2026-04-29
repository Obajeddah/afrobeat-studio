import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Public marketing-style landing for first-time visitors. Sets the brand
// tone (deep purple / pink gradient, the same palette the rest of the app
// uses) and routes to either sign-in or sign-up. Deliberately content-light
// — the goal is to push the user into the funnel, not to overwhelm.
export default function Landing() {
  const router = useRouter();

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["#0a0014", "#1a0429", "#0a0014"]}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroBlock}>
            <View style={styles.logoBadge}>
              <LinearGradient
                colors={["#ec4899", "#a855f7"]}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
              <Feather name="music" size={40} color="#fff" />
            </View>
            <Text style={styles.brand}>Afrobeat Studio</Text>
            <Text style={styles.tagline}>
              Make hits with AI. Drop them on Spotify, Apple Music, Boomplay
              and Audiomack — straight from your phone.
            </Text>
          </View>

          <View style={styles.featureBlock}>
            <Feature
              icon="zap"
              title="AI music generation"
              body="Type a vibe, get a full Afrobeats / Amapiano / Highlife track in seconds."
            />
            <Feature
              icon="upload-cloud"
              title="One-tap distribution"
              body="Push releases to every major streaming platform without the gatekeepers."
            />
            <Feature
              icon="trending-up"
              title="Track your earnings"
              body="See royalties roll in and withdraw in naira to Opay, Kuda, GTBank or any Nigerian bank."
            />
          </View>

          <View style={styles.ctaBlock}>
            <Pressable
              onPress={() => router.push("/(auth)/sign-up")}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <LinearGradient
                colors={["#ec4899", "#a855f7"]}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
              <Text style={styles.primaryBtnText}>Create your account</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/(auth)/sign-in")}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text style={styles.secondaryBtnText}>I already have an account</Text>
            </Pressable>

            <Text style={styles.legal}>
              By continuing you agree to our Terms and Privacy Policy.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function Feature({
  icon,
  title,
  body,
}: {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  body: string;
}) {
  return (
    <View style={styles.featureRow}>
      <View style={styles.featureIcon}>
        <Feather name={icon} size={18} color="#ec4899" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureBody}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0014" },
  safe: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 32, justifyContent: "space-between" },
  heroBlock: { alignItems: "center", paddingTop: 48 },
  logoBadge: {
    width: 88,
    height: 88,
    borderRadius: 24,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  brand: {
    fontFamily: "Inter_700Bold",
    fontSize: 32,
    color: "#fff",
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  tagline: {
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    color: "#cbd5e1",
    textAlign: "center",
    lineHeight: 24,
    paddingHorizontal: 8,
  },
  featureBlock: { marginVertical: 32, gap: 18 },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    backgroundColor: "rgba(236,72,153,0.08)",
    borderColor: "rgba(236,72,153,0.18)",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(236,72,153,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  featureTitle: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: "#fff",
    marginBottom: 2,
  },
  featureBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: "#94a3b8",
    lineHeight: 18,
  },
  ctaBlock: { gap: 12, marginTop: 16 },
  primaryBtn: {
    height: 54,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  primaryBtnText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    color: "#fff",
  },
  secondaryBtn: {
    height: 54,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  secondaryBtnText: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
    color: "#fff",
  },
  legal: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    marginTop: 8,
  },
});
