'use no memo';

import React from "react";
import { FlexWidget, TextWidget } from "react-native-android-widget";

export function HabitWidget({
  nextHabitTitle = "No habit selected",
  habitsDoneToday = 0,
  habitsTotalToday = 0,
}) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        width: "match_parent",
        height: "match_parent",
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        padding: 14,
        justifyContent: "space-between",
      }}
      accessibilityLabel="Habit widget"
    >
      <TextWidget
        text="HABBIT"
        style={{ color: "#6B7280", fontSize: 11, letterSpacing: 1.1, fontWeight: "700" }}
      />

      <TextWidget
        text={nextHabitTitle}
        maxLines={2}
        truncate="END"
        style={{ color: "#111827", fontSize: 16, fontWeight: "700" }}
      />

      <TextWidget
        text={`${habitsDoneToday}/${habitsTotalToday || 0} completed`}
        style={{ color: "#374151", fontSize: 12 }}
      />
    </FlexWidget>
  );
}
