const colors = {
  light: {
    text: "#f5f0ff",
    tint: "#ff2d92",

    background: "#0a0014",
    foreground: "#f5f0ff",

    card: "#160826",
    cardForeground: "#f5f0ff",
    cardElevated: "#1f0f33",

    primary: "#ff2d92",
    primaryForeground: "#ffffff",

    secondary: "#2a1845",
    secondaryForeground: "#f5f0ff",

    muted: "#1a0f2e",
    mutedForeground: "#9b86c2",

    accent: "#ffb800",
    accentForeground: "#0a0014",

    destructive: "#ef4444",
    destructiveForeground: "#ffffff",

    success: "#22c55e",
    successForeground: "#ffffff",

    border: "#2a1845",
    input: "#1f0f33",

    gradientStart: "#ff2d92",
    gradientMid: "#a855f7",
    gradientEnd: "#3b0764",

    goldGradientStart: "#ffb800",
    goldGradientEnd: "#ff6b00",

    // ---------- Glassmorphic 2026 tokens ----------
    // Translucent surface fills used by GlassCard/Pill/Header.
    // Layered over the AuroraBackground for the "alive" feel.
    glassFill: "rgba(255, 255, 255, 0.06)",
    glassFillStrong: "rgba(255, 255, 255, 0.11)",
    glassFillSubtle: "rgba(255, 255, 255, 0.035)",
    // Hairline border simulates a frosted glass edge picking up light.
    glassBorder: "rgba(255, 255, 255, 0.14)",
    glassBorderStrong: "rgba(255, 255, 255, 0.22)",
    // Inner gloss highlight (top-left → transparent) — sells the "glass" depth.
    glassHighlight: "rgba(255, 255, 255, 0.28)",
    glassShadow: "rgba(0, 0, 0, 0.45)",
    // Aurora background blob colors. Soft, saturated, drift slowly.
    auroraPink: "#ff2d92",
    auroraViolet: "#7c3aed",
    auroraCyan: "#1ee3cf",
    auroraDeep: "#0a0014",
  },
  radius: 16,
};

export default colors;
