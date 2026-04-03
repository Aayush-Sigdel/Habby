import React, { useState, useMemo } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Platform,
  Alert,
  Switch,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Pressable,
  Linking,
} from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  LinearTransition,
} from "react-native-reanimated";
import { Swipeable } from "react-native-gesture-handler";
import {
  ArrowLeft,
  Volume2,
  Vibrate,
  Timer,
  Clock,
  Trash2,
  Info,
  ChevronRight,
  Circle,
  RefreshCcw,
  Crown,
  Plus,
  ChevronDown,
  LayoutGrid,
  Check,
  ListChecks,
  Headset,
  Mail,
  FileText,
  CreditCard,
  PlayCircle,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { useAppContext } from "../contexts/AppContext";
import { useSubscription } from "../contexts/SubscriptionContext";
import theme from "../constants/theme";
import LottieView from "lottie-react-native";
import { haptics } from "../utils/haptics";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const snappySpring = { damping: 20, stiffness: 250 };

// --- Sub-components ---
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
      <Text style={styles.timeLabel}>{title.toUpperCase()}</Text>
      <View style={styles.timeControls}>
        <AnimatedPressable
          style={[styles.timeButton, animMinus]}
          onPress={onMinus}
          onPressIn={() => (scaleMinus.value = withSpring(0.85, snappySpring))}
          onPressOut={() => (scaleMinus.value = withSpring(1, snappySpring))}
        >
          <Text style={styles.timeButtonText}>−</Text>
        </AnimatedPressable>

        <Text style={styles.timeValue}>{value}M</Text>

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

  React.useEffect(() => {
    rotate.value = withSpring(task.expanded ? 180 : 0, {
      damping: 20,
      stiffness: 200,
    });
  }, [task.expanded]);

  const arrowStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotate.value}deg` }],
  }));

  const renderRightActions = () => {
    if (task.name === "Custom") return null;
    return (
      <View style={styles.swipeActionsContainer}>
        <Pressable
          style={styles.deleteSwipeBtn}
          onPress={() => onDelete(task.id)}
        >
          <Trash2 color={theme.colors.surface} size={24} strokeWidth={3} />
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
            <Text style={styles.taskTitle}>{task.name.toUpperCase()}</Text>
            <Text style={styles.taskSubtitle}>
              {task.focus}M FOCUS • {task.break}M BREAK
            </Text>
          </View>
          <Animated.View style={[styles.iconContainer, arrowStyle]}>
            <ChevronDown
              color={theme.colors.textPrimary}
              size={24}
              strokeWidth={3}
            />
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

const SettingRow = ({
  icon: Icon,
  iconColor,
  iconBg,
  label,
  subtitle,
  value,
  onToggle,
  isStepper,
  onMinus,
  onPlus,
}) => (
  <View style={styles.settingRow}>
    <View style={[styles.settingIconWrap, { backgroundColor: iconBg }]}>
      <Icon size={20} color={iconColor} strokeWidth={2.5} />
    </View>
    <View style={styles.settingContent}>
      <Text style={styles.settingLabel}>{label.toUpperCase()}</Text>
      {subtitle && (
        <Text style={styles.settingSubtitle}>{subtitle.toUpperCase()}</Text>
      )}
    </View>
    {isStepper ? (
      <View style={styles.stepperWrap}>
        <TouchableOpacity style={styles.stepperBtn} onPress={onMinus}>
          <Text style={styles.stepperBtnText}>-</Text>
        </TouchableOpacity>
        <Text style={styles.stepperValue}>{value}</Text>
        <TouchableOpacity style={styles.stepperBtn} onPress={onPlus}>
          <Text style={styles.stepperBtnText}>+</Text>
        </TouchableOpacity>
      </View>
    ) : (
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{
          false: theme.colors.surfaceMuted,
          true: theme.colors.textPrimary,
        }}
        thumbColor={theme.colors.surface}
      />
    )}
  </View>
);

const Divider = () => <View style={styles.divider} />;

export default function SettingsPage() {
  const router = useRouter();
  const { isProActive, appUserId, restorePurchases } = useSubscription();
  const {
    habits,
    focusTasks,
    setFocusTasks,
    focusPreferences,
    setFocusPreferences,
    homePreferences,
    setHomePreferences,
    widgets,
    clearAllData,
  } = useAppContext();

  const listWidgets = useMemo(
    () => widgets.filter((widget) => widget.type === "list"),
    [widgets],
  );

  // Convert old single ID to array if necessary, or use array
  const pinnedWidgetIds = useMemo(() => {
    if (Array.isArray(homePreferences.pinnedWidgetIds)) {
      return homePreferences.pinnedWidgetIds;
    }
    if (homePreferences.pinnedTaskWidgetId) {
      return [homePreferences.pinnedTaskWidgetId];
    }
    return listWidgets[0] ? [listWidgets[0].id] : [];
  }, [
    homePreferences.pinnedWidgetIds,
    homePreferences.pinnedTaskWidgetId,
    listWidgets,
  ]);

  const selectedTaskWidgetId = useMemo(
    () =>
      homePreferences?.pinnedTaskWidgetId ||
      pinnedWidgetIds[0] ||
      listWidgets[0]?.id ||
      null,
    [homePreferences?.pinnedTaskWidgetId, pinnedWidgetIds, listWidgets],
  );

  const selectedHabitId = useMemo(
    () => homePreferences?.pinnedHabitId || habits[0]?.id || null,
    [homePreferences?.pinnedHabitId, habits],
  );

  const updatePref = (key, value) => {
    setFocusPreferences((prev) => ({ ...prev, [key]: value }));
  };

  const updateHomePref = (key, value) => {
    setHomePreferences((prev) => ({ ...prev, [key]: value }));
  };

  const handleClearData = () => {
    Alert.alert(
      "RESET APP DATA",
      "This will replace your current habits, tasks, widgets, and preferences with the starter workspace. This action cannot be undone.",
      [
        { text: "CANCEL", style: "cancel" },
        {
          text: "RESTORE",
          style: "destructive",
          onPress: async () => {
            await clearAllData();
            Alert.alert("DONE", "Starter data restored.");
          },
        },
      ],
    );
  };

  const handleSelectWidget = (widgetId) => {
    haptics.selection();
    setHomePreferences((prev) => {
      const currentPinned = Array.isArray(prev.pinnedWidgetIds)
        ? prev.pinnedWidgetIds
        : prev.pinnedTaskWidgetId
          ? [prev.pinnedTaskWidgetId]
          : [];

      let nextPinned;
      if (currentPinned.includes(widgetId)) {
        // Unpin
        nextPinned = currentPinned.filter((id) => id !== widgetId);
      } else {
        // Pin (max 5)
        if (currentPinned.length >= 5) {
          Alert.alert("LIMIT REACHED", "You can pin a maximum of 5 widgets.");
          return prev;
        }
        nextPinned = [...currentPinned, widgetId];
      }

      return {
        ...prev,
        pinnedWidgetIds: nextPinned,
      };
    });
  };

  const handleRestoreSubscription = async () => {
    try {
      const active = await restorePurchases();
      if (active) {
        Alert.alert("RESTORED", "Your subscription is active now.");
      } else {
        Alert.alert("NOTHING TO RESTORE", "No active purchases were found.");
      }
    } catch (error) {
      Alert.alert("RESTORE FAILED", error?.message || "Please try again.");
    }
  };

  const handleManageSubscription = () => {
    if (Platform.OS === 'ios') {
      Linking.openURL('https://apps.apple.com/account/subscriptions');
    } else {
      Linking.openURL('https://play.google.com/store/account/subscriptions');
    }
  };

  const handleGoToOnboarding = () => {
    router.push("/(onboarding)/welcome");
  };

  // --- Focus Routines State ---
  const [expandedIds, setExpandedIds] = useState(new Set());
  const tasks = focusTasks
    .filter((t) => t.name !== "Custom")
    .map((t) => ({ ...t, expanded: expandedIds.has(t.id) }));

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
    setFocusTasks((prev) =>
      prev.filter((t) => t.id !== id || t.name === "Custom"),
    );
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
            ? {
                ...t,
                name: taskForm.name,
                focus: taskForm.focus,
                break: taskForm.break,
              }
            : t,
        ),
      );
    }
    setModalConfig({ visible: false, mode: "add", taskId: null });
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={theme.colors.background}
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          activeOpacity={0.8}
        >
          <ArrowLeft
            size={24}
            color={theme.colors.textPrimary}
            strokeWidth={3}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>SETTINGS</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* ── ROUTINES ── */}
        <Text style={styles.sectionTitle}>FOCUS ROUTINES</Text>
        <View style={styles.sectionContainer}>
          {tasks.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyStateIcon}>
                <Timer
                  color={theme.colors.textPrimary}
                  size={32}
                  strokeWidth={2}
                />
              </View>
              <Text style={styles.emptyStateTitle}>NO ROUTINES</Text>
              <Text style={styles.emptyStateSub}>
                ADD A ROUTINE TO START FOCUSING.
              </Text>
            </View>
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

          <TouchableOpacity
            style={styles.addButton}
            onPress={openAddModal}
            activeOpacity={0.8}
          >
            <Plus color={theme.colors.textPrimary} size={20} strokeWidth={3} />
            <Text style={styles.addButtonText}>NEW ROUTINE</Text>
          </TouchableOpacity>
        </View>

        {/* ── FOCUS PREFERENCES ── */}
        <Text style={styles.sectionTitle}>FOCUS SETTINGS</Text>
        <View style={styles.card}>
          <SettingRow
            icon={Volume2}
            iconColor={theme.colors.textPrimary}
            iconBg={theme.colors.surfaceMuted}
            label="SOUND"
            subtitle="PLAY SOUND WHEN TIMER ENDS"
            value={focusPreferences.soundEnabled}
            onToggle={(v) => updatePref("soundEnabled", v)}
          />
          <Divider />
          <SettingRow
            icon={Vibrate}
            iconColor={theme.colors.textPrimary}
            iconBg={theme.colors.surfaceMuted}
            label="VIBRATION"
            subtitle="VIBRATE WHEN TIMER ENDS"
            value={focusPreferences.vibrationEnabled}
            onToggle={(v) => updatePref("vibrationEnabled", v)}
          />
          <Divider />
          <SettingRow
            icon={Timer}
            iconColor={theme.colors.textPrimary}
            iconBg={theme.colors.surfaceMuted}
            label="AUTO-START BREAKS"
            subtitle="START BREAK AFTER FOCUS"
            value={focusPreferences.autoStartBreaks}
            onToggle={(v) => updatePref("autoStartBreaks", v)}
          />
        </View>

        {/* ── DASHBOARD PREFERENCES ── */}
        <Text style={styles.sectionTitle}>DASHBOARD CONFIG</Text>
        <View style={styles.card}>
          <View style={styles.homeSelectorIntro}>
            <View style={styles.settingIconWrap}>
              <LayoutGrid
                size={20}
                color={theme.colors.textPrimary}
                strokeWidth={2.5}
              />
            </View>
            <View style={styles.homeSelectorCopy}>
              <Text style={styles.settingLabel}>PINNED WIDGETS</Text>
              <Text style={styles.settingSubtitle}>
                SELECT UP TO 5 LISTS TO SHOW ON HOME.
              </Text>
            </View>
          </View>
          <Divider />
          {listWidgets.length === 0 ? (
            <View style={styles.homeSelectorEmpty}>
              <Text style={styles.settingSubtitle}>
                NO LIST WIDGETS CREATED YET.
              </Text>
            </View>
          ) : (
            listWidgets.map((widget, index) => {
              const isSelected = pinnedWidgetIds.includes(widget.id);
              const total = widget.items?.length || 0;
              const pending = (widget.items || []).filter(
                (item) => !item.completed,
              ).length;

              return (
                <React.Fragment key={widget.id}>
                  {index > 0 && <Divider />}
                  <TouchableOpacity
                    style={styles.widgetOptionRow}
                    activeOpacity={0.75}
                    onPress={() => handleSelectWidget(widget.id)}
                  >
                    <View style={styles.widgetOptionContent}>
                      <Text style={styles.widgetOptionTitle}>
                        {widget.title.toUpperCase()}
                      </Text>
                      <Text style={styles.widgetOptionMeta}>
                        {pending} PENDING · {total} TOTAL
                      </Text>
                    </View>
                    <View style={styles.widgetOptionCheck}>
                      {isSelected ? (
                        <View style={styles.widgetOptionCheckActive}>
                          <Check
                            size={16}
                            color={theme.colors.surface}
                            strokeWidth={4}
                          />
                        </View>
                      ) : (
                        <View style={styles.widgetOptionCheckInactive} />
                      )}
                    </View>
                  </TouchableOpacity>
                </React.Fragment>
              );
            })
          )}
        </View>

        {/* ── ACCOUNT & SYSTEM ── */}
        <Text style={styles.sectionTitle}>SYSTEM</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View
              style={[
                styles.settingIconWrap,
                { backgroundColor: theme.colors.accent },
              ]}
            >
              <Crown size={20} color={theme.colors.surface} strokeWidth={3} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>
                {appUserId ? "PRO ACCOUNT" : "ANONYMOUS"}
              </Text>
              <Text style={styles.settingSubtitle}>
                {isProActive ? "PRO SUBSCRIBER" : "FREE PLAN"}
              </Text>
            </View>
          </View>
          <Divider />
          <TouchableOpacity
            style={styles.settingRow}
            onPress={handleRestoreSubscription}
            activeOpacity={0.6}
          >
            <View
              style={[
                styles.settingIconWrap,
                { backgroundColor: theme.colors.primary },
              ]}
            >
              <RefreshCcw
                size={20}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>RESTORE PURCHASES</Text>
              <Text style={styles.settingSubtitle}>
                RECOVER PREVIOUS SUBSCRIPTION
              </Text>
            </View>
            <ChevronRight
              size={24}
              color={theme.colors.textPrimary}
              strokeWidth={3}
            />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity
            style={styles.settingRow}
            onPress={handleManageSubscription}
            activeOpacity={0.6}
          >
            <View
              style={[
                styles.settingIconWrap,
                { backgroundColor: theme.colors.surfaceMuted },
              ]}
            >
              <CreditCard
                size={20}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>MANAGE SUBSCRIPTION</Text>
              <Text style={styles.settingSubtitle}>
                VIEW OR CANCEL ACTIVE PLAN
              </Text>
            </View>
            <ChevronRight
              size={24}
              color={theme.colors.textPrimary}
              strokeWidth={3}
            />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity
            style={styles.settingRow}
            onPress={handleGoToOnboarding}
            activeOpacity={0.6}
          >
            <View
              style={[
                styles.settingIconWrap,
                { backgroundColor: theme.colors.surfaceMuted },
              ]}
            >
              <PlayCircle
                size={20}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>VIEW ONBOARDING</Text>
              <Text style={styles.settingSubtitle}>
                REPLAY WELCOME TUTORIAL
              </Text>
            </View>
            <ChevronRight
              size={24}
              color={theme.colors.textPrimary}
              strokeWidth={3}
            />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity
            style={styles.settingRow}
            onPress={handleClearData}
            activeOpacity={0.6}
          >
            <View
              style={[
                styles.settingIconWrap,
                { backgroundColor: theme.colors.danger },
              ]}
            >
              <Trash2 size={20} color={theme.colors.surface} strokeWidth={3} />
            </View>
            <View style={styles.settingContent}>
              <Text
                style={[styles.settingLabel, { color: theme.colors.danger }]}
              >
                FACTORY RESET
              </Text>
              <Text style={styles.settingSubtitle}>ERASE ALL LOCAL DATA</Text>
            </View>
            <ChevronRight
              size={24}
              color={theme.colors.textPrimary}
              strokeWidth={3}
            />
          </TouchableOpacity>
        </View>

        {/* ── SUPPORT & ABOUT ── */}
        <Text style={styles.sectionTitle}>SUPPORT</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.settingRow}
            activeOpacity={0.6}
            onPress={() => router.push("/help")}
          >
            <View
              style={[
                styles.settingIconWrap,
                { backgroundColor: theme.colors.surfaceMuted },
              ]}
            >
              <Headset
                size={20}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>HELP CENTER</Text>
              <Text style={styles.settingSubtitle}>FAQ & TROUBLESHOOTING</Text>
            </View>
            <ChevronRight
              size={24}
              color={theme.colors.textPrimary}
              strokeWidth={3}
            />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity
            style={styles.settingRow}
            activeOpacity={0.6}
            onPress={() => router.push("/contact")}
          >
            <View
              style={[
                styles.settingIconWrap,
                { backgroundColor: theme.colors.surfaceMuted },
              ]}
            >
              <Mail
                size={20}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>CONTACT US</Text>
              <Text style={styles.settingSubtitle}>
                GET IN TOUCH WITH THE TEAM
              </Text>
            </View>
            <ChevronRight
              size={24}
              color={theme.colors.textPrimary}
              strokeWidth={3}
            />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity
            style={styles.settingRow}
            activeOpacity={0.6}
            onPress={() => router.push("/terms")}
          >
            <View
              style={[
                styles.settingIconWrap,
                { backgroundColor: theme.colors.surfaceMuted },
              ]}
            >
              <FileText
                size={20}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>TERMS OF SERVICE</Text>
              <Text style={styles.settingSubtitle}>USAGE GUIDELINES</Text>
            </View>
            <ChevronRight
              size={24}
              color={theme.colors.textPrimary}
              strokeWidth={3}
            />
          </TouchableOpacity>
          <Divider />
          <TouchableOpacity
            style={styles.settingRow}
            activeOpacity={0.6}
            onPress={() => router.push("/privacy")}
          >
            <View
              style={[
                styles.settingIconWrap,
                { backgroundColor: theme.colors.surfaceMuted },
              ]}
            >
              <FileText
                size={20}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>PRIVACY POLICY</Text>
              <Text style={styles.settingSubtitle}>DATA HANDLING</Text>
            </View>
            <ChevronRight
              size={24}
              color={theme.colors.textPrimary}
              strokeWidth={3}
            />
          </TouchableOpacity>
          <Divider />
          <View style={styles.settingRow}>
            <View
              style={[
                styles.settingIconWrap,
                { backgroundColor: theme.colors.surfaceMuted },
              ]}
            >
              <Info
                size={20}
                color={theme.colors.textPrimary}
                strokeWidth={3}
              />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>VERSION</Text>
              <Text style={styles.settingSubtitle}>V1.0.0 CORE</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Routine Modal */}
      <Modal transparent visible={modalConfig.visible} animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modalConfig.mode === "add" ? "CREATE ROUTINE" : "EDIT ROUTINE"}
            </Text>

            <ScrollView
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 16 }}
            >
              <TextInput
                style={styles.modalInput}
                placeholder="ROUTINE NAME"
                placeholderTextColor={theme.colors.textSecondary}
                value={taskForm.name}
                onChangeText={(text) =>
                  setTaskForm({ ...taskForm, name: text })
                }
                autoFocus={modalConfig.mode === "add"}
              />

              <View style={styles.modalTimeAdjusters}>
                <TimeAdjuster
                  title="FOCUS DURATION"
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
                  title="BREAK DURATION"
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
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() =>
                  setModalConfig({ ...modalConfig, visible: false })
                }
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>CANCEL</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={saveTask} style={styles.saveButton}>
                <Text style={styles.saveButtonText}>
                  {modalConfig.mode === "add" ? "CREATE" : "SAVE"}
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
  container: { flex: 1, backgroundColor: theme.colors.background },
  scrollContent: { paddingBottom: 60 },

  header: {
    paddingTop:
      Platform.OS === "android" ? (StatusBar.currentHeight || 40) + 12 : 56,
    paddingHorizontal: 16,
    paddingBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 3,
    borderColor: theme.colors.textPrimary,
    marginBottom: 20,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
  },

  sectionTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 8,
  },
  sectionContainer: {
    marginHorizontal: 16,
    gap: 12,
  },

  card: {
    marginHorizontal: 16,
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    overflow: "hidden",
  },

  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  stepperWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepperBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
  },
  stepperValue: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    minWidth: 16,
    textAlign: "center",
  },
  settingIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  settingContent: {
    flex: 1,
    marginLeft: 12,
  },
  settingLabel: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  settingSubtitle: {
    fontSize: 10,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    marginTop: 2,
    letterSpacing: 0.5,
  },

  divider: {
    height: 2,
    backgroundColor: theme.colors.surfaceMuted,
  },

  // Focus Routines
  taskCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    overflow: "hidden",
  },
  taskHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  taskTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  taskSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "900",
    marginTop: 2,
    letterSpacing: 0.5,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    justifyContent: "center",
    alignItems: "center",
  },
  taskDetails: {
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderTopWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  swipeActionsContainer: {
    flexDirection: "row",
    alignItems: "stretch",
    marginLeft: 8,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
  },
  deleteSwipeBtn: {
    backgroundColor: theme.colors.danger,
    justifyContent: "center",
    alignItems: "center",
    width: 64,
  },

  // Time Adjuster
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  timeLabel: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  timeControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 10,
  },
  timeButton: {
    backgroundColor: theme.colors.surfaceMuted,
    width: 28,
    height: 28,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 3,
  },
  timeButtonText: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: "900",
    marginTop: -2,
  },
  timeValue: {
    color: theme.colors.textPrimary,
    fontWeight: "900",
    fontSize: 16,
    minWidth: 36,
    textAlign: "center",
  },
  subDivider: {
    height: 2,
    backgroundColor: theme.colors.textPrimary,
    marginVertical: 12,
    opacity: 0.2,
  },

  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.accent,
    paddingVertical: 12,
    borderRadius: 14,
    gap: 8,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
  },
  addButtonText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1,
  },

  emptyState: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 14,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderStyle: "dashed",
    padding: 24,
    alignItems: "center",
  },
  emptyStateIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  emptyStateTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  emptyStateSub: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 0.5,
  },

  homeSelectorIntro: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  homeSelectorAnimation: {
    width: 48,
    height: 48,
  },
  homeSelectorCopy: {
    flex: 1,
  },
  homeSelectorEmpty: {
    padding: 16,
    alignItems: "center",
  },
  widgetOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  widgetOptionContent: {
    flex: 1,
    paddingRight: 12,
  },
  widgetOptionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
  },
  widgetOptionMeta: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    marginTop: 2,
    letterSpacing: 0.5,
  },
  widgetOptionCheck: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  widgetOptionCheckActive: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  widgetOptionCheckInactive: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.surfaceMuted,
  },
  widgetOptionCheckMark: {
    color: theme.colors.surface,
    fontSize: 14,
    fontWeight: "900",
  },

  // Modal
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
  },
  modalTitle: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: "900",
    marginBottom: 16,
    textAlign: "center",
    letterSpacing: 0.5,
  },
  modalInput: {
    backgroundColor: theme.colors.surfaceMuted,
    color: theme.colors.textPrimary,
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    fontSize: 14,
    fontWeight: "900",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  modalTimeAdjusters: {
    backgroundColor: theme.colors.surfaceMuted,
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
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
    fontSize: 13,
    letterSpacing: 0.5,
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
    fontSize: 13,
    letterSpacing: 0.5,
  },
});
