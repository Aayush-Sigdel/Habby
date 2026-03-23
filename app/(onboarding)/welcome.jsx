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
  FadeInDown,
  FadeInUp,
} from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

const { width } = Dimensions.get("window");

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
            BUILD BETTER{"\n"}DAYS.
          </Animated.Text>
          <Animated.Text
            entering={FadeInUp.delay(400).duration(500)}
            style={styles.subtitle}
          >
            A HIGH-IMPACT SYSTEM DESIGNED TO UNIFY YOUR DAILY ROUTINES.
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
          <Text style={styles.primaryButtonText}>INITIATE</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  heroBlock: {
    width: "100%",
    height: width * 1.1,
    overflow: "hidden",
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 8,
    borderColor: theme.colors.textPrimary,
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  contentWrapper: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  textArea: {
    marginBottom: 24,
  },
  brandText: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    letterSpacing: 2,
    marginBottom: 8,
  },
  title: {
    fontSize: 52,
    lineHeight: 52,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -2,
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: theme.colors.textSecondary,
    fontWeight: "800",
    letterSpacing: 0.5,
    maxWidth: "95%",
  },
  ctaContainer: {
    paddingHorizontal: 24,
    paddingTop: 16,
    backgroundColor: theme.colors.background,
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    marginBottom: 16,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
  },
  primaryButtonText: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 1,
  },
});
