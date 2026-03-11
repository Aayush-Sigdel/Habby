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
      title="Get organized"
      description="See habits and daily wins in one place."
      buttonLabel="Next"
      onPress={() => router.push("/(onboarding)/slide2")}
      onSkip={() => router.replace("/(main)/home")}
    />
  );
}
