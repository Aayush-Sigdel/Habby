import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
} from "react-native";
import {
  BottomSheetModal,
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import {
  Flower2,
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
  Check,
  Timer as TimerIcon,
  Hash,
  X,
  ChevronRight,
  Sparkles,
  Calendar,
  Clock,
} from "lucide-react-native";
import theme from "../../constants/theme";
import { TacticalScheduler } from "../Common/TacticalScheduler";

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

const HABIT_TYPES = [
  { key: "check", Icon: Check, label: "CHECK", color: theme.colors.accent, desc: "Simple Done" },
  { key: "timer", Icon: TimerIcon, label: "TIMER", color: theme.colors.primary, desc: "Focus Time" },
  { key: "counter", Icon: Hash, label: "COUNT", color: "#9B59B6", desc: "Goal Tracking" },
];

export const HabitEditorSheet = React.forwardRef(function HabitEditorSheet(
  { mode = "add", habit, onSave, onSyncCalendar, focusTasks = [], calendarSyncing, lastSyncLabel },
  ref
) {
  const [title, setTitle] = useState("");
  const [iconName, setIconName] = useState("flower");
  const [habitType, setHabitType] = useState("check");
  const [counterTarget, setCounterTarget] = useState(8);
  const [counterUnit, setCounterUnit] = useState("GLASSES");
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(9);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [repeatDays, setRepeatDays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [linkedRoutineId, setLinkedRoutineId] = useState(null);

  useEffect(() => {
    if (habit) {
      setTitle(habit.title || "");
      setIconName(habit.iconName || "flower");
      setHabitType(habit.habitType || "check");
      setCounterTarget(habit.counterTarget || 8);
      setCounterUnit(habit.counterUnit || "GLASSES");
      setRepeatDays(habit.repeatDays || [0, 1, 2, 3, 4, 5, 6]);
      setLinkedRoutineId(habit.linkedRoutineId || null);
      if (habit.reminder?.enabled) {
        setReminderEnabled(true);
        const h = habit.reminder.ampm === "PM" && habit.reminder.hour < 12 
          ? habit.reminder.hour + 12 
          : (habit.reminder.ampm === "AM" && habit.reminder.hour === 12 ? 0 : habit.reminder.hour);
        setReminderHour(h);
        setReminderMinute(habit.reminder.minute);
      } else {
        setReminderEnabled(false);
        setReminderHour(9);
        setReminderMinute(0);
      }
    } else {
      setTitle(""); setIconName("flower"); setHabitType("check"); setCounterTarget(8);
      setCounterUnit("GLASSES"); setRepeatDays([0, 1, 2, 3, 4, 5, 6]);
      setReminderEnabled(false); setReminderHour(9); setReminderMinute(0);
      setLinkedRoutineId(null);
    }
  }, [habit]);

  const toggleDay = (idx) => {
    setRepeatDays(prev => 
      prev.includes(idx) ? prev.filter(d => d !== idx) : [...prev, idx].sort()
    );
  };

  const handleSave = () => {
    if (!title.trim()) return;
    onSave({
      id: habit?.id,
      title: title.trim(),
      iconName,
      habitType,
      counterTarget,
      counterUnit,
      repeatDays,
      linkedRoutineId: habitType === 'timer' ? linkedRoutineId : null,
      reminder: { enabled: reminderEnabled, hour: reminderHour, minute: reminderMinute }
    });
    ref.current?.dismiss();
  };

  const HabitIcon = HABIT_ICONS.find(i => i.name === iconName)?.Icon || Flower2;

  return (
    <BottomSheetModal
      ref={ref}
      index={0}
      snapPoints={["94%"]}
      backdropComponent={(p) => <BottomSheetBackdrop {...p} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.6} />}
      backgroundStyle={styles.sheetBg}
      handleIndicatorStyle={styles.sheetHandle}
    >
      <BottomSheetScrollView contentContainerStyle={styles.sheetContent}>
        {/* Superior Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => ref.current?.dismiss()} style={styles.closeBtn}>
            <X size={20} color={theme.colors.textPrimary} strokeWidth={3} />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>{mode === "add" ? "NEW MISSION" : "RECONFIGURE"}</Text>
            <Text style={styles.headerSubtitle}>HABIT DEPLOYMENT INTERFACE</Text>
          </View>
          <View style={{ width: 44 }} />
        </View>

        {/* Tactical Hero */}
        <View style={styles.heroSection}>
          <View style={[styles.heroIconContainer, { backgroundColor: HABIT_TYPES.find(t => t.key === habitType)?.color || theme.colors.primary }]}>
            <HabitIcon size={48} color={theme.colors.surface} strokeWidth={2} />
          </View>
          <View style={styles.heroTextContainer}>
            <TextInput
              style={styles.heroInput}
              placeholder="HABIT NAME..."
              placeholderTextColor="rgba(0,0,0,0.3)"
              value={title}
              onChangeText={setTitle}
              autoFocus={mode === 'add'}
            />
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>{habitType.toUpperCase()} MODE</Text>
            </View>
          </View>
        </View>

        {/* Section: Logic Type */}
        <View style={styles.controlBlock}>
          <View style={styles.blockHeader}>
            <Sparkles size={12} color={theme.colors.primary} strokeWidth={3} />
            <Text style={styles.blockLabel}>OPERATION MODE</Text>
          </View>
          <View style={styles.typeGrid}>
            {HABIT_TYPES.map((t) => {
              const active = habitType === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  onPress={() => {
                    setHabitType(t.key);
                    if (t.key === 'timer' && !linkedRoutineId && focusTasks.length > 0) {
                      setLinkedRoutineId(focusTasks[0].id);
                    }
                  }}
                  style={[styles.typeCard, active && { borderColor: t.color, backgroundColor: theme.colors.surface }]}
                >
                  <View style={[styles.typeIconBox, active && { backgroundColor: t.color }]}>
                    <t.Icon size={18} color={active ? theme.colors.surface : theme.colors.textSecondary} strokeWidth={3} />
                  </View>
                  <Text style={[styles.typeLabel, active && { color: theme.colors.textPrimary }]}>{t.label}</Text>
                  <Text style={styles.typeDesc}>{t.desc.toUpperCase()}</Text>
                  {active && <View style={[styles.activeIndicator, { backgroundColor: t.color }]} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Timer Specific: Linked Routine */}
        {habitType === 'timer' && (
          <View style={styles.controlBlock}>
            <View style={styles.blockHeader}>
              <TimerIcon size={12} color={theme.colors.primary} strokeWidth={3} />
              <Text style={styles.blockLabel}>LINKED FOCUS ROUTINE</Text>
            </View>
            <View style={styles.routineList}>
              {focusTasks.map((task) => {
                const isSelected = linkedRoutineId === task.id;
                return (
                  <TouchableOpacity
                    key={task.id}
                    onPress={() => setLinkedRoutineId(task.id)}
                    style={[styles.routineCard, isSelected && styles.routineCardActive]}
                  >
                    <View style={styles.routineInfo}>
                      <Text style={[styles.routineName, isSelected && styles.routineTextActive]}>{task.name.toUpperCase()}</Text>
                      <Text style={[styles.routineMeta, isSelected && styles.routineTextActive]}>{task.focus}M FOCUS • {task.break}M BREAK</Text>
                    </View>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleActive]}>
                      {isSelected && <Check size={12} color={theme.colors.surface} strokeWidth={4} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
              {focusTasks.length === 0 && (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateText}>NO ROUTINES DEFINED IN SETTINGS</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Section: Habit Logic Specifics */}
        {habitType === 'counter' && (
          <View style={styles.controlBlock}>
            <View style={styles.blockHeader}>
              <Hash size={12} color={theme.colors.primary} strokeWidth={3} />
              <Text style={styles.blockLabel}>QUANTITATIVE TARGET</Text>
            </View>
            <View style={styles.counterBox}>
              <View style={styles.counterPrimary}>
                <TouchableOpacity onPress={() => setCounterTarget(t => Math.max(1, t - 1))} style={styles.mathBtn}><Text style={styles.mathText}>-</Text></TouchableOpacity>
                <Text style={styles.counterValue}>{counterTarget}</Text>
                <TouchableOpacity onPress={() => setCounterTarget(t => Math.min(99, t + 1))} style={styles.mathBtn}><Text style={styles.mathText}>+</Text></TouchableOpacity>
              </View>
              <View style={styles.counterDivider} />
              <TextInput 
                style={styles.unitInput} 
                value={counterUnit} 
                onChangeText={(v) => setCounterUnit(v.toUpperCase())} 
                placeholder="UNIT" 
              />
            </View>
          </View>
        )}

        {/* Section: Iconography */}
        <View style={styles.controlBlock}>
          <View style={styles.blockHeader}>
            <Target size={12} color={theme.colors.primary} strokeWidth={3} />
            <Text style={styles.blockLabel}>VISUAL IDENTIFIER</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.iconStrip}>
            {HABIT_ICONS.map((i) => (
              <TouchableOpacity
                key={i.name}
                onPress={() => setIconName(i.name)}
                style={[styles.iconChip, iconName === i.name && styles.iconChipActive]}
              >
                <i.Icon size={22} color={iconName === i.name ? theme.colors.surface : theme.colors.textPrimary} strokeWidth={2.5} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Section: Temporal Logic */}
        <View style={styles.controlBlock}>
          <View style={styles.blockHeader}>
            <Calendar size={12} color={theme.colors.primary} strokeWidth={3} />
            <Text style={styles.blockLabel}>TEMPORAL FREQUENCY</Text>
          </View>
          <View style={styles.daysRow}>
            {["M", "T", "W", "T", "F", "S", "S"].map((day, i) => {
              const active = repeatDays.includes(i);
              return (
                <TouchableOpacity 
                  key={i} 
                  onPress={() => toggleDay(i)}
                  style={[styles.dayCircle, active && styles.dayCircleActive]}
                >
                  <Text style={[styles.dayText, active && styles.dayTextActive]}>{day}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.controlBlock}>
          <View style={styles.blockHeader}>
            <Clock size={12} color={theme.colors.primary} strokeWidth={3} />
            <Text style={styles.blockLabel}>PRECISION SCHEDULING</Text>
          </View>
          <TacticalScheduler
            hour={reminderHour} minute={reminderMinute}
            setTime={(h, m) => { setReminderHour(h); setReminderMinute(m); }}
            reminderEnabled={reminderEnabled} setReminderEnabled={setReminderEnabled}
            onSyncCalendar={() => onSyncCalendar(title, reminderHour, reminderMinute)}
            calendarSyncing={calendarSyncing} lastSyncLabel={lastSyncLabel} showDate={false}
          />
        </View>

        {/* Final Execution */}
        <TouchableOpacity style={styles.deployBtn} onPress={handleSave}>
          <Text style={styles.deployBtnText}>{mode === 'add' ? "INITIALIZE HABIT" : "UPDATE HABIT"}</Text>
          <View style={styles.deployBtnIcon}><Check size={20} color={theme.colors.textPrimary} strokeWidth={4} /></View>
        </TouchableOpacity>
        
        <View style={{ height: 40 }} />
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  sheetBg: { backgroundColor: theme.colors.background, borderRadius: 40, borderWidth: 2, borderColor: theme.colors.textPrimary },
  sheetHandle: { backgroundColor: theme.colors.textPrimary, width: 50, height: 5, borderRadius: 10, marginTop: 10 },
  sheetContent: { paddingHorizontal: 20, paddingTop: 10 },

  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 24, marginTop: 10 },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.surface, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center", borderBottomWidth: 4 },
  headerTitleContainer: { alignItems: "center" },
  headerTitle: { fontSize: 18, fontWeight: "900", color: theme.colors.textPrimary, letterSpacing: 1 },
  headerSubtitle: { fontSize: 8, fontWeight: "800", color: theme.colors.textSecondary, letterSpacing: 2, marginTop: 2 },

  heroSection: { flexDirection: "row", alignItems: "center", backgroundColor: theme.colors.surface, padding: 16, borderRadius: 24, borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 6, marginBottom: 24 },
  heroIconContainer: { width: 70, height: 70, borderRadius: 20, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center" },
  heroTextContainer: { flex: 1, marginLeft: 16 },
  heroInput: { fontSize: 22, fontWeight: "900", color: theme.colors.textPrimary, padding: 0 },
  heroBadge: { alignSelf: "flex-start", backgroundColor: "rgba(0,0,0,0.05)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, marginTop: 6 },
  heroBadgeText: { fontSize: 9, fontWeight: "900", color: theme.colors.textSecondary, letterSpacing: 1 },

  controlBlock: { marginBottom: 24 },
  blockHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12, marginLeft: 4 },
  blockLabel: { fontSize: 10, fontWeight: "900", color: theme.colors.textSecondary, letterSpacing: 1.5 },
  
  typeGrid: { flexDirection: "row", gap: 10 },
  typeCard: { flex: 1, backgroundColor: theme.colors.surfaceMuted, borderWidth: 2, borderColor: theme.colors.textPrimary, borderRadius: 18, padding: 12, borderBottomWidth: 4, alignItems: "center" },
  typeIconBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: theme.colors.background, borderWidth: 1.5, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  typeLabel: { fontSize: 10, fontWeight: "900", color: theme.colors.textSecondary },
  typeDesc: { fontSize: 7, fontWeight: "800", color: theme.colors.textSecondary, marginTop: 2, textAlign: "center" },
  activeIndicator: { position: "absolute", top: -6, right: -6, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: theme.colors.textPrimary },

  routineList: { gap: 10 },
  routineCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface, borderWidth: 2, borderColor: theme.colors.textPrimary, borderRadius: 16, padding: 14, borderBottomWidth: 4 },
  routineCardActive: { backgroundColor: theme.colors.textPrimary, borderColor: theme.colors.textPrimary },
  routineInfo: { flex: 1 },
  routineName: { fontSize: 14, fontWeight: '900', color: theme.colors.textPrimary, letterSpacing: 0.5 },
  routineMeta: { fontSize: 9, fontWeight: '800', color: theme.colors.textSecondary, marginTop: 2, letterSpacing: 0.5 },
  routineTextActive: { color: theme.colors.surface },
  radioCircle: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background },
  radioCircleActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.surface },

  iconStrip: { gap: 12, paddingVertical: 4, paddingRight: 20 },
  iconChip: { width: 54, height: 54, borderRadius: 16, backgroundColor: theme.colors.surface, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center", borderBottomWidth: 4 },
  iconChipActive: { backgroundColor: theme.colors.textPrimary, borderColor: theme.colors.textPrimary },

  counterBox: { flexDirection: "row", backgroundColor: theme.colors.surface, borderWidth: 2, borderColor: theme.colors.textPrimary, borderRadius: 20, padding: 16, borderBottomWidth: 6 },
  counterPrimary: { flex: 1.2, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  counterDivider: { width: 2, backgroundColor: theme.colors.textPrimary, opacity: 0.1, marginHorizontal: 16 },
  counterValue: { fontSize: 32, fontWeight: "900", color: theme.colors.textPrimary },
  mathBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: theme.colors.background, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center", borderBottomWidth: 3 },
  mathText: { fontSize: 20, fontWeight: "900", color: theme.colors.textPrimary },
  unitInput: { flex: 1, fontSize: 16, fontWeight: "900", color: theme.colors.textPrimary },

  daysRow: { flexDirection: "row", justifyContent: "space-between", backgroundColor: theme.colors.surface, padding: 12, borderRadius: 20, borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 5 },
  dayCircle: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.background },
  dayCircleActive: { backgroundColor: theme.colors.textPrimary },
  dayText: { fontSize: 12, fontWeight: "900", color: theme.colors.textPrimary },
  dayTextActive: { color: theme.colors.surface },

  deployBtn: { backgroundColor: theme.colors.primary, flexDirection: "row", alignItems: "center", justifyContent: "center", borderRadius: 24, paddingVertical: 20, borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 8, marginTop: 10 },
  deployBtnText: { fontSize: 18, fontWeight: "900", color: theme.colors.textPrimary, letterSpacing: 1, marginRight: 12 },
  deployBtnIcon: { backgroundColor: theme.colors.surface, width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center" },
  emptyState: { padding: 20, alignItems: 'center', backgroundColor: theme.colors.surfaceMuted, borderRadius: 16, borderWidth: 2, borderColor: theme.colors.textPrimary, borderStyle: 'dashed' },
  emptyStateText: { fontSize: 10, fontWeight: '900', color: theme.colors.textSecondary, letterSpacing: 1 }
});
