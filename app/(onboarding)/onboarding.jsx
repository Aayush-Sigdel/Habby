import React from "react";
import { useRouter } from "expo-router";
import OnboardingSlide from "../../components/Onboarding/OnboardingSlide";

export default function Slide1() {
  const router = useRouter();

  return (
    <OnboardingSlide
      currentIndex={0}
      cardBg="#FFF3D6"
      imageSource={require("../../assets/OttorMascort.png")}
      title="Manage Your Daily Habits"
      description="Keep your streaks by completing daily tasks. Reach big goals with consistent habits."
      buttonLabel="NEXT"
      onPress={() => router.push("/(onboarding)/slide2")}
      onSkip={() => router.replace("/(main)/home")}
    />
  );
}
