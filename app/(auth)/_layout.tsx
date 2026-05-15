import { useAuth } from "@clerk/expo";
import { Redirect, Stack } from "expo-router";
import React from "react";
import { View } from "react-native";

// All screens in (auth) are public. If the user is already signed in, bounce
// them straight into the app — they shouldn't see the landing page again.
export default function AuthLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <View style={{ flex: 1, backgroundColor: "#040010" }} />;
  if (isSignedIn) return <Redirect href="/" />;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#040010" },
        animation: "fade",
      }}
    >
      <Stack.Screen name="landing" />
      <Stack.Screen name="sign-in" options={{ animation: "slide_from_right" }} />
      <Stack.Screen name="sign-up" options={{ animation: "slide_from_right" }} />
    </Stack>
  );
}
