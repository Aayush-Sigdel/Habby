'use no memo';

import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";

export function StreakWidget({ streakDays = 0, habitsDoneToday = 0, habitsTotalToday = 0 }) {
  const progressLabel = `${habitsDoneToday}/${habitsTotalToday || 0} habits today`;

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        width: "match_parent",
        height: "match_parent",
        backgroundColor: "#1F2937",
        borderRadius: 18,
        padding: 14,
        justifyContent: "space-between",
      }}
      accessibilityLabel="Streak widget"
    >
      <TextWidget
        text="STREAK"
        style={{ color: "#9CA3AF", fontSize: 11, letterSpacing: 1.1, fontWeight: "700" }}
      />

      <TextWidget
        text={`${streakDays} day${streakDays === 1 ? "" : "s"}`}
        style={{ color: "#FFFFFF", fontSize: 24, fontWeight: "800" }}
      />

      <TextWidget text={progressLabel} style={{ color: "#D1D5DB", fontSize: 12 }} />
    </FlexWidget>
  );
}
