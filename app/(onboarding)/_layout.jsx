import { Stack } from "expo-router";

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: "slide_from_right", animationDuration: 300 }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="slide2" />
      <Stack.Screen name="slide3" />
      <Stack.Screen name="q1" />
      <Stack.Screen name="q2" />
      <Stack.Screen name="q3" />
      <Stack.Screen name="q4" />
      <Stack.Screen name="q5" />
      <Stack.Screen name="q6" />
      <Stack.Screen name="habitGoal" />
      <Stack.Screen name="focusGoal" />
      <Stack.Screen name="contract" />
      <Stack.Screen name="auth" options={{ animation: "slide_from_right", animationDuration: 300 }} />
      <Stack.Screen name="paywall" options={{ animation: "fade", animationDuration: 400 }} />
    </Stack>
  );
}
