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
  Pressable,
  TextInput,
  TouchableOpacity,
  Alert,
  Platform,
  ScrollView,
} from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import {
  BottomSheetModal,
  BottomSheetView,
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";

import {
  Plus,
  Trash2,
  Edit2,
  List,
  FileText,
  Calendar,
  Heart,
  ShoppingCart,
  BookOpen,
  Star,
  Inbox,
  AlertTriangle,
  ClipboardList,
  Check,
  Activity,
  Coffee,
  Target,
  Zap,
  Moon,
  Sun,
  Dumbbell,
  Briefcase,
  Music,
  Wallet,
  Camera,
  ArrowUp,
  ArrowDown,
  X,
  ChevronRight,
} from "lucide-react-native";
import theme from "../constants/theme";
import { TacticalScheduler } from "./Common/TacticalScheduler";

// ─────────────────────────────────────────
//  Icon map
// ─────────────────────────────────────────

export const WIDGET_ICONS = [
  { name: "list", Icon: List },
  { name: "note", Icon: FileText },
  { name: "calendar", Icon: Calendar },
  { name: "heart", Icon: Heart },
  { name: "cart", Icon: ShoppingCart },
  { name: "book", Icon: BookOpen },
  { name: "star", Icon: Star },
  { name: "inbox", Icon: Inbox },
  { name: "alert", Icon: AlertTriangle },
  { name: "tasks", Icon: ClipboardList },
  { name: "activity", Icon: Activity },
  { name: "coffee", Icon: Coffee },
  { name: "target", Icon: Target },
  { name: "zap", Icon: Zap },
  { name: "moon", Icon: Moon },
  { name: "sun", Icon: Sun },
  { name: "dumbbell", Icon: Dumbbell },
  { name: "briefcase", Icon: Briefcase },
  { name: "music", Icon: Music },
  { name: "wallet", Icon: Wallet },
  { name: "camera", Icon: Camera },
];

const ICON_MAP = Object.fromEntries(
  WIDGET_ICONS.map(({ name, Icon }) => [name, Icon || List]),
);
const resolveIcon = (iconName) => ICON_MAP[iconName] || List;

// ==========================================
// --- TASK ROW (inside a List Widget) ---
// ==========================================

const TaskRow = ({ task, onToggle, onPress }) => (
  <TouchableOpacity style={styles.taskRow} onPress={() => onPress(task)} activeOpacity={0.7}>
    <TouchableOpacity
      onPress={() => onToggle(task.id)}
      hitSlop={8}
      style={[styles.taskCheckContainer, task.completed && styles.taskCheckActive]}
    >
      {task.completed && <Check color={theme.colors.surface} size={12} strokeWidth={5} />}
    </TouchableOpacity>
    <Text
      style={[styles.taskRowTitle, task.completed && styles.taskRowCompleted]}
      numberOfLines={2}
    >
      {task.title.toUpperCase()}
    </Text>
    <ChevronRight size={14} color={theme.colors.textSecondary} strokeWidth={3} />
  </TouchableOpacity>
);

// ==========================================
// --- WIDGET CARD ---
// ==========================================

export const WidgetCard = ({
  widget,
  onToggleTask,
  onTaskPress,
  onAddTask,
  onUpdateNote,
  onDeleteWidget,
  onEditWidget,
  onClearCompleted,
  onSwipeableWillOpen,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
}) => {
  const isListWidget = widget.type === "list";
  const WidgetIcon = resolveIcon(widget.iconName);
  const swipeableRef = useRef(null);

  const tasks = widget.items || [];
  const pendingCount = tasks.filter(t => !t.completed).length;
  const completedCount = tasks.length - pendingCount;

  const renderLeftActions = () => (
    <View style={styles.leftSwipeActions}>
      <View style={styles.moveVerticalBox}>
        <TouchableOpacity 
          style={[styles.moveBtnVertical, !canMoveUp && styles.actionDisabled]} 
          onPress={() => { swipeableRef.current?.close(); onMoveUp?.(); }}
          disabled={!canMoveUp}
        >
          <ArrowUp color={theme.colors.surface} size={18} strokeWidth={3} />
        </TouchableOpacity>
        <View style={styles.moveDivider} />
        <TouchableOpacity 
          style={[styles.moveBtnVertical, !canMoveDown && styles.actionDisabled]} 
          onPress={() => { swipeableRef.current?.close(); onMoveDown?.(); }}
          disabled={!canMoveDown}
        >
          <ArrowDown color={theme.colors.surface} size={18} strokeWidth={3} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <Swipeable
      ref={swipeableRef}
      renderLeftActions={renderLeftActions}
      renderRightActions={() => (
        <View style={styles.swipeActions}>
          <TouchableOpacity 
            style={styles.editAction} 
            onPress={() => { swipeableRef.current?.close(); onEditWidget?.(widget); }}
          >
            <Edit2 color={theme.colors.surface} size={18} strokeWidth={3} />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.deleteAction} 
            onPress={() => { swipeableRef.current?.close(); onDeleteWidget?.(widget.id); }}
          >
            <Trash2 color={theme.colors.surface} size={18} strokeWidth={3} />
          </TouchableOpacity>
        </View>
      )}
      overshootLeft={false}
      overshootRight={false}
      friction={2}
      onSwipeableWillOpen={() => onSwipeableWillOpen?.(swipeableRef.current)}
    >
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={styles.iconBox}>
              <WidgetIcon size={18} color={theme.colors.textPrimary} strokeWidth={2.5} />
            </View>
            <View>
              <Text style={styles.cardTitle}>{widget.title.toUpperCase()}</Text>
              {isListWidget && (
                <Text style={styles.cardMeta}>{pendingCount} PENDING OBJECTIVES</Text>
              )}
            </View>
          </View>
          
          <View style={styles.cardHeaderRight}>
            {isListWidget && completedCount > 0 && (
              <TouchableOpacity 
                style={styles.clearBtn} 
                onPress={() => onClearCompleted?.(widget.id)}
                hitSlop={8}
              >
                <Trash2 color={theme.colors.textPrimary} size={14} strokeWidth={2.5} />
              </TouchableOpacity>
            )}
            {isListWidget && (
              <TouchableOpacity style={styles.cardAddBtn} onPress={() => onAddTask(widget.id)}>
                <Plus color={theme.colors.textPrimary} size={18} strokeWidth={3} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {isListWidget ? (
          <View style={styles.listContainer}>
            {widget.items.map((task) => (
              <TaskRow 
                key={task.id} 
                task={task} 
                onToggle={(taskId) => onToggleTask(widget.id, taskId)} 
                onPress={(t) => onTaskPress(widget.id, t)} 
              />
            ))}
            {widget.items.length === 0 && (
              <View style={styles.emptyTasksBox}>
                <Text style={styles.emptyTasksText}>NO TASKS DEPLOYED.</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.noteContainer}>
            <TextInput
              style={styles.noteInput}
              placeholder="CAPTURE INTEL..."
              placeholderTextColor={theme.colors.textSecondary}
              value={widget.content}
              onChangeText={(text) => onUpdateNote(widget.id, text)}
              multiline
              textAlignVertical="top"
            />
          </View>
        )}
      </View>
    </Swipeable>
  );
};

// ==========================================
// --- TASK EDITOR SHEET ---
// ==========================================

export const TaskEditorSheet = React.forwardRef(function TaskEditorSheet(
  { mode = "add", task, onSave, onSyncCalendar, calendarSyncing, lastSyncLabel, onDelete },
  ref,
) {
  const [title, setTitle] = useState("");
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(9);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [taskDate, setTaskDate] = useState(new Date());

  useEffect(() => {
    if (task) {
      setTitle(task.title || "");
      setReminderEnabled(task.reminder?.enabled || false);
      setReminderHour(task.reminder?.hour ?? 9);
      setReminderMinute(task.reminder?.minute ?? 0);
      setTaskDate(new Date());
    } else {
      setTitle(""); setReminderEnabled(false); setReminderHour(9); setReminderMinute(0); setTaskDate(new Date());
    }
  }, [task]);

  return (
    <BottomSheetModal
      ref={ref}
      index={0}
      snapPoints={["88%"]}
      backdropComponent={(p) => <BottomSheetBackdrop {...p} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.6} />}
      backgroundStyle={styles.sheetBg}
    >
      <BottomSheetScrollView contentContainerStyle={styles.sheetContent}>
        <View style={styles.proHeader}>
          <TouchableOpacity onPress={() => ref.current?.dismiss()} style={styles.proCloseBtn}>
            <X size={20} color={theme.colors.textPrimary} strokeWidth={3} />
          </TouchableOpacity>
          <View style={styles.proHeaderTitleContainer}>
            <Text style={styles.proSheetTitle}>{mode === "add" ? "NEW OBJECTIVE" : "TASK CONFIG"}</Text>
            <Text style={styles.proSheetSubtitle}>OPERATIONAL TARGET SETUP</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.proSection}>
          <Text style={styles.proSectionLabel}>TASK IDENTIFIER</Text>
          <TextInput 
            style={styles.proInput} 
            value={title} 
            onChangeText={setTitle} 
            placeholder="DEFINE OBJECTIVE..." 
            placeholderTextColor="rgba(0,0,0,0.3)"
          />
        </View>

        <View style={styles.proSection}>
          <Text style={styles.proSectionLabel}>TEMPORAL ALLOCATION</Text>
          <TacticalScheduler
            date={taskDate} setDate={setTaskDate} hour={reminderHour} minute={reminderMinute}
            setTime={(h, m) => { setReminderHour(h); setReminderMinute(m); }}
            reminderEnabled={reminderEnabled} setReminderEnabled={setReminderEnabled}
            onSyncCalendar={() => onSyncCalendar(title, taskDate, reminderHour, reminderMinute)}
            calendarSyncing={calendarSyncing} lastSyncLabel={lastSyncLabel} showDate={true}
          />
        </View>

        <TouchableOpacity 
          style={styles.proDeployBtn} 
          onPress={() => { onSave({ id: task?.id, title, reminder: { enabled: reminderEnabled, hour: reminderHour, minute: reminderMinute }, date: taskDate }); ref.current?.dismiss(); }}
        >
          <Text style={styles.proDeployBtnText}>DEPLOY TASK</Text>
          <View style={styles.proDeployIconBox}><Check size={20} color={theme.colors.textPrimary} strokeWidth={4} /></View>
        </TouchableOpacity>

        {mode === "edit" && (
          <TouchableOpacity style={styles.proAbortBtn} onPress={() => { onDelete(task.id); ref.current?.dismiss(); }}>
            <Trash2 size={16} color={theme.colors.danger} strokeWidth={3} />
            <Text style={styles.proAbortBtnText}>ABORT MISSION</Text>
          </TouchableOpacity>
        )}
        <View style={{ height: 40 }} />
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

// ==========================================
// --- WIDGET EDITOR SHEET ---
// ==========================================

export const WidgetEditorSheet = React.forwardRef(function WidgetEditorSheet(
  { mode = "add", widget, onSave },
  ref,
) {
  const [title, setTitle] = useState("");
  const [iconName, setIconName] = useState("list");
  const [type, setType] = useState("list");

  useEffect(() => {
    if (widget) {
      setTitle(widget.title || ""); setIconName(widget.iconName || "list"); setType(widget.type || "list");
    } else {
      setTitle(""); setIconName("list"); setType("list");
    }
  }, [widget]);

  return (
    <BottomSheetModal
      ref={ref}
      index={0}
      snapPoints={["68%"]}
      backdropComponent={(p) => <BottomSheetBackdrop {...p} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.6} />}
      backgroundStyle={styles.sheetBg}
    >
      <BottomSheetScrollView contentContainerStyle={styles.sheetContent}>
        <View style={styles.proHeader}>
          <TouchableOpacity onPress={() => ref.current?.dismiss()} style={styles.proCloseBtn}><X size={20} color={theme.colors.textPrimary} strokeWidth={3} /></TouchableOpacity>
          <View style={styles.proHeaderTitleContainer}>
            <Text style={styles.proSheetTitle}>{mode === "add" ? "INITIALIZE WIDGET" : "WIDGET CONFIG"}</Text>
            <Text style={styles.proSheetSubtitle}>SYSTEM COMPONENT SETUP</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.proSection}>
          <Text style={styles.proSectionLabel}>WIDGET IDENTIFIER</Text>
          <TextInput 
            style={styles.proInput} 
            value={title} 
            onChangeText={setTitle} 
            placeholder="NAME THIS COMPONENT..." 
            placeholderTextColor="rgba(0,0,0,0.3)"
          />
        </View>

        <View style={styles.proSection}>
          <Text style={styles.proSectionLabel}>REPRESENTATION ICON</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.proIconStrip}>
            {WIDGET_ICONS.map(({ name, Icon: PickIcon }) => (
              <TouchableOpacity key={name} onPress={() => setIconName(name)} style={[styles.proIconChip, iconName === name && styles.proIconChipActive]}>
                <PickIcon size={22} color={iconName === name ? theme.colors.surface : theme.colors.textPrimary} strokeWidth={2.5} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <TouchableOpacity 
          style={styles.proDeployBtn} 
          onPress={() => { onSave({ id: widget?.id, title, iconName, type }); ref.current?.dismiss(); }}
        >
          <Text style={styles.proDeployBtnText}>ACTIVATE WIDGET</Text>
          <View style={styles.proDeployIconBox}><Check size={20} color={theme.colors.textPrimary} strokeWidth={4} /></View>
        </TouchableOpacity>
        <View style={{ height: 40 }} />
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  card: { backgroundColor: theme.colors.surface, borderRadius: 24, padding: 18, borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 7, marginBottom: 12 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  cardHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  iconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.colors.surfaceMuted, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center", borderBottomWidth: 3 },
  cardTitle: { fontSize: 15, fontWeight: "900", color: theme.colors.textPrimary, letterSpacing: 0.2 },
  cardMeta: { fontSize: 8, fontWeight: "800", color: theme.colors.textSecondary, letterSpacing: 1, marginTop: 2 },
  cardHeaderRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardAddBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: theme.colors.primary, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center", borderBottomWidth: 3 },
  
  listContainer: { gap: 4 },
  taskRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: 1.5, borderTopColor: "rgba(0,0,0,0.05)" },
  taskCheckContainer: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: theme.colors.textPrimary, backgroundColor: theme.colors.primaryBg, alignItems: 'center', justifyContent: 'center' },
  taskCheckActive: { backgroundColor: theme.colors.textPrimary },
  taskRowTitle: { fontSize: 13, fontWeight: "800", color: theme.colors.textPrimary, flex: 1 },
  taskRowCompleted: { textDecorationLine: "line-through", color: theme.colors.textSecondary, opacity: 0.6 },
  
  noteContainer: { backgroundColor: theme.colors.surfaceMuted, borderRadius: 16, padding: 16, borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 4, minHeight: 120 },
  noteInput: { fontSize: 14, fontWeight: "700", color: theme.colors.textPrimary, lineHeight: 22 },
  emptyTasksBox: { paddingVertical: 20, alignItems: "center" },
  emptyTasksText: { fontSize: 10, fontWeight: "900", color: theme.colors.textSecondary, letterSpacing: 1, opacity: 0.5 },
  
  swipeActions: { flexDirection: "row", marginLeft: 12, marginBottom: 12 },
  leftSwipeActions: { 
    marginRight: 12, 
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
    backgroundColor: theme.colors.textPrimary,
  },
  moveVerticalBox: {
    width: 60,
    flex: 1,
  },
  moveBtnVertical: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  moveDivider: {
    height: 2,
    backgroundColor: "rgba(255,255,255,0.1)",
    marginHorizontal: 10,
  },
  actionDisabled: { opacity: 0.3 },
  editAction: { width: 60, backgroundColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center", borderRadius: 16, borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 5 },
  deleteAction: { width: 60, backgroundColor: theme.colors.danger, alignItems: "center", justifyContent: "center", borderRadius: 16, marginLeft: 10, borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 5 },
  clearBtn: { padding: 8, marginRight: 4, backgroundColor: theme.colors.surfaceMuted, borderRadius: 8, borderWidth: 1.5, borderColor: theme.colors.textPrimary },

  sheetBg: { backgroundColor: theme.colors.background, borderRadius: 40, borderWidth: 2, borderColor: theme.colors.textPrimary },
  sheetContent: { paddingHorizontal: 24, paddingTop: 12 },
  proHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 24, marginTop: 10 },
  proHeaderTitleContainer: { alignItems: "center" },
  proCloseBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.surface, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center", borderBottomWidth: 4 },
  proSheetTitle: { fontSize: 18, fontWeight: "900", color: theme.colors.textPrimary, letterSpacing: 1 },
  proSheetSubtitle: { fontSize: 8, fontWeight: "800", color: theme.colors.textSecondary, letterSpacing: 2, marginTop: 2 },
  proSection: { marginBottom: 24 },
  proSectionLabel: { fontSize: 10, fontWeight: "900", color: theme.colors.textSecondary, letterSpacing: 1.5, marginBottom: 12, marginLeft: 4 },
  proInput: { backgroundColor: theme.colors.surface, borderWidth: 2, borderColor: theme.colors.textPrimary, borderRadius: 18, padding: 18, fontSize: 16, fontWeight: "900", color: theme.colors.textPrimary, borderBottomWidth: 6 },
  proIconStrip: { gap: 14, paddingVertical: 4, paddingRight: 24 },
  proIconChip: { width: 56, height: 56, borderRadius: 18, backgroundColor: theme.colors.surface, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center", borderBottomWidth: 4 },
  proIconChipActive: { backgroundColor: theme.colors.textPrimary },
  proDeployBtn: { backgroundColor: theme.colors.primary, flexDirection: "row", alignItems: "center", justifyContent: "center", borderRadius: 24, paddingVertical: 20, borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 8, marginTop: 10 },
  proDeployBtnText: { fontSize: 18, fontWeight: "900", color: theme.colors.textPrimary, letterSpacing: 1, marginRight: 12 },
  proDeployIconBox: { backgroundColor: theme.colors.surface, width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: theme.colors.textPrimary, alignItems: "center", justifyContent: "center" },
  proAbortBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 18, paddingVertical: 16, borderRadius: 20, backgroundColor: theme.colors.surfaceMuted, borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 4 },
  proAbortBtnText: { fontSize: 12, fontWeight: "900", color: theme.colors.danger, letterSpacing: 1 }
});
