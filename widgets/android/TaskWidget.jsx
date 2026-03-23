'use no memo';

import React from "react";
import { FlexWidget, ListWidget, TextWidget } from "react-native-android-widget";

export function TaskWidget({ taskWidgetTitle = "Tasks", pendingTaskCount = 0, nextTasks = [] }) {
  const rows = nextTasks.length ? nextTasks : ["NO PENDING TASKS"];

  return (
    <ListWidget
      style={{
        width: "match_parent",
        height: "match_parent",
        backgroundColor: "#3FC1C9",
        borderRadius: 16,
        borderWidth: 4,
        borderColor: "#000000",
        padding: 16,
      }}
    >
      <FlexWidget
        clickAction="OPEN_APP"
        style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}
      >
        <TextWidget
          text={taskWidgetTitle.toUpperCase()}
          style={{ color: "#000000", fontSize: 14, letterSpacing: 1.5, fontWeight: "900" }}
        />
        <TextWidget text={`${pendingTaskCount}`} style={{ color: "#000000", fontSize: 16, fontWeight: "900" }} />
      </FlexWidget>

      {rows.map((task, index) => (
        <FlexWidget key={`${task}-${index}`} clickAction="OPEN_APP" style={{ marginTop: index === 0 ? 0 : 8 }}>
          <TextWidget
            text={`• ${task.toUpperCase()}`}
            maxLines={1}
            truncate="END"
            style={{ color: "#000000", fontSize: 13, fontWeight: "800" }}
          />
        </FlexWidget>
      ))}
    </ListWidget>
  );
}
