import React from "react";
import { useRouter } from "expo-router";
import BinaryQuestionScreen from "../../components/Onboarding/BinaryQuestionScreen";
import theme from "../../constants/theme";

export default function FocusGoalScreen() {
  const router = useRouter();

  return (
    <BinaryQuestionScreen
      step={8}
      totalSteps={8}
      question="Do you want better focus every day?"
      hint="Timers and routines make it easier."
      lottieSource={require("../../assets/animations/Daily tasks.json")}
      lottieBg={theme.colors.primaryBg}
      yesLabel="Yes, I want sharper focus"
      noLabel="Not my main issue"
      nextLabel="Make My Contract"
      onNext={() => router.push("/(onboarding)/contract")}
    />
  );
}