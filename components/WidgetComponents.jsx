import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  TextInput,
  TouchableOpacity,
  Switch,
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
];

const ICON_MAP = Object.fromEntries(WIDGET_ICONS.map(({ name, Icon }) => [name, Icon]));
const resolveIcon = (iconName) => ICON_MAP[iconName] || List;

// ==========================================
// --- TASK ROW (inside a List Widget) ---
// ==========================================

const TaskRow = ({ task, onToggle, onPress }) => (
  <Pressable style={styles.taskRow} onPress={() => onPress(task)}>
    <Pressable onPress={() => onToggle(task.id)} hitSlop={8}>
      {task.completed ? (
        <CheckCircle2 color={theme.colors.dark.textPrimary} size={19} />
      ) : (
        <Circle color={theme.colors.dark.textHint} size={19} />
      )}
    </Pressable>
    <Text
      style={[styles.taskRowTitle, task.completed && styles.taskRowCompleted]}
      numberOfLines={2}
    >
      {task.title}
    </Text>
  </Pressable>
);

// ==========================================
// --- WIDGET CARD (with swipe actions) ---
// ==========================================

export const WidgetCard = ({
  widget,
  onToggleTask,
  onTaskPress,
  onAddTask,
  onUpdateNote,
  onDeleteWidget,
  onEditWidget,
}) => {
  const isListWidget = widget.type === "list";
  const swipeableRef = useRef(null);
  const WidgetIcon = resolveIcon(widget.iconName);

  const handleEdit = () => {
    swipeableRef.current?.close();
    onEditWidget?.(widget);
  };

  const renderRightActions = () => (
    <View style={styles.swipeActions}>
      <Pressable style={styles.editAction} onPress={handleEdit}>
        <Edit2 color={theme.colors.dark.textSecondary} size={17} />
        <Text style={styles.actionLabel}>Edit</Text>
      </Pressable>
      <Pressable style={styles.deleteAction} onPress={() => onDeleteWidget?.(widget.id)}>
        <Trash2 color={theme.colors.dark.textMuted} size={17} />
        <Text style={styles.actionLabel}>Delete</Text>
      </Pressable>
    </View>
  );

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      overshootRight={false}
      friction={2}
    >
      <View style={styles.card}>
        {/* Card Header */}
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={styles.iconBox}>
              <WidgetIcon size={15} color={theme.colors.dark.iconMuted} strokeWidth={1.8} />
            </View>
            <Text style={styles.cardTitle}>{widget.title}</Text>
          </View>

          {isListWidget && (
            <Pressable
              style={styles.addButton}
              onPress={() => onAddTask(widget.id)}
              hitSlop={10}
            >
              <Plus color={theme.colors.dark.iconMuted} size={17} strokeWidth={2} />
            </Pressable>
          )}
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
              placeholder={widget.placeholder || "Write something..."}
              placeholderTextColor={theme.colors.dark.textHint}
              value={widget.content}
              onChangeText={(text) => onUpdateNote(widget.id, text)}
              multiline
              textAlignVertical="top"
            />
            <Edit2 color={theme.colors.dark.textHint} size={13} style={styles.noteEditIcon} />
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

  const snapPoints = useMemo(() => ["72%"], []);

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
        <Text style={styles.sheetTitle}>Task Details</Text>

        {/* Title Input */}
        <Text style={styles.sheetFieldLabel}>Title</Text>
        <TextInput
          style={styles.sheetInput}
          value={title}
          onChangeText={setTitle}
          placeholder="Task name"
          placeholderTextColor={theme.colors.dark.textHint}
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
                size={14}
                color={
                  reminderEnabled
                    ? theme.colors.white
                    : theme.colors.dark.textSecondary
                }
                strokeWidth={2}
              />
            </View>
            <Text style={styles.reminderToggleLabel}>Reminder</Text>
          </View>
          <Switch
            value={reminderEnabled}
            onValueChange={setReminderEnabled}
            trackColor={{
              false: theme.colors.dark.trackInactive,
              true: theme.colors.dark.trackActive,
            }}
            thumbColor={theme.colors.white}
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
                <ChevronUp size={20} color={theme.colors.dark.textSecondary} />
              </Pressable>
              <Text style={styles.timeVal}>{String(hour).padStart(2, "0")}</Text>
              <Pressable
                style={styles.timeArrow}
                onPress={() => setHour((h) => (h === 1 ? 12 : h - 1))}
              >
                <ChevronDown size={20} color={theme.colors.dark.textSecondary} />
              </Pressable>
            </View>

            <Text style={styles.timeSep}>:</Text>

            {/* Minute */}
            <View style={styles.timeCol}>
              <Pressable
                style={styles.timeArrow}
                onPress={() => setMinute((m) => (m + 5) % 60)}
              >
                <ChevronUp size={20} color={theme.colors.dark.textSecondary} />
              </Pressable>
              <Text style={styles.timeVal}>
                {String(minute).padStart(2, "0")}
              </Text>
              <Pressable
                style={styles.timeArrow}
                onPress={() => setMinute((m) => (m - 5 + 60) % 60)}
              >
                <ChevronDown size={20} color={theme.colors.dark.textSecondary} />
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

        {/* Save */}
        <TouchableOpacity style={styles.sheetSaveBtn} onPress={handleSave}>
          <Text style={styles.sheetSaveBtnText}>Save Changes</Text>
        </TouchableOpacity>

        {/* Delete */}
        <TouchableOpacity style={styles.sheetDeleteBtn} onPress={handleDelete}>
          <Trash2 size={15} color={theme.colors.danger} />
          <Text style={styles.sheetDeleteBtnText}>Delete Task</Text>
        </TouchableOpacity>
      </BottomSheetView>
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  /* ---- Swipe Actions ---- */
  swipeActions: {
    flexDirection: "row",
    alignItems: "stretch",
    marginBottom: 14,
    marginLeft: 10,
    borderRadius: 20,
    overflow: "hidden",
  },
  editAction: {
    backgroundColor: theme.colors.dark.surface,
    justifyContent: "center",
    alignItems: "center",
    width: 64,
    gap: 4,
  },
  deleteAction: {
    backgroundColor: theme.colors.dark.surfaceElevated,
    justifyContent: "center",
    alignItems: "center",
    width: 64,
    gap: 4,
  },
  actionLabel: {
    color: theme.colors.dark.textPrimary,
    fontSize: 11,
    fontWeight: "700",
  },

  /* ---- Widget Card ---- */
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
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
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    justifyContent: "center",
    alignItems: "center",
  },
  cardTitle: {
    color: theme.colors.dark.textBright,
    fontSize: 14,
    fontWeight: "600",
    flexShrink: 1,
  },
  addButton: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    justifyContent: "center",
    alignItems: "center",
  },

  /* ---- List Widget ---- */
  listDivider: {
    height: 1,
    backgroundColor: theme.colors.dark.divider,
    marginTop: 12,
    marginBottom: 4,
  },
  listBody: {},
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  taskRowTitle: {
    color: theme.colors.dark.textBright,
    fontSize: 15,
    fontWeight: "500",
    flex: 1,
  },
  taskRowCompleted: {
    color: theme.colors.dark.textHint,
    textDecorationLine: "line-through",
  },
  taskDivider: {
    height: 1,
    backgroundColor: theme.colors.dark.borderLight,
    marginLeft: 34,
  },

  /* ---- Note Widget ---- */
  noteBody: {
    marginTop: 10,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderRadius: 10,
    padding: 12,
    minHeight: 78,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
  },
  noteInput: {
    color: theme.colors.dark.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    flex: 1,
    paddingRight: 18,
  },
  noteEditIcon: {
    position: "absolute",
    bottom: 12,
    right: 12,
  },

  /* ---- Task Bottom Sheet ---- */
  sheetBg: {
    backgroundColor: theme.colors.dark.background,
  },
  sheetHandle: {
    backgroundColor: theme.colors.dark.textHint,
    width: 40,
  },
  sheetContent: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 4,
    paddingBottom: 36,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.dark.textBright,
    textAlign: "center",
    marginBottom: 20,
  },
  sheetFieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.dark.textSecondary,
    letterSpacing: 0.8,
    marginBottom: 8,
    textTransform: "uppercase",
  },
  sheetInput: {
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: theme.colors.dark.textBright,
    fontSize: 15,
    fontWeight: "500",
    marginBottom: 20,
  },
  reminderToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  reminderToggleLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  reminderIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    justifyContent: "center",
    alignItems: "center",
  },
  reminderIconBoxActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  reminderToggleLabel: {
    color: theme.colors.dark.textBright,
    fontSize: 14,
    fontWeight: "600",
  },
  timePickerBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    padding: 16,
    gap: 8,
    marginBottom: 20,
  },
  timeCol: {
    alignItems: "center",
    gap: 6,
  },
  timeArrow: {
    padding: 4,
  },
  timeVal: {
    fontSize: 30,
    fontWeight: "700",
    color: theme.colors.dark.textBright,
    minWidth: 48,
    textAlign: "center",
  },
  timeSep: {
    fontSize: 30,
    fontWeight: "700",
    color: theme.colors.dark.textSecondary,
    marginBottom: 4,
  },
  ampmBtn: {
    backgroundColor: theme.colors.dark.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginLeft: 4,
  },
  ampmText: {
    color: theme.colors.dark.textBright,
    fontWeight: "700",
    fontSize: 14,
  },
  sheetSaveBtn: {
    backgroundColor: theme.colors.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 4,
    marginBottom: 10,
  },
  sheetSaveBtnText: {
    color: theme.colors.white,
    fontWeight: "700",
    fontSize: 15,
  },
  sheetDeleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    borderRadius: 14,
  },
  sheetDeleteBtnText: {
    color: theme.colors.danger,
    fontWeight: "600",
    fontSize: 15,
  },
});
