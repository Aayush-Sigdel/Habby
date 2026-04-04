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
      title="OPERATIONAL FOCUS"
      description="EXECUTE MEDITATION SESSIONS WITH INTEGRATED PRECISION TIMERS."
      buttonLabel="PROCEED"
      onPress={() => router.push("/(onboarding)/slide3")}
      onSkip={() => router.replace("/(main)/home")}
    />
  );
}
