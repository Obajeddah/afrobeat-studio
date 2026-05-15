import { useAuth } from "@clerk/expo";
import { Redirect, Stack } from "expo-router";
import React from "react";
import { ActivityIndicator, View } from "react-native";

import { AuroraBackground } from "@/components/AuroraBackground";

// Auth gate for the entire authenticated surface of the app. Any route nested
// under (app) — tabs, modals, deep screens — requires a Clerk session. We
// silently redirect signed-out callers to the public landing screen so they
// never see protected UI flicker before being sent to sign in.
export default function AppLayout() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#040010",
        }}
      >
        <ActivityIndicator color="#ff2d92" size="large" />
      </View>
    );
  }

  if (!isSignedIn) {
    return <Redirect href="/(auth)/landing" />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#040010" }}>
      {/* Global aurora layer behind every authenticated screen so the
          glassmorphic surfaces always have something living to refract. */}
      <AuroraBackground />
      <Stack
        screenOptions={{
          headerShown: false,
          // Transparent so the AuroraBackground bleeds through. Each screen
          // renders its own transparent root <View>.
          contentStyle: { backgroundColor: "transparent" },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="create" options={{ presentation: "modal" }} />
        <Stack.Screen name="track/[id]" />
        <Stack.Screen name="distribute/[id]" />
        <Stack.Screen name="release/[id]" />
        <Stack.Screen name="profile/edit" options={{ presentation: "modal" }} />
        <Stack.Screen name="profile/voice" options={{ presentation: "modal" }} />
        <Stack.Screen name="profile/admin" options={{ presentation: "modal" }} />
        <Stack.Screen name="subscription" options={{ presentation: "modal" }} />
        <Stack.Screen name="withdraw" />
        <Stack.Screen name="kyc" />
        <Stack.Screen name="sync" />
        <Stack.Screen name="support" />
        <Stack.Screen name="terms" />
      </Stack>
    </View>
  );
}
