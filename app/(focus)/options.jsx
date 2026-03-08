import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Switch,
  ScrollView,
  TextInput,
  Modal,
  Platform,
  KeyboardAvoidingView,
} from "react-native";

import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  FadeIn,
  FadeOut,
  LinearTransition,
} from "react-native-reanimated";

import { Swipeable } from "react-native-gesture-handler";
import ScreenWrapper from "../../components/Common/ScreenWrapper";
import { ArrowArcLeftIcon } from "phosphor-react-native";

import {
  Bell,
  Volume2,
  Clock,
  Moon,
  Plus,
  ChevronDown,
  Trash2,
  Zap,
  PlayCircle,
  Activity,
  ListPlus,
} from "lucide-react-native";

import { useRouter } from "expo-router";
import { useAppContext } from "../../contexts/AppContext";
import theme from "../../constants/theme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Spring config for a snappier, less bouncy feel
const snappySpring = { damping: 20, stiffness: 250 };

// --- Sub-components to keep animations and hooks clean ---

const TimeAdjuster = ({ title, value, onMinus, onPlus }) => {
  const scaleMinus = useSharedValue(1);
  const scalePlus = useSharedValue(1);

  const animMinus = useAnimatedStyle(() => ({
    transform: [{ scale: scaleMinus.value }],
  }));
  const animPlus = useAnimatedStyle(() => ({
    transform: [{ scale: scalePlus.value }],
  }));

  return (
    <View style={styles.timeRow}>
      <Text style={styles.timeLabel}>{title}</Text>
      <View style={styles.timeControls}>
        <AnimatedPressable
          style={[styles.timeButton, animMinus]}
          onPress={onMinus}
          onPressIn={() => (scaleMinus.value = withSpring(0.85, snappySpring))}
          onPressOut={() => (scaleMinus.value = withSpring(1, snappySpring))}
        >
          <Text style={styles.timeButtonText}>−</Text>
        </AnimatedPressable>

        <Text style={styles.timeValue}>{value}m</Text>

        <AnimatedPressable
          style={[styles.timeButton, animPlus]}
          onPress={onPlus}
          onPressIn={() => (scalePlus.value = withSpring(0.85, snappySpring))}
          onPressOut={() => (scalePlus.value = withSpring(1, snappySpring))}
        >
          <Text style={styles.timeButtonText}>+</Text>
        </AnimatedPressable>
      </View>
    </View>
  );
};

const TaskItem = ({ task, onToggle, onUpdate, onDelete }) => {
  const rotate = useSharedValue(task.expanded ? 180 : 0);

  useEffect(() => {
    rotate.value = withSpring(task.expanded ? 180 : 0, {
      damping: 20,
      stiffness: 200,
    });
  }, [task.expanded]);

  const arrowStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotate.value}deg` }],
  }));

  const renderRightActions = () => {
    // "Custom" task is protected: no delete action
    if (task.name === "Custom") return null;
    return (
      <View style={styles.swipeActionsContainer}>
        <Pressable
          style={styles.deleteSwipeBtn}
          onPress={() => onDelete(task.id)}
        >
          <Trash2 color={theme.colors.dark.textPrimary} size={20} />
        </Pressable>
      </View>
    );
  };

  return (
    <Swipeable renderRightActions={renderRightActions} overshootRight={false}>
      <Animated.View
        layout={LinearTransition.springify().damping(24).stiffness(200)}
        style={styles.taskCard}
      >
        <Pressable style={styles.taskHeader} onPress={() => onToggle(task.id)}>
          <View>
            <Text style={styles.taskTitle}>{task.name}</Text>
            <Text style={styles.taskSubtitle}>
              {task.focus}m Focus • {task.break}m Break
            </Text>
          </View>
          <Animated.View style={[styles.iconContainer, arrowStyle]}>
            <ChevronDown color={theme.colors.dark.textBright} size={20} />
          </Animated.View>
        </Pressable>

        {task.expanded && (
          <Animated.View
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(150)}
            style={styles.taskDetails}
          >
            <TimeAdjuster
              title="Focus Time"
              value={task.focus}
              onMinus={() => onUpdate(task.id, "focus", -1)}
              onPlus={() => onUpdate(task.id, "focus", 1)}
            />
            <View style={styles.subDivider} />
            <TimeAdjuster
              title="Break Time"
              value={task.break}
              onMinus={() => onUpdate(task.id, "break", -1)}
              onPlus={() => onUpdate(task.id, "break", 1)}
            />
          </Animated.View>
        )}
      </Animated.View>
    </Swipeable>
  );
};

// --- Main Screen ---

const Options = () => {
  const router = useRouter();
  const { focusTasks, setFocusTasks, focusPreferences, setFocusPreferences } = useAppContext();

  // Local UI-only state for accordion expansion
  const [expandedIds, setExpandedIds] = useState(new Set());

  // Preferences helpers
  const setPref = (key, value) =>
    setFocusPreferences((prev) => ({ ...prev, [key]: value }));

  const { soundEnabled, vibrationEnabled, autoStartBreaks, tickSound } = focusPreferences;
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [darkMode, setDarkMode] = useState(true);

  // Tasks shown in options: exclude the built-in "Custom" task
  const tasks = focusTasks
    .filter((t) => t.name !== "Custom")
    .map((t) => ({ ...t, expanded: expandedIds.has(t.id) }));

  // Modal State for both Adding and Editing
  const [modalConfig, setModalConfig] = useState({
    visible: false,
    mode: "add",
    taskId: null,
  });
  const [taskForm, setTaskForm] = useState({ name: "", focus: 25, break: 5 });

  const toggleTaskExpansion = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const updateTaskTime = (id, type, amount) => {
    setFocusTasks((prev) =>
      prev.map((task) =>
        task.id === id
          ? { ...task, [type]: Math.max(1, task[type] + amount) }
          : task,
      ),
    );
  };

  const deleteTask = (id) => {
    // Never delete the built-in Custom task
    setFocusTasks((prev) => prev.filter((t) => t.id !== id || t.name === "Custom"));
  };

  const openAddModal = () => {
    setTaskForm({ name: "", focus: 25, break: 5 });
    setModalConfig({ visible: true, mode: "add", taskId: null });
  };

  const saveTask = () => {
    if (!taskForm.name.trim()) return;

    if (modalConfig.mode === "add") {
      setFocusTasks((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          name: taskForm.name,
          focus: taskForm.focus,
          break: taskForm.break,
        },
      ]);
    } else {
      setFocusTasks((prev) =>
        prev.map((t) =>
          t.id === modalConfig.taskId
            ? { ...t, name: taskForm.name, focus: taskForm.focus, break: taskForm.break }
            : t,
        ),
      );
    }

    setModalConfig({ visible: false, mode: "add", taskId: null });
  };

  const renderSettingToggle = (icon, title, value, onChange) => (
    <View style={styles.settingRow}>
      <View style={styles.settingInfo}>
        <View style={styles.iconWrapper}>{icon}</View>
        <Text style={styles.settingText}>{title}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: theme.colors.dark.trackInactive, true: theme.colors.success }}
        thumbColor={theme.colors.white}
      />
    </View>
  );

  return (
    <ScreenWrapper>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            style={styles.headerIconButton}
            onPress={() => router.back()}
          >
            <ArrowArcLeftIcon color={theme.colors.dark.textPrimary} size={22} />
          </Pressable>
          <Text style={styles.headerTitle}>Settings</Text>
          <View style={{ width: 44 }} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 60 }}
        >
          {/* Tasks Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Clock color={theme.colors.dark.textSecondary} size={16} />
              <Text style={styles.sectionTitle}>Your Routines</Text>
            </View>

            {tasks.length === 0 ? (
              <Animated.View
                entering={FadeIn}
                exiting={FadeOut}
                style={styles.emptyStateContainer}
              >
                <View style={styles.emptyStateIconCircle}>
                  <ListPlus color={theme.colors.dark.textSecondary} size={32} />
                </View>
                <Text style={styles.emptyStateTitle}>
                  No routines available
                </Text>
                <Text style={styles.emptyStateSubtitle}>
                  Create your first routine to start focusing!
                </Text>
              </Animated.View>
            ) : (
              tasks.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  onToggle={toggleTaskExpansion}
                  onUpdate={updateTaskTime}
                  onDelete={deleteTask}
                />
              ))
            )}

            {/* Rectangular Add Button */}
            <Pressable
              style={({ pressed }) => [
                styles.rectangularAddButton,
                pressed && { opacity: 0.7 },
              ]}
              onPress={openAddModal}
            >
              <Plus color={theme.colors.dark.textPrimary} size={20} strokeWidth={2.5} />
              <Text style={styles.rectangularAddButtonText}>
                Add New Routine
              </Text>
            </Pressable>
          </View>

          {/* Audio & Haptics Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Activity color={theme.colors.dark.textSecondary} size={16} />
              <Text style={styles.sectionTitle}>Audio & Haptics</Text>
            </View>

            <View style={styles.prefCard}>
              {renderSettingToggle(
                <Volume2 color={theme.colors.dark.textPrimary} size={18} />,
                "Alarm Sounds",
                soundEnabled,
                (v) => setPref("soundEnabled", v),
              )}
              <View style={styles.divider} />
              {renderSettingToggle(
                <Clock color={theme.colors.dark.textPrimary} size={18} />,
                "Ticking Sound",
                tickSound,
                (v) => setPref("tickSound", v),
              )}
              <View style={styles.divider} />
              {renderSettingToggle(
                <Zap color={theme.colors.dark.textPrimary} size={18} />,
                "Vibrate on Completion",
                vibrationEnabled,
                (v) => setPref("vibrationEnabled", v),
              )}
            </View>
          </View>

          {/* Workflow & Display Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <PlayCircle color={theme.colors.dark.textSecondary} size={16} />
              <Text style={styles.sectionTitle}>Workflow & Display</Text>
            </View>

            <View style={styles.prefCard}>
              {renderSettingToggle(
                <PlayCircle color={theme.colors.dark.textPrimary} size={18} />,
                "Auto-start Breaks",
                autoStartBreaks,
                (v) => setPref("autoStartBreaks", v),
              )}
              <View style={styles.divider} />
              {renderSettingToggle(
                <Bell color={theme.colors.dark.textPrimary} size={18} />,
                "Push Notifications",
                notificationsEnabled,
                setNotificationsEnabled,
              )}
              <View style={styles.divider} />
              {renderSettingToggle(
                <Moon color={theme.colors.dark.textPrimary} size={18} />,
                "Dark Mode",
                darkMode,
                setDarkMode,
              )}
            </View>
          </View>
        </ScrollView>
      </View>

      {/* Add / Edit Task Modal */}
      <Modal transparent visible={modalConfig.visible} animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modalConfig.mode === "add" ? "Create Routine" : "Edit Routine"}
            </Text>

            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Deep Work Session"
              placeholderTextColor={theme.colors.dark.placeholder}
              value={taskForm.name}
              onChangeText={(text) => setTaskForm({ ...taskForm, name: text })}
              autoFocus={modalConfig.mode === "add"}
            />

            <View style={styles.modalTimeAdjusters}>
              <TimeAdjuster
                title="Focus Duration"
                value={taskForm.focus}
                onMinus={() =>
                  setTaskForm((prev) => ({
                    ...prev,
                    focus: Math.max(1, prev.focus - 1),
                  }))
                }
                onPlus={() =>
                  setTaskForm((prev) => ({ ...prev, focus: prev.focus + 1 }))
                }
              />
              <View style={styles.subDivider} />
              <TimeAdjuster
                title="Break Duration"
                value={taskForm.break}
                onMinus={() =>
                  setTaskForm((prev) => ({
                    ...prev,
                    break: Math.max(1, prev.break - 1),
                  }))
                }
                onPlus={() =>
                  setTaskForm((prev) => ({ ...prev, break: prev.break + 1 }))
                }
              />
            </View>

            <View style={styles.modalActions}>
              <Pressable
                onPress={() =>
                  setModalConfig({ ...modalConfig, visible: false })
                }
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>

              <Pressable onPress={saveTask} style={styles.saveButton}>
                <Text style={styles.saveButtonText}>
                  {modalConfig.mode === "add" ? "Create" : "Save Changes"}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenWrapper>
  );
};

export default Options;

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 10 },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 28,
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

  section: { marginBottom: 36 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    color: theme.colors.dark.textSecondary,
    textTransform: "uppercase",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1.2,
  },

  /* Empty State Styling */
  emptyStateContainer: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: theme.colors.dark.border,
    borderStyle: "dashed",
    paddingVertical: 36,
    paddingHorizontal: 20,
    alignItems: "center",
    marginBottom: 16,
  },
  emptyStateIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.dark.surfaceElevated,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  emptyStateTitle: {
    color: theme.colors.dark.textPrimary,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 6,
  },
  emptyStateSubtitle: {
    color: theme.colors.dark.textSecondary,
    fontSize: 14,
    textAlign: "center",
  },

  /* Rectangular Add Button Styling */
  rectangularAddButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.dark.surface,
    paddingVertical: 18,
    borderRadius: 20,
    gap: 10,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderMedium,
  },
  rectangularAddButtonText: {
    color: theme.colors.dark.textPrimary,
    fontSize: 16,
    fontWeight: "700",
  },

  /* Preferences Card Styling */
  prefCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
  },
  settingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 18,
  },
  settingInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  iconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: theme.colors.dark.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  settingText: {
    color: theme.colors.dark.textPrimary,
    fontSize: 16,
    fontWeight: "600",
  },

  /* Task Card & Swipe Styles (Pinterest Aesthetic) */
  taskCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
    overflow: "hidden", // Important for rounded corners & accordion
  },
  taskHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 20,
  },
  taskTitle: {
    color: theme.colors.dark.textPrimary,
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  taskSubtitle: {
    color: theme.colors.dark.textSecondary,
    fontSize: 13,
    fontWeight: "500",
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.dark.surfaceElevated,
    justifyContent: "center",
    alignItems: "center",
  },
  taskDetails: {
    backgroundColor: theme.colors.dark.surfaceElevated,
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderTopWidth: 1,
    borderColor: theme.colors.dark.borderLight,
  },

  /* Swipe Actions Styling */
  swipeActionsContainer: {
    flexDirection: "row",
    alignItems: "stretch",
    marginBottom: 16,
    marginLeft: 12,
    borderRadius: 24,
    overflow: "hidden",
  },
  deleteSwipeBtn: {
    backgroundColor: theme.colors.danger,
    justifyContent: "center",
    alignItems: "center",
    width: 70,
  },

  /* Time Adjusters */
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  timeLabel: {
    color: theme.colors.dark.textBright,
    fontSize: 15,
    fontWeight: "600",
  },
  timeControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    backgroundColor: theme.colors.dark.surfaceElevated,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: 20,
  },
  timeButton: {
    backgroundColor: theme.colors.dark.surfaceElevated,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  timeButtonText: {
    color: theme.colors.dark.textPrimary,
    fontSize: 20,
    marginTop: -2,
  },
  timeValue: {
    color: theme.colors.dark.textPrimary,
    fontWeight: "800",
    fontSize: 16,
    minWidth: 32,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },

  /* Dividers */
  divider: {
    height: 1,
    backgroundColor: theme.colors.dark.divider,
    marginHorizontal: 16,
  },
  subDivider: {
    height: 1,
    backgroundColor: theme.colors.dark.borderLight,
    marginVertical: 14,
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
    marginBottom: 20,
    fontSize: 16,
    fontWeight: "600",
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
  },
  modalTimeAdjusters: {
    backgroundColor: theme.colors.dark.surfaceElevated,
    padding: 16,
    borderRadius: 20,
    marginBottom: 24,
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
});
