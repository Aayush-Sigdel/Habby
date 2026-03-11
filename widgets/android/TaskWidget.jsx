'use no memo';

import React from "react";
import { FlexWidget, ListWidget, TextWidget } from "react-native-android-widget";

export function TaskWidget({ taskWidgetTitle = "Tasks", pendingTaskCount = 0, nextTasks = [] }) {
  const rows = nextTasks.length ? nextTasks : ["No pending tasks"];

  return (
    <ListWidget
      style={{
        width: "match_parent",
        height: "match_parent",
        backgroundColor: "#EFF6FF",
        borderRadius: 18,
        padding: 12,
      }}
    >
      <FlexWidget
        clickAction="OPEN_APP"
        style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}
      >
        <TextWidget
          text={taskWidgetTitle.toUpperCase()}
          style={{ color: "#1E40AF", fontSize: 11, letterSpacing: 1.1, fontWeight: "800" }}
        />
        <TextWidget text={`${pendingTaskCount}`} style={{ color: "#1D4ED8", fontSize: 14, fontWeight: "800" }} />
      </FlexWidget>

      {rows.map((task, index) => (
        <FlexWidget key={`${task}-${index}`} clickAction="OPEN_APP" style={{ marginTop: index === 0 ? 0 : 6 }}>
          <TextWidget
            text={`• ${task}`}
            maxLines={1}
            truncate="END"
            style={{ color: "#0F172A", fontSize: 13 }}
          />
        </FlexWidget>
      ))}
    </ListWidget>
  );
}
