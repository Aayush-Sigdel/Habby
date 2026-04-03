import React from "react";
import { useRouter } from "expo-router";
import OnboardingSlide from "../../components/Onboarding/OnboardingSlide";
import theme from "../../constants/theme";

export default function Slide1() {
  const router = useRouter();

  return (
    <OnboardingSlide
      currentIndex={0}
      cardTint={theme.colors.warningBg}
      lottieSource={require("../../assets/animations/Daily tasks.json")}
      title="SYSTEM CORE"
      description="CENTRALIZED MANAGEMENT OF HABITS AND DAILY PERFORMANCE OBJECTIVES."
      buttonLabel="PROCEED"
      onPress={() => router.push("/(onboarding)/slide2")}
      onSkip={() => router.replace("/(main)/home")}
    />
  );
}
