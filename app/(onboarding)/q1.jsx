import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import QuestionLayout from "../../components/Onboarding/QuestionLayout";

const OPTIONS = [
  { id: "habits",      label: "Build Habits",   emoji: "🔥", color: "#FFE8D6" },
  { id: "focus",       label: "Deep Focus",      emoji: "🧠", color: "#D6EAFF" },
  { id: "fitness",     label: "Fitness",         emoji: "💪", color: "#D6FFE8" },
  { id: "sleep",       label: "Better Sleep",    emoji: "😴", color: "#E8D6FF" },
  { id: "mindfulness", label: "Mindfulness",     emoji: "🧘", color: "#FFF1CC" },
  { id: "journaling",  label: "Journaling",      emoji: "✍️", color: "#FFD6E8" },
  { id: "learning",    label: "Learning",        emoji: "📚", color: "#D6F5FF" },
  { id: "nutrition",   label: "Nutrition",       emoji: "🥗", color: "#D6FFD6" },
];

export default function Q1() {
  const router = useRouter();
  const [selected, setSelected] = useState([]);

  const toggle = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <QuestionLayout
      step={1}
      question={"What would you like to improve?"}
      hint="Pick all that apply — we'll personalize your experience."
      lottieSource={require("../../assets/animations/habits.json")}
      lottieBg="#FFF3D6"
      onNext={() => router.push("/(onboarding)/q2")}
      nextDisabled={selected.length === 0}
    >
      <View style={styles.grid}>
        {OPTIONS.map((opt) => {
          const active = selected.includes(opt.id);
          return (
            <TouchableOpacity
              key={opt.id}
              style={[
                styles.chip,
                { backgroundColor: active ? "#364F6B" : opt.color },
              ]}
              onPress={() => toggle(opt.id)}
              activeOpacity={0.8}
            >
              <Text style={styles.chipEmoji}>{opt.emoji}</Text>
              <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>
                {opt.label}
              </Text>
              {active && <View style={styles.chipCheck}><Text style={styles.checkMark}>✓</Text></View>}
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
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 50,
    gap: 8,
    // roughly 2 per row
    minWidth: "45%",
    flex: 1,
    position: "relative",
  },
  chipEmoji: {
    fontSize: 18,
  },
  chipLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    flex: 1,
  },
  chipLabelActive: {
    color: "#FFFFFF",
  },
  chipCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.25)",
    justifyContent: "center",
    alignItems: "center",
  },
  checkMark: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
  },
});
