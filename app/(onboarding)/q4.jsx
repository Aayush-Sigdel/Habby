import React from "react";
import { useRouter } from "expo-router";
import BinaryQuestionScreen from "../../components/Onboarding/BinaryQuestionScreen";
import theme from "../../constants/theme";

export default function Q4() {
  const router = useRouter();

  return (
    <BinaryQuestionScreen
      step={4}
      totalSteps={8}
      question="Do you procrastinate on goals you care about?"
      hint="Friction causes delay."
      lottieSource={require("../../assets/animations/Productivity.json")}
      lottieBg={theme.colors.warningBg}
      onNext={() => router.push("/(onboarding)/q5")}
    />
  );
}
