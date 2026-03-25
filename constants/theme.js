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
  },

  // Consistent Neo-Brutalist Layout System
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
  },
  
  borderRadius: {
    sm: 6,
    md: 10,
    lg: 14,
    xl: 16,
    round: 9999,
  },

  borders: {
    width: 2,
    depth: 4,
    depthLg: 6,
  },

  typography: {
    sizes: {
      xs: 10,
      sm: 12,
      md: 14,
      lg: 16,
      xl: 20,
      xxl: 24,
      huge: 32,
    },
    weights: {
      bold: "800",
      heavy: "900",
    }
  }
};

export default theme;
