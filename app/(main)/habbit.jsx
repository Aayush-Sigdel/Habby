import React, { useEffect, useState, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Alert,
  ScrollView,
  Platform,
  UIManager,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Switch,
  useWindowDimensions,
} from "react-native";

import Animated, {
  FadeIn,
  FadeOut,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import ScreenWrapper from "../../components/Common/ScreenWrapper";
import AnimatedButton from "../../components/Button/Button";
import HabitCard from "../../components/Habit/HabitCard";
import { WidgetCard, TaskOptionsModal, WIDGET_ICONS } from "../../components/WidgetComponents";
import { useAppContext } from "../../contexts/AppContext";

import { ArrowArcLeftIcon } from "phosphor-react-native";
import { Flower2, Droplets, Dumbbell, Plus, Bell, ChevronUp, ChevronDown, Timer, Hash, Check } from "lucide-react-native";
import { useRouter } from "expo-router";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";
import {
  cancelScheduledNotifications,
  defaultReminder,
  normaliseReminder,
  scheduleReminderNotifications,
} from "../../utils/notifications";

const TAB_KEYS = ["habits", "tasks"];
const REMINDER_WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const buildScheduleFromTimesPerWeek = (count) => {
  const safeCount = Math.max(1, Math.min(7, count || 7));
  return safeCount === 7 ? ["Daily"] : REMINDER_WEEKDAYS.slice(0, safeCount);
};

const to12HourReminder = (hour24, minute) => ({
  hour: hour24 % 12 === 0 ? 12 : hour24 % 12,
  minute,
  ampm: hour24 >= 12 ? "PM" : "AM",
});

// Enable LayoutAnimation for Android
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ==========================================
// --- MAIN SCREEN ---
// ==========================================

const HabitsPage = () => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { habits, setHabits, widgets, setWidgets, focusTasks, setFocusTasks } = useAppContext();

  const [activeTab, setActiveTab] = useState("habits"); // 'habits' or 'tasks';
  const [tabWidth, setTabWidth] = useState(0);
  const tabPillX = useSharedValue(0);
  const tabDragStartX = useRef(0);
  const [selectedTask, setSelectedTask] = useState(null);
  const [activeWidgetId, setActiveWidgetId] = useState(null);
  const taskSheetRef = useRef(null);
  const reminderNotificationIdsRef = useRef({});
  const reminderSyncVersionRef = useRef({});

  const switchTab = (nextTab, withFeedback = true) => {
    if (nextTab === activeTab) return;
    if (withFeedback) haptics.soft();
    setActiveTab(nextTab);
  };

  useEffect(() => {
    if (!tabWidth) return;
    const index = activeTab === "tasks" ? 1 : 0;
    tabPillX.value = withTiming(index * tabWidth, {
      duration: 170,
      easing: Easing.out(Easing.cubic),
    });
  }, [activeTab, tabWidth]);

  useEffect(() => {
    const nextIds = {};

    habits.forEach((habit) => {
      const ids = habit.reminder?.notificationIds || [];
      if (ids.length > 0) nextIds[`habit:${habit.id}`] = ids;
    });

    widgets.forEach((widget) => {
      widget.items?.forEach((task) => {
        const ids = task.reminder?.notificationIds || [];
        if (ids.length > 0) nextIds[`task:${task.id}`] = ids;
      });
    });

    reminderNotificationIdsRef.current = nextIds;
  }, [habits, widgets]);

  const showNotificationPermissionAlert = () => {
    Alert.alert(
      "Notifications are off",
      "Enable notification permission in system settings to receive reminders.",
    );
  };

  const syncReminderForItem = async ({ entityKey, title, body, reminder, previousIds = [] }) => {
    const nextVersion = (reminderSyncVersionRef.current[entityKey] || 0) + 1;
    reminderSyncVersionRef.current[entityKey] = nextVersion;

    const nextReminder = normaliseReminder(reminder);
    const idsToCancel = reminderNotificationIdsRef.current[entityKey] || previousIds;

    await cancelScheduledNotifications(idsToCancel);

    if (reminderSyncVersionRef.current[entityKey] !== nextVersion) {
      return null;
    }

    delete reminderNotificationIdsRef.current[entityKey];

    if (!nextReminder.enabled) {
      return { ...nextReminder, notificationIds: [] };
    }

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
      showNotificationPermissionAlert();
      return { ...nextReminder, enabled: false, notificationIds: [] };
    }

    reminderNotificationIdsRef.current[entityKey] = result.notificationIds;
    return { ...nextReminder, notificationIds: result.notificationIds };
  };

  const tabPillStyle = useAnimatedStyle(() => ({
    width: Math.max(tabWidth - 6, 0),
    transform: [{ translateX: tabPillX.value }],
  }));

  const tabSwipeGesture = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-8, 8])
    .onStart(() => {
      tabDragStartX.current = tabPillX.value;
    })
    .onUpdate((event) => {
      if (!tabWidth) return;
      const maxX = tabWidth;
      tabPillX.value = Math.max(0, Math.min(tabDragStartX.current + event.translationX, maxX));
    })
    .onEnd(() => {
      if (!tabWidth) return;
      const index = tabPillX.value > tabWidth / 2 ? 1 : 0;
      switchTab(TAB_KEYS[index]);
    });

  const contentSwipeGesture = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-18, 18])
    .failOffsetY([-10, 10])
    .onEnd((event) => {
      const threshold = Math.max(40, width * 0.12);
      if (Math.abs(event.translationX) < threshold) return;
      if (event.translationX < 0) switchTab("tasks");
      else switchTab("habits");
    });

  // Modal: add task to list widget
  const [isAddTaskModalOpen, setIsAddTaskModalOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");

  // Modal: create new widget
  const [isCreateWidgetModalOpen, setIsCreateWidgetModalOpen] = useState(false);
  const [newWidgetTitle, setNewWidgetTitle] = useState("");
  const [newWidgetIconName, setNewWidgetIconName] = useState("list");
  const [newWidgetType, setNewWidgetType] = useState("list"); // 'list' | 'note'

  // Modal: edit existing widget
  const [editWidgetConfig, setEditWidgetConfig] = useState(null);

  // Reminder state (for Add Task modal)
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(9);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [reminderAmPm, setReminderAmPm] = useState("AM");

  // Habit type state
  const [habitType, setHabitType] = useState("check"); // "check" | "timer" | "counter"
  const [timerHours, setTimerHours] = useState(0);
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [counterTarget, setCounterTarget] = useState(8);
  const [counterUnit, setCounterUnit] = useState("glasses");

  // Routine picker state (timer habits)
  const [selectedRoutineId, setSelectedRoutineId] = useState(null); // null = create new
  const [newRoutineFocusMin, setNewRoutineFocusMin] = useState(25);
  const [newRoutineBreakMin, setNewRoutineBreakMin] = useState(5);

  // Reminder state (for Create Habit modal)
  const [habitReminderEnabled, setHabitReminderEnabled] = useState(false);
  const [habitReminderHour, setHabitReminderHour] = useState(9);
  const [habitReminderMinute, setHabitReminderMinute] = useState(0);
  const [habitReminderAmPm, setHabitReminderAmPm] = useState("AM");
  const [habitReminderDays, setHabitReminderDays] = useState(7);

  // Unified Modal State for Habits Add & Edit
  const [modalConfig, setModalConfig] = useState({
    visible: false,
    mode: "add", // 'add' | 'edit'
    type: "habit",
    id: null,
  });
  const [itemTitle, setItemTitle] = useState("");

  // ---- Habit Handlers ----
  const deleteHabit = async (id) => {
    const habitToDelete = habits.find((habit) => habit.id === id);
    await cancelScheduledNotifications(habitToDelete?.reminder?.notificationIds || []);
    delete reminderNotificationIdsRef.current[`habit:${id}`];
    setHabits((prev) => prev.filter((h) => h.id !== id));
  };

  const openHabitAddModal = () => {
    setItemTitle("");
    setHabitType("check");
    setTimerHours(0);
    setTimerMinutes(25);
    setSelectedRoutineId(null);
    setNewRoutineFocusMin(25);
    setNewRoutineBreakMin(5);
    setCounterTarget(8);
    setCounterUnit("glasses");
    setHabitReminderEnabled(false);
    setHabitReminderHour(9);
    setHabitReminderMinute(0);
    setHabitReminderAmPm("AM");
    setHabitReminderDays(7);
    setModalConfig({ visible: true, mode: "add", type: "habits", id: null });
  };

  const openEditModal = (item, type) => {
    setItemTitle(item.title);
    setHabitType(item.habitType || "check");
    setSelectedRoutineId(item.linkedRoutineId || null);
    setCounterTarget(item.counterTarget || 8);
    setCounterUnit(item.counterUnit || "glasses");
    setModalConfig({ visible: true, mode: "edit", type, id: item.id });
  };

  const handleTimerProgress = (habitId, weekKey, dayIndex, seconds) => {
    setHabits((prev) =>
      prev.map((h) =>
        h.id !== habitId ? h : {
          ...h,
          timerElapsed: {
            ...h.timerElapsed,
            [weekKey]: { ...(h.timerElapsed?.[weekKey] || {}), [dayIndex]: seconds },
          },
        }
      )
    );
  };

  const handleCountUpdate = (habitId, weekKey, dayIndex, count) => {
    setHabits((prev) =>
      prev.map((h) =>
        h.id !== habitId ? h : {
          ...h,
          counters: {
            ...h.counters,
            [weekKey]: { ...(h.counters?.[weekKey] || {}), [dayIndex]: count },
          },
        }
      )
    );
  };

  const handleSaveHabit = async () => {
    const title = itemTitle.trim();
    if (!title) return;

    if (modalConfig.mode === "add") {
      // Resolve timer routine — find existing or create new
      let linkedRoutineId = undefined;
      let linkedRoutineName = undefined;
      let resolvedFocusMin = timerMinutes;

      if (habitType === "timer") {
        if (selectedRoutineId) {
          // Use an existing focusTasks routine
          const existingRoutine = focusTasks.find((t) => t.id === selectedRoutineId);
          if (existingRoutine) {
            linkedRoutineId = existingRoutine.id;
            linkedRoutineName = existingRoutine.name;
            resolvedFocusMin = existingRoutine.focus;
          }
        } else {
          // Create a new focusTasks routine with the habit title and user-set times
          const newRoutine = {
            id: Date.now().toString(),
            name: title,
            focus: newRoutineFocusMin,
            break: newRoutineBreakMin,
          };
          setFocusTasks((prev) => [...prev, newRoutine]);
          linkedRoutineId = newRoutine.id;
          linkedRoutineName = newRoutine.name;
          resolvedFocusMin = newRoutineFocusMin;
        }
      }

      const habitId = Date.now().toString();
      const reminder = habitReminderEnabled
        ? {
            enabled: true,
            hour: habitReminderHour,
            minute: habitReminderMinute,
            ampm: habitReminderAmPm,
            schedule: buildScheduleFromTimesPerWeek(habitReminderDays),
            notificationIds: [],
          }
        : defaultReminder;
      const syncedReminder = await syncReminderForItem({
        entityKey: `habit:${habitId}`,
        title,
        body: "Time for your habit reminder.",
        reminder,
      });
      if (!syncedReminder) return;

      setHabits((prev) => [
        ...prev,
        {
          id: habitId,
          title,
          subtitle: "Everyday",
          icon: Flower2,
          color: theme.colors.dark.textMuted,
          checkedDays: {},
          habitType,
          timerHours: habitType === "timer" ? 0 : undefined,
          timerMinutes: habitType === "timer" ? resolvedFocusMin : undefined,
          linkedRoutineId,
          linkedRoutineName,
          timerElapsed: {},
          counterTarget: habitType === "counter" ? counterTarget : undefined,
          counterUnit: habitType === "counter" ? counterUnit : undefined,
          counters: {},
          reminder: syncedReminder,
        },
      ]);
    } else {
      const currentHabit = habits.find((habit) => habit.id === modalConfig.id);
      const syncedReminder = await syncReminderForItem({
        entityKey: `habit:${modalConfig.id}`,
        title,
        body: "Time for your habit reminder.",
        reminder: currentHabit?.reminder,
        previousIds: currentHabit?.reminder?.notificationIds || [],
      });
      if (!syncedReminder) return;

      setHabits((prev) =>
        prev.map((h) =>
          h.id === modalConfig.id
            ? { ...h, title, habitType, reminder: syncedReminder }
            : h,
        ),
      );
    }
    setItemTitle("");
    setModalConfig((prev) => ({ ...prev, visible: false }));
  };

  // ---- Widget / Task Handlers ----
  const handleToggleWidgetTask = (widgetId, taskId) => {
    setWidgets((prev) =>
      prev.map((w) => {
        if (w.id !== widgetId) return w;
        return {
          ...w,
          items: w.items.map((t) =>
            t.id === taskId ? { ...t, completed: !t.completed } : t,
          ),
        };
      }),
    );
  };

  const handleTaskPress = (widgetId, task) => {
    setActiveWidgetId(widgetId);
    setSelectedTask(task);
    // Small timeout ensures state is set before sheet opens
    setTimeout(() => taskSheetRef.current?.present(), 80);
  };

  const handleDeleteWidgetTask = async (taskId) => {
    const currentTask = widgets.flatMap((widget) => widget.items || []).find((task) => task.id === taskId);
    await cancelScheduledNotifications(currentTask?.reminder?.notificationIds || []);
    delete reminderNotificationIdsRef.current[`task:${taskId}`];
    setWidgets((prev) =>
      prev.map((w) => {
        if (w.id !== activeWidgetId) return w;
        return { ...w, items: w.items.filter((t) => t.id !== taskId) };
      }),
    );
    setSelectedTask(null);
  };

  const handleSaveTask = async (updatedTask) => {
    const title = updatedTask.title.trim();
    if (!title) return;

    const currentTask = widgets.flatMap((widget) => widget.items || []).find((task) => task.id === updatedTask.id);
    const syncedReminder = await syncReminderForItem({
      entityKey: `task:${updatedTask.id}`,
      title,
      body: "Task reminder.",
      reminder: updatedTask.reminder,
      previousIds: currentTask?.reminder?.notificationIds || [],
    });
    if (!syncedReminder) return;

    setWidgets((prev) =>
      prev.map((w) => {
        if (w.id !== activeWidgetId) return w;
        return {
          ...w,
          items: w.items.map((t) =>
            t.id === updatedTask.id
              ? { ...t, ...updatedTask, title, reminder: syncedReminder }
              : t
          ),
        };
      })
    );
    setSelectedTask(null);
  };

  const handleUpdateNote = (widgetId, text) => {
    setWidgets((prev) =>
      prev.map((w) => (w.id === widgetId ? { ...w, content: text } : w)),
    );
  };

  const openAddTaskModal = (widgetId) => {
    setActiveWidgetId(widgetId);
    setNewTaskTitle("");
    setReminderEnabled(false);
    setReminderHour(9);
    setReminderMinute(0);
    setReminderAmPm("AM");
    setIsAddTaskModalOpen(true);
  };

  const handleSaveNewTask = async () => {
    const title = newTaskTitle.trim();
    if (!title) return;

    const taskId = Date.now().toString();
    const time12h = to12HourReminder(reminderHour, reminderMinute);
    const reminder = reminderEnabled
      ? {
          enabled: true,
          hour: time12h.hour,
          minute: time12h.minute,
          ampm: time12h.ampm,
          schedule: ["Daily"],
          notificationIds: [],
        }
      : defaultReminder;
    const syncedReminder = await syncReminderForItem({
      entityKey: `task:${taskId}`,
      title,
      body: "Task reminder.",
      reminder,
    });
    if (!syncedReminder) return;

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
              reminder: syncedReminder,
            },
          ],
        };
      }),
    );
    setReminderEnabled(false);
    setReminderHour(9);
    setReminderMinute(0);
    setReminderAmPm("AM");
    setIsAddTaskModalOpen(false);
  };

  const handleCreateWidget = () => {
    if (!newWidgetTitle.trim()) return;
    const base = {
      id: Date.now().toString(),
      iconName: newWidgetIconName,
      title: newWidgetTitle,
      type: newWidgetType,
    };
    setWidgets((prev) => [
      ...prev,
      newWidgetType === "list"
        ? { ...base, items: [] }
        : { ...base, content: "", placeholder: "Write something..." },
    ]);
    setNewWidgetTitle("");
    setNewWidgetIconName("list");
    setNewWidgetType("list");
    setIsCreateWidgetModalOpen(false);
  };

  // ---- Widget Delete / Edit Handlers ----
  const handleDeleteWidget = async (widgetId) => {
    const widgetToDelete = widgets.find((widget) => widget.id === widgetId);
    const ids = widgetToDelete?.items?.flatMap((task) => task.reminder?.notificationIds || []) || [];
    await cancelScheduledNotifications(ids);
    widgetToDelete?.items?.forEach((task) => {
      delete reminderNotificationIdsRef.current[`task:${task.id}`];
    });
    setWidgets((prev) => prev.filter((w) => w.id !== widgetId));
  };

  const handleHabitReminderChange = async (habitId, reminder) => {
    const currentHabit = habits.find((habit) => habit.id === habitId);
    if (!currentHabit) return;

    const syncedReminder = await syncReminderForItem({
      entityKey: `habit:${habitId}`,
      title: currentHabit.title,
      body: "Time for your habit reminder.",
      reminder,
      previousIds: currentHabit.reminder?.notificationIds || [],
    });
    if (!syncedReminder) return;

    setHabits((prev) =>
      prev.map((habit) =>
        habit.id === habitId ? { ...habit, reminder: syncedReminder } : habit,
      ),
    );
  };

  const handleOpenEditWidget = (widget) => {
    setEditWidgetConfig({ ...widget });
  };

  const handleSaveEditWidget = () => {
    if (!editWidgetConfig) return;
    setWidgets((prev) =>
      prev.map((w) =>
        w.id === editWidgetConfig.id
          ? { ...w, title: editWidgetConfig.title, iconName: editWidgetConfig.iconName }
          : w,
      ),
    );
    setEditWidgetConfig(null);
  };

  return (
    <ScreenWrapper>
      <View style={styles.container}>
        {/* Header */}
        {/* <View style={styles.header}>
          <AnimatedButton
            variant="iconOnly"
            icon={<ArrowArcLeftIcon color="white" size={22} />}
            onPress={() => router.back()}
            style={styles.headerIconButton}
          />
          <Text style={styles.headerTitle}>
            Planner
          </Text>
          <View style={{ width: 44 }} />
        </View> */}

        {/* Custom Tab Switcher */}
        <GestureDetector gesture={tabSwipeGesture}>
          <View
            style={styles.tabContainer}
            onLayout={(event) => setTabWidth(event.nativeEvent.layout.width / 2)}
          >
            {tabWidth > 0 && <Animated.View style={[styles.tabPill, tabPillStyle]} />}

            <Pressable style={styles.tabButton} onPress={() => switchTab("habits")}>
              <Text
                style={[
                  styles.tabText,
                  activeTab === "habits" && styles.tabTextActive,
                ]}
              >
                Habits
              </Text>
            </Pressable>

            <Pressable style={styles.tabButton} onPress={() => switchTab("tasks")}>
              <Text
                style={[
                  styles.tabText,
                  activeTab === "tasks" && styles.tabTextActive,
                ]}
              >
                Tasks
              </Text>
            </Pressable>
          </View>
        </GestureDetector>

        <GestureDetector gesture={contentSwipeGesture}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
          {activeTab === "habits" ? (
            <Animated.View
              entering={FadeIn.duration(170)}
              exiting={FadeOut.duration(130)}
            >
              {/* Add Habit Button — compact, centered */}
              <Pressable
                style={styles.compactAddButton}
                onPress={openHabitAddModal}
              >
                <Plus color={theme.colors.dark.textSecondary} size={16} strokeWidth={2.5} />
                <Text style={styles.compactAddButtonText}>New Habit</Text>
              </Pressable>

              {habits.length === 0 ? (
                <Text style={styles.emptyText}>No habits found. Create one!</Text>
              ) : (
                habits.map((habit) => (
                  <HabitCard
                    key={habit.id}
                    habit={habit}
                    onDelete={deleteHabit}
                    onEdit={(item) => openEditModal(item, "habits")}
                    onToggleDay={(habitId, weekKey, newDays) => {
                      setHabits((prev) =>
                        prev.map((h) =>
                          h.id === habitId
                            ? { ...h, checkedDays: { ...h.checkedDays, [weekKey]: newDays } }
                            : h
                        )
                      );
                    }}
                    onCountUpdate={handleCountUpdate}
                    onReminderChange={handleHabitReminderChange}
                  />
                ))
              )}
            </Animated.View>
          ) : (
            <Animated.View
              entering={FadeIn.duration(170)}
              exiting={FadeOut.duration(130)}
            >
              {/* Add Widget Button — compact, centered */}
              <Pressable
                style={styles.compactAddButton}
                onPress={() => setIsCreateWidgetModalOpen(true)}
              >
                <Plus color={theme.colors.dark.textSecondary} size={16} strokeWidth={2.5} />
                <Text style={styles.compactAddButtonText}>New Widget</Text>
              </Pressable>

              {widgets.map((widget) => (
                <WidgetCard
                  key={widget.id}
                  widget={widget}
                  onToggleTask={handleToggleWidgetTask}
                  onTaskPress={handleTaskPress}
                  onAddTask={openAddTaskModal}
                  onUpdateNote={handleUpdateNote}
                  onDeleteWidget={handleDeleteWidget}
                  onEditWidget={handleOpenEditWidget}
                />
              ))}
            </Animated.View>
          )}
          </ScrollView>
        </GestureDetector>
      </View>

      {/* Habit Add / Edit Modal */}
      <Modal transparent visible={modalConfig.visible} animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modalConfig.mode === "add" ? "Create Habit" : "Edit Habit"}
            </Text>
            <ScrollView
              style={styles.modalScroll}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              bounces={false}
            >
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Read a book"
              placeholderTextColor={theme.colors.dark.placeholder}
              value={itemTitle}
              onChangeText={setItemTitle}
              autoFocus
            />

            {/* ── Habit Type Selector ───────────────────────────────────── */}
            <View style={styles.typeRow}>
              {[
                { key: "timer", Icon: Timer, label: "Timer", color: "#3FC1C9" },
                { key: "counter", Icon: Hash, label: "Counter", color: "#9B59B6" },
              ].map(({ key, Icon: TIcon, label, color }) => {
                const active = habitType === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setHabitType(active ? "check" : key)}
                    style={[styles.typeChip, { borderColor: active ? color : theme.colors.dark.border, backgroundColor: active ? color + "18" : "transparent" }]}
                  >
                    <TIcon size={13} color={active ? color : theme.colors.dark.textHint} strokeWidth={2} />
                    <Text style={[styles.typeChipText, { color: active ? color : theme.colors.dark.textHint }]}>{label}</Text>
                    {active && <Check size={11} color={color} strokeWidth={3} />}
                  </Pressable>
                );
              })}
            </View>

            {/* ── Timer routine picker ────────────────────────────────────── */}
            {habitType === "timer" && (
              <View style={styles.configRow}>
                <Text style={styles.configLabel}>Focus Routine</Text>

                {/* Existing routines + New chip */}
                <View style={styles.routineChips}>
                  {focusTasks.map((routine) => {
                    const active = selectedRoutineId === routine.id;
                    return (
                      <Pressable
                        key={routine.id}
                        style={[styles.routineChip, active && styles.routineChipActive]}
                        onPress={() => setSelectedRoutineId(routine.id)}
                      >
                        <Timer size={11} color={active ? "#3FC1C9" : theme.colors.dark.textHint} strokeWidth={2} />
                        <Text style={[styles.routineChipText, active && styles.routineChipTextActive]}>
                          {routine.name}
                        </Text>
                        <Text style={[styles.routineChipSub, active && { color: "#3FC1C9" }]}>
                          {routine.focus}m
                        </Text>
                      </Pressable>
                    );
                  })}

                  {/* New routine chip */}
                  <Pressable
                    style={[styles.routineChip, selectedRoutineId === null && styles.routineChipActive]}
                    onPress={() => setSelectedRoutineId(null)}
                  >
                    <Plus size={11} color={selectedRoutineId === null ? "#3FC1C9" : theme.colors.dark.textHint} strokeWidth={2.5} />
                    <Text style={[styles.routineChipText, selectedRoutineId === null && styles.routineChipTextActive]}>
                      New
                    </Text>
                  </Pressable>
                </View>

                {/* New routine time config (only when "New" is selected) */}
                {selectedRoutineId === null && (
                  <View style={styles.configSpinners}>
                    <View style={styles.spinner}>
                      <Pressable onPress={() => setNewRoutineFocusMin((m) => Math.min(120, m + 5))}>
                        <ChevronUp color={theme.colors.dark.textSecondary} size={16} />
                      </Pressable>
                      <Text style={styles.spinnerVal}>{String(newRoutineFocusMin).padStart(2, "0")}</Text>
                      <Pressable onPress={() => setNewRoutineFocusMin((m) => Math.max(5, m - 5))}>
                        <ChevronDown color={theme.colors.dark.textSecondary} size={16} />
                      </Pressable>
                      <Text style={styles.spinnerUnit}>focus</Text>
                    </View>
                    <View style={styles.spinner}>
                      <Pressable onPress={() => setNewRoutineBreakMin((m) => Math.min(30, m + 1))}>
                        <ChevronUp color={theme.colors.dark.textSecondary} size={16} />
                      </Pressable>
                      <Text style={styles.spinnerVal}>{String(newRoutineBreakMin).padStart(2, "0")}</Text>
                      <Pressable onPress={() => setNewRoutineBreakMin((m) => Math.max(1, m - 1))}>
                        <ChevronDown color={theme.colors.dark.textSecondary} size={16} />
                      </Pressable>
                      <Text style={styles.spinnerUnit}>break</Text>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* ── Counter config ───────────────────────────────────────────── */}
            {habitType === "counter" && (
              <View style={styles.configRow}>
                <Text style={styles.configLabel}>Target count</Text>
                <View style={styles.configSpinners}>
                  <View style={styles.spinner}>
                    <Pressable onPress={() => setCounterTarget((t) => Math.min(999, t + 1))}>
                      <ChevronUp color={theme.colors.dark.textSecondary} size={16} />
                    </Pressable>
                    <Text style={styles.spinnerVal}>{counterTarget}</Text>
                    <Pressable onPress={() => setCounterTarget((t) => Math.max(1, t - 1))}>
                      <ChevronDown color={theme.colors.dark.textSecondary} size={16} />
                    </Pressable>
                  </View>
                  <TextInput
                    style={styles.unitInput}
                    value={counterUnit}
                    onChangeText={setCounterUnit}
                    placeholder="unit (glasses, steps…)"
                    placeholderTextColor={theme.colors.dark.placeholder}
                  />
                </View>
              </View>
            )}

            {/* Reminder — only on add mode */}
            {modalConfig.mode === "add" && (
              <>
                <View style={styles.modalReminderRow}>
                  <View style={styles.modalReminderLeft}>
                    <Bell color={theme.colors.dark.textSecondary} size={16} />
                    <Text style={styles.modalReminderLabel}>Set Reminder</Text>
                  </View>
                  <Switch
                      value={habitReminderEnabled}
                      onValueChange={setHabitReminderEnabled}
                      trackColor={{ false: theme.colors.dark.trackInactive, true: theme.colors.dark.trackActive }}
                      thumbColor={theme.colors.white}
                      style={styles.reminderSwitch}
                    />
                </View>

                {habitReminderEnabled && (
                  <>
                    {/* Time picker below toggle */}
                    <View style={styles.modalTimeRow}>
                      <Pressable onPress={() => setHabitReminderHour((h) => h === 1 ? 12 : h - 1)}>
                        <ChevronDown color={theme.colors.dark.textSecondary} size={14} />
                      </Pressable>
                      <Text style={styles.modalTimeValue}>
                        {String(habitReminderHour).padStart(2, "0")}
                      </Text>
                      <Pressable onPress={() => setHabitReminderHour((h) => h === 12 ? 1 : h + 1)}>
                        <ChevronUp color={theme.colors.dark.textSecondary} size={14} />
                      </Pressable>
                      <Text style={styles.modalTimeSep}>:</Text>
                      <Pressable onPress={() => setHabitReminderMinute((m) => (m - 5 + 60) % 60)}>
                        <ChevronDown color={theme.colors.dark.textSecondary} size={14} />
                      </Pressable>
                      <Text style={styles.modalTimeValue}>
                        {String(habitReminderMinute).padStart(2, "0")}
                      </Text>
                      <Pressable onPress={() => setHabitReminderMinute((m) => (m + 5) % 60)}>
                        <ChevronUp color={theme.colors.dark.textSecondary} size={14} />
                      </Pressable>
                      <Pressable
                        style={styles.modalAmPmBtn}
                        onPress={() => setHabitReminderAmPm((v) => v === "AM" ? "PM" : "AM")}
                      >
                        <Text style={styles.modalAmPmText}>{habitReminderAmPm}</Text>
                      </Pressable>
                    </View>

                    {/* Freq row */}
                    <View style={styles.modalFreqRow}>
                      <Text style={styles.modalFreqLabel}>Times / week</Text>
                      <View style={styles.modalFreqChips}>
                        {[1,2,3,4,5,6,7].map((n) => (
                          <Pressable
                            key={n}
                            style={[styles.modalFreqChip, habitReminderDays === n && styles.modalFreqChipActive]}
                            onPress={() => setHabitReminderDays(n)}
                          >
                            <Text style={[styles.modalFreqChipText, habitReminderDays === n && styles.modalFreqChipTextActive]}>
                              {n}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  </>
                )}
              </>
            )}

            </ScrollView>

            <View style={styles.modalActions}>
              <AnimatedButton
                title="Cancel"
                onPress={() => setModalConfig((prev) => ({ ...prev, visible: false }))}
                style={styles.cancelButton}
                textStyle={styles.cancelButtonText}
                bgColor={theme.colors.surface}
                pressedBgColor={theme.colors.surfaceMuted}
              />
              <AnimatedButton
                title={modalConfig.mode === "add" ? "Add" : "Save"}
                onPress={handleSaveHabit}
                style={styles.saveButton}
                textStyle={styles.saveButtonText}
                bgColor={theme.colors.accent}
                pressedBgColor="#D4315F"
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add Task to Widget Modal */}
      <Modal transparent visible={isAddTaskModalOpen} animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add New Task</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="What needs to be done?"
              placeholderTextColor={theme.colors.dark.placeholder}
              value={newTaskTitle}
              onChangeText={setNewTaskTitle}
              autoFocus
            />

            {/* Reminder Row */}
            <View style={styles.reminderRow}>
              <View style={styles.reminderRowLeft}>
                <Bell color={theme.colors.dark.textSecondary} size={18} />
                <Text style={styles.reminderLabel}>Reminder</Text>
              </View>
              <Switch
                value={reminderEnabled}
                onValueChange={setReminderEnabled}
                trackColor={{ false: theme.colors.dark.trackInactive, true: theme.colors.dark.trackActive }}
                thumbColor={theme.colors.white}
              />
            </View>

            {/* Time Picker */}
            {reminderEnabled && (
              <View style={styles.timePicker}>
                {/* Hour */}
                <View style={styles.timeColumn}>
                  <Pressable
                    style={styles.timeArrow}
                    onPress={() => setReminderHour((h) => (h + 1) % 24)}
                  >
                    <ChevronUp color={theme.colors.dark.textSecondary} size={22} />
                  </Pressable>
                  <Text style={styles.timeValue}>
                    {String(reminderHour).padStart(2, "0")}
                  </Text>
                  <Pressable
                    style={styles.timeArrow}
                    onPress={() => setReminderHour((h) => (h - 1 + 24) % 24)}
                  >
                    <ChevronDown color={theme.colors.dark.textSecondary} size={22} />
                  </Pressable>
                </View>
                <Text style={styles.timeSeparator}>:</Text>
                {/* Minute */}
                <View style={styles.timeColumn}>
                  <Pressable
                    style={styles.timeArrow}
                    onPress={() => setReminderMinute((m) => (m + 5) % 60)}
                  >
                    <ChevronUp color={theme.colors.dark.textSecondary} size={22} />
                  </Pressable>
                  <Text style={styles.timeValue}>
                    {String(reminderMinute).padStart(2, "0")}
                  </Text>
                  <Pressable
                    style={styles.timeArrow}
                    onPress={() => setReminderMinute((m) => (m - 5 + 60) % 60)}
                  >
                    <ChevronDown color={theme.colors.dark.textSecondary} size={22} />
                  </Pressable>
                </View>
              </View>
            )}

            <View style={styles.modalActions}>
              <AnimatedButton
                title="Cancel"
                onPress={() => {
                  setIsAddTaskModalOpen(false);
                  setReminderEnabled(false);
                }}
                style={styles.cancelButton}
                textStyle={styles.cancelButtonText}
                bgColor={theme.colors.surface}
                pressedBgColor={theme.colors.surfaceMuted}
              />
              <AnimatedButton
                title="Add"
                onPress={handleSaveNewTask}
                style={styles.saveButton}
                textStyle={styles.saveButtonText}
                bgColor={theme.colors.accent}
                pressedBgColor="#D4315F"
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Create Widget Modal */}
      <Modal transparent visible={isCreateWidgetModalOpen} animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>New Widget</Text>

            {/* Name */}
            <TextInput
              style={styles.modalInput}
              placeholder="Widget name"
              placeholderTextColor={theme.colors.dark.placeholder}
              value={newWidgetTitle}
              onChangeText={setNewWidgetTitle}
              autoFocus
            />

            {/* Icon picker */}
            <Text style={styles.pickerLabel}>Icon</Text>
            <View style={styles.iconPickerRow}>
              {WIDGET_ICONS.map(({ name, Icon }) => {
                const active = newWidgetIconName === name;
                return (
                  <Pressable
                    key={name}
                    style={[styles.iconChip, active && styles.iconChipActive]}
                    onPress={() => setNewWidgetIconName(name)}
                  >
                    <Icon
                      size={18}
                      color={active ? theme.colors.white : theme.colors.dark.textHint}
                      strokeWidth={1.8}
                    />
                  </Pressable>
                );
              })}
            </View>

            {/* Type Selector */}
            <Text style={styles.pickerLabel}>Type</Text>
            <View style={styles.widgetTypeRow}>
              <Pressable
                style={[styles.typeChip, newWidgetType === "list" && styles.typeChipActive]}
                onPress={() => setNewWidgetType("list")}
              >
                <Text style={[styles.typeChipText, newWidgetType === "list" && styles.typeChipTextActive]}>
                  List
                </Text>
              </Pressable>
              <Pressable
                style={[styles.typeChip, newWidgetType === "note" && styles.typeChipActive]}
                onPress={() => setNewWidgetType("note")}
              >
                <Text style={[styles.typeChipText, newWidgetType === "note" && styles.typeChipTextActive]}>
                  Note
                </Text>
              </Pressable>
            </View>

            <View style={styles.modalActions}>
              <AnimatedButton
                title="Cancel"
                onPress={() => setIsCreateWidgetModalOpen(false)}
                style={styles.cancelButton}
                textStyle={styles.cancelButtonText}
                bgColor={theme.colors.surface}
                pressedBgColor={theme.colors.surfaceMuted}
              />
              <AnimatedButton
                title="Create"
                onPress={handleCreateWidget}
                style={styles.saveButton}
                textStyle={styles.saveButtonText}
                bgColor={theme.colors.accent}
                pressedBgColor="#D4315F"
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Edit Widget Modal */}
      <Modal transparent visible={!!editWidgetConfig} animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Widget</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Widget name"
              placeholderTextColor={theme.colors.dark.placeholder}
              value={editWidgetConfig?.title ?? ""}
              onChangeText={(v) =>
                setEditWidgetConfig((prev) => ({ ...prev, title: v }))
              }
              autoFocus
            />
            {/* Icon picker */}
            <Text style={styles.pickerLabel}>Icon</Text>
            <View style={styles.iconPickerRow}>
              {WIDGET_ICONS.map(({ name, Icon }) => {
                const active = (editWidgetConfig?.iconName ?? "list") === name;
                return (
                  <Pressable
                    key={name}
                    style={[styles.iconChip, active && styles.iconChipActive]}
                    onPress={() =>
                      setEditWidgetConfig((prev) => ({ ...prev, iconName: name }))
                    }
                  >
                    <Icon
                      size={18}
                      color={active ? theme.colors.white : theme.colors.dark.textHint}
                      strokeWidth={1.8}
                    />
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.modalActions}>
              <AnimatedButton
                title="Cancel"
                onPress={() => setEditWidgetConfig(null)}
                style={styles.cancelButton}
                textStyle={styles.cancelButtonText}
                bgColor={theme.colors.surface}
                pressedBgColor={theme.colors.surfaceMuted}
              />
              <AnimatedButton
                title="Save"
                onPress={handleSaveEditWidget}
                style={styles.saveButton}
                textStyle={styles.saveButtonText}
                bgColor={theme.colors.accent}
                pressedBgColor="#D4315F"
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Task Options Bottom Sheet (Edit / Reminder / Delete) */}
      <TaskOptionsModal
        ref={taskSheetRef}
        task={selectedTask}
        onSave={handleSaveTask}
        onDelete={handleDeleteWidgetTask}
      />
    </ScreenWrapper>
  );
};

export default HabitsPage;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: theme.colors.dark.background,
  },

  /* Header Styles */
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  headerTitle: {
    color: theme.colors.dark.textPrimary,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  headerIconButton: {
    backgroundColor: theme.colors.dark.surface,
    padding: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
  },

  /* Tab Navigation */
  tabContainer: {
    position: "relative",
    overflow: "hidden",
    flexDirection: "row",
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderRadius: 20,
    padding: 6,
    marginBottom: 16,
  },
  tabPill: {
    position: "absolute",
    left: 3,
    top: 3,
    bottom: 3,
    borderRadius: 16,
    backgroundColor: theme.colors.surface,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 16,
    alignItems: "center",
    zIndex: 2,
  },
  tabText: {
    color: theme.colors.dark.textMuted,
    fontSize: 15,
    fontWeight: "600",
  },
  tabTextActive: {
    color: theme.colors.dark.textPrimary,
    fontWeight: "800",
  },

  scrollContent: {
    paddingBottom: 100,
  },

  emptyText: {
    color: theme.colors.dark.textMuted,
    textAlign: "center",
    paddingVertical: 40,
    fontStyle: "italic",
    fontSize: 15,
  },

  /* Rectangular Add Button */
  rectangularAddButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.dark.surface,
    paddingVertical: 18,
    borderRadius: 20,
    marginTop: 8,
    gap: 10,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderMedium,
    borderStyle: "dashed",
  },
  rectangularAddButtonText: {
    color: theme.colors.dark.textPrimary,
    fontSize: 16,
    fontWeight: "700",
  },

  compactAddButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: 6,
    backgroundColor: theme.colors.dark.surface,
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
  },
  compactAddButtonText: {
    color: theme.colors.dark.textSecondary,
    fontSize: 14,
    fontWeight: "700",
  },

  /* Modal Styles */
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: theme.colors.dark.overlay,
    padding: 24,
  },
  modalCard: {
    backgroundColor: theme.colors.dark.modalBg,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
    maxHeight: "88%",
  },
  modalScroll: {
    flexGrow: 0,
  },
  modalTitle: {
    color: theme.colors.dark.textPrimary,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 14,
    textAlign: "center",
  },
  modalInput: {
    backgroundColor: theme.colors.dark.surfaceElevated,
    color: theme.colors.dark.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 14,
    fontSize: 15,
    fontWeight: "600",
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: theme.colors.dark.borderMedium,
  },
  cancelButtonText: {
    color: theme.colors.dark.textPrimary,
    fontWeight: "700",
    fontSize: 14,
  },
  saveButton: {
    flex: 1,
    backgroundColor: theme.colors.accent,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
  },
  saveButtonText: {
    color: theme.colors.white,
    fontWeight: "800",
    fontSize: 14,
  },

  /* ---- Widget Create / Edit Modal extras ---- */
  pickerLabel: {
    color: theme.colors.dark.textHint,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  iconPickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 18,
  },
  iconChip: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    justifyContent: "center",
    alignItems: "center",
  },
  iconChipActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  widgetTypeRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  typeChip: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
  },
  typeChipActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  typeChipText: {
    color: theme.colors.dark.textHint,
    fontWeight: "600",
    fontSize: 14,
  },
  typeChipTextActive: {
    color: theme.colors.white,
    fontWeight: "700",
  },

  /* ---- Reminder / Time Picker ---- */
  reminderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  reminderRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  reminderLabel: {
    color: theme.colors.dark.textBright,
    fontSize: 16,
    fontWeight: "600",
  },
  timePicker: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    marginBottom: 16,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
  },
  timeColumn: {
    alignItems: "center",
    gap: 4,
  },
  timeArrow: {
    padding: 6,
  },
  timeValue: {
    color: theme.colors.dark.textPrimary,
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: 2,
    minWidth: 64,
    textAlign: "center",
  },
  timeSeparator: {
    color: theme.colors.dark.textSecondary,
    fontSize: 32,
    fontWeight: "800",
    marginBottom: 4,
  },

  /* ---- Habit Creation Modal Reminder styles ---- */
  modalReminderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  modalReminderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  modalReminderRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  modalReminderLabel: {
    color: theme.colors.dark.textBright,
    fontSize: 13,
    fontWeight: "600",
  },
  reminderSwitch: {
    transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }],
  },
  /* Time picker shown below toggle */
  modalTimeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    justifyContent: "center",
  },
  modalTimeValue: {
    color: theme.colors.dark.textPrimary,
    fontSize: 16,
    fontWeight: "800",
    minWidth: 22,
    textAlign: "center",
  },
  modalTimeSep: {
    color: theme.colors.dark.textSecondary,
    fontSize: 16,
    fontWeight: "800",
  },
  modalAmPmBtn: {
    backgroundColor: theme.colors.dark.border,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    marginLeft: 4,
  },
  modalAmPmText: {
    color: theme.colors.dark.textSecondary,
    fontSize: 11,
    fontWeight: "800",
  },
  modalFreqRow: {
    flexDirection: "column",
    gap: 6,
    marginBottom: 14,
  },
  modalFreqLabel: {
    color: theme.colors.dark.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  modalFreqChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  modalFreqChip: {
    width: 32,
    height: 28,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
  },
  modalFreqChipActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  modalFreqChipText: {
    color: theme.colors.dark.textHint,
    fontSize: 12,
    fontWeight: "700",
  },
  modalFreqChipTextActive: {
    color: theme.colors.white,
    fontWeight: "800",
  },

  /* ── Habit type selector ───────────────────────────── */
  typeRow: { flexDirection: "row", gap: 7, marginBottom: 12 },
  typeChip: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderWidth: 1.5, borderRadius: 9, paddingVertical: 7, paddingHorizontal: 8 },
  typeChipText: { fontSize: 12, fontWeight: "700" },

  /* ── Timer / counter config ────────────────────────── */
  configRow: { marginBottom: 12 },
  configLabel: { color: theme.colors.dark.textHint, fontSize: 11, fontWeight: "600", marginBottom: 7 },
  configSpinners: { flexDirection: "row", gap: 8, alignItems: "center" },
  spinner: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: theme.colors.dark.surfaceElevated, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: theme.colors.dark.border },
  spinnerVal: { color: theme.colors.dark.textBright, fontSize: 17, fontWeight: "800", minWidth: 26, textAlign: "center" },
  spinnerUnit: { color: theme.colors.dark.textHint, fontSize: 11, fontWeight: "600" },
  unitInput: { flex: 1, backgroundColor: theme.colors.dark.surfaceElevated, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 8, color: theme.colors.dark.textBright, fontSize: 12, fontWeight: "600", borderWidth: 1, borderColor: theme.colors.dark.border },

  /* Routine picker */
  routineChips: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginBottom: 8 },
  routineChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.dark.border, backgroundColor: "transparent" },
  routineChipActive: { borderColor: "#3FC1C940", backgroundColor: "#3FC1C912" },
  routineChipText: { color: theme.colors.dark.textHint, fontSize: 11, fontWeight: "600" },
  routineChipTextActive: { color: "#3FC1C9", fontWeight: "700" },
  routineChipSub: { color: theme.colors.dark.textHint, fontSize: 10, fontWeight: "500" },
});
