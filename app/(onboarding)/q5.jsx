import React from "react";
import { useRouter } from "expo-router";
import BinaryQuestionScreen from "../../components/Onboarding/BinaryQuestionScreen";
import theme from "../../constants/theme";

export default function Q5() {
  const router = useRouter();

  return (
    <BinaryQuestionScreen
      step={5}
      totalSteps={8}
      question="Do your days feel reactive instead of intentional?"
      hint="Plan before the day pulls you."
      lottieSource={require("../../assets/animations/Loader cat.json")}
      lottieBg={theme.colors.primaryBg}
      onNext={() => router.push("/(onboarding)/q6")}
    />
  );
}
