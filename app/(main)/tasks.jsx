import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  Alert,
  Platform,
  UIManager,
  TouchableOpacity,
  ScrollView,
} from "react-native";

import Animated, { FadeInDown } from "react-native-reanimated";
import ScreenWrapper from "../../components/Common/ScreenWrapper";
import {
  WidgetCard,
  TaskEditorSheet,
  WidgetEditorSheet,
} from "../../components/WidgetComponents";
import { useAppContext } from "../../contexts/AppContext";
import { GuidePopup } from "../../components/Common/GuidePopup";

import { Plus, Coins, Info } from "lucide-react-native";
import { useRouter, useFocusEffect } from "expo-router";
import theme from "../../constants/theme";
import {
  cancelScheduledNotifications,
  defaultReminder,
  normaliseReminder,
  scheduleReminderNotifications,
} from "../../utils/notifications";
import { syncTaskToCalendar } from "../../utils/calendarSync";
import { haptics } from "../../utils/haptics";

const formatDisplayDate = (date) =>
  date.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

const formatDisplayTime = (hour, minute) => {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};

const to12HourReminder = (hour24, minute) => ({
  hour: hour24 % 12 === 0 ? 12 : hour24 % 12,
  minute,
  ampm: hour24 >= 12 ? "PM" : "AM",
});

export default function TasksScreen() {
  const router = useRouter();
  const { widgets, setWidgets, toggleTaskStatus, spendPoints, points } =
    useAppContext();

  const taskEditorSheetRef = useRef(null);
  const widgetEditorSheetRef = useRef(null);

  const [activeWidgetId, setActiveWidgetId] = useState(null);
  const [taskEditorConfig, setTaskEditorConfig] = useState({
    mode: "add",
    task: null,
  });
  const [widgetEditorConfig, setWidgetEditorConfig] = useState({
    mode: "add",
    widget: null,
  });

  const [calendarSyncing, setCalendarSyncing] = useState(false);
  const [lastSyncLabel, setLastSyncLabel] = useState("");

  const reminderNotificationIdsRef = useRef({});
  const reminderSyncVersionRef = useRef({});
  const openSwipeableRef = useRef(null);

  useFocusEffect(
    useCallback(() => {
      return () => {
        if (openSwipeableRef.current) {
          openSwipeableRef.current.close();
          openSwipeableRef.current = null;
        }
      };
    }, []),
  );

  const handleSwipeableWillOpen = (swipeableNode) => {
    if (
      openSwipeableRef.current &&
      openSwipeableRef.current !== swipeableNode
    ) {
      openSwipeableRef.current.close();
    }
    openSwipeableRef.current = swipeableNode;
  };

  useEffect(() => {
    const nextIds = {};
    widgets.forEach((widget) => {
      widget.items?.forEach((task) => {
        const ids = task.reminder?.notificationIds || [];
        if (ids.length > 0) nextIds[`task:${task.id}`] = ids;
      });
    });
    reminderNotificationIdsRef.current = nextIds;
  }, [widgets]);

  const syncReminderForItem = async ({
    entityKey,
    title,
    body,
    reminder,
    previousIds = [],
  }) => {
    const nextVersion = (reminderSyncVersionRef.current[entityKey] || 0) + 1;
    reminderSyncVersionRef.current[entityKey] = nextVersion;

    const nextReminder = normaliseReminder(reminder);
    const idsToCancel =
      reminderNotificationIdsRef.current[entityKey] || previousIds;

    await cancelScheduledNotifications(idsToCancel);

    if (reminderSyncVersionRef.current[entityKey] !== nextVersion) return null;

    delete reminderNotificationIdsRef.current[entityKey];

    if (!nextReminder.enabled) return { ...nextReminder, notificationIds: [] };

    const result = await scheduleReminderNotifications({
      title,
      body,
      reminder: nextReminder,
    });

    if (reminderSyncVersionRef.current[entityKey] !== nextVersion) {
      await cancelScheduledNotifications(result.notificationIds || []);
      return null;
    }

    if (!result.granted) {
      Alert.alert(
        "Notifications Off",
        "Enable notifications in settings to receive reminders.",
      );
      return { ...nextReminder, enabled: false, notificationIds: [] };
    }

    reminderNotificationIdsRef.current[entityKey] = result.notificationIds;
    return { ...nextReminder, notificationIds: result.notificationIds };
  };

  const handleToggleWidgetTask = (widgetId, taskId) => {
    haptics.soft();
    const widget = widgets.find((w) => w.id === widgetId);
    const task = widget?.items?.find((t) => t.id === taskId);
    if (task) {
      toggleTaskStatus(widgetId, taskId, !task.completed);
    }
  };

  const handleTaskPress = (widgetId, task) => {
    setActiveWidgetId(widgetId);
    setTaskEditorConfig({ mode: "edit", task });
    setLastSyncLabel("");
    taskEditorSheetRef.current?.present();
  };

  const handleAddTask = (widgetId) => {
    setActiveWidgetId(widgetId);
    setTaskEditorConfig({ mode: "add", task: null });
    setLastSyncLabel("");
    taskEditorSheetRef.current?.present();
  };

  const handleSaveTask = async (data) => {
    const { id, title, reminder, date } = data;
    const isEdit = taskEditorConfig.mode === "edit";

    const time12h = to12HourReminder(reminder.hour, reminder.minute);
    const normalizedReminder = reminder.enabled
      ? {
          enabled: true,
          hour: time12h.hour,
          minute: time12h.minute,
          ampm: time12h.ampm,
          schedule: ["Daily"],
          notificationIds: [],
        }
      : defaultReminder;

    if (isEdit) {
      const currentTask = widgets
        .flatMap((w) => w.items || [])
        .find((t) => t.id === id);
      const syncedReminder = await syncReminderForItem({
        entityKey: `task:${id}`,
        title,
        body: "Task reminder.",
        reminder: normalizedReminder,
        previousIds: currentTask?.reminder?.notificationIds || [],
      });

      setWidgets((prev) =>
        prev.map((w) => {
          if (w.id !== activeWidgetId) return w;
          return {
            ...w,
            items: w.items.map((t) =>
              t.id === id
                ? {
                    ...t,
                    title,
                    reminder: syncedReminder || normalizedReminder,
                  }
                : t,
            ),
          };
        }),
      );
    } else {
      const taskId = Date.now().toString();
      const syncedReminder = await syncReminderForItem({
        entityKey: `task:${taskId}`,
        title,
        body: "Task reminder.",
        reminder: normalizedReminder,
      });

      setWidgets((prev) =>
        prev.map((w) => {
          if (w.id !== activeWidgetId) return w;
          return {
            ...w,
            items: [
              ...w.items,
              {
                id: taskId,
                title,
                completed: false,
                reminder: syncedReminder || normalizedReminder,
                createdAt: new Date().toISOString(),
              },
            ],
          };
        }),
      );
    }
  };

  const handleDeleteTask = async (taskId) => {
    const currentTask = widgets
      .flatMap((w) => w.items || [])
      .find((t) => t.id === taskId);
    await cancelScheduledNotifications(
      currentTask?.reminder?.notificationIds || [],
    );
    delete reminderNotificationIdsRef.current[`task:${taskId}`];
    setWidgets((prev) =>
      prev.map((w) => {
        if (w.id !== activeWidgetId) return w;
        return { ...w, items: w.items.filter((t) => t.id !== taskId) };
      }),
    );
  };

  const handleSyncTaskCalendar = async (title, date, hour, minute) => {
    if (!title.trim()) {
      Alert.alert("Error", "Enter a title first.");
      return;
    }
    try {
      setCalendarSyncing(true);
      const syncDate = new Date(date);
      syncDate.setHours(hour, minute, 0, 0);
      await syncTaskToCalendar(title, syncDate);
      setLastSyncLabel(
        `${formatDisplayDate(date)} • ${formatDisplayTime(hour, minute)}`,
      );
    } catch (error) {
      Alert.alert("Sync Failed", "Could not create calendar event.");
    } finally {
      setCalendarSyncing(false);
    }
  };

  const handleCreateWidget = () => {
    haptics.selection();
    setWidgetEditorConfig({ mode: "add", widget: null });
    widgetEditorSheetRef.current?.present();
  };

  const handleEditWidget = (widget) => {
    haptics.selection();
    setWidgetEditorConfig({ mode: "edit", widget });
    widgetEditorSheetRef.current?.present();
  };

  const handleSaveWidget = (data) => {
    const { id, title, iconName, type } = data;
    if (widgetEditorConfig.mode === "add") {
      const currentTaskWidgets = widgets.filter((w) => w.type === "list");

      const proceed = () => {
        const base = { id: Date.now().toString(), iconName, title, type };
        setWidgets((prev) => [
          ...prev,
          type === "list"
            ? { ...base, items: [] }
            : { ...base, content: "", placeholder: "Write something..." },
        ]);
      };

      if (type === "list" && currentTaskWidgets.length >= 3) {
        Alert.alert(
          "EXTRA TASK WIDGET",
          `Creating more than 3 task widgets costs 200 points. Proceed?`,
          [
            { text: "CANCEL", style: "cancel" },
            {
              text: "PURCHASE",
              onPress: () => {
                if (spendPoints(200)) {
                  proceed();
                  haptics.success();
                } else {
                  Alert.alert(
                    "NOT ENOUGH POINTS",
                    "Earn more points by completing habits!",
                  );
                }
              },
            },
          ],
        );
      } else {
        proceed();
      }
    } else {
      setWidgets((prev) =>
        prev.map((w) => (w.id === id ? { ...w, title, iconName } : w)),
      );
    }
  };

  const handleDeleteWidget = async (widgetId) => {
    const widgetToDelete = widgets.find((w) => w.id === widgetId);
    const ids =
      widgetToDelete?.items?.flatMap(
        (t) => t.reminder?.notificationIds || [],
      ) || [];
    await cancelScheduledNotifications(ids);
    widgetToDelete?.items?.forEach(
      (t) => delete reminderNotificationIdsRef.current[`task:${t.id}`],
    );
    setWidgets((prev) => prev.filter((w) => w.id !== widgetId));
  };

  const handleUpdateNote = (widgetId, text) => {
    setWidgets((prev) =>
      prev.map((w) => (w.id === widgetId ? { ...w, content: text } : w)),
    );
  };

  const handleClearCompleted = (widgetId) => {
    haptics.medium();
    Alert.alert(
      "Clear Completed",
      "Remove all completed tasks from this widget?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => {
            setWidgets((prev) =>
              prev.map((w) => {
                if (w.id !== widgetId) return w;
                return {
                  ...w,
                  items: (w.items || []).filter((t) => !t.completed),
                };
              }),
            );
          },
        },
      ],
    );
  };

  const moveWidgetUp = (index) => {
    if (index === 0) return;
    haptics.soft();
    setWidgets((prev) => {
      const copy = [...prev];
      [copy[index - 1], copy[index]] = [copy[index], copy[index - 1]];
      return copy;
    });
  };

  const moveWidgetDown = (index) => {
    if (index === widgets.length - 1) return;
    haptics.soft();
    setWidgets((prev) => {
      const copy = [...prev];
      [copy[index + 1], copy[index]] = [copy[index], copy[index + 1]];
      return copy;
    });
  };

  return (
    <View style={styles.container}>
      <ScreenWrapper>
        <GuidePopup 
          guideKey="tasks_intro"
          title="Task Management"
          description="Stay organized with widgets. Create checklists for your objectives or use notes to capture quick intel and thoughts."
          bottom={120}
        />
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerGreeting}>TASKS</Text>
            <View style={styles.headerCountBox}>
              <Text style={styles.headerCountText}>
                {widgets.length} WIDGETS
              </Text>
            </View>
          </View>
          <View style={styles.headerRight}>
            <View style={styles.pointsPill}>
              <Coins
                size={14}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
              <Text style={styles.pointsText}>{points}</Text>
            </View>
            <TouchableOpacity
              onPress={handleCreateWidget}
              style={[
                styles.headerButton,
                widgets.filter((w) => w.type === "list").length >= 3 && {
                  width: "auto",
                  paddingHorizontal: 12,
                },
              ]}
              activeOpacity={0.8}
            >
              {widgets.filter((w) => w.type === "list").length >= 3 ? (
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  <Coins
                    size={16}
                    color={theme.colors.textPrimary}
                    strokeWidth={3}
                  />
                  <Text style={styles.purchaseText}>200</Text>
                  <Plus
                    size={20}
                    color={theme.colors.textPrimary}
                    strokeWidth={3}
                  />
                </View>
              ) : (
                <Plus
                  size={24}
                  color={theme.colors.textPrimary}
                  strokeWidth={3}
                />
              )}
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.headerDivider} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.sectionBlock}>
            {widgets.length === 0 ? (
              <Animated.View
                entering={FadeInDown.duration(400)}
                style={styles.emptyTape}
              >
                <Text style={styles.emptyTapeTitle}>NO TASK LISTS</Text>
                <Text style={styles.emptyTapeSub}>
                  CREATE A NEW WIDGET TO START TRACKING TASKS.
                </Text>
              </Animated.View>
            ) : (
              widgets.map((widget, index) => (
                <View key={widget.id} style={{ paddingBottom: 12 }}>
                  <WidgetCard
                    widget={widget}
                    onToggleTask={handleToggleWidgetTask}
                    onTaskPress={handleTaskPress}
                    onAddTask={handleAddTask}
                    onUpdateNote={handleUpdateNote}
                    onDeleteWidget={handleDeleteWidget}
                    onEditWidget={handleEditWidget}
                    onClearCompleted={handleClearCompleted}
                    onSwipeableWillOpen={handleSwipeableWillOpen}
                    onMoveUp={() => moveWidgetUp(index)}
                    onMoveDown={() => moveWidgetDown(index)}
                    canMoveUp={index > 0}
                    canMoveDown={index < widgets.length - 1}
                  />
                </View>
              ))
            )}
          </View>
          <View style={styles.footerSpacer} />
        </ScrollView>
      </ScreenWrapper>

      <TaskEditorSheet
        ref={taskEditorSheetRef}
        mode={taskEditorConfig.mode}
        task={taskEditorConfig.task}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
        onSyncCalendar={handleSyncTaskCalendar}
        calendarSyncing={calendarSyncing}
        lastSyncLabel={lastSyncLabel}
      />

      <WidgetEditorSheet
        ref={widgetEditorSheetRef}
        mode={widgetEditorConfig.mode}
        widget={widgetEditorConfig.widget}
        onSave={handleSaveWidget}
        existingWidgets={widgets}
        points={points}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingBottom: 120,
    paddingTop: 16,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 20,
    paddingBottom: 16,
    paddingTop: Platform.OS === "android" ? 12 : 0,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  pointsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  pointsText: {
    color: theme.colors.textPrimary,
    fontWeight: "900",
    fontSize: 12,
  },
  purchaseText: {
    color: theme.colors.textPrimary,
    fontWeight: "900",
    fontSize: 14,
  },
  headerGreeting: {
    fontSize: 28,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -1,
  },
  headerCountBox: {
    backgroundColor: theme.colors.textPrimary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    transform: [{ rotate: "-2deg" }],
  },
  headerCountText: {
    color: theme.colors.surface,
    fontSize: 10,
    fontWeight: "900",
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 4,
  },
  headerDivider: {
    height: 2,
    backgroundColor: theme.colors.textPrimary,
    opacity: 0.1,
    marginHorizontal: 20,
  },
  sectionBlock: {},
  emptyTape: {
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderStyle: "dashed",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    marginTop: 16,
  },
  emptyTapeTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 6,
    textAlign: "center",
  },
  emptyTapeSub: {
    fontSize: 11,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    textAlign: "center",
  },
  footerSpacer: {
    height: 40,
  },
});
