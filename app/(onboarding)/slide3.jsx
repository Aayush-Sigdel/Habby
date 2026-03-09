import React from "react";
import { useRouter } from "expo-router";
import OnboardingSlide from "../../components/Onboarding/OnboardingSlide";

export default function Slide3() {
  const router = useRouter();

  return (
    <OnboardingSlide
      currentIndex={2}
      cardBg="#FFE0EF"
      lottieSource={require("../../assets/animations/trophy.json")}
      title="Challenge Yourself!"
      description="Join 30-day challenges to set new goals for yourself. Push your limits with challenges."
      buttonLabel="GET STARTED"
      onPress={() => router.push("/(onboarding)/q1")}
    />
  );
}
