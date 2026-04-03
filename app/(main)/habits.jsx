import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Alert,
  Platform,
  UIManager,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Switch,
  TouchableOpacity,
  ScrollView,
} from "react-native";

import Animated, { FadeInDown } from "react-native-reanimated";
import DateTimePicker from "@react-native-community/datetimepicker";

import ScreenWrapper from "../../components/Common/ScreenWrapper";
import HabitCard from "../../components/Habit/HabitCard";
import { useAppContext } from "../../contexts/AppContext";

import {
  Flower2,
  Plus,
  Bell,
  ChevronUp,
  ChevronDown,
  Timer,
  Hash,
  Check,
  Activity,
  Heart,
  Star,
  Target,
  Zap,
  Coffee,
  Dumbbell,
  BookOpen,
  Music,
  Camera,
} from "lucide-react-native";

const HABIT_ICONS = [
  { name: "flower", Icon: Flower2 },
  { name: "activity", Icon: Activity },
  { name: "heart", Icon: Heart },
  { name: "star", Icon: Star },
  { name: "target", Icon: Target },
  { name: "zap", Icon: Zap },
  { name: "coffee", Icon: Coffee },
  { name: "dumbbell", Icon: Dumbbell },
  { name: "book", Icon: BookOpen },
  { name: "music", Icon: Music },
  { name: "camera", Icon: Camera },
];
import { useRouter, useFocusEffect } from "expo-router";
import theme from "../../constants/theme";
import {
  cancelScheduledNotifications,
  defaultReminder,
  normaliseReminder,
  scheduleReminderNotifications,
} from "../../utils/notifications";
import { syncHabitToCalendar } from "../../utils/calendarSync";

const REMINDER_WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const formatDisplayTime = (hour, minute) => {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};

const buildScheduleFromTimesPerWeek = (count) => {
  const safeCount = Math.max(1, Math.min(7, count || 7));
  return safeCount === 7 ? ["Daily"] : REMINDER_WEEKDAYS.slice(0, safeCount);
};

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function HabitsScreen() {
  const router = useRouter();
  const { habits, setHabits, focusTasks, setFocusTasks } = useAppContext();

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
    habits.forEach((habit) => {
      const ids = habit.reminder?.notificationIds || [];
      if (ids.length > 0) nextIds[`habit:${habit.id}`] = ids;
    });
    reminderNotificationIdsRef.current = nextIds;
  }, [habits]);

  const showNotificationPermissionAlert = () => {
    Alert.alert(
      "Notifications are off",
      "Enable notification permission in system settings to receive reminders.",
    );
  };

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

  // Habit type state
  const [habitType, setHabitType] = useState("check");
  const [timerHours, setTimerHours] = useState(0);
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [counterTarget, setCounterTarget] = useState(8);
  const [counterUnit, setCounterUnit] = useState("glasses");

  const [selectedRoutineId, setSelectedRoutineId] = useState(null);
  const [newRoutineFocusMin, setNewRoutineFocusMin] = useState(25);
  const [newRoutineBreakMin, setNewRoutineBreakMin] = useState(5);

  const [selectedIconName, setSelectedIconName] = useState("flower");

  // Reminder/Calendar state
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(9);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [calendarSyncing, setCalendarSyncing] = useState(false);
  const [lastCalendarSyncLabel, setLastCalendarSyncLabel] = useState("");

  const [modalConfig, setModalConfig] = useState({
    visible: false,
    mode: "add",
    type: "habit",
    id: null,
  });
  const [itemTitle, setItemTitle] = useState("");

  const to12HourReminder = (hour24, minute) => ({
    hour: hour24 % 12 === 0 ? 12 : hour24 % 12,
    minute,
    ampm: hour24 >= 12 ? "PM" : "AM",
  });

  const from12HourTo24 = (hour12, ampm) => {
    let h = hour12 === 12 ? 0 : hour12;
    if (ampm === "PM") h += 12;
    return h;
  };

  const deleteHabit = async (id) => {
    const habitToDelete = habits.find((habit) => habit.id === id);
    await cancelScheduledNotifications(
      habitToDelete?.reminder?.notificationIds || [],
    );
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
    setSelectedIconName("flower");
    setReminderEnabled(false);
    setReminderHour(9);
    setReminderMinute(0);
    setModalConfig({ visible: true, mode: "add", type: "habits", id: null });
  };

  const openEditModal = (item) => {
    setItemTitle(item.title);
    setHabitType(item.habitType || "check");
    setSelectedRoutineId(item.linkedRoutineId || null);
    setCounterTarget(item.counterTarget || 8);
    setCounterUnit(item.counterUnit || "glasses");
    setSelectedIconName(item.iconName || "flower");

    if (item.reminder?.enabled) {
      setReminderEnabled(true);
      setReminderHour(from12HourTo24(item.reminder.hour, item.reminder.ampm));
      setReminderMinute(item.reminder.minute);
    } else {
      setReminderEnabled(false);
      setReminderHour(9);
      setReminderMinute(0);
    }

    setModalConfig({
      visible: true,
      mode: "edit",
      type: "habits",
      id: item.id,
    });
  };

  const handleCountUpdate = (habitId, weekKey, dayIndex, count) => {
    setHabits((prev) =>
      prev.map((h) =>
        h.id !== habitId
          ? h
          : {
              ...h,
              counters: {
                ...h.counters,
                [weekKey]: {
                  ...(h.counters?.[weekKey] || {}),
                  [dayIndex]: count,
                },
              },
            },
      ),
    );
  };

  const handleSaveHabit = async () => {
    const title = itemTitle.trim();
    if (!title) return;

    const time12h = to12HourReminder(reminderHour, reminderMinute);
    const newReminder = reminderEnabled
      ? {
          enabled: true,
          hour: time12h.hour,
          minute: time12h.minute,
          ampm: time12h.ampm,
          schedule: ["Daily"],
          notificationIds: [],
        }
      : defaultReminder;

    if (modalConfig.mode === "add") {
      let linkedRoutineId = undefined;
      let linkedRoutineName = undefined;
      let resolvedFocusMin = timerMinutes;

      if (habitType === "timer") {
        if (selectedRoutineId) {
          const existingRoutine = focusTasks.find(
            (t) => t.id === selectedRoutineId,
          );
          if (existingRoutine) {
            linkedRoutineId = existingRoutine.id;
            linkedRoutineName = existingRoutine.name;
            resolvedFocusMin = existingRoutine.focus;
          }
        } else {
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

      const syncedReminder = await syncReminderForItem({
        entityKey: `habit:${habitId}`,
        title,
        body: "Time for your habit!",
        reminder: newReminder,
      });

      setHabits((prev) => [
        ...prev,
        {
          id: habitId,
          title,
          subtitle: "Everyday",
          iconName: selectedIconName,
          color: theme.colors.primary,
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
          reminder: syncedReminder || newReminder,
        },
      ]);
    } else {
      const currentHabit = habits.find((h) => h.id === modalConfig.id);
      const syncedReminder = await syncReminderForItem({
        entityKey: `habit:${modalConfig.id}`,
        title,
        body: "Time for your habit!",
        reminder: newReminder,
        previousIds: currentHabit?.reminder?.notificationIds || [],
      });

      setHabits((prev) =>
        prev.map((h) =>
          h.id === modalConfig.id
            ? {
                ...h,
                title,
                habitType,
                iconName: selectedIconName,
                reminder: syncedReminder || newReminder,
              }
            : h,
        ),
      );
    }
    setItemTitle("");
    setModalConfig((prev) => ({ ...prev, visible: false }));
  };

  const handleSyncHabitCalendar = async () => {
    const title = itemTitle.trim();
    if (!title) {
      Alert.alert("Error", "Please enter a title before syncing to calendar.");
      return;
    }

    try {
      setCalendarSyncing(true);
      const syncDate = new Date();
      syncDate.setHours(reminderHour, reminderMinute, 0, 0);
      await syncHabitToCalendar(title, syncDate);
      setLastCalendarSyncLabel(formatDisplayTime(reminderHour, reminderMinute));
    } catch (error) {
      Alert.alert(
        "Calendar sync failed",
        "We could not create the calendar event. Please try again.",
      );
    } finally {
      setCalendarSyncing(false);
    }
  };

  const moveHabitUp = (index) => {
    if (index === 0) return;
    setHabits((prev) => {
      const copy = [...prev];
      [copy[index - 1], copy[index]] = [copy[index], copy[index - 1]];
      return copy;
    });
  };

  const moveHabitDown = (index) => {
    if (index === habits.length - 1) return;
    setHabits((prev) => {
      const copy = [...prev];
      [copy[index + 1], copy[index]] = [copy[index], copy[index + 1]];
      return copy;
    });
  };

  const selectedReminderTimeLabel = formatDisplayTime(
    reminderHour,
    reminderMinute,
  );

  return (
    <View style={styles.container}>
      <ScreenWrapper>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerGreeting}>HABITS</Text>
            <View style={styles.headerCountBox}>
              <Text style={styles.headerCountText}>{habits.length} ACTIVE</Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={openHabitAddModal}
            style={styles.headerButton}
            activeOpacity={0.8}
          >
            <Plus size={32} color={theme.colors.textPrimary} strokeWidth={3} />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.sectionBlock}>
            {habits.length === 0 ? (
              <Animated.View
                entering={FadeInDown.duration(400)}
                style={styles.emptyTape}
              >
                <Text style={styles.emptyTapeTitle}>NO HABITS DEPLOYED</Text>
                <Text style={styles.emptyTapeSub}>
                  TAP THE + BUTTON TO ADD YOUR FIRST HABIT.
                </Text>
              </Animated.View>
            ) : (
              habits.map((habit, index) => (
                <View key={habit.id} style={{ paddingBottom: 12 }}>
                  <HabitCard
                    habit={habit}
                    onDelete={deleteHabit}
                    onEdit={(item) => openEditModal(item)}
                    onToggleDay={(habitId, weekKey, newDays) => {
                      setHabits((prev) =>
                        prev.map((h) =>
                          h.id === habitId
                            ? {
                                ...h,
                                checkedDays: {
                                  ...h.checkedDays,
                                  [weekKey]: newDays,
                                },
                              }
                            : h,
                        ),
                      );
                    }}
                    onCountUpdate={handleCountUpdate}
                    onSwipeableWillOpen={handleSwipeableWillOpen}
                    onMoveUp={() => moveHabitUp(index)}
                    onMoveDown={() => moveHabitDown(index)}
                    canMoveUp={index > 0}
                    canMoveDown={index < habits.length - 1}
                  />
                </View>
              ))
            )}
          </View>

          <View style={styles.footerSpacer} />
        </ScrollView>
      </ScreenWrapper>
      {/* Habit Add / Edit Modal */}
      <Modal transparent visible={modalConfig.visible} animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modalConfig.mode === "add" ? "CREATE HABIT" : "EDIT HABIT"}
            </Text>
            <ScrollView
              style={styles.modalScroll}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 16 }}
            >
              <TextInput
                style={styles.modalInput}
                placeholder="E.G. DRINK WATER"
                placeholderTextColor={theme.colors.textSecondary}
                value={itemTitle}
                onChangeText={setItemTitle}
                autoFocus
              />

              {/* ── Icon Selector ───────────────────────────────────── */}
              <View style={styles.configRow}>
                <Text style={styles.configLabel}>ICON</Text>
                <View style={styles.iconPickerRow}>
                  {HABIT_ICONS.map(({ name, Icon: PickIcon }) => {
                    const active = selectedIconName === name;
                    return (
                      <TouchableOpacity
                        key={name}
                        onPress={() => setSelectedIconName(name)}
                        style={[
                          styles.iconChip,
                          active && styles.iconChipActive,
                        ]}
                        activeOpacity={0.7}
                      >
                        <PickIcon
                          size={16}
                          color={
                            active
                              ? theme.colors.surface
                              : theme.colors.textPrimary
                          }
                          strokeWidth={2.5}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* ── Habit Type Selector ───────────────────────────────────── */}
              <View style={styles.typeRow}>
                {[
                  {
                    key: "check",
                    Icon: Check,
                    label: "CHECK",
                    color: theme.colors.accent,
                  },
                  {
                    key: "timer",
                    Icon: Timer,
                    label: "TIMER",
                    color: theme.colors.primary,
                  },
                  {
                    key: "counter",
                    Icon: Hash,
                    label: "COUNT",
                    color: "#9B59B6",
                  },
                ].map(({ key, Icon: TIcon, label, color }) => {
                  const active = habitType === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setHabitType(active ? "check" : key)}
                      style={[
                        styles.typeChip,
                        active
                          ? {
                              backgroundColor: color,
                              borderColor: theme.colors.textPrimary,
                            }
                          : {},
                      ]}
                    >
                      <TIcon
                        size={14}
                        color={
                          active
                            ? theme.colors.surface
                            : theme.colors.textSecondary
                        }
                        strokeWidth={3}
                      />
                      <Text
                        style={[
                          styles.typeChipText,
                          active ? { color: theme.colors.surface } : {},
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* ── Timer routine picker ────────────────────────────────────── */}
              {habitType === "timer" && (
                <View style={styles.configRow}>
                  <Text style={styles.configLabel}>FOCUS ROUTINE</Text>

                  <View style={styles.routineChips}>
                    {focusTasks.map((routine) => {
                      const active = selectedRoutineId === routine.id;
                      return (
                        <Pressable
                          key={routine.id}
                          style={[
                            styles.routineChip,
                            active && styles.routineChipActive,
                          ]}
                          onPress={() => setSelectedRoutineId(routine.id)}
                        >
                          <Timer
                            size={12}
                            color={
                              active
                                ? theme.colors.textPrimary
                                : theme.colors.textSecondary
                            }
                            strokeWidth={3}
                          />
                          <Text
                            style={[
                              styles.routineChipText,
                              active && styles.routineChipTextActive,
                            ]}
                          >
                            {routine.name.toUpperCase()}
                          </Text>
                        </Pressable>
                      );
                    })}

                    <Pressable
                      style={[
                        styles.routineChip,
                        selectedRoutineId === null && styles.routineChipActive,
                      ]}
                      onPress={() => setSelectedRoutineId(null)}
                    >
                      <Plus
                        size={12}
                        color={
                          selectedRoutineId === null
                            ? theme.colors.textPrimary
                            : theme.colors.textSecondary
                        }
                        strokeWidth={3}
                      />
                      <Text
                        style={[
                          styles.routineChipText,
                          selectedRoutineId === null &&
                            styles.routineChipTextActive,
                        ]}
                      >
                        NEW
                      </Text>
                    </Pressable>
                  </View>

                  {selectedRoutineId === null && (
                    <View style={styles.configSpinners}>
                      <View style={styles.spinnerBlock}>
                        <Text style={styles.spinnerUnit}>FOCUS</Text>
                        <View style={styles.spinner}>
                          <Pressable
                            onPress={() =>
                              setNewRoutineFocusMin((m) => Math.max(5, m - 5))
                            }
                          >
                            <ChevronDown
                              color={theme.colors.textPrimary}
                              size={20}
                              strokeWidth={3}
                            />
                          </Pressable>
                          <Text style={styles.spinnerVal}>
                            {String(newRoutineFocusMin).padStart(2, "0")}
                          </Text>
                          <Pressable
                            onPress={() =>
                              setNewRoutineFocusMin((m) => Math.min(120, m + 5))
                            }
                          >
                            <ChevronUp
                              color={theme.colors.textPrimary}
                              size={20}
                              strokeWidth={3}
                            />
                          </Pressable>
                        </View>
                      </View>

                      <View style={styles.spinnerBlock}>
                        <Text style={styles.spinnerUnit}>BREAK</Text>
                        <View style={styles.spinner}>
                          <Pressable
                            onPress={() =>
                              setNewRoutineBreakMin((m) => Math.max(1, m - 1))
                            }
                          >
                            <ChevronDown
                              color={theme.colors.textPrimary}
                              size={20}
                              strokeWidth={3}
                            />
                          </Pressable>
                          <Text style={styles.spinnerVal}>
                            {String(newRoutineBreakMin).padStart(2, "0")}
                          </Text>
                          <Pressable
                            onPress={() =>
                              setNewRoutineBreakMin((m) => Math.min(30, m + 1))
                            }
                          >
                            <ChevronUp
                              color={theme.colors.textPrimary}
                              size={20}
                              strokeWidth={3}
                            />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  )}
                </View>
              )}

              {/* ── Counter config ───────────────────────────────────────────── */}
              {habitType === "counter" && (
                <View style={styles.configRow}>
                  <Text style={styles.configLabel}>TARGET COUNT</Text>
                  <View style={styles.configSpinners}>
                    <View style={styles.spinnerRowBlock}>
                      <Pressable
                        onPress={() =>
                          setCounterTarget((t) => Math.max(1, t - 1))
                        }
                      >
                        <ChevronDown
                          color={theme.colors.textPrimary}
                          size={20}
                          strokeWidth={3}
                        />
                      </Pressable>
                      <Text style={styles.spinnerVal}>{counterTarget}</Text>
                      <Pressable
                        onPress={() =>
                          setCounterTarget((t) => Math.min(999, t + 1))
                        }
                      >
                        <ChevronUp
                          color={theme.colors.textPrimary}
                          size={20}
                          strokeWidth={3}
                        />
                      </Pressable>
                    </View>
                    <TextInput
                      style={styles.unitInput}
                      value={counterUnit}
                      onChangeText={setCounterUnit}
                      placeholder="UNIT (E.G. GLASSES)"
                      placeholderTextColor={theme.colors.textSecondary}
                    />
                  </View>
                </View>
              )}

              {/* ── Tactical Scheduling System ────────────────────────────── */}
              <View style={styles.schedulerContainer}>
                <View style={styles.sharedTimeModule}>
                  <View style={styles.moduleHeader}>
                    <Timer
                      color={theme.colors.textPrimary}
                      size={16}
                      strokeWidth={3}
                    />
                    <Text style={styles.moduleTitle}>SCHEDULE</Text>
                  </View>
                  <Text style={styles.timePreviewLabel}>SELECTED TIME</Text>
                  <Text style={styles.timePreviewValue}>
                    {selectedReminderTimeLabel}
                  </Text>

                  <View style={styles.timePickerWrapper}>
                    <DateTimePicker
                      value={(() => {
                        const d = new Date();
                        d.setHours(reminderHour, reminderMinute, 0, 0);
                        return d;
                      })()}
                      mode="time"
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      onChange={(event, selectedDate) => {
                        if (selectedDate) {
                          setReminderHour(selectedDate.getHours());
                          setReminderMinute(selectedDate.getMinutes());
                        }
                      }}
                      style={styles.schedulerTimePicker}
                      textColor={theme.colors.textPrimary}
                    />
                  </View>
                </View>

                <View style={styles.featureModulesRow}>
                  {/* Reminder Module */}
                  <Pressable
                    onPress={() => setReminderEnabled(!reminderEnabled)}
                    style={[
                      styles.featureModule,
                      reminderEnabled && {
                        backgroundColor: theme.colors.primary,
                        borderColor: theme.colors.textPrimary,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.moduleStatusBadge,
                        reminderEnabled && {
                          backgroundColor: theme.colors.surface,
                          borderColor: theme.colors.textPrimary,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          reminderEnabled && {
                            color: theme.colors.textPrimary,
                          },
                        ]}
                      >
                        {reminderEnabled ? "ARMED" : "OFF"}
                      </Text>
                    </View>
                    <Bell
                      color={
                        reminderEnabled
                          ? theme.colors.surface
                          : theme.colors.textPrimary
                      }
                      size={20}
                      strokeWidth={3}
                    />
                    <Text
                      style={[
                        styles.moduleLabel,
                        reminderEnabled && { color: theme.colors.surface },
                      ]}
                    >
                      NOTIFY ME
                    </Text>
                  </Pressable>

                  {/* Calendar Module */}
                  <Pressable
                    onPress={handleSyncHabitCalendar}
                    style={styles.featureModule}
                  >
                    <View
                      style={[
                        styles.moduleStatusBadge,
                        { backgroundColor: theme.colors.accent },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          { color: theme.colors.textPrimary },
                        ]}
                      >
                        SYNC
                      </Text>
                    </View>
                    <Check
                      color={theme.colors.textPrimary}
                      size={20}
                      strokeWidth={3}
                    />
                    <Text style={styles.moduleLabel}>CALENDAR</Text>
                  </Pressable>
                </View>

                <Pressable
                  onPress={handleSyncHabitCalendar}
                  disabled={calendarSyncing}
                  style={[
                    styles.calendarSyncButton,
                    calendarSyncing && styles.calendarSyncButtonDisabled,
                  ]}
                >
                  <View style={styles.calendarSyncHeader}>
                    <Text style={styles.calendarSyncTitle}>
                      SYNC TO CALENDAR
                    </Text>
                    <View style={styles.calendarSyncPill}>
                      <Text style={styles.calendarSyncPillText}>
                        {calendarSyncing
                          ? "SYNCING"
                          : lastCalendarSyncLabel
                            ? "DONE"
                            : "READY"}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.calendarSyncHint}>
                    {lastCalendarSyncLabel
                      ? `Last synced at ${lastCalendarSyncLabel}.`
                      : `Create a calendar event at ${selectedReminderTimeLabel}.`}
                  </Text>
                </Pressable>

                <Text style={styles.schedulerHint}>
                  {reminderEnabled
                    ? `Daily reminder armed for ${selectedReminderTimeLabel}.`
                    : "Reminder is off. Time will still be used for calendar sync."}
                </Text>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() =>
                  setModalConfig((prev) => ({ ...prev, visible: false }))
                }
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveHabit}
                style={styles.saveButton}
              >
                <Text style={styles.saveButtonText}>
                  {modalConfig.mode === "add" ? "DEPLOY" : "SAVE"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingBottom: 100,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 3,
    borderColor: theme.colors.textPrimary,
    backgroundColor: theme.colors.background,
    marginBottom: 12,
  },
  headerLeft: {
    flex: 1,
    justifyContent: "center",
  },
  headerGreeting: {
    fontSize: 32,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: -1,
    lineHeight: 34,
  },
  headerCountBox: {
    backgroundColor: theme.colors.textPrimary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: "flex-start",
    marginTop: 4,
    transform: [{ rotate: "-1.5deg" }],
  },
  headerCountText: {
    color: theme.colors.surface,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.colors.accent,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },

  sectionBlock: {
    paddingHorizontal: 16,
  },

  emptyTape: {
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderStyle: "dashed",
    borderRadius: 14,
    padding: 20,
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

  habitsStack: {
    gap: 12,
  },

  footerSpacer: {
    height: 40,
  },

  /* Modal Styles - Brutalist */
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    padding: 16,
  },
  modalCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
    maxHeight: "88%",
  },
  modalScroll: {
    flexShrink: 1,
  },
  modalTitle: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: "900",
    marginBottom: 16,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  modalInput: {
    backgroundColor: theme.colors.surfaceMuted,
    color: theme.colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
    marginBottom: 16,
    fontSize: 14,
    fontWeight: "900",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },

  iconPickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
  },
  iconChip: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 3,
    justifyContent: "center",
    alignItems: "center",
  },
  iconChipActive: {
    backgroundColor: theme.colors.textPrimary,
  },

  typeRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  typeChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 2,
    borderColor: theme.colors.surfaceMuted,
    borderRadius: 10,
    paddingVertical: 10,
    borderBottomWidth: 3,
  },
  typeChipText: {
    fontSize: 11,
    fontWeight: "900",
    color: theme.colors.textSecondary,
  },

  configRow: {
    marginBottom: 16,
    backgroundColor: theme.colors.surfaceMuted,
    padding: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  configLabel: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    fontWeight: "900",
    marginBottom: 8,
    letterSpacing: 0.5,
  },

  routineChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
  },
  routineChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    backgroundColor: theme.colors.surface,
  },
  routineChipActive: { backgroundColor: theme.colors.textPrimary },
  routineChipText: {
    color: theme.colors.textPrimary,
    fontSize: 10,
    fontWeight: "900",
  },
  routineChipTextActive: { color: theme.colors.surface },

  configSpinners: { flexDirection: "row", gap: 10, alignItems: "center" },
  spinnerBlock: {
    flex: 1,
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    padding: 8,
  },
  spinnerRowBlock: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 10,
  },
  spinner: { alignItems: "center", gap: 4 },
  spinnerVal: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "900",
  },
  spinnerUnit: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "900",
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  unitInput: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "900",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },

  /* ── Tactical Scheduler Styles ── */
  schedulerContainer: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
    borderBottomWidth: 6,
  },
  sharedTimeModule: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 12,
    padding: 10,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    marginBottom: 12,
  },
  moduleHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  moduleTitle: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
  },
  timePreviewLabel: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  timePreviewValue: {
    color: theme.colors.textPrimary,
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 6,
  },
  timePickerWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  schedulerTimePicker: {
    width: "100%",
    height: Platform.OS === "ios" ? 88 : 46,
  },
  featureModulesRow: {
    flexDirection: "row",
    gap: 10,
  },
  featureModule: {
    flex: 1,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 4,
  },
  moduleStatusBadge: {
    position: "absolute",
    top: -8,
    right: -4,
    backgroundColor: theme.colors.textPrimary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
  },
  statusText: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.surface,
  },
  moduleLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginTop: 6,
    letterSpacing: 0.5,
  },
  calendarSyncButton: {
    marginTop: 10,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  calendarSyncButtonDisabled: {
    opacity: 0.75,
  },
  calendarSyncHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  calendarSyncTitle: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  calendarSyncPill: {
    backgroundColor: theme.colors.accent,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  calendarSyncPillText: {
    color: theme.colors.textPrimary,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  calendarSyncHint: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 16,
  },
  schedulerHint: {
    fontSize: 10,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    textAlign: "center",
    marginTop: 12,
    lineHeight: 15,
  },

  modalReminderSection: {
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  modalReminderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalReminderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modalReminderLabel: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  reminderDetails: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  modalTimeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingBottom: 4,
  },
  timeCol: { alignItems: "center", gap: 4 },
  modalTimeValue: {
    color: theme.colors.textPrimary,
    fontSize: 24,
    fontWeight: "900",
  },
  modalTimeSep: {
    color: theme.colors.textPrimary,
    fontSize: 24,
    fontWeight: "900",
    marginBottom: 4,
  },
  modalAmPmBtn: {
    backgroundColor: theme.colors.textPrimary,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginLeft: 8,
    transform: [{ rotate: "2deg" }],
  },
  modalAmPmText: {
    color: theme.colors.surface,
    fontSize: 11,
    fontWeight: "900",
  },
  modalFreqRow: {
    marginTop: 6,
  },
  modalFreqChips: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
  },
  modalFreqChip: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 3,
  },
  modalFreqChipActive: {
    backgroundColor: theme.colors.textPrimary,
  },
  modalFreqChipText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "900",
  },
  modalFreqChipTextActive: {
    color: theme.colors.surface,
  },

  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceMuted,
    alignItems: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  cancelButtonText: {
    color: theme.colors.textPrimary,
    fontWeight: "900",
    fontSize: 11,
  },
  syncButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: theme.colors.accent,
    alignItems: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  syncButtonText: {
    color: theme.colors.surface,
    fontWeight: "900",
    fontSize: 11,
  },
  saveButton: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  saveButtonText: {
    color: theme.colors.textPrimary,
    fontWeight: "900",
    fontSize: 11,
  },
});
