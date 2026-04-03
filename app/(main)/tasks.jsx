import React, { useState, useRef, useEffect, useCallback } from "react";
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
import {
  WidgetCard,
  TaskOptionsModal,
  WIDGET_ICONS,
} from "../../components/WidgetComponents";
import { useAppContext } from "../../contexts/AppContext";

import {
  Plus,
  Bell,
  ChevronUp,
  ChevronDown,
  Timer,
  Check,
} from "lucide-react-native";
import { useRouter, useFocusEffect } from "expo-router";
import theme from "../../constants/theme";
import {
  cancelScheduledNotifications,
  defaultReminder,
  normaliseReminder,
  scheduleReminderNotifications,
} from "../../utils/notifications";
import { syncTaskToCalendar } from "../../utils/calendarSync";

const to12HourReminder = (hour24, minute) => ({
  hour: hour24 % 12 === 0 ? 12 : hour24 % 12,
  minute,
  ampm: hour24 >= 12 ? "PM" : "AM",
});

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

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function TasksScreen() {
  const router = useRouter();
  const { widgets, setWidgets } = useAppContext();

  const [selectedTask, setSelectedTask] = useState(null);
  const [activeWidgetId, setActiveWidgetId] = useState(null);
  const taskSheetRef = useRef(null);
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

  // Modal: add task to list widget
  const [isAddTaskModalOpen, setIsAddTaskModalOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");

  // Modal: create new widget
  const [isCreateWidgetModalOpen, setIsCreateWidgetModalOpen] = useState(false);
  const [newWidgetTitle, setNewWidgetTitle] = useState("");
  const [newWidgetIconName, setNewWidgetIconName] = useState("list");
  const [newWidgetType, setNewWidgetType] = useState("list");

  // Modal: edit existing widget
  const [editWidgetConfig, setEditWidgetConfig] = useState(null);

  // Reminder state
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(9);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [taskDate, setTaskDate] = useState(new Date());
  const [taskCalendarSyncing, setTaskCalendarSyncing] = useState(false);
  const [lastTaskCalendarSyncLabel, setLastTaskCalendarSyncLabel] =
    useState("");

  const handleSyncTaskCalendar = async () => {
    const title = newTaskTitle.trim();
    if (!title) {
      Alert.alert("Error", "Please enter a title before syncing to calendar.");
      return;
    }

    try {
      setTaskCalendarSyncing(true);
      const syncDate = new Date(taskDate);
      syncDate.setHours(reminderHour);
      syncDate.setMinutes(reminderMinute);
      syncDate.setSeconds(0);
      await syncTaskToCalendar(title, syncDate);
      setLastTaskCalendarSyncLabel(
        `${formatDisplayDate(taskDate)} • ${formatDisplayTime(
          reminderHour,
          reminderMinute,
        )}`,
      );
    } catch (error) {
      Alert.alert(
        "Calendar sync failed",
        "We could not create the calendar event. Please try again.",
      );
    } finally {
      setTaskCalendarSyncing(false);
    }
  };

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
    setTimeout(() => taskSheetRef.current?.present(), 80);
  };

  const handleDeleteWidgetTask = async (taskId) => {
    const currentTask = widgets
      .flatMap((widget) => widget.items || [])
      .find((task) => task.id === taskId);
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
    setSelectedTask(null);
  };

  const handleSaveTask = async (updatedTask) => {
    const title = updatedTask.title.trim();
    if (!title) return;

    const currentTask = widgets
      .flatMap((widget) => widget.items || [])
      .find((task) => task.id === updatedTask.id);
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
              : t,
          ),
        };
      }),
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
    setTaskDate(new Date());
    setLastTaskCalendarSyncLabel("");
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

  const handleDeleteWidget = async (widgetId) => {
    const widgetToDelete = widgets.find((widget) => widget.id === widgetId);
    const ids =
      widgetToDelete?.items?.flatMap(
        (task) => task.reminder?.notificationIds || [],
      ) || [];
    await cancelScheduledNotifications(ids);
    widgetToDelete?.items?.forEach((task) => {
      delete reminderNotificationIdsRef.current[`task:${task.id}`];
    });
    setWidgets((prev) => prev.filter((w) => w.id !== widgetId));
  };

  const handleOpenEditWidget = (widget) => {
    setEditWidgetConfig({ ...widget });
  };

  const handleSaveEditWidget = () => {
    if (!editWidgetConfig) return;
    setWidgets((prev) =>
      prev.map((w) =>
        w.id === editWidgetConfig.id
          ? {
              ...w,
              title: editWidgetConfig.title,
              iconName: editWidgetConfig.iconName,
            }
          : w,
      ),
    );
    setEditWidgetConfig(null);
  };

  const moveWidgetUp = (index) => {
    if (index === 0) return;
    setWidgets((prev) => {
      const copy = [...prev];
      [copy[index - 1], copy[index]] = [copy[index], copy[index - 1]];
      return copy;
    });
  };

  const moveWidgetDown = (index) => {
    if (index === widgets.length - 1) return;
    setWidgets((prev) => {
      const copy = [...prev];
      [copy[index + 1], copy[index]] = [copy[index], copy[index + 1]];
      return copy;
    });
  };

  const selectedTaskDateLabel = formatDisplayDate(taskDate);
  const selectedTaskTimeLabel = formatDisplayTime(reminderHour, reminderMinute);

  return (
    <View style={styles.container}>
      <ScreenWrapper>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerGreeting}>TASKS</Text>
            <View style={styles.headerCountBox}>
              <Text style={styles.headerCountText}>
                {widgets.length} WIDGETS
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => setIsCreateWidgetModalOpen(true)}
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
                    onAddTask={openAddTaskModal}
                    onUpdateNote={handleUpdateNote}
                    onDeleteWidget={handleDeleteWidget}
                    onEditWidget={handleOpenEditWidget}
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
      <Modal transparent visible={isAddTaskModalOpen} animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>NEW TASK</Text>
            <ScrollView
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 16 }}
            >
              <TextInput
                style={styles.modalInput}
                placeholder="WHAT NEEDS DOING?"
                placeholderTextColor={theme.colors.textSecondary}
                value={newTaskTitle}
                onChangeText={setNewTaskTitle}
                autoFocus
              />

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
                  <Text style={styles.dateTimePreview}>
                    {selectedTaskDateLabel} • {selectedTaskTimeLabel}
                  </Text>

                  <View style={styles.dateTimePickerColumn}>
                    <DateTimePicker
                      value={taskDate}
                      mode="date"
                      display={Platform.OS === "ios" ? "compact" : "default"}
                      onChange={(event, selectedDate) => {
                        if (selectedDate) setTaskDate(selectedDate);
                      }}
                      style={styles.schedulerDatePicker}
                      textColor={theme.colors.textPrimary}
                    />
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
                    onPress={handleSyncTaskCalendar}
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
                  onPress={handleSyncTaskCalendar}
                  disabled={taskCalendarSyncing}
                  style={[
                    styles.calendarSyncButton,
                    taskCalendarSyncing && styles.calendarSyncButtonDisabled,
                  ]}
                >
                  <View style={styles.calendarSyncHeader}>
                    <Text style={styles.calendarSyncTitle}>
                      SYNC TO CALENDAR
                    </Text>
                    <View style={styles.calendarSyncPill}>
                      <Text style={styles.calendarSyncPillText}>
                        {taskCalendarSyncing
                          ? "SYNCING"
                          : lastTaskCalendarSyncLabel
                            ? "DONE"
                            : "READY"}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.calendarSyncHint}>
                    {lastTaskCalendarSyncLabel
                      ? `Last synced: ${lastTaskCalendarSyncLabel}`
                      : `Create event for ${selectedTaskDateLabel} at ${selectedTaskTimeLabel}.`}
                  </Text>
                </Pressable>

                <Text style={styles.schedulerHint}>
                  {reminderEnabled
                    ? `Daily reminder armed for ${selectedTaskTimeLabel}.`
                    : "Reminder is off. Date and time are still available for calendar sync."}
                </Text>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => {
                  setIsAddTaskModalOpen(false);
                  setReminderEnabled(false);
                }}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveNewTask}
                style={styles.saveButton}
              >
                <Text style={styles.saveButtonText}>ADD</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal transparent visible={isCreateWidgetModalOpen} animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>NEW WIDGET</Text>

            <ScrollView
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 16 }}
            >
              <TextInput
                style={styles.modalInput}
                placeholder="WIDGET TITLE"
                placeholderTextColor={theme.colors.textSecondary}
                value={newWidgetTitle}
                onChangeText={setNewWidgetTitle}
                autoFocus
              />

              <Text style={styles.configLabel}>ICON</Text>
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
                        size={20}
                        color={
                          active
                            ? theme.colors.surface
                            : theme.colors.textPrimary
                        }
                        strokeWidth={3}
                      />
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.configLabel}>TYPE</Text>
              <View style={styles.typeRow}>
                <Pressable
                  style={[
                    styles.typeChip,
                    newWidgetType === "list" && {
                      backgroundColor: theme.colors.textPrimary,
                      borderColor: theme.colors.textPrimary,
                    },
                  ]}
                  onPress={() => setNewWidgetType("list")}
                >
                  <Text
                    style={[
                      styles.typeChipText,
                      newWidgetType === "list" && {
                        color: theme.colors.surface,
                      },
                    ]}
                  >
                    LIST
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.typeChip,
                    newWidgetType === "note" && {
                      backgroundColor: theme.colors.textPrimary,
                      borderColor: theme.colors.textPrimary,
                    },
                  ]}
                  onPress={() => setNewWidgetType("note")}
                >
                  <Text
                    style={[
                      styles.typeChipText,
                      newWidgetType === "note" && {
                        color: theme.colors.surface,
                      },
                    ]}
                  >
                    NOTE
                  </Text>
                </Pressable>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setIsCreateWidgetModalOpen(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreateWidget}
                style={styles.saveButton}
              >
                <Text style={styles.saveButtonText}>CREATE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal transparent visible={!!editWidgetConfig} animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>EDIT WIDGET</Text>
            <ScrollView
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 16 }}
            >
              <TextInput
                style={styles.modalInput}
                placeholder="WIDGET TITLE"
                placeholderTextColor={theme.colors.textSecondary}
                value={editWidgetConfig?.title ?? ""}
                onChangeText={(v) =>
                  setEditWidgetConfig((prev) => ({ ...prev, title: v }))
                }
                autoFocus
              />

              <Text style={styles.configLabel}>ICON</Text>
              <View style={styles.iconPickerRow}>
                {WIDGET_ICONS.map(({ name, Icon }) => {
                  const active =
                    (editWidgetConfig?.iconName ?? "list") === name;
                  return (
                    <Pressable
                      key={name}
                      style={[styles.iconChip, active && styles.iconChipActive]}
                      onPress={() =>
                        setEditWidgetConfig((prev) => ({
                          ...prev,
                          iconName: name,
                        }))
                      }
                    >
                      <Icon
                        size={20}
                        color={
                          active
                            ? theme.colors.surface
                            : theme.colors.textPrimary
                        }
                        strokeWidth={3}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setEditWidgetConfig(null)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveEditWidget}
                style={styles.saveButton}
              >
                <Text style={styles.saveButtonText}>SAVE</Text>
              </TouchableOpacity>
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
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
  },

  sectionBlock: {
    paddingHorizontal: 16,
  },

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

  widgetsStack: {
    gap: 12,
  },

  footerSpacer: {
    height: 40,
  },

  /* Modal Styles - Brutalist */
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
    padding: 16,
  },
  modalCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
    maxHeight: "88%",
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

  configLabel: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    fontWeight: "900",
    marginBottom: 8,
    letterSpacing: 0.5,
  },

  iconPickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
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
    alignItems: "center",
    justifyContent: "center",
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
    letterSpacing: 0.5,
  },

  /* ── Tactical Scheduler Styles ── */
  schedulerContainer: {
    backgroundColor: theme.colors.surface,
    borderWidth: 3,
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
    marginBottom: 8,
  },
  moduleTitle: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
  },
  dateTimePreview: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 8,
  },
  dateTimePickerColumn: {
    alignItems: "center",
    justifyContent: "center",
  },
  schedulerDatePicker: {
    width: "100%",
    height: Platform.OS === "ios" ? 42 : 46,
    marginBottom: 2,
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
