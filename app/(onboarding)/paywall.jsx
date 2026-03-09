import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Image,
} from "react-native";
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeIn,
  ZoomIn,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Check, Star, Zap, BookOpen, Target, Flame } from "lucide-react-native";

const { width, height } = Dimensions.get("window");

const FEATURES = [
  { icon: Flame,    color: "#FF6B35", bg: "#FFF0EB", text: "Unlimited habit streaks & tracking"  },
  { icon: Zap,      color: "#F59E0B", bg: "#FFFBEB", text: "AI-powered focus & deep work sessions" },
  { icon: BookOpen, color: "#3B82F6", bg: "#EFF6FF", text: "Unlimited journal entries & folders"   },
  { icon: Star,     color: "#8B5CF6", bg: "#F5F3FF", text: "30-day challenges & leaderboards"      },
  { icon: Target,   color: "#10B981", bg: "#ECFDF5", text: "Smart reminders & habit scheduling"    },
  { icon: Check,    color: "#364F6B", bg: "#EBF0F8", text: "Priority support & early features"     },
];

// DEV ONLY — set to false before shipping to production
const DEV_SKIP_ENABLED = true;

export default function Paywall() {
  const router = useRouter();

  const goToApp = () => router.replace("/(main)/home");

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StatusBar barStyle="light-content" backgroundColor="#1C2F42" />

      <ScrollView showsVerticalScrollIndicator={false} bounces={false}>

        {/* ── Hero ── */}
        <Animated.View entering={FadeIn.duration(700)} style={styles.hero}>
          {/* Mascot */}
          <Animated.View entering={ZoomIn.delay(200).duration(700).springify()}>
            <Image
              source={require("../../assets/OttorMascort.png")}
              style={styles.mascot}
              resizeMode="contain"
            />
          </Animated.View>

          <View style={styles.proBadge}>
            <Star size={11} color="#F59E0B" fill="#F59E0B" />
            <Text style={styles.proBadgeText}>FORGE PRO</Text>
          </View>

          <Animated.Text
            entering={FadeInDown.delay(300).duration(500).springify()}
            style={styles.heroTitle}
          >
            Level up every day.{"\n"}No limits.
          </Animated.Text>

          <Animated.Text
            entering={FadeInDown.delay(400).duration(500).springify()}
            style={styles.heroSub}
          >
            Join thousands forging better habits with Forge Pro.
          </Animated.Text>
        </Animated.View>

        {/* ── Feature list ── */}
        <Animated.View
          entering={FadeInDown.delay(250).duration(500).springify()}
          style={styles.featuresCard}
        >
          {FEATURES.map(({ icon: Icon, color, bg, text }, i) => (
            <View key={i} style={styles.featureRow}>
              <View style={[styles.featureIconBox, { backgroundColor: bg }]}>
                <Icon size={16} color={color} strokeWidth={2.5} />
              </View>
              <Text style={styles.featureText}>{text}</Text>
              <Check size={15} color="#10B981" strokeWidth={3} />
            </View>
          ))}
        </Animated.View>

        {/* ── Single plan card ── */}
        <Animated.View
          entering={FadeInDown.delay(350).duration(500).springify()}
          style={styles.planWrapper}
        >
          <View style={styles.planCard}>
            <View style={styles.planBestBadge}>
              <Text style={styles.planBestText}>7 DAYS FREE, THEN</Text>
            </View>
            <View style={styles.planPriceRow}>
              <Text style={styles.planCurrency}>$</Text>
              <Text style={styles.planPrice}>29</Text>
              <Text style={styles.planCents}>.99</Text>
              <Text style={styles.planPer}> / year</Text>
            </View>
            <Text style={styles.planBreakdown}>Only $2.50/month · Save 50% vs monthly</Text>
            <View style={styles.planDivider} />
            <Text style={styles.planMonthly}>
              After trial: $29.99/yr · Cancel anytime
            </Text>
          </View>
        </Animated.View>

        <View style={{ height: 200 }} />
      </ScrollView>

      {/* ── Fixed CTA ── */}
      <Animated.View
        entering={FadeInUp.delay(450).duration(600).springify()}
        style={styles.ctaArea}
      >
        <TouchableOpacity style={styles.primaryBtn} onPress={goToApp} activeOpacity={0.88}>
          <Text style={styles.primaryBtnText}>START FREE 7-DAY TRIAL →</Text>
        </TouchableOpacity>

        <Text style={styles.trialNote}>No charge today · Cancel before trial ends</Text>

        <Text style={styles.legalText}>
          By continuing you agree to our Terms of Service & Privacy Policy.
        </Text>

        {/* DEV ONLY skip */}
        {DEV_SKIP_ENABLED && (
          <TouchableOpacity onPress={goToApp} activeOpacity={0.5} style={styles.devSkip}>
            <Text style={styles.devSkipText}>⚠️ Skip for now (Dev only)</Text>
          </TouchableOpacity>
        )}
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F8FAFF",
  },

  /* hero */
  hero: {
    backgroundColor: "#1C2F42",
    paddingTop: 28,
    paddingBottom: 40,
    alignItems: "center",
    borderBottomLeftRadius: 48,
    borderBottomRightRadius: 48,
    paddingHorizontal: 24,
  },
  mascot: {
    width: 150,
    height: 150,
  },
  proBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(245,158,11,0.15)",
    borderWidth: 1,
    borderColor: "rgba(245,158,11,0.4)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 4,
    marginBottom: 14,
  },
  proBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#F59E0B",
    letterSpacing: 1.2,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: "#FFFFFF",
    textAlign: "center",
    lineHeight: 36,
    letterSpacing: -0.4,
    marginBottom: 10,
  },
  heroSub: {
    fontSize: 13,
    color: "rgba(255,255,255,0.6)",
    textAlign: "center",
    lineHeight: 20,
  },

  /* features */
  featuresCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 20,
    marginHorizontal: 20,
    marginTop: 20,
    gap: 14,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  featureIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  featureText: {
    fontSize: 13.5,
    color: "#333",
    fontWeight: "500",
    flex: 1,
    lineHeight: 19,
  },

  /* plan */
  planWrapper: {
    marginHorizontal: 20,
    marginTop: 16,
  },
  planCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    borderWidth: 2.5,
    borderColor: "#1C2F42",
    shadowColor: "#1C2F42",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
    overflow: "visible",
  },
  planBestBadge: {
    backgroundColor: "#F7C8E0",
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 20,
    marginBottom: 14,
  },
  planBestText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#2C2C2C",
    letterSpacing: 1,
  },
  planPriceRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  planCurrency: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1C2F42",
    marginTop: 8,
  },
  planPrice: {
    fontSize: 64,
    fontWeight: "900",
    color: "#1C2F42",
    lineHeight: 72,
    letterSpacing: -2,
  },
  planCents: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1C2F42",
    marginTop: 8,
  },
  planPer: {
    fontSize: 16,
    fontWeight: "600",
    color: "#888",
    marginTop: 26,
    marginLeft: 4,
  },
  planBreakdown: {
    fontSize: 12.5,
    color: "#10B981",
    fontWeight: "700",
    marginTop: 4,
    textAlign: "center",
  },
  planDivider: {
    width: "100%",
    height: 1,
    backgroundColor: "#F0F0F0",
    marginVertical: 14,
  },
  planMonthly: {
    fontSize: 11.5,
    color: "#AAA",
    textAlign: "center",
    fontWeight: "500",
  },

  /* CTA */
  ctaArea: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#F8FAFF",
    borderTopWidth: 1,
    borderTopColor: "#EBEBEB",
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    alignItems: "center",
    gap: 6,
  },
  primaryBtn: {
    backgroundColor: "#1C2F42",
    paddingVertical: 18,
    borderRadius: 50,
    width: "100%",
    alignItems: "center",
    shadowColor: "#1C2F42",
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 7 },
    elevation: 6,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
    letterSpacing: 0.8,
  },
  trialNote: {
    fontSize: 11.5,
    color: "#888",
    marginTop: 2,
  },
  legalText: {
    fontSize: 10,
    color: "#CCC",
    textAlign: "center",
    paddingHorizontal: 16,
  },

  /* dev skip */
  devSkip: {
    marginTop: 2,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  devSkipText: {
    fontSize: 10,
    color: "#BBBBBB",
    fontWeight: "500",
  },
});

