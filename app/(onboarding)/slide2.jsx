import React from "react";
import { useRouter } from "expo-router";
import OnboardingSlide from "../../components/Onboarding/OnboardingSlide";
import theme from "../../constants/theme";

export default function Slide2() {
  const router = useRouter();

  return (
    <OnboardingSlide
      currentIndex={1}
      cardTint={theme.colors.primaryBg}
      lottieSource={require("../../assets/animations/fire.json")}
      title="Stay disciplined"
      description="Start focus timers right from your habits."
      buttonLabel="Next"
      onPress={() => router.push("/(onboarding)/slide3")}
      onSkip={() => router.replace("/(main)/home")}
    />
  );
}
