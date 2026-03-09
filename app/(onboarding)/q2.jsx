import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import QuestionLayout from "../../components/Onboarding/QuestionLayout";

const OPTIONS = [
  { id: "5",   label: "5 minutes",  sub: "Quick bursts, easy wins",  emoji: "⚡" },
  { id: "15",  label: "15 minutes", sub: "Short but consistent",     emoji: "🌱" },
  { id: "30",  label: "30 minutes", sub: "Balanced and steady",      emoji: "🔑" },
  { id: "60",  label: "1 hour+",    sub: "Deep work sessions",       emoji: "🚀" },
];

export default function Q2() {
  const router = useRouter();
  const [selected, setSelected] = useState(null);

  return (
    <QuestionLayout
      step={2}
      question={"How much time can you dedicate daily?"}
      hint="Be realistic — small steps compound into big results."
      lottieSource={require("../../assets/animations/friends.json")}
      lottieBg="#E8F4FF"
      onNext={() => router.push("/(onboarding)/q3")}
      nextDisabled={!selected}
    >
      <View style={styles.list}>
        {OPTIONS.map((opt) => {
          const active = selected === opt.id;
          return (
            <TouchableOpacity
              key={opt.id}
              style={[styles.card, active && styles.cardActive]}
              onPress={() => setSelected(opt.id)}
              activeOpacity={0.85}
            >
              <View style={[styles.emojiBox, active && styles.emojiBoxActive]}>
                <Text style={styles.emoji}>{opt.emoji}</Text>
              </View>
              <View style={styles.cardText}>
                <Text style={[styles.cardLabel, active && styles.cardLabelActive]}>
                  {opt.label}
                </Text>
                <Text style={[styles.cardSub, active && styles.cardSubActive]}>
                  {opt.sub}
                </Text>
              </View>
              <View style={[styles.radio, active && styles.radioActive]}>
                {active && <View style={styles.radioDot} />}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </QuestionLayout>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FC",
    borderRadius: 18,
    padding: 16,
    borderWidth: 2,
    borderColor: "transparent",
    gap: 14,
  },
  cardActive: {
    backgroundColor: "#EBF0F8",
    borderColor: "#364F6B",
  },
  emojiBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#EBEBEB",
    justifyContent: "center",
    alignItems: "center",
  },
  emojiBoxActive: {
    backgroundColor: "#364F6B",
  },
  emoji: {
    fontSize: 22,
  },
  cardText: {
    flex: 1,
  },
  cardLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: "#222",
    marginBottom: 3,
  },
  cardLabelActive: {
    color: "#364F6B",
  },
  cardSub: {
    fontSize: 12.5,
    color: "#888",
  },
  cardSubActive: {
    color: "#5c7a9e",
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#CCCCCC",
    justifyContent: "center",
    alignItems: "center",
  },
  radioActive: {
    borderColor: "#364F6B",
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#364F6B",
  },
});
