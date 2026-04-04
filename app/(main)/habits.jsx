import React, { useEffect, useState, useRef, useCallback } from "react";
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
import HabitCard from "../../components/Habit/HabitCard";
import { HabitEditorSheet } from "../../components/Habit/HabitEditorSheet";
import { useAppContext } from "../../contexts/AppContext";
import { GuidePopup } from "../../components/Common/GuidePopup";

import { Plus, Coins } from "lucide-react-native";
import { useRouter, useFocusEffect } from "expo-router";
import theme from "../../constants/theme";
import {
  cancelScheduledNotifications,
  defaultReminder,
  normaliseReminder,
  scheduleReminderNotifications,
} from "../../utils/notifications";
import { syncHabitToCalendar } from "../../utils/calendarSync";
import { haptics } from "../../utils/haptics";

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

export default function HabitsScreen() {
  const router = useRouter();
  const {
    habits,
    setHabits,
    focusTasks,
    setFocusTasks,
    toggleHabitDay,
    points,
  } = useAppContext();

  const reminderNotificationIdsRef = useRef({});
  const reminderSyncVersionRef = useRef({});
  const editorSheetRef = useRef(null);

  const [editorConfig, setEditorConfig] = useState({
    mode: "add",
    habit: null,
  });

  const [calendarSyncing, setCalendarSyncing] = useState(false);
  const [lastSyncLabel, setLastSyncLabel] = useState("");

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
      Alert.alert(
        "Notifications Off",
        "Enable notifications in settings to receive reminders.",
      );
      return { ...nextReminder, enabled: false, notificationIds: [] };
    }

    reminderNotificationIdsRef.current[entityKey] = result.notificationIds;
    return { ...nextReminder, notificationIds: result.notificationIds };
  };

  const deleteHabit = async (id) => {
    const habitToDelete = habits.find((habit) => habit.id === id);
    await cancelScheduledNotifications(
      habitToDelete?.reminder?.notificationIds || [],
    );
    delete reminderNotificationIdsRef.current[`habit:${id}`];
    setHabits((prev) => prev.filter((h) => h.id !== id));
  };

  const openHabitAdd = () => {
    haptics.selection();
    setEditorConfig({ mode: "add", habit: null });
    setLastSyncLabel("");
    editorSheetRef.current?.present();
  };

  const openEdit = (item) => {
    haptics.selection();
    setEditorConfig({ mode: "edit", habit: item });
    setLastSyncLabel("");
    editorSheetRef.current?.present();
  };

  const handleSaveHabit = async (data) => {
    const {
      title,
      habitType,
      iconName,
      reminder,
      linkedRoutineId,
      newRoutineFocusMin,
      newRoutineBreakMin,
      counterTarget,
      counterUnit,
    } = data;

    const time12h = to12HourReminder(reminder.hour, reminder.minute);
    const newReminder = reminder.enabled
      ? {
          enabled: true,
          hour: time12h.hour,
          minute: time12h.minute,
          ampm: time12h.ampm,
          schedule: ["Daily"],
          notificationIds: [],
        }
      : defaultReminder;

    if (editorConfig.mode === "add") {
      let resolvedRoutineId = linkedRoutineId;
      let resolvedFocusMin = 25;

      if (habitType === "timer") {
        if (linkedRoutineId) {
          const existing = focusTasks.find((t) => t.id === linkedRoutineId);
          resolvedFocusMin = existing?.focus || 25;
        } else {
          const newRoutine = {
            id: Date.now().toString(),
            name: title,
            focus: newRoutineFocusMin,
            break: newRoutineBreakMin,
          };
          setFocusTasks((prev) => [...prev, newRoutine]);
          resolvedRoutineId = newRoutine.id;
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
          iconName,
          color: theme.colors.primary,
          checkedDays: {},
          habitType,
          timerHours: 0,
          timerMinutes: resolvedFocusMin,
          linkedRoutineId: resolvedRoutineId,
          timerElapsed: {},
          counterTarget: habitType === "counter" ? counterTarget : undefined,
          counterUnit: habitType === "counter" ? counterUnit : undefined,
          counters: {},
          reminder: syncedReminder || newReminder,
          createdAt: new Date().toISOString(),
        },
      ]);
    } else {
      const currentHabit = habits.find((h) => h.id === editorConfig.habit.id);
      const syncedReminder = await syncReminderForItem({
        entityKey: `habit:${editorConfig.habit.id}`,
        title,
        body: "Time for your habit!",
        reminder: newReminder,
        previousIds: currentHabit?.reminder?.notificationIds || [],
      });

      setHabits((prev) =>
        prev.map((h) =>
          h.id === editorConfig.habit.id
            ? {
                ...h,
                title,
                habitType,
                iconName,
                linkedRoutineId: habitType === 'timer' ? linkedRoutineId : null,
                timerMinutes: habitType === 'timer' 
                  ? (focusTasks.find(t => t.id === linkedRoutineId)?.focus || h.timerMinutes)
                  : h.timerMinutes,
                counterTarget:
                  habitType === "counter" ? counterTarget : h.counterTarget,
                counterUnit:
                  habitType === "counter" ? counterUnit : h.counterUnit,
                reminder: syncedReminder || newReminder,
              }
            : h,
        ),
      );
    }
  };

  const handleSyncCalendar = async (title, hour, minute) => {
    if (!title.trim()) {
      Alert.alert("Error", "Enter a title first.");
      return;
    }
    try {
      setCalendarSyncing(true);
      const syncDate = new Date();
      syncDate.setHours(hour, minute, 0, 0);
      await syncHabitToCalendar(title, syncDate);
      setLastSyncLabel(formatDisplayTime(hour, minute));
    } catch (error) {
      Alert.alert("Sync Failed", "Could not create calendar event.");
    } finally {
      setCalendarSyncing(false);
    }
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

  return (
    <View style={styles.container}>
      <ScreenWrapper>
        <GuidePopup 
          guideKey="habits_intro"
          title="Habit Tracking"
          description="Build long-term consistency. Tap to check off simple habits, or start focus sessions for time-based goals."
          bottom={100}
        />
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerGreeting}>HABITS</Text>
            <View style={styles.headerCountBox}>
              <Text style={styles.headerCountText}>{habits.length} ACTIVE</Text>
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
              onPress={openHabitAdd}
              style={styles.headerButton}
              activeOpacity={0.8}
            >
              <Plus
                size={24}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.headerDivider} />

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
                    onEdit={openEdit}
                    onToggleDay={(
                      habitId,
                      weekKey,
                      newDays,
                      dayIndex,
                      isChecked,
                    ) => {
                      toggleHabitDay(habitId, weekKey, dayIndex, isChecked);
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

      <HabitEditorSheet
        ref={editorSheetRef}
        mode={editorConfig.mode}
        habit={editorConfig.habit}
        onSave={handleSaveHabit}
        onSyncCalendar={handleSyncCalendar}
        focusTasks={focusTasks}
        calendarSyncing={calendarSyncing}
        lastSyncLabel={lastSyncLabel}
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
    paddingBottom: 100,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 20,
    paddingBottom: 16,
    paddingTop: Platform.OS === "android" ? 12 : 0,
    backgroundColor: theme.colors.background,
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
  sectionBlock: {
    padding: 16,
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
  footerSpacer: {
    height: 40,
  },
});
