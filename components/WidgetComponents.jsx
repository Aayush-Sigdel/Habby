import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  TextInput,
  TouchableOpacity,
  Switch,
  Alert,
} from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import {
  BottomSheetModal,
  BottomSheetView,
  BottomSheetBackdrop,
} from "@gorhom/bottom-sheet";

import {
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Edit2,
  Timer,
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
  Bell,
  ChevronUp,
  ChevronDown,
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
  GripVertical,
  ArrowUp,
  ArrowDown,
} from "lucide-react-native";
import theme from "../constants/theme";

// ─────────────────────────────────────────
//  Icon map
// ─────────────────────────────────────────

export const WIDGET_ICONS = [
  { name: "list",     Icon: List },
  { name: "note",     Icon: FileText },
  { name: "calendar", Icon: Calendar },
  { name: "heart",    Icon: Heart },
  { name: "cart",     Icon: ShoppingCart },
  { name: "book",     Icon: BookOpen },
  { name: "star",     Icon: Star },
  { name: "inbox",    Icon: Inbox },
  { name: "alert",    Icon: AlertTriangle },
  { name: "tasks",    Icon: ClipboardList },
  { name: "activity", Icon: Activity },
  { name: "coffee",   Icon: Coffee },
  { name: "target",   Icon: Target },
  { name: "zap",      Icon: Zap },
  { name: "moon",     Icon: Moon },
  { name: "sun",      Icon: Sun },
  { name: "dumbbell", Icon: Dumbbell },
  { name: "briefcase",Icon: Briefcase },
  { name: "music",    Icon: Music },
  { name: "wallet",   Icon: Wallet },
  { name: "camera",   Icon: Camera },
];

const ICON_MAP = Object.fromEntries(WIDGET_ICONS.map(({ name, Icon }) => [name, Icon]));
const resolveIcon = (iconName) => ICON_MAP[iconName] || List;

// ==========================================
// --- TASK ROW (inside a List Widget) ---
// ==========================================

const TaskRow = ({ task, onToggle, onPress }) => (
  <Pressable style={styles.taskRow} onPress={() => onPress(task)}>
    <Pressable onPress={() => onToggle(task.id)} hitSlop={8} style={styles.taskRowCheckWrap}>
      {task.completed ? (
        <View style={styles.taskRowCheckActive}>
          <Check color={theme.colors.surface} size={12} strokeWidth={4} />
        </View>
      ) : (
        <View style={styles.taskRowCheckInactive} />
      )}
    </Pressable>
    <Text
      style={[styles.taskRowTitle, task.completed && styles.taskRowCompleted]}
      numberOfLines={2}
    >
      {task.title.toUpperCase()}
    </Text>
  </Pressable>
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
  onSwipeableWillOpen,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
}) => {
  const isListWidget = widget.type === "list";
  const WidgetIcon = resolveIcon(widget.iconName);
  const swipeableRef = useRef(null);

  const handleEdit = () => {
    swipeableRef.current?.close();
    onEditWidget?.(widget);
  };

  const handleDelete = () => {
    swipeableRef.current?.close();
    Alert.alert(
      "Delete Widget",
      "Are you sure you want to delete this widget?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => onDeleteWidget?.(widget.id) }
      ]
    );
  };

  const renderLeftActions = () => (
    <View style={styles.leftSwipeActions}>
      <View style={styles.moveVerticalBox}>
        <Pressable 
          style={styles.moveBtnVertical} 
          onPress={() => { swipeableRef.current?.close(); onMoveUp?.(); }}
          disabled={!canMoveUp}
        >
          <ArrowUp color={canMoveUp ? theme.colors.surface : "rgba(255,255,255,0.3)"} size={18} strokeWidth={3} />
        </Pressable>
        <View style={styles.moveDivider} />
        <Pressable 
          style={styles.moveBtnVertical} 
          onPress={() => { swipeableRef.current?.close(); onMoveDown?.(); }}
          disabled={!canMoveDown}
        >
          <ArrowDown color={canMoveDown ? theme.colors.surface : "rgba(255,255,255,0.3)"} size={18} strokeWidth={3} />
        </Pressable>
      </View>
    </View>
  );

  const renderRightActions = () => (
    <View style={styles.swipeActions}>
      <Pressable style={styles.editAction} onPress={handleEdit}>
        <Edit2 color={theme.colors.surface} size={18} strokeWidth={3} />
      </Pressable>
      <Pressable style={styles.deleteAction} onPress={handleDelete}>
        <Trash2 color={theme.colors.surface} size={18} strokeWidth={3} />
      </Pressable>
    </View>
  );

  return (
    <Swipeable
      ref={swipeableRef}
      renderLeftActions={renderLeftActions}
      renderRightActions={renderRightActions}
      overshootLeft={false}
      overshootRight={false}
      friction={2}
      onSwipeableWillOpen={() => onSwipeableWillOpen?.(swipeableRef.current)}
    >
      <View style={styles.card}>
        {/* Card Header */}
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={styles.iconBox}>
              <WidgetIcon size={18} color={theme.colors.textPrimary} strokeWidth={2.5} />
            </View>
            <Text style={styles.cardTitle}>{widget.title.toUpperCase()}</Text>
          </View>
          
          <View style={styles.headerRightControls}>
            {isListWidget && (
              <Pressable
                style={styles.addButton}
                onPress={() => onAddTask(widget.id)}
                hitSlop={10}
              >
                <Plus color={theme.colors.textPrimary} size={18} strokeWidth={3} />
              </Pressable>
            )}
          </View>
        </View>

        {/* Card Body */}
        {isListWidget ? (
          widget.items.length > 0 && (
            <View style={styles.listBody}>
              <View style={styles.listDivider} />
              {widget.items.map((task, index) => (
                <React.Fragment key={task.id}>
                  <TaskRow
                    task={task}
                    onToggle={(taskId) => onToggleTask(widget.id, taskId)}
                    onPress={(t) => onTaskPress(widget.id, t)}
                  />
                  {index < widget.items.length - 1 && (
                    <View style={styles.taskDivider} />
                  )}
                </React.Fragment>
              ))}
            </View>
          )
        ) : (
          <View style={styles.noteBody}>
            <TextInput
              style={styles.noteInput}
              placeholder={(widget.placeholder || "Write something...").toUpperCase()}
              placeholderTextColor={theme.colors.textSecondary}
              value={widget.content}
              onChangeText={(text) => onUpdateNote(widget.id, text)}
              multiline
              textAlignVertical="top"
            />
            <Edit2 color={theme.colors.textSecondary} size={14} strokeWidth={2.5} style={styles.noteEditIcon} />
          </View>
        )}
      </View>
    </Swipeable>
  );
};

// ==========================================
// --- TASK OPTIONS MODAL (BottomSheetModal) ---
// ==========================================

export const TaskOptionsModal = React.forwardRef(function TaskOptionsModal(
  { task, onSave, onDelete },
  ref
) {
  const [title, setTitle] = useState(task?.title || "");
  const [reminderEnabled, setReminderEnabled] = useState(
    task?.reminder?.enabled || false
  );
  const [hour, setHour] = useState(task?.reminder?.hour ?? 9);
  const [minute, setMinute] = useState(task?.reminder?.minute ?? 0);
  const [ampm, setAmPm] = useState(task?.reminder?.ampm || "AM");

  // Sync form whenever a different task is opened
  useEffect(() => {
    setTitle(task?.title || "");
    setReminderEnabled(task?.reminder?.enabled || false);
    setHour(task?.reminder?.hour ?? 9);
    setMinute(task?.reminder?.minute ?? 0);
    setAmPm(task?.reminder?.ampm || "AM");
  }, [task?.id]);

  const snapPoints = useMemo(() => ["75%"], []);

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
      />
    ),
    []
  );

  const handleSave = () => {
    if (!title.trim()) return;
    onSave({
      ...task,
      title: title.trim(),
      reminder: reminderEnabled
        ? { enabled: true, hour, minute, ampm }
        : { enabled: false },
    });
    ref.current?.dismiss();
  };

  const handleDelete = () => {
    onDelete(task?.id);
    ref.current?.dismiss();
  };

  return (
    <BottomSheetModal
      ref={ref}
      index={0}
      snapPoints={snapPoints}
      backdropComponent={renderBackdrop}
      backgroundStyle={styles.sheetBg}
      handleIndicatorStyle={styles.sheetHandle}
      enableDynamicSizing={false}
    >
      <BottomSheetView style={styles.sheetContent}>
        {/* Header */}
        <Text style={styles.sheetTitle}>TASK DETAILS</Text>

        {/* Title Input */}
        <Text style={styles.sheetFieldLabel}>TITLE</Text>
        <TextInput
          style={styles.sheetInput}
          value={title}
          onChangeText={setTitle}
          placeholder="TASK NAME"
          placeholderTextColor={theme.colors.textSecondary}
          autoCapitalize="sentences"
        />

        {/* Reminder Toggle */}
        <View style={styles.reminderToggleRow}>
          <View style={styles.reminderToggleLeft}>
            <View
              style={[
                styles.reminderIconBox,
                reminderEnabled && styles.reminderIconBoxActive,
              ]}
            >
              <Bell
                size={16}
                color={
                  reminderEnabled
                    ? theme.colors.surface
                    : theme.colors.textPrimary
                }
                strokeWidth={3}
              />
            </View>
            <Text style={styles.reminderToggleLabel}>REMINDER</Text>
          </View>
          <Switch
            value={reminderEnabled}
            onValueChange={setReminderEnabled}
            trackColor={{
              false: theme.colors.surfaceMuted,
              true: theme.colors.textPrimary,
            }}
            thumbColor={theme.colors.surface}
          />
        </View>

        {/* Time Picker */}
        {reminderEnabled && (
          <View style={styles.timePickerBox}>
            {/* Hour */}
            <View style={styles.timeCol}>
              <Pressable
                style={styles.timeArrow}
                onPress={() => setHour((h) => (h % 12) + 1)}
              >
                <ChevronUp size={20} color={theme.colors.textPrimary} strokeWidth={3} />
              </Pressable>
              <Text style={styles.timeVal}>{String(hour).padStart(2, "0")}</Text>
              <Pressable
                style={styles.timeArrow}
                onPress={() => setHour((h) => (h === 1 ? 12 : h - 1))}
              >
                <ChevronDown size={20} color={theme.colors.textPrimary} strokeWidth={3} />
              </Pressable>
            </View>

            <Text style={styles.timeSep}>:</Text>

            {/* Minute */}
            <View style={styles.timeCol}>
              <Pressable
                style={styles.timeArrow}
                onPress={() => setMinute((m) => (m + 5) % 60)}
              >
                <ChevronUp size={20} color={theme.colors.textPrimary} strokeWidth={3} />
              </Pressable>
              <Text style={styles.timeVal}>
                {String(minute).padStart(2, "0")}
              </Text>
              <Pressable
                style={styles.timeArrow}
                onPress={() => setMinute((m) => (m - 5 + 60) % 60)}
              >
                <ChevronDown size={20} color={theme.colors.textPrimary} strokeWidth={3} />
              </Pressable>
            </View>

            {/* AM / PM */}
            <Pressable
              style={styles.ampmBtn}
              onPress={() => setAmPm((v) => (v === "AM" ? "PM" : "AM"))}
            >
              <Text style={styles.ampmText}>{ampm}</Text>
            </Pressable>
          </View>
        )}

        <View style={{ flex: 1 }} />

        {/* Save */}
        <TouchableOpacity style={styles.sheetSaveBtn} onPress={handleSave}>
          <Text style={styles.sheetSaveBtnText}>SAVE CHANGES</Text>
        </TouchableOpacity>

        {/* Delete */}
        <TouchableOpacity style={styles.sheetDeleteBtn} onPress={handleDelete}>
          <Trash2 size={16} color={theme.colors.danger} strokeWidth={3} />
          <Text style={styles.sheetDeleteBtnText}>DELETE TASK</Text>
        </TouchableOpacity>
      </BottomSheetView>
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  /* ---- Swipe Actions ---- */
  leftSwipeActions: {
    marginRight: 8,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    backgroundColor: theme.colors.textPrimary,
  },
  moveVerticalBox: {
    width: 60,
    flex: 1,
    flexDirection: "column",
  },
  moveBtnVertical: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  moveDivider: {
    height: 2,
    backgroundColor: "rgba(255,255,255,0.1)",
    marginHorizontal: 10,
  },
  swipeActions: {
    flexDirection: "row",
    alignItems: "stretch",
    marginBottom: 0,
    marginLeft: 8,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  editAction: {
    backgroundColor: theme.colors.textPrimary,
    justifyContent: "center",
    alignItems: "center",
    width: 60,
  },
  deleteAction: {
    backgroundColor: theme.colors.danger,
    justifyContent: "center",
    alignItems: "center",
    width: 60,
  },

  /* ---- Widget Card ---- */
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 0,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  cardActive: {
    opacity: 0.9,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  headerRightControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  iconActionBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceMuted,
  },
  dragHandle: {
    padding: 6,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 3,
    justifyContent: "center",
    alignItems: "center",
  },
  cardTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    flexShrink: 1,
    letterSpacing: 0.5,
  },
  addButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 3,
    justifyContent: "center",
    alignItems: "center",
  },

  /* ---- List Widget ---- */
  listDivider: {
    height: 2,
    backgroundColor: theme.colors.textPrimary,
    opacity: 0.1,
    marginTop: 12,
    marginBottom: 6,
  },
  listBody: {},
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  taskRowCheckWrap: {
    justifyContent: "center",
    alignItems: "center",
  },
  taskRowCheckInactive: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  taskRowCheckActive: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  taskRowTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    fontWeight: "800",
    flex: 1,
    letterSpacing: 0.5,
  },
  taskRowCompleted: {
    color: theme.colors.textSecondary,
    textDecorationLine: "line-through",
  },
  taskDivider: {
    height: 2,
    backgroundColor: theme.colors.textPrimary,
    opacity: 0.1,
    marginLeft: 30,
  },

  /* ---- Note Widget ---- */
  noteBody: {
    marginTop: 12,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 10,
    padding: 14,
    minHeight: 80,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  noteInput: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 20,
    flex: 1,
    paddingRight: 16,
    letterSpacing: 0.5,
  },
  noteEditIcon: {
    position: "absolute",
    bottom: 10,
    right: 10,
  },

  /* ---- Task Bottom Sheet ---- */
  sheetBg: {
    backgroundColor: theme.colors.background,
    borderRadius: 20,
  },
  sheetHandle: {
    backgroundColor: theme.colors.textPrimary,
    width: 40,
    height: 5,
    borderRadius: 2.5,
  },
  sheetContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 30,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    textAlign: "center",
    marginBottom: 20,
    letterSpacing: 1,
  },
  sheetFieldLabel: {
    fontSize: 11,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
    marginBottom: 6,
  },
  sheetInput: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    marginBottom: 20,
  },
  reminderToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: theme.colors.surfaceMuted,
    padding: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    marginBottom: 16,
  },
  reminderToggleLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  reminderIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 3,
    justifyContent: "center",
    alignItems: "center",
  },
  reminderIconBoxActive: {
    backgroundColor: theme.colors.textPrimary,
  },
  reminderToggleLabel: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  timePickerBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    padding: 16,
    gap: 10,
    marginBottom: 20,
  },
  timeCol: {
    alignItems: "center",
    gap: 4,
  },
  timeArrow: {
    padding: 4,
  },
  timeVal: {
    fontSize: 32,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    minWidth: 48,
    textAlign: "center",
  },
  timeSep: {
    fontSize: 32,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 4,
  },
  ampmBtn: {
    backgroundColor: theme.colors.textPrimary,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginLeft: 6,
    transform: [{ rotate: "2deg" }],
  },
  ampmText: {
    color: theme.colors.surface,
    fontWeight: "900",
    fontSize: 12,
  },
  sheetSaveBtn: {
    backgroundColor: theme.colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    marginBottom: 12,
  },
  sheetSaveBtnText: {
    color: theme.colors.textPrimary,
    fontWeight: "900",
    fontSize: 14,
    letterSpacing: 1,
  },
  sheetDeleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: theme.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  sheetDeleteBtnText: {
    color: theme.colors.danger,
    fontWeight: "900",
    fontSize: 12,
    letterSpacing: 1,
  },
});
