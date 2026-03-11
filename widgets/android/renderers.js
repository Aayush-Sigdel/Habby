import React from "react";
import { HabitWidget } from "./HabitWidget";
import { StreakWidget } from "./StreakWidget";
import { TaskWidget } from "./TaskWidget";

export const ANDROID_HOME_WIDGET_NAMES = ["StreakWidget", "HabitWidget", "TaskWidget"];

export const renderAndroidWidgetByName = (widgetName, snapshot) => {
  if (widgetName === "StreakWidget") {
    return (
      <StreakWidget
        streakDays={snapshot.streakDays}
        habitsDoneToday={snapshot.habitsDoneToday}
        habitsTotalToday={snapshot.habitsTotalToday}
      />
    );
  }

  if (widgetName === "HabitWidget") {
    return (
      <HabitWidget
        nextHabitTitle={snapshot.nextHabitTitle}
        habitsDoneToday={snapshot.habitsDoneToday}
        habitsTotalToday={snapshot.habitsTotalToday}
      />
    );
  }

  return (
    <TaskWidget
      taskWidgetTitle={snapshot.taskWidgetTitle}
      pendingTaskCount={snapshot.pendingTaskCount}
      nextTasks={snapshot.nextTasks}
    />
  );
};
