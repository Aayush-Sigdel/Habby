import React from "react";
import { useRouter } from "expo-router";
import BinaryQuestionScreen from "../../components/Onboarding/BinaryQuestionScreen";
import theme from "../../constants/theme";

export default function Q2() {
  const router = useRouter();

  return (
    <BinaryQuestionScreen
      step={2}
      totalSteps={8}
      question="Do you feel like you never have enough time?"
      hint="Structure gives time back."
      lottieSource={require("../../assets/animations/Remote Work and Productivity.json")}
      lottieBg={theme.colors.primaryBg}
      onNext={() => router.push("/(onboarding)/q3")}
    />
  );
}
