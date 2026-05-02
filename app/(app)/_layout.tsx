import { useAuth } from "@clerk/expo";
import { Redirect, Stack } from "expo-router";
import * as Notifications from "expo-notifications";
import React, { useEffect } from "react";
import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";

import { AuroraBackground } from "@/components/AuroraBackground";
import { registerPushToken } from "@/lib/api";

// Configure how notifications are presented while the app is in foreground.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Auth gate for the entire authenticated surface of the app. Any route nested
// under (app) — tabs, modals, deep screens — requires a Clerk session. We
// silently redirect signed-out callers to the public landing screen so they
// never see protected UI flicker before being sent to sign in.
export default function AppLayout() {
  const { isLoaded, isSignedIn } = useAuth();

  useEffect(() => {
    if (!isSignedIn) return;

    // Register for push notifications and forward the token to the server.
    // This is best-effort — any failure is swallowed silently.
    void (async () => {
      try {
        if (Platform.OS === "web") return;

        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;
        if (existingStatus !== "granted") {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }
        if (finalStatus !== "granted") return;

        const tokenData = await Notifications.getExpoPushTokenAsync();
        await registerPushToken(tokenData.data);
      } catch {
        // Push registration is non-critical — fail silently
      }
    })();
  }, [isSignedIn]);

  if (!isLoaded) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="#ec4899" size="large" />
      </View>
    );
  }

  if (!isSignedIn) {
    return <Redirect href="/(auth)/landing" />;
  }

  return (
    <View style={styles.root}>
      {/* Aurora sits at z=0 — behind all screen content */}
      <AuroraBackground />

      {/* z=1 wrapper ensures Reanimated transform stacking contexts inside
          AuroraBackground never float above screen text on web */}
      <View style={styles.stackLayer}>
        <Stack
          screenOptions={{
            headerShown: false,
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0014" },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#040010",
  },
  // absoluteFill + zIndex:1 so the stack always paints above the aurora on web.
  // On native zIndex is also respected so behaviour is consistent.
  stackLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
});
