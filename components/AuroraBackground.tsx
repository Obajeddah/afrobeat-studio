import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { useColors } from "@/hooks/useColors";

interface AuroraBackgroundProps {
  /**
   * If false, renders the deep base color but skips the slow drift —
   * useful in tests or low-power scenarios.
   */
  animated?: boolean;
}

/**
 * Slow-drifting colored "aurora" blobs that live behind the entire UI.
 *
 * Three soft blobs (pink, violet, cyan) loop on independent timings so the
 * screen feels alive without the user noticing motion. Sits at the bottom
 * of the view tree with `pointerEvents="none"` so it never blocks touches.
 */
export function AuroraBackground({ animated = true }: AuroraBackgroundProps) {
  const colors = useColors();
  const { width, height } = Dimensions.get("window");

  const t1 = useSharedValue(0);
  const t2 = useSharedValue(0);
  const t3 = useSharedValue(0);

  useEffect(() => {
    if (!animated) return;
    t1.value = withRepeat(
      withTiming(1, { duration: 14000, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    t2.value = withRepeat(
      withTiming(1, { duration: 19000, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    t3.value = withRepeat(
      withTiming(1, { duration: 23000, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    // Cancel the looped animations on unmount or when `animated` toggles
    // off so we never leak a repeating timer into JS/UI threads.
    return () => {
      cancelAnimation(t1);
      cancelAnimation(t2);
      cancelAnimation(t3);
    };
  }, [animated, t1, t2, t3]);

  const blobSize = Math.max(width, height) * 0.85;

  // Each blob drifts in a small box so it never goes too far off-screen.
  const driftX = width * 0.35;
  const driftY = height * 0.25;

  const blob1Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: -driftX / 2 + t1.value * driftX },
      { translateY: -driftY / 2 + t1.value * driftY },
    ],
  }));
  const blob2Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: driftX / 2 - t2.value * driftX },
      { translateY: driftY / 2 - t2.value * driftY },
    ],
  }));
  const blob3Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: -driftX / 4 + t3.value * (driftX / 2) },
      { translateY: driftY / 3 - t3.value * (driftY / 1.5) },
    ],
  }));

  return (
    <View
      // The prop form is used here (in addition to style.pointerEvents) because
      // the architect flagged that the prop is the most reliable way to ensure
      // touches always pass through to the real UI underneath, regardless of
      // platform-version quirks in the style-prop migration.
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: colors.auroraDeep },
      ]}
    >
      {/* Pink blob — top-left bias */}
      <Animated.View
        style={[
          styles.blobWrap,
          {
            width: blobSize,
            height: blobSize,
            top: -blobSize * 0.25,
            left: -blobSize * 0.2,
          },
          blob1Style,
        ]}
      >
        <LinearGradient
          colors={[`${colors.auroraPink}AA`, `${colors.auroraPink}00`]}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 1, y: 1 }}
          style={[styles.blob, { borderRadius: blobSize / 2 }]}
        />
      </Animated.View>

      {/* Violet blob — bottom-right bias */}
      <Animated.View
        style={[
          styles.blobWrap,
          {
            width: blobSize,
            height: blobSize,
            bottom: -blobSize * 0.3,
            right: -blobSize * 0.25,
          },
          blob2Style,
        ]}
      >
        <LinearGradient
          colors={[`${colors.auroraViolet}99`, `${colors.auroraViolet}00`]}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 0, y: 0 }}
          style={[styles.blob, { borderRadius: blobSize / 2 }]}
        />
      </Animated.View>

      {/* Cyan accent blob — center, smaller, slower */}
      <Animated.View
        style={[
          styles.blobWrap,
          {
            width: blobSize * 0.7,
            height: blobSize * 0.7,
            top: height * 0.3,
            left: width * 0.15,
          },
          blob3Style,
        ]}
      >
        <LinearGradient
          colors={[`${colors.auroraCyan}55`, `${colors.auroraCyan}00`]}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 1, y: 0 }}
          style={[styles.blob, { borderRadius: (blobSize * 0.7) / 2 }]}
        />
      </Animated.View>

      {/* Vignette so glass surfaces still pop near edges */}
      <LinearGradient
        colors={["rgba(10,0,20,0)", "rgba(10,0,20,0.55)"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  blobWrap: {
    position: "absolute",
  },
  blob: {
    width: "100%",
    height: "100%",
    opacity: 0.9,
  },
});
