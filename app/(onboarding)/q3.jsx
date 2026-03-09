import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import QuestionLayout from "../../components/Onboarding/QuestionLayout";

const OPTIONS = [
  {
    id: "morning",
    label: "Early Bird",
    time: "5 AM – 10 AM",
    emoji: "🌅",
    bg: "#FFF8DC",
  },
  {
    id: "afternoon",
    label: "Afternoon Grind",
    time: "10 AM – 3 PM",
    emoji: "☀️",
    bg: "#FFF1CC",
  },
  {
    id: "evening",
    label: "Evening Flow",
    time: "3 PM – 8 PM",
    emoji: "🌆",
    bg: "#FFE5D6",
  },
  {
    id: "night",
    label: "Night Owl",
    time: "8 PM – 2 AM",
    emoji: "🌙",
    bg: "#E8E0FF",
  },
];

export default function Q3() {
  const router = useRouter();
  const [selected, setSelected] = useState(null);

  return (
    <QuestionLayout
      step={3}
      question={"When are you most productive?"}
      hint="We'll schedule reminders at the right time for you."
      lottieSource={require("../../assets/animations/trophy.json")}
      lottieBg="#F0F7EE"
      onNext={() => router.push("/(onboarding)/paywall")}
      nextDisabled={!selected}
      nextLabel="SEE YOUR PLAN"
    >
      <View style={styles.grid}>
        {OPTIONS.map((opt) => {
          const active = selected === opt.id;
          return (
            <TouchableOpacity
              key={opt.id}
              style={[
                styles.card,
                { backgroundColor: active ? "#364F6B" : opt.bg },
                active && styles.cardActive,
              ]}
              onPress={() => setSelected(opt.id)}
              activeOpacity={0.85}
            >
              <Text style={styles.emoji}>{opt.emoji}</Text>
              <Text style={[styles.label, active && styles.labelActive]}>
                {opt.label}
              </Text>
              <Text style={[styles.time, active && styles.timeActive]}>
                {opt.time}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </QuestionLayout>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  card: {
    width: "47%",
    borderRadius: 20,
    padding: 20,
    alignItems: "flex-start",
    gap: 6,
    borderWidth: 2,
    borderColor: "transparent",
  },
  cardActive: {
    borderColor: "rgba(255,255,255,0.3)",
  },
  emoji: {
    fontSize: 28,
    marginBottom: 4,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: "#222",
  },
  labelActive: {
    color: "#FFFFFF",
  },
  time: {
    fontSize: 11.5,
    color: "#888",
    fontWeight: "500",
  },
  timeActive: {
    color: "rgba(255,255,255,0.7)",
  },
});
