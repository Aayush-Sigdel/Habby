import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import QuestionLayout from "./QuestionLayout";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

const OPTION_CONFIG = {
  yes: {
    label: "YES",
    emoji: "✓",
    backgroundColor: theme.colors.primary,
  },
  no: {
    label: "NO",
    emoji: "X",
    backgroundColor: theme.colors.danger,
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
  nextLabel = "CONTINUE",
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
        {["yes", "no"].map((value) => {
          const active = selected === value;
          const config = OPTION_CONFIG[value];

          return (
            <TouchableOpacity
              key={value}
              style={[
                styles.optionCard,
                active ? { backgroundColor: config.backgroundColor } : {},
              ]}
              activeOpacity={0.82}
              onPress={() => handleSelect(value)}
            >
              <View
                style={[styles.optionBadge, active && styles.optionBadgeActive]}
              >
                <Text
                  style={[
                    styles.optionBadgeText,
                    active && styles.optionBadgeTextActive,
                  ]}
                >
                  {config.emoji}
                </Text>
              </View>

              <View style={styles.optionCopy}>
                <Text
                  style={[
                    styles.optionTitle,
                    active && styles.optionTitleActive,
                  ]}
                >
                  {value === "yes"
                    ? (yesLabel || config.label).toUpperCase()
                    : (noLabel || config.label).toUpperCase()}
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
    gap: 12,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  optionBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  optionBadgeActive: {
    backgroundColor: theme.colors.textPrimary,
  },
  optionBadgeText: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  optionBadgeTextActive: {
    color: theme.colors.surface,
  },
  optionCopy: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  optionTitleActive: {
    color: theme.colors.textPrimary,
  },
});
