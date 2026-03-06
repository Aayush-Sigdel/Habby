// theme.js

export const palette = {
  pastelPurple: '#C4C3E3',
  darkPurple: '#504E76',
  lightBeige: '#FDF8E2',
  lightGreen: '#A3B565',
  lightOrange: '#FCDD9D',
  saturatedOrange: '#F1642E',
  
  // Standard additions for typical app design
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
};

export const theme = {
  colors: {
    ...palette,

    // --- Semantic Colors (Suggested usage for your app) ---
    
    // Backgrounds
    background: palette.lightBeige,      // Soft, warm background for the main app
    surface: palette.white,              // Background for cards, modals, or widgets
    
    // Typography
    textPrimary: palette.darkPurple,     // High contrast, softer than pure black
    textSecondary: palette.pastelPurple, // Muted text for subtitles or hints
    textInverse: palette.white,          // Text to use on top of dark buttons
    
    // Brand / UI Elements
    primary: palette.darkPurple,         // Main headers, active tabs, primary buttons
    secondary: palette.pastelPurple,     // Secondary buttons, inactive states
    accent: palette.saturatedOrange,     // Call-to-actions, notifications, important highlights
    
    // Feedback / Status
    success: palette.lightGreen,         // Completed habits, checkmarks, positive trends
    warning: palette.lightOrange,        // Pending tasks, streaks at risk
    danger: palette.saturatedOrange,     // Deletions, errors (reusing saturated orange here)
    
    // Borders & Dividers
    border: palette.pastelPurple,        // Soft borders for lists and cards
  },
  
  // You can easily expand this file later with spacing, border radii, etc.
  spacing: {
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
  }
};

export default theme;