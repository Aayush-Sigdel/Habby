import React from "react";
import { useRouter } from "expo-router";
import OnboardingSlide from "../../components/Onboarding/OnboardingSlide";
import theme from "../../constants/theme";

export default function Slide3() {
  const router = useRouter();

  return (
    <OnboardingSlide
      currentIndex={2}
      cardTint={theme.colors.accentBg}
      lottieSource={require("../../assets/animations/trophy.json")}
      title="See your progress"
      description="Journal wins and review what works."
      buttonLabel="Personalize"
      onPress={() => router.push("/(onboarding)/q1")}
    />
  );
}
