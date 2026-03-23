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
        borderRadius: 16,
        borderWidth: 4,
        borderColor: "#000000",
        padding: 16,
        justifyContent: "space-between",
      }}
      accessibilityLabel="Habit widget"
    >
      <TextWidget
        text="HABIT"
        style={{ color: "#000000", fontSize: 14, letterSpacing: 1.5, fontWeight: "900" }}
      />

      <TextWidget
        text={nextHabitTitle.toUpperCase()}
        maxLines={2}
        truncate="END"
        style={{ color: "#000000", fontSize: 18, fontWeight: "900" }}
      />

      <TextWidget
        text={`${habitsDoneToday}/${habitsTotalToday || 0} COMPLETED`}
        style={{ color: "#000000", fontSize: 13, fontWeight: "800" }}
      />
    </FlexWidget>
  );
}
