import React from "react";
import { useRouter } from "expo-router";
import BinaryQuestionScreen from "../../components/Onboarding/BinaryQuestionScreen";
import theme from "../../constants/theme";

export default function HabitGoalScreen() {
  const router = useRouter();

  return (
    <BinaryQuestionScreen
      step={7}
      totalSteps={8}
      question="Do you want to build better habits?"
      hint="Start small. Keep going."
      lottieSource={require("../../assets/animations/habits.json")}
      lottieBg={theme.colors.warningBg}
      yesLabel="Yes, help me build them"
      noLabel="Not right now"
      onNext={() => router.push("/(onboarding)/focusGoal")}
    />
  );
}
