import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  ScrollView,
  Image,
} from "react-native";
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeIn,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { useRouter } from "expo-router";
import LottieView from "lottie-react-native";

const { width } = Dimensions.get("window");

const TOTAL_STEPS = 3;

/**
 * Shared layout for onboarding question pages.
 *
 * Props
 * ─────
 * step          1-based step number
 * question      heading string
 * hint          optional subtext
 * lottieSource  require('./anim.json') shown above the question
 * lottieBg      background colour of the lottie banner
 * children      option UI
 * onNext        CTA handler
 * nextDisabled  disables CTA until selection
 * nextLabel     defaults to "CONTINUE"
 */
export default function QuestionLayout({
  step,
  question,
  hint,
  lottieSource,
  lottieBg = "#F0F7FF",
  children,
  onNext,
  nextDisabled = false,
  nextLabel = "CONTINUE",
}) {
  const router = useRouter();
  const progress = step / TOTAL_STEPS;

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>

      {/* ── Header ── */}
      <Animated.View entering={FadeIn.duration(400)} style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
          <ChevronLeft size={22} color="#364F6B" strokeWidth={2.5} />
        </TouchableOpacity>

        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>

        <Image
          source={require("../../assets/logo.png")}
          style={styles.miniLogo}
          resizeMode="contain"
        />
      </Animated.View>

      {/* ── Lottie banner ── */}
      {lottieSource && (
        <Animated.View
          entering={FadeIn.delay(80).duration(600)}
          style={[styles.lottieBanner, { backgroundColor: lottieBg }]}
        >
          <LottieView
            source={lottieSource}
            autoPlay
            loop
            style={styles.lottie}
          />
        </Animated.View>
      )}

      {/* ── Question ── */}
      <Animated.View
        entering={FadeInDown.delay(150).duration(500).springify()}
        style={styles.questionBlock}
      >
        <Text style={styles.question}>{question}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </Animated.View>

      {/* ── Options ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.delay(250).duration(500).springify()}>
          {children}
        </Animated.View>
      </ScrollView>

      {/* ── Next button ── */}
      <Animated.View
        entering={FadeInUp.delay(300).duration(500).springify()}
        style={styles.bottomArea}
      >
        <TouchableOpacity
          style={[styles.nextBtn, nextDisabled && styles.nextBtnDisabled]}
          onPress={onNext}
          disabled={nextDisabled}
          activeOpacity={0.85}
        >
          <Text style={[styles.nextBtnText, nextDisabled && styles.nextBtnTextDisabled]}>
            {nextLabel}
          </Text>
        </TouchableOpacity>
      </Animated.View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  /* header */
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F2F5F9",
    justifyContent: "center",
    alignItems: "center",
  },
  progressTrack: {
    flex: 1,
    height: 6,
    backgroundColor: "#EBEBEB",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#364F6B",
    borderRadius: 3,
  },
  miniLogo: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },

  /* lottie banner */
  lottieBanner: {
    marginHorizontal: 20,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    height: 160,
    marginBottom: 4,
  },
  lottie: {
    width: 200,
    height: 200,
  },

  /* question */
  questionBlock: {
    paddingHorizontal: 28,
    paddingTop: 20,
    paddingBottom: 16,
  },
  question: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111",
    lineHeight: 34,
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  hint: {
    fontSize: 13.5,
    color: "#888",
    lineHeight: 20,
  },

  /* scroll */
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },

  /* button */
  bottomArea: {
    paddingHorizontal: 28,
    paddingBottom: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  nextBtn: {
    backgroundColor: "#F7C8E0",
    paddingVertical: 17,
    borderRadius: 50,
    alignItems: "center",
    shadowColor: "#e87cad",
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  nextBtnDisabled: {
    backgroundColor: "#F0F0F0",
    shadowOpacity: 0,
    elevation: 0,
  },
  nextBtnText: {
    color: "#2C2C2C",
    fontWeight: "800",
    fontSize: 13,
    letterSpacing: 1.5,
  },
  nextBtnTextDisabled: {
    color: "#AAAAAA",
  },
});
