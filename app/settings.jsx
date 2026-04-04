import React, { useState, useMemo, useEffect } from "react";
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
  Coins,
  Palette,
  Layout,
  Flame,
  RotateCcw,
  Hash,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { useAppContext } from "../contexts/AppContext";
import { useSubscription } from "../contexts/SubscriptionContext";
import LottieView from "lottie-react-native";
import { haptics } from "../utils/haptics";
import { theme as defaultThemeValues } from "../constants/theme";
import { GuidePopup } from "../components/Common/GuidePopup";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const snappySpring = { damping: 20, stiffness: 250 };

const COST_WIDGET_EXTRA = 200;

// --- PRESETS ---
const PRESETS = [
  {
    name: "CLASSIC",
    colors: { primary: "#3FC1C9", accent: "#FC5185", textPrimary: "#364F6B", background: "#F5F5F5" },
    borderRadius: { md: 10 },
    spacing: { md: 12 }
  },
  {
    name: "NIGHT",
    colors: { primary: "#BB86FC", accent: "#03DAC6", textPrimary: "#FFFFFF", background: "#121212" },
    borderRadius: { md: 14 },
    spacing: { md: 14 }
  },
  {
    name: "FOREST",
    colors: { primary: "#2ECC71", accent: "#E67E22", textPrimary: "#1A2F1A", background: "#F0F7F0" },
    borderRadius: { md: 6 },
    spacing: { md: 10 }
  },
  {
    name: "SOFT",
    colors: { primary: "#A8DADC", accent: "#457B9D", textPrimary: "#1D3557", background: "#F1FAEE" },
    borderRadius: { md: 24 },
    spacing: { md: 16 }
  }
];

// --- Sub-components ---
const TimeAdjuster = ({ title, value, onMinus, onPlus, theme }) => {
  const styles = useMemo(() => createStyles(theme), [theme]);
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
      {title ? <Text style={styles.timeLabel}>{title.toUpperCase()}</Text> : null}
      <View style={styles.timeControls}>
        <AnimatedPressable
          style={[styles.timeButton, animMinus]}
          onPress={onMinus}
          onPressIn={() => (scaleMinus.value = withSpring(0.85, snappySpring))}
          onPressOut={() => (scaleMinus.value = withSpring(1, snappySpring))}
        >
          <Text style={styles.timeButtonText}>−</Text>
        </AnimatedPressable>

        <Text style={styles.timeValue}>{value}</Text>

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

const ThemePreview = ({ tempTheme }) => {
  const styles = useMemo(() => createStyles(tempTheme), [tempTheme]);
  
  return (
    <View style={[styles.previewCard, { backgroundColor: tempTheme.colors.background }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Text style={[styles.previewLabel, { color: tempTheme.colors.textPrimary, marginBottom: 0 }]}>LIVE PREVIEW</Text>
        <View style={{ backgroundColor: tempTheme.colors.primary, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
          <Text style={{ fontSize: 8, fontWeight: '900', color: tempTheme.colors.surface }}>PRO</Text>
        </View>
      </View>
      
      <View style={styles.previewContent}>
        {/* Mock Focus Timer Circle */}
        <View style={{ alignItems: 'center' }}>
          <View style={{ 
            width: 50, 
            height: 50, 
            borderRadius: 25, 
            borderWidth: 3, 
            borderColor: tempTheme.colors.accent, 
            alignItems: 'center', 
            justifyContent: 'center',
            backgroundColor: tempTheme.colors.surface,
            borderBottomWidth: 6,
          }}>
            <Text style={{ fontSize: 12, fontWeight: '900', color: tempTheme.colors.textPrimary }}>25:00</Text>
          </View>
        </View>

        {/* Fake Habit Card */}
        <View style={[styles.previewHabit, { 
          backgroundColor: tempTheme.colors.surface,
          borderRadius: tempTheme.borderRadius.md,
          borderColor: tempTheme.colors.textPrimary,
          padding: tempTheme.spacing.md,
          borderBottomWidth: 4,
        }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 24, height: 24, borderRadius: tempTheme.borderRadius.md / 2, backgroundColor: tempTheme.colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Check size={12} color={tempTheme.colors.surface} strokeWidth={4} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ height: 6, width: '70%', backgroundColor: tempTheme.colors.textPrimary, borderRadius: 2, marginBottom: 4 }} />
              <View style={{ height: 4, width: '40%', backgroundColor: tempTheme.colors.textPrimary, opacity: 0.3, borderRadius: 2 }} />
            </View>
          </View>
        </View>

        {/* Fake Button */}
        <View style={[styles.previewButton, { 
          backgroundColor: tempTheme.colors.primary,
          borderRadius: tempTheme.borderRadius.md,
          borderColor: tempTheme.colors.textPrimary,
          padding: 8,
          borderBottomWidth: 4,
        }]}>
          <Text style={{ color: tempTheme.colors.surface, fontWeight: '900', fontSize: 10, letterSpacing: 1 }}>DEPLOY MISSION</Text>
        </View>
      </View>
    </View>
  );
};

const TaskItem = ({ task, onToggle, onUpdate, onDelete, theme }) => {
  const styles = useMemo(() => createStyles(theme), [theme]);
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
              value={`${task.focus}M`}
              onMinus={() => onUpdate(task.id, "focus", -1)}
              onPlus={() => onUpdate(task.id, "focus", 1)}
              theme={theme}
            />
            <View style={styles.subDivider} />
            <TimeAdjuster
              title="Break Time"
              value={`${task.break}M`}
              onMinus={() => onUpdate(task.id, "break", -1)}
              onPlus={() => onUpdate(task.id, "break", 1)}
              theme={theme}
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
  theme
}) => {
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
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
};

const ColorOption = ({ color, isSelected, onPress }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[
      {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: color,
        borderWidth: 3,
        borderColor: isSelected ? 'white' : 'transparent',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 2,
        elevation: 3,
      },
      isSelected && { transform: [{ scale: 1.1 }] }
    ]}
  />
);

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
    theme,
    updateTheme,
    points,
    spendPoints,
    streak,
  } = useAppContext();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const [persExpanded, setPersExpanded] = useState(false);
  const persRotate = useSharedValue(0);

  useEffect(() => {
    persRotate.value = withSpring(persExpanded ? 180 : 0, { damping: 20, stiffness: 200 });
  }, [persExpanded]);

  const persArrowStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${persRotate.value}deg` }],
  }));

  // Temporary theme state for editing
  const [tempTheme, setTempTheme] = useState(JSON.parse(JSON.stringify(theme)));
  const hasThemeChanges = useMemo(() => JSON.stringify(theme) !== JSON.stringify(tempTheme), [theme, tempTheme]);

  const listWidgets = useMemo(
    () => widgets.filter((widget) => widget.type === "list"),
    [widgets],
  );

  const pinnedWidgetIds = useMemo(() => {
    if (Array.isArray(homePreferences.pinnedWidgetIds)) {
      return homePreferences.pinnedWidgetIds;
    }
    return listWidgets[0] ? [listWidgets[0].id] : [];
  }, [homePreferences.pinnedWidgetIds, listWidgets]);

  const updatePref = (key, value) => {
    setFocusPreferences((prev) => ({ ...prev, [key]: value }));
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
    const isCurrentlyPinned = pinnedWidgetIds.includes(widgetId);
    
    if (!isCurrentlyPinned && pinnedWidgetIds.length >= 3) {
      if (pinnedWidgetIds.length >= 5) {
        Alert.alert("LIMIT REACHED", "You can pin a maximum of 5 widgets.");
        return;
      }

      Alert.alert(
        "PIN EXTRA WIDGET",
        `Pinning more than 3 widgets costs ${COST_WIDGET_EXTRA} points. Proceed?`,
        [
          { text: "CANCEL", style: "cancel" },
          {
            text: "PIN",
            onPress: () => {
              if (spendPoints(COST_WIDGET_EXTRA)) {
                updateHomePref("pinnedWidgetIds", [...pinnedWidgetIds, widgetId]);
              } else {
                Alert.alert("NOT ENOUGH POINTS", "Complete habits to earn more!");
              }
            }
          }
        ]
      );
      return;
    }

    const nextPinned = isCurrentlyPinned
      ? pinnedWidgetIds.filter((id) => id !== widgetId)
      : [...pinnedWidgetIds, widgetId];
    
    updateHomePref("pinnedWidgetIds", nextPinned);
  };

  const updateHomePref = (key, value) => {
    setHomePreferences((prev) => ({ ...prev, [key]: value }));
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

  // --- Personalization Helpers ---
  const handleApplyTheme = () => {
    updateTheme(tempTheme);
    haptics.success();
    Alert.alert("THEME UPDATED", "Your personalization settings have been applied.");
  };

  const handleResetTheme = () => {
    Alert.alert("RESET THEME", "Restore all appearance settings to default?", [
      { text: "CANCEL", style: "cancel" },
      { text: "RESET", onPress: () => {
        setTempTheme(JSON.parse(JSON.stringify(defaultThemeValues)));
        haptics.medium();
      }}
    ]);
  };

  const applyPreset = (preset) => {
    setTempTheme(prev => ({
      ...prev,
      colors: { ...prev.colors, ...preset.colors },
      borderRadius: { ...prev.borderRadius, ...preset.borderRadius },
      spacing: { ...prev.spacing, ...preset.spacing }
    }));
    haptics.medium();
  };

  const updateTempThemeColor = (key, color) => {
    setTempTheme(prev => ({
      ...prev,
      colors: { ...prev.colors, [key]: color }
    }));
    haptics.soft();
  };

  const updateTempThemeStyle = (section, key, amount) => {
    setTempTheme(prev => ({
      ...prev,
      [section]: { 
        ...prev[section], 
        [key]: Math.max(0, prev[section][key] + amount) 
      }
    }));
    haptics.soft();
  };

  const promptCustomColor = (key) => {
    Alert.prompt(
      "CUSTOM COLOR",
      "Enter a valid HEX code (e.g. #FF5733)",
      [
        { text: "CANCEL", style: "cancel" },
        { 
          text: "SET", 
          onPress: (text) => {
            const hexRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
            if (hexRegex.test(text)) {
              updateTempThemeColor(key, text);
            } else {
              Alert.alert("INVALID HEX", "Please enter a valid hex code including the # symbol.");
            }
          }
        }
      ],
      "plain-text",
      tempTheme.colors[key]
    );
  };

  const paletteColors = ["#364F6B", "#3FC1C9", "#FC5185", "#2ECC71", "#E67E22", "#9B59B6", "#3498DB", "#F1C40F", "#000000", "#FFFFFF", "#F5F5F5"];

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
      <GuidePopup 
        guideKey="personalization_info"
        title="Personalization"
        description="Make Flow yours. You can change colors, roundness, and spacing for free! Pinning more than 3 list widgets costs 200 points."
        bottom={100}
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
        <View style={styles.pointsContainer}>
          <View style={styles.streakBadge}>
            <Flame size={14} color={theme.colors.accent} fill={theme.colors.accent} />
            <Text style={styles.streakText}>{streak}</Text>
          </View>
          <View style={styles.pointsPill}>
            <Coins size={14} color={theme.colors.textPrimary} strokeWidth={3} />
            <View>
              <Text style={styles.pointsText}>{points}</Text>
              <Text style={styles.dailyPointsText}>{useAppContext().dailyEarnedPoints}/50 TODAY</Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* ── PERSONALIZATION ── */}
        <Text style={styles.sectionTitle}>PERSONALIZATION</Text>
        <View style={styles.card}>
          <Pressable 
            style={styles.expandableHeader} 
            onPress={() => {
              setPersExpanded(!persExpanded);
              haptics.soft();
            }}
          >
            <View style={styles.headerLeftRow}>
              <View style={[styles.settingIconWrap, { backgroundColor: theme.colors.primaryBg }]}>
                <Palette size={20} color={theme.colors.primary} strokeWidth={2.5} />
              </View>
              <View style={{ marginLeft: 12 }}>
                <Text style={styles.settingLabel}>APPEARANCE & UI</Text>
                <Text style={styles.settingSubtitle}>COLORS, RADIUS, AND SPACING</Text>
              </View>
            </View>
            <Animated.View style={persArrowStyle}>
              <ChevronDown size={24} color={theme.colors.textPrimary} strokeWidth={3} />
            </Animated.View>
          </Pressable>

          {persExpanded && (
            <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} style={styles.personalizationSection}>
              <View style={styles.divider} />
              
              <ThemePreview tempTheme={tempTheme} />

              <View style={styles.divider} />

              <View style={styles.personalizationRow}>
                <View style={styles.personalizationInfo}>
                  <Text style={styles.detailLabel}>STYLE PRESETS</Text>
                  <Text style={styles.detailSub}>Switch moods instantly</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.colorOptions}>
                  {PRESETS.map(p => (
                    <TouchableOpacity 
                      key={p.name} 
                      onPress={() => applyPreset(p)}
                      style={[styles.presetBtn, { borderColor: p.colors.primary }]}
                    >
                      <View style={[styles.presetDot, { backgroundColor: p.colors.primary }]} />
                      <Text style={styles.presetText}>{p.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.divider} />
              
              <View style={styles.personalizationRow}>
                <View style={styles.personalizationInfo}>
                  <Text style={styles.detailLabel}>PRIMARY COLOR</Text>
                  <Text style={styles.detailSub}>Main interaction color</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.colorOptions}>
                  {paletteColors.map(c => (
                    <ColorOption 
                      key={c} 
                      color={c} 
                      isSelected={tempTheme.colors.primary === c} 
                      onPress={() => updateTempThemeColor("primary", c)} 
                    />
                  ))}
                  <TouchableOpacity style={styles.customColorBtn} onPress={() => promptCustomColor("primary")}>
                    <Hash size={16} color={theme.colors.textSecondary} strokeWidth={3} />
                  </TouchableOpacity>
                </ScrollView>
              </View>

              <View style={styles.divider} />

              <View style={styles.personalizationRow}>
                <View style={styles.personalizationInfo}>
                  <Text style={styles.detailLabel}>ACCENT COLOR</Text>
                  <Text style={styles.detailSub}>Highlights and visual pops</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.colorOptions}>
                  {paletteColors.map(c => (
                    <ColorOption 
                      key={c} 
                      color={c} 
                      isSelected={tempTheme.colors.accent === c} 
                      onPress={() => updateTempThemeColor("accent", c)} 
                    />
                  ))}
                  <TouchableOpacity style={styles.customColorBtn} onPress={() => promptCustomColor("accent")}>
                    <Hash size={16} color={theme.colors.textSecondary} strokeWidth={3} />
                  </TouchableOpacity>
                </ScrollView>
              </View>

              <View style={styles.divider} />

              <View style={styles.personalizationRow}>
                <View style={styles.personalizationInfo}>
                  <Text style={styles.detailLabel}>TEXT COLOR</Text>
                  <Text style={styles.detailSub}>Overall readability color</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.colorOptions}>
                  {paletteColors.map(c => (
                    <ColorOption 
                      key={c} 
                      color={c} 
                      isSelected={tempTheme.colors.textPrimary === c} 
                      onPress={() => updateTempThemeColor("textPrimary", c)} 
                    />
                  ))}
                  <TouchableOpacity style={styles.customColorBtn} onPress={() => promptCustomColor("textPrimary")}>
                    <Hash size={16} color={theme.colors.textSecondary} strokeWidth={3} />
                  </TouchableOpacity>
                </ScrollView>
              </View>

              <View style={styles.divider} />

              <View style={styles.personalizationRow}>
                <View style={styles.personalizationInfo}>
                  <Text style={styles.detailLabel}>BACKGROUND COLOR</Text>
                  <Text style={styles.detailSub}>Overall app background</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.colorOptions}>
                  {paletteColors.map(c => (
                    <ColorOption 
                      key={c} 
                      color={c} 
                      isSelected={tempTheme.colors.background === c} 
                      onPress={() => updateTempThemeColor("background", c)} 
                    />
                  ))}
                  <TouchableOpacity style={styles.customColorBtn} onPress={() => promptCustomColor("background")}>
                    <Hash size={16} color={theme.colors.textSecondary} strokeWidth={3} />
                  </TouchableOpacity>
                </ScrollView>
              </View>

              <View style={styles.divider} />

              <View style={styles.personalizationAdjusterFull}>
                <View style={styles.personalizationInfo}>
                  <Text style={styles.detailLabel}>UI GEOMETRY</Text>
                  <Text style={styles.detailSub}>Control roundness and layout gaps</Text>
                </View>
                <View style={styles.geometryAdjusters}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.adjusterSubLabel}>BORDER RADIUS</Text>
                    <TimeAdjuster 
                      title="" 
                      value={tempTheme.borderRadius.md} 
                      onMinus={() => updateTempThemeStyle("borderRadius", "md", -2)}
                      onPlus={() => updateTempThemeStyle("borderRadius", "md", 2)}
                      theme={theme}
                    />
                  </View>
                  <View style={{ width: 24 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.adjusterSubLabel}>SPACING SCALE</Text>
                    <TimeAdjuster 
                      title="" 
                      value={tempTheme.spacing.md} 
                      onMinus={() => updateTempThemeStyle("spacing", "md", -1)}
                      onPlus={() => updateTempThemeStyle("spacing", "md", 1)}
                      theme={theme}
                    />
                  </View>
                </View>
              </View>

              <View style={styles.personalizationActions}>
                <TouchableOpacity style={styles.resetThemeBtn} onPress={handleResetTheme}>
                  <RotateCcw size={16} color={theme.colors.textSecondary} strokeWidth={3} />
                  <Text style={styles.resetThemeBtnText}>RESTORE DEFAULTS</Text>
                </TouchableOpacity>

                {hasThemeChanges && (
                  <TouchableOpacity style={styles.applyThemeBtnInner} onPress={handleApplyTheme}>
                    <Check size={18} color={theme.colors.surface} strokeWidth={3} />
                    <Text style={styles.applyThemeBtnText}>SAVE CHANGES</Text>
                  </TouchableOpacity>
                )}
              </View>
            </Animated.View>
          )}
        </View>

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
                theme={theme}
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
            theme={theme}
          />
          <View style={styles.divider} />
          <SettingRow
            icon={Vibrate}
            iconColor={theme.colors.textPrimary}
            iconBg={theme.colors.surfaceMuted}
            label="VIBRATION"
            subtitle="VIBRATE WHEN TIMER ENDS"
            value={focusPreferences.vibrationEnabled}
            onToggle={(v) => updatePref("vibrationEnabled", v)}
            theme={theme}
          />
          <View style={styles.divider} />
          <SettingRow
            icon={Timer}
            iconColor={theme.colors.textPrimary}
            iconBg={theme.colors.surfaceMuted}
            label="AUTO-START BREAKS"
            subtitle="START BREAK AFTER FOCUS"
            value={focusPreferences.autoStartBreaks}
            onToggle={(v) => updatePref("autoStartBreaks", v)}
            theme={theme}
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
                SELECT UP TO 5 LISTS. >3 COSTS POINTS.
              </Text>
            </View>
          </View>
          <View style={styles.divider} />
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
                  {index > 0 && <View style={styles.divider} />}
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
          <View style={styles.divider} />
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
          <View style={styles.divider} />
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
          <View style={styles.divider} />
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
          <View style={styles.divider} />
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
          <View style={styles.divider} />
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
          <View style={styles.divider} />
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
          <View style={styles.divider} />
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
          <View style={styles.divider} />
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
                  value={`${taskForm.focus}M`}
                  onMinus={() =>
                    setTaskForm((prev) => ({
                      ...prev,
                      focus: Math.max(1, prev.focus - 1),
                    }))
                  }
                  onPlus={() =>
                    setTaskForm((prev) => ({ ...prev, focus: prev.focus + 1 }))
                  }
                  theme={theme}
                />
                <View style={styles.subDivider} />
                <TimeAdjuster
                  title="BREAK DURATION"
                  value={`${taskForm.break}M`}
                  onMinus={() =>
                    setTaskForm((prev) => ({
                      ...prev,
                      break: Math.max(1, prev.break - 1),
                    }))
                  }
                  onPlus={() =>
                    setTaskForm((prev) => ({ ...prev, break: prev.break + 1 }))
                  }
                  theme={theme}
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

const createStyles = (theme) => StyleSheet.create({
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
  pointsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  streakText: {
    color: theme.colors.textPrimary,
    fontWeight: '900',
    fontSize: 12,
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
  dailyPointsText: {
    color: theme.colors.textPrimary,
    fontSize: 7,
    fontWeight: '800',
    opacity: 0.7,
    marginTop: -2,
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
  personalizationSection: {
    paddingVertical: 0,
  },
  expandableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  personalizationRow: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  personalizationInfo: {
    marginBottom: 12,
  },
  detailLabel: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  detailSub: {
    color: theme.colors.textSecondary,
    fontSize: 9,
    fontWeight: '800',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  personalizationAdjusterFull: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  previewCard: {
    margin: 16,
    padding: 16,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
  },
  previewLabel: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 12,
    opacity: 0.6,
  },
  previewContent: {
    gap: 12,
  },
  previewHabit: {
    borderWidth: 2,
  },
  previewButton: {
    borderWidth: 2,
    alignItems: 'center',
  },
  presetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 2,
    backgroundColor: theme.colors.surface,
    gap: 8,
  },
  presetDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  presetText: {
    color: theme.colors.textPrimary,
    fontSize: 10,
    fontWeight: '900',
  },
  customColorBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: theme.colors.surfaceMuted,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  geometryAdjusters: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  adjusterSubLabel: {
    fontSize: 8,
    fontWeight: '900',
    color: theme.colors.textSecondary,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  personalizationActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
  },
  resetThemeBtn: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: theme.colors.textSecondary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resetThemeBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: '900',
  },
  applyThemeBtnInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    gap: 8,
  },
  colorPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  colorOptions: {
    gap: 10,
    paddingRight: 16,
  },
  personalizationAdjuster: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  applyThemeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    marginHorizontal: 16,
    marginVertical: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    gap: 8,
  },
  applyThemeBtnText: {
    color: theme.colors.surface,
    fontWeight: '900',
    fontSize: 12,
    letterSpacing: 0.5,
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
