import React from "react";
import { useRouter } from "expo-router";
import BinaryQuestionScreen from "../../components/Onboarding/BinaryQuestionScreen";
import theme from "../../constants/theme";

export default function Q3() {
  const router = useRouter();

  return (
    <BinaryQuestionScreen
      step={3}
      totalSteps={8}
      question="Do you struggle to stay disciplined after a few days?"
      hint="Discipline beats mood."
      lottieSource={require("../../assets/animations/daily fitness.json")}
      lottieBg={theme.colors.successBg}
      onNext={() => router.push("/(onboarding)/q4")}
    />
  );
}

