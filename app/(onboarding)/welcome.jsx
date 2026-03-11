import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  StatusBar,
  Image,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInRight,
  FadeInUp,
} from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Target, Zap, BookOpen } from "lucide-react-native";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

const { width } = Dimensions.get("window");

const FEATURES = [
  {
    id: "habits",
    title: "Habits",
    icon: Target,
    color: theme.colors.secondary || "#FF4B63",
    bg: "#FFF0F2",
  },
  { id: "focus", title: "Focus", icon: Zap, color: "#F59E0B", bg: "#FFFBEB" },
  {
    id: "journal",
    title: "Journal",
    icon: BookOpen,
    color: theme.colors.primary || "#3182CE",
    bg: "#EFF6FF",
  },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="transparent"
        translucent
      />

      {/* 1. Edge-to-Edge Hero Block */}
      <Animated.View
        entering={FadeInDown.duration(600)}
        style={styles.heroBlock}
      >
        <Image
          source={require("../../assets/appLogo.png")}
          style={styles.heroImage}
          resizeMode="cover"
        />
        {/* Subtle gradient overlay could go here if needed */}
      </Animated.View>

      <View style={styles.contentWrapper}>
        {/* 2. Editorial Typography */}
        <View style={styles.textArea}>
          <Animated.Text
            entering={FadeInUp.delay(200).duration(500)}
            style={styles.brandText}
          >
            WELCOME TO FORGE
          </Animated.Text>
          <Animated.Text
            entering={FadeInUp.delay(300).duration(500)}
            style={styles.title}
          >
            Build better{"\n"}days.
          </Animated.Text>
          <Animated.Text
            entering={FadeInUp.delay(400).duration(500)}
            style={styles.subtitle}
          >
            A beautifully calm system designed to unify your daily routines.
          </Animated.Text>
        </View>

        
      </View>

      {/* 4. Anchored CTA */}
      <Animated.View
        entering={FadeInUp.delay(800).duration(500)}
        style={[
          styles.ctaContainer,
          { paddingBottom: Math.max(insets.bottom, 24) },
        ]}
      >
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => {
            haptics.medium();
            router.push("/(onboarding)/onboarding");
          }}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryButtonText}>Get Started</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => {
            haptics.soft();
            router.replace("/(main)/home");
          }}
          activeOpacity={0.6}
        >
          <Text style={styles.secondaryText}>
            Just browsing?{" "}
            <Text style={styles.secondaryTextBold}>Skip setup</Text>
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background || "#FFFFFF",
  },

  /* ── Hero Block ── */
  heroBlock: {
    width: "100%",
    height: width * 1.1, // Takes up exactly the top portion of the screen
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    overflow: "hidden",
    backgroundColor: theme.colors.surfaceMuted || "#F8FAFC",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 5,
  },
  heroImage: {
    width: "100%",
    height: "100%",
    // If your logo is a square icon with transparency, you might want to switch
    // resizeMode to "contain" and add padding. If it's a full graphic, "cover" is perfect.
  },

  /* ── Content Area ── */
  contentWrapper: {
    flex: 1,
    paddingHorizontal: 28,
    paddingTop: 32,
  },
  textArea: {
    marginBottom: 24,
  },
  brandText: {
    fontSize: 12,
    fontWeight: "800",
    color: theme.colors.textSecondary || "#94A3B8",
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  title: {
    fontSize: 48,
    lineHeight: 52,
    fontWeight: "900",
    color: theme.colors.text || "#0F172A",
    letterSpacing: -1.5,
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: theme.colors.textSecondary || "#64748B",
    fontWeight: "500",
    maxWidth: "90%",
  },

  /* ── Bento Grid ── */
  bentoContainer: {
    flexDirection: "row",
    gap: 12,
  },
  bentoCard: {
    flex: 1, // Equal width for all 3 cards
    borderRadius: 20,
    padding: 16,
    alignItems: "flex-start",
    justifyContent: "space-between",
    height: 110,
  },
  iconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  bentoText: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: -0.2,
  },

  /* ── Anchored CTA ── */
  ctaContainer: {
    paddingHorizontal: 28,
    paddingTop: 16,
    backgroundColor: theme.colors.background || "#FFFFFF", // Prevents transparency overlap issues
  },
  primaryButton: {
    backgroundColor: theme.colors.text || "#0F172A", // Almost black for high editorial contrast
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
    marginBottom: 16,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  secondaryButton: {
    alignItems: "center",
    paddingVertical: 8,
  },
  secondaryText: {
    color: theme.colors.textSecondary || "#64748B",
    fontSize: 14,
    fontWeight: "500",
  },
  secondaryTextBold: {
    color: theme.colors.text || "#0F172A",
    fontWeight: "800",
  },
});
