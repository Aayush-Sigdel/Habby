import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ScrollView,
  Platform,
  UIManager,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Switch,
} from "react-native";

import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
} from "react-native-reanimated";

import ScreenWrapper from "../../components/Common/ScreenWrapper";
import AnimatedButton from "../../components/Button/Button";
import HabitCard from "../../components/Habit/HabitCard";
import { WidgetCard, TaskOptionsModal, WIDGET_ICONS } from "../../components/WidgetComponents";
import { useAppContext } from "../../contexts/AppContext";

import { ArrowArcLeftIcon } from "phosphor-react-native";
import { Flower2, Droplets, Dumbbell, Plus, Bell, ChevronUp, ChevronDown } from "lucide-react-native";
import { useRouter } from "expo-router";
import theme from "../../constants/theme";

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
  const { habits, setHabits, widgets, setWidgets } = useAppContext();

  const [activeTab, setActiveTab] = useState("habits"); // 'habits' or 'tasks';
  const [selectedTask, setSelectedTask] = useState(null);
  const [activeWidgetId, setActiveWidgetId] = useState(null);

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
  const deleteHabit = (id) => {
    setHabits((prev) => prev.filter((h) => h.id !== id));
  };

  const openHabitAddModal = () => {
    setItemTitle("");
    setHabitReminderEnabled(false);
    setHabitReminderHour(9);
    setHabitReminderMinute(0);
    setHabitReminderAmPm("AM");
    setHabitReminderDays(7);
    setModalConfig({ visible: true, mode: "add", type: "habits", id: null });
  };

  const openEditModal = (item, type) => {
    setItemTitle(item.title);
    setModalConfig({ visible: true, mode: "edit", type, id: item.id });
  };

  const handleSaveHabit = () => {
    if (!itemTitle.trim()) return;
    if (modalConfig.mode === "add") {
      setHabits((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          title: itemTitle,
          subtitle: "Everyday",
          icon: Flower2,
          color: theme.colors.dark.textMuted,
          checkedDays: {},
        },
      ]);
    } else {
      setHabits((prev) =>
        prev.map((h) =>
          h.id === modalConfig.id ? { ...h, title: itemTitle } : h,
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
  };

  const handleDeleteWidgetTask = (taskId) => {
    setWidgets((prev) =>
      prev.map((w) => {
        if (w.id !== activeWidgetId) return w;
        return { ...w, items: w.items.filter((t) => t.id !== taskId) };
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
    setIsAddTaskModalOpen(true);
  };

  const handleSaveNewTask = () => {
    if (!newTaskTitle.trim()) return;
    setWidgets((prev) =>
      prev.map((w) => {
        if (w.id !== activeWidgetId) return w;
        return {
          ...w,
          items: [
            ...w.items,
            { id: Date.now().toString(), title: newTaskTitle, completed: false },
          ],
        };
      }),
    );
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
  const handleDeleteWidget = (widgetId) => {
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
        <View style={styles.header}>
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
        </View>

        {/* Custom Tab Switcher */}
        <View style={styles.tabContainer}>
          {/* Habits Tab */}
          <Pressable
            style={[
              styles.tabButton,
              activeTab === "habits" && styles.tabButtonActive,
            ]}
            onPress={() => setActiveTab("habits")}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === "habits" && styles.tabTextActive,
              ]}
            >
              Habits
            </Text>
          </Pressable>
          {/* Tasks Tab */}
          <Pressable
            style={[
              styles.tabButton,
              activeTab === "tasks" && styles.tabButtonActive,
            ]}
            onPress={() => setActiveTab("tasks")}
          >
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

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {activeTab === "habits" ? (
            <Animated.View
              entering={FadeIn.duration(300)}
              exiting={FadeOut.duration(200)}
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
                  />
                ))
              )}
            </Animated.View>
          ) : (
            <Animated.View
              entering={FadeIn.duration(300)}
              exiting={FadeOut.duration(200)}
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
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Read a book"
              placeholderTextColor={theme.colors.dark.placeholder}
              value={itemTitle}
              onChangeText={setItemTitle}
              autoFocus
            />

            {/* Reminder — only on add mode */}
            {modalConfig.mode === "add" && (
              <>
                <View style={styles.modalReminderRow}>
                  <View style={styles.modalReminderLeft}>
                    <Bell color={theme.colors.dark.textSecondary} size={16} />
                    <Text style={styles.modalReminderLabel}>Set Reminder</Text>
                  </View>
                  <View style={styles.modalReminderRight}>
                    {habitReminderEnabled && (
                      <View style={styles.modalTimeInline}>
                        <Pressable onPress={() => setHabitReminderHour((h) => h === 1 ? 12 : h - 1)}>
                          <ChevronDown color={theme.colors.dark.textSecondary} size={15} />
                        </Pressable>
                        <Text style={styles.modalTimeValue}>
                          {String(habitReminderHour).padStart(2, "0")}
                        </Text>
                        <Pressable onPress={() => setHabitReminderHour((h) => h === 12 ? 1 : h + 1)}>
                          <ChevronUp color={theme.colors.dark.textSecondary} size={15} />
                        </Pressable>
                        <Text style={styles.modalTimeSep}>:</Text>
                        <Pressable onPress={() => setHabitReminderMinute((m) => (m - 5 + 60) % 60)}>
                          <ChevronDown color={theme.colors.dark.textSecondary} size={15} />
                        </Pressable>
                        <Text style={styles.modalTimeValue}>
                          {String(habitReminderMinute).padStart(2, "0")}
                        </Text>
                        <Pressable onPress={() => setHabitReminderMinute((m) => (m + 5) % 60)}>
                          <ChevronUp color={theme.colors.dark.textSecondary} size={15} />
                        </Pressable>
                        <Pressable
                          style={styles.modalAmPmBtn}
                          onPress={() => setHabitReminderAmPm((v) => v === "AM" ? "PM" : "AM")}
                        >
                          <Text style={styles.modalAmPmText}>{habitReminderAmPm}</Text>
                        </Pressable>
                      </View>
                    )}
                    <Switch
                      value={habitReminderEnabled}
                      onValueChange={setHabitReminderEnabled}
                      trackColor={{ false: theme.colors.dark.trackInactive, true: theme.colors.dark.trackActive }}
                      thumbColor={theme.colors.white}
                    />
                  </View>
                </View>

                {habitReminderEnabled && (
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
                )}
              </>
            )}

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

      {/* Task Options Modal (Edit / Timer / Delete) */}
      <TaskOptionsModal
        visible={!!selectedTask}
        task={selectedTask}
        onClose={() => setSelectedTask(null)}
        onDelete={handleDeleteWidgetTask}
        onEdit={(task) => console.log("Edit task:", task)}
      />
    </ScreenWrapper>
  );
};

export default HabitsPage;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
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
    flexDirection: "row",
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderRadius: 20,
    padding: 6,
    marginBottom: 24,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 16,
    alignItems: "center",
  },
  tabButtonActive: {
    backgroundColor: theme.colors.surface,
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
    paddingBottom: 120,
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
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    marginBottom: 16,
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
    borderRadius: 32,
    padding: 24,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
  },
  modalTitle: {
    color: theme.colors.dark.textPrimary,
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 20,
    textAlign: "center",
  },
  modalInput: {
    backgroundColor: theme.colors.dark.surfaceElevated,
    color: theme.colors.dark.textPrimary,
    padding: 18,
    borderRadius: 16,
    marginBottom: 24,
    fontSize: 16,
    fontWeight: "600",
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
  },
  modalActions: {
    flexDirection: "row",
    gap: 16,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: theme.colors.dark.borderMedium,
  },
  cancelButtonText: {
    color: theme.colors.dark.textPrimary,
    fontWeight: "700",
    fontSize: 16,
  },
  saveButton: {
    flex: 1,
    backgroundColor: theme.colors.accent,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
  },
  saveButtonText: {
    color: theme.colors.white,
    fontWeight: "800",
    fontSize: 16,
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
    marginBottom: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.dark.divider,
  },
  modalReminderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  modalReminderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  modalReminderLabel: {
    color: theme.colors.dark.textBright,
    fontSize: 14,
    fontWeight: "600",
  },
  modalTimeInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: theme.colors.dark.surface,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  modalTimeValue: {
    color: theme.colors.dark.textPrimary,
    fontSize: 14,
    fontWeight: "700",
    minWidth: 20,
    textAlign: "center",
  },
  modalTimeSep: {
    color: theme.colors.dark.textSecondary,
    fontSize: 14,
    fontWeight: "700",
  },
  modalAmPmBtn: {
    backgroundColor: theme.colors.dark.surface,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
    marginLeft: 2,
  },
  modalAmPmText: {
    color: theme.colors.dark.textSecondary,
    fontSize: 12,
    fontWeight: "800",
  },
  modalFreqRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
  },
  modalFreqLabel: {
    color: theme.colors.dark.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  modalFreqChips: {
    flexDirection: "row",
    gap: 5,
    flex: 1,
    justifyContent: "flex-end",
  },
  modalFreqChip: {
    width: 30,
    height: 30,
    borderRadius: 9,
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
});
