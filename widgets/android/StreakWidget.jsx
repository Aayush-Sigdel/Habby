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
        backgroundColor: "#FFD700",
        borderRadius: 16,
        borderWidth: 4,
        borderColor: "#000000",
        padding: 16,
        justifyContent: "space-between",
      }}
      accessibilityLabel="Streak widget"
    >
      <TextWidget
        text="STREAK"
        style={{ color: "#000000", fontSize: 14, letterSpacing: 1.5, fontWeight: "900" }}
      />

      <TextWidget
        text={`${streakDays} DAY${streakDays === 1 ? "" : "S"}`}
        style={{ color: "#000000", fontSize: 26, fontWeight: "900" }}
      />

      <TextWidget text={progressLabel.toUpperCase()} style={{ color: "#000000", fontSize: 13, fontWeight: "800" }} />
    </FlexWidget>
  );
}
