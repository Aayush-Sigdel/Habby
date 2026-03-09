import React, { useEffect } from "react";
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
  useSharedValue,
  withSpring,
  withDelay,
  useAnimatedStyle,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

const { width, height } = Dimensions.get("window");

export default function WelcomeScreen() {
  const router = useRouter();
  const logoScale = useSharedValue(0.6);
  const logoOpacity = useSharedValue(0);

  useEffect(() => {
    logoScale.value = withDelay(100, withSpring(1, { damping: 14, stiffness: 140 }));
    logoOpacity.value = withDelay(100, withSpring(1));
  }, []);

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
    opacity: logoOpacity.value,
  }));

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFDF5" />

      {/* Background blob */}
      <View style={styles.blobTop} />
      <View style={styles.blobBottom} />

      {/* Logo + Mascot */}
      <Animated.View style={[styles.logoArea, logoStyle]}>
        {/* Yellow circle logo */}
        <Image
          source={require("../../assets/logo.png")}
          style={styles.logoImage}
          resizeMode="contain"
        />
        {/* App name */}
        <Text style={styles.appName}>forge</Text>
      </Animated.View>

      {/* Tagline */}
      <Animated.Text
        entering={FadeInDown.delay(350).duration(600).springify()}
        style={styles.tagline}
      >
        Build habits.{"\n"}Forge your future.
      </Animated.Text>

      <Animated.Text
        entering={FadeInDown.delay(480).duration(600).springify()}
        style={styles.sub}
      >
        Your all-in-one companion for{"\n"}growth, focus, and journaling.
      </Animated.Text>

      {/* CTA */}
      <Animated.View
        entering={FadeInUp.delay(600).duration(600).springify()}
        style={styles.bottomArea}
      >
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => router.push("/(onboarding)/onboarding")}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryBtnText}>LET'S GO</Text>
        </TouchableOpacity>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFFDF5",
    alignItems: "center",
    justifyContent: "center",
  },

  /* blobs */
  blobTop: {
    position: "absolute",
    top: -80,
    right: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "#FFE566",
    opacity: 0.25,
  },
  blobBottom: {
    position: "absolute",
    bottom: -60,
    left: -60,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "#F7C8E0",
    opacity: 0.4,
  },

  /* logo */
  logoArea: {
    alignItems: "center",
    marginBottom: 4,
  },
  logoImage: {
    width: width * 0.52,
    height: width * 0.52,
  },
  appName: {
    fontSize: 34,
    fontWeight: "900",
    color: "#364F6B",
    letterSpacing: 3,
    marginTop: -4,
    textTransform: "lowercase",
  },

  /* text */
  tagline: {
    fontSize: 28,
    fontWeight: "800",
    color: "#111111",
    textAlign: "center",
    lineHeight: 38,
    marginTop: 28,
    letterSpacing: -0.5,
    paddingHorizontal: 32,
  },
  sub: {
    fontSize: 14,
    color: "#777",
    textAlign: "center",
    lineHeight: 22,
    marginTop: 14,
    paddingHorizontal: 48,
  },

  /* buttons */
  bottomArea: {
    position: "absolute",
    bottom: 40,
    width: "100%",
    alignItems: "center",
    gap: 14,
  },
  primaryBtn: {
    backgroundColor: "#F7C8E0",
    paddingVertical: 17,
    borderRadius: 50,
    width: "78%",
    alignItems: "center",
    shadowColor: "#e87cad",
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  primaryBtnText: {
    color: "#2C2C2C",
    fontWeight: "800",
    fontSize: 13,
    letterSpacing: 1.5,
  },
  secondaryBtn: {
    paddingVertical: 6,
  },
  secondaryBtnText: {
    fontSize: 13,
    color: "#888",
    textDecorationLine: "underline",
    fontWeight: "500",
  },
});
