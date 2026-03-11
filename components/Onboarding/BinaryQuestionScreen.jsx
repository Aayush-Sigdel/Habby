import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import QuestionLayout from "./QuestionLayout";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

const OPTION_CONFIG = {
  yes: {
    label: "Yes",
    emoji: "✓",
    backgroundColor: theme.colors.primaryBg,
  },
  no: {
    label: "No",
    emoji: "○",
    backgroundColor: theme.colors.warningBg,
  },
};

export default function BinaryQuestionScreen({
  step,
  totalSteps,
  question,
  hint,
  lottieSource,
  lottieBg,
  onNext,
  nextLabel = "Continue",
  yesLabel,
  noLabel,
}) {
  const [selected, setSelected] = useState(null);

  const handleSelect = (value) => {
    haptics.selection();
    setSelected(value);
  };

  return (
    <QuestionLayout
      step={step}
      totalSteps={totalSteps}
      question={question}
      hint={hint}
      lottieSource={lottieSource}
      lottieBg={lottieBg}
      nextDisabled={!selected}
      nextLabel={nextLabel}
      onNext={() => onNext?.(selected)}
    >
      <View style={styles.list}>
        {(["yes", "no"]).map((value) => {
          const active = selected === value;
          const config = OPTION_CONFIG[value];

          return (
            <TouchableOpacity
              key={value}
              style={[
                styles.optionCard,
                { backgroundColor: active ? theme.colors.secondary : config.backgroundColor },
              ]}
              activeOpacity={0.82}
              onPress={() => handleSelect(value)}
            >
              <View style={[styles.optionBadge, active && styles.optionBadgeActive]}>
                <Text style={[styles.optionBadgeText, active && styles.optionBadgeTextActive]}>
                  {config.emoji}
                </Text>
              </View>

              <View style={styles.optionCopy}>
                <Text style={[styles.optionTitle, active && styles.optionTitleActive]}>
                  {value === "yes" ? yesLabel || config.label : noLabel || config.label}
                </Text>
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
    gap: 10,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  optionBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  optionBadgeActive: {
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  optionBadgeText: {
    fontSize: 18,
    fontWeight: "800",
    color: theme.colors.secondary,
  },
  optionBadgeTextActive: {
    color: theme.colors.textInverse,
  },
  optionCopy: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: theme.colors.secondary,
  },
  optionTitleActive: {
    color: theme.colors.textInverse,
  },
});