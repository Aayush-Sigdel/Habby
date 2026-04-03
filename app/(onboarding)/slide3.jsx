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
      title="SYSTEM OUTPUT"
      description="ANALYZE PERFORMANCE DATA AND VISUALIZE MISSION PROGRESS."
      buttonLabel="INITIALIZE"
      onPress={() => router.push("/(onboarding)/q1")}
      onSkip={() => router.replace("/(main)/home")}
    />
  );
}
