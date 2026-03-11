import React from "react";
import { useRouter } from "expo-router";
import BinaryQuestionScreen from "../../components/Onboarding/BinaryQuestionScreen";
import theme from "../../constants/theme";

export default function Q1() {
  const router = useRouter();

  return (
    <BinaryQuestionScreen
      step={1}
      totalSteps={8}
      question="Do unplanned days make you anxious?"
      hint="Routine reduces chaos."
      lottieSource={require("../../assets/animations/productivity.json")}
      lottieBg={theme.colors.accentBg}
      onNext={() => router.push("/(onboarding)/q2")}
    />
  );
}
