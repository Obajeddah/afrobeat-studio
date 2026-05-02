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

export function AuroraBackground({ animated = true }: AuroraBackgroundProps) {
  const colors = useColors();
  const { width, height } = Dimensions.get("window");

  const t1 = useSharedValue(0);
  const t2 = useSharedValue(0);
  const t3 = useSharedValue(0);
  const t4 = useSharedValue(0);

  useEffect(() => {
    if (!animated) return;
    t1.value = withRepeat(
      withTiming(1, { duration: 12000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    t2.value = withRepeat(
      withTiming(1, { duration: 17000, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    t3.value = withRepeat(
      withTiming(1, { duration: 21000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    t4.value = withRepeat(
      withTiming(1, { duration: 28000, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    return () => {
      cancelAnimation(t1);
      cancelAnimation(t2);
      cancelAnimation(t3);
      cancelAnimation(t4);
    };
  }, [animated, t1, t2, t3, t4]);

  const blobSize = Math.max(width, height) * 0.95;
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
      { translateX: driftX / 3 - t4.value * (driftX * 0.6) },
      { translateY: -driftY / 4 + t4.value * (driftY * 0.8) },
    ],
  }));

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.auroraDeep }]}
    >
      {/* Hot pink — top-left */}
      <Animated.View
        style={[
          styles.blobWrap,
          { width: blobSize, height: blobSize, top: -blobSize * 0.3, left: -blobSize * 0.22 },
          blob1Style,
        ]}
      >
        <LinearGradient
          colors={[`${colors.auroraPink}40`, `${colors.auroraPink}00`]}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 1, y: 1 }}
          style={[styles.blob, { borderRadius: blobSize / 2 }]}
        />
      </Animated.View>

      {/* Deep violet — bottom-right */}
      <Animated.View
        style={[
          styles.blobWrap,
          { width: blobSize, height: blobSize, bottom: -blobSize * 0.32, right: -blobSize * 0.28 },
          blob2Style,
        ]}
      >
        <LinearGradient
          colors={[`${colors.auroraViolet}38`, `${colors.auroraViolet}00`]}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 0, y: 0 }}
          style={[styles.blob, { borderRadius: blobSize / 2 }]}
        />
      </Animated.View>

      {/* Cyan — center drift */}
      <Animated.View
        style={[
          styles.blobWrap,
          { width: blobSize * 0.65, height: blobSize * 0.65, top: height * 0.28, left: width * 0.12 },
          blob3Style,
        ]}
      >
        <LinearGradient
          colors={[`${colors.auroraCyan}28`, `${colors.auroraCyan}00`]}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 1, y: 0 }}
          style={[styles.blob, { borderRadius: (blobSize * 0.65) / 2 }]}
        />
      </Animated.View>

      {/* Gold — slow drift bottom-left */}
      <Animated.View
        style={[
          styles.blobWrap,
          { width: blobSize * 0.5, height: blobSize * 0.5, bottom: height * 0.15, left: -blobSize * 0.1 },
          blob4Style,
        ]}
      >
        <LinearGradient
          colors={[`${colors.auroraGold}40`, `${colors.auroraGold}00`]}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[styles.blob, { borderRadius: (blobSize * 0.5) / 2 }]}
        />
      </Animated.View>

      {/* Vignette — stronger dark wash so text sits on near-black */}
      <LinearGradient
        colors={["rgba(4,0,16,0.45)", "rgba(4,0,16,0.85)"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Top-edge darkening */}
      <LinearGradient
        colors={["rgba(4,0,16,0.55)", "rgba(4,0,16,0)"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.25 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  blobWrap: { position: "absolute" },
  blob: { width: "100%", height: "100%", opacity: 1 },
});
