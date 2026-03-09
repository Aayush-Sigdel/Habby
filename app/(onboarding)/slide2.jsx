import React from "react";
import { useRouter } from "expo-router";
import OnboardingSlide from "../../components/Onboarding/OnboardingSlide";

export default function Slide2() {
  const router = useRouter();

  return (
    <OnboardingSlide
      currentIndex={1}
      cardBg="#FFF1CC"
      lottieSource={require("../../assets/animations/friends.json")}
      title="Compete with Friends"
      description="Follow your friends, earn points, and compete. Fun competition keeps you motivated."
      buttonLabel="NEXT"
      onPress={() => router.push("/(onboarding)/slide3")}
      onSkip={() => router.replace("/(main)/home")}
    />
  );
}
