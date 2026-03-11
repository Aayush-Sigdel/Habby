import React from "react";
import { useRouter } from "expo-router";
import BinaryQuestionScreen from "../../components/Onboarding/BinaryQuestionScreen";
import theme from "../../constants/theme";

export default function Q6() {
  const router = useRouter();

  return (
    <BinaryQuestionScreen
      step={6}
      totalSteps={8}
      question="Do you lose track of habits when they are out of sight?"
      hint="Visible systems help you stay consistent."
      lottieSource={require("../../assets/animations/friends.json")}
      lottieBg={theme.colors.accentBg}
      onNext={() => router.push("/(onboarding)/habitGoal")}
    />
  );
}
