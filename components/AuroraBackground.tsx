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
  animated?: boolean;
}

/**
 * Four slow-drifting aurora blobs that live behind the entire UI.
 * Pink, violet, cyan, and gold loop on independent timings (14/19/23/28 s)
 * so the screen feels alive without noticeable motion. `pointerEvents="none"`
 * ensures it never blocks touches.
 */
export function AuroraBackground({ animated = true }: AuroraBackgroundProps) {
  const colors = useColors();
  const { width, height } = Dimensions.get("window");

  const t1 = useSharedValue(0);
  const t2 = useSharedValue(0);
  const t3 = useSharedValue(0);
  const t4 = useSharedValue(0);

  useEffect(() => {
    if (!animated) return;
    const cfg = (d: number) =>
      withRepeat(withTiming(1, { duration: d, easing: Easing.inOut(Easing.quad) }), -1, true);
    t1.value = cfg(14000);
    t2.value = cfg(19000);
    t3.value = cfg(23000);
    t4.value = cfg(28000);
    return () => {
      cancelAnimation(t1);
      cancelAnimation(t2);
      cancelAnimation(t3);
      cancelAnimation(t4);
    };
  }, [animated, t1, t2, t3, t4]);

  const blobSize = Math.max(width, height) * 0.9;
  const driftX = width * 0.38;
  const driftY = height * 0.28;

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
  const blob4Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: driftX / 3 - t4.value * (driftX / 1.8) },
      { translateY: -driftY / 4 + t4.value * (driftY / 2) },
    ],
  }));

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.auroraDeep }]}
    >
      {/* Pink blob — top-left */}
      <Animated.View
        style={[
          styles.blobWrap,
          { width: blobSize, height: blobSize, top: -blobSize * 0.28, left: -blobSize * 0.22 },
          blob1Style,
        ]}
      >
        <LinearGradient
          colors={[`${colors.auroraPink}B0`, `${colors.auroraPink}00`]}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 1, y: 1 }}
          style={[styles.blob, { borderRadius: blobSize / 2 }]}
        />
      </Animated.View>

      {/* Violet blob — bottom-right */}
      <Animated.View
        style={[
          styles.blobWrap,
          { width: blobSize, height: blobSize, bottom: -blobSize * 0.32, right: -blobSize * 0.28 },
          blob2Style,
        ]}
      >
        <LinearGradient
          colors={[`${colors.auroraViolet}A0`, `${colors.auroraViolet}00`]}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 0, y: 0 }}
          style={[styles.blob, { borderRadius: blobSize / 2 }]}
        />
      </Animated.View>

      {/* Cyan blob — center-left, smaller */}
      <Animated.View
        style={[
          styles.blobWrap,
          {
            width: blobSize * 0.65,
            height: blobSize * 0.65,
            top: height * 0.28,
            left: width * 0.1,
          },
          blob3Style,
        ]}
      >
        <LinearGradient
          colors={[`${colors.auroraCyan}60`, `${colors.auroraCyan}00`]}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 1, y: 0 }}
          style={[styles.blob, { borderRadius: (blobSize * 0.65) / 2 }]}
        />
      </Animated.View>

      {/* Gold blob — bottom-left, smallest */}
      <Animated.View
        style={[
          styles.blobWrap,
          {
            width: blobSize * 0.55,
            height: blobSize * 0.55,
            bottom: -blobSize * 0.08,
            left: -blobSize * 0.1,
          },
          blob4Style,
        ]}
      >
        <LinearGradient
          colors={[`${colors.auroraGold}70`, `${colors.auroraGold}00`]}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 1, y: 0 }}
          style={[styles.blob, { borderRadius: (blobSize * 0.55) / 2 }]}
        />
      </Animated.View>

      {/* Edge-to-center vignette */}
      <LinearGradient
        colors={["rgba(4,0,16,0)", "rgba(4,0,16,0.6)"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Side vignettes for depth */}
      <LinearGradient
        colors={["rgba(4,0,16,0.35)", "rgba(4,0,16,0)", "rgba(4,0,16,0.35)"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  blobWrap: { position: "absolute" },
  blob: { width: "100%", height: "100%", opacity: 0.92 },
});
