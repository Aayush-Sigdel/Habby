export const palette = {
  // Directly from the uploaded Color Hunt palette
  darkBlue: "#364F6B",
  cyan: "#3FC1C9",
  offWhite: "#F5F5F5",
  pink: "#FC5185",

  // Standard additions for typical app design
  white: "#FFFFFF",
  black: "#000000",
  transparent: "transparent",
};

export const theme = {
  colors: {
    ...palette,

    // --- Semantic Colors (consistent across all screens) ---

    // Backgrounds
    background: palette.offWhite,
    surface: palette.white,
    surfaceMuted: "#EBEBEB", // Muted off-white for dividers / bar tracks

    // Typography
    textPrimary: palette.darkBlue,
    textSecondary: "rgba(54, 79, 107, 0.7)", // darkBlue at 70% opacity
    textInverse: palette.white,

    // Brand / UI Elements
    primary: palette.cyan,
    secondary: palette.darkBlue,
    accent: palette.pink,

    // Feedback / Status
    success: palette.cyan,
    warning: "rgba(252, 81, 133, 0.8)", // pink slightly muted
    danger: palette.pink,

    // Borders & Dividers
    border: "rgba(54, 79, 107, 0.2)", // darkBlue at 20%
    borderLight: "rgba(54, 79, 107, 0.12)", // darkBlue at 12%
    shadow: palette.darkBlue,

    // Stat / icon tints
    accentBg: "rgba(252, 81, 133, 0.12)", // pink at 12%
    primaryBg: "rgba(63, 193, 201, 0.12)", // cyan at 12%
    successBg: "rgba(63, 193, 201, 0.15)", // cyan at 15%
    warningBg: "rgba(252, 81, 133, 0.15)", // pink at 15%
    dangerBg: "rgba(252, 81, 133, 0.08)", // pink at 8%

    // Switch / track
    trackInactive: "rgba(54, 79, 107, 0.2)", // darkBlue at 20%
    trackActive: palette.cyan,

    // --- Unified tokens ---
    dark: {
      background: palette.offWhite,
      surface: palette.white,
      surfaceElevated: "rgba(54, 79, 107, 0.12)",
      surfaceSubtle: "rgba(54, 79, 107, 0.06)",
      surfaceFaint: "rgba(54, 79, 107, 0.04)",
      textPrimary: palette.darkBlue,
      textSecondary: "rgba(54, 79, 107, 0.65)",
      textMuted: "rgba(54, 79, 107, 0.5)",
      textHint: "rgba(54, 79, 107, 0.4)",
      textBright: palette.darkBlue,
      border: "rgba(54, 79, 107, 0.15)",
      borderLight: "rgba(54, 79, 107, 0.10)",
      borderMedium: "rgba(54, 79, 107, 0.20)",
      overlay: "rgba(54, 79, 107, 0.5)",
      modalBg: palette.white,
      placeholder: "rgba(54, 79, 107, 0.45)",
      trackInactive: "rgba(54, 79, 107, 0.2)",
      trackActive: palette.cyan,
      buttonText: palette.white,
      divider: "rgba(54, 79, 107, 0.10)",
      iconMuted: "rgba(54, 79, 107, 0.45)",
    },
  },

  // Spacing and border radii system for consistent UI
  spacing: {
    xs: 4,
    s: 8,
    m: 16,
    l: 24,
    xl: 32,
  },
  borderRadius: {
    small: 8,
    medium: 16,
    large: 28,
    round: 9999,
  },
};

export default theme;
