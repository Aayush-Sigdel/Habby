import React, { useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  TextInput,
  Modal,
  TouchableOpacity,
} from "react-native";
import { Swipeable } from "react-native-gesture-handler";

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
// --- TASK OPTIONS MODAL (Bottom Sheet) ---
// ==========================================

export const TaskOptionsModal = ({
  visible,
  task,
  onClose,
  onDelete,
  onEdit,
}) => (
  <Modal
    transparent
    visible={visible}
    animationType="slide"
    onRequestClose={onClose}
  >
    <Pressable style={styles.modalOverlay} onPress={onClose}>
      <Pressable style={styles.optionsCard} onPress={() => {}}>
        {/* Drag Handle */}
        <View style={styles.dragHandle} />

        {/* Task Title */}
        <Text style={styles.optionTaskTitle} numberOfLines={2}>
          {task?.title}
        </Text>

        <View style={styles.optionsDivider} />

        <TouchableOpacity
          style={styles.optionRow}
          onPress={() => { onEdit(task); onClose(); }}
        >
          <View style={styles.optionIconWrap}>
            <Edit2 color={theme.colors.dark.textSecondary} size={16} />
          </View>
          <Text style={styles.optionLabel}>Edit Task</Text>
        </TouchableOpacity>

        <View style={styles.optionsDivider} />

        <TouchableOpacity style={styles.optionRow} onPress={onClose}>
          <View style={styles.optionIconWrap}>
            <Timer color={theme.colors.dark.textSecondary} size={16} />
          </View>
          <Text style={styles.optionLabel}>Start Timer</Text>
        </TouchableOpacity>

        <View style={styles.optionsDivider} />

        <TouchableOpacity
          style={styles.optionRow}
          onPress={() => { onDelete(task?.id); onClose(); }}
        >
          <View style={styles.optionIconWrap}>
            <Trash2 color={theme.colors.dark.textHint} size={16} />
          </View>
          <Text style={[styles.optionLabel, styles.optionLabelDanger]}>Delete Task</Text>
        </TouchableOpacity>
      </Pressable>
    </Pressable>
  </Modal>
);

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

  /* ---- Task Options Modal ---- */
  modalOverlay: {
    flex: 1,
    backgroundColor: theme.colors.dark.overlay,
    justifyContent: "flex-end",
  },
  optionsCard: {
    backgroundColor: theme.colors.dark.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 36,
    borderTopWidth: 1,
    borderColor: theme.colors.dark.divider,
    overflow: "hidden",
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: theme.colors.dark.textHint,
    borderRadius: 2,
    alignSelf: "center",
    marginTop: 12,
    marginBottom: 8,
  },
  optionTaskTitle: {
    color: theme.colors.dark.textSecondary,
    fontSize: 14,
    fontWeight: "500",
    paddingHorizontal: 20,
    paddingVertical: 12,
    textAlign: "center",
  },
  optionsDivider: {
    height: 1,
    backgroundColor: theme.colors.dark.divider,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  optionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: theme.colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.dark.borderLight,
    justifyContent: "center",
    alignItems: "center",
  },
  optionLabel: {
    color: theme.colors.dark.textBright,
    fontSize: 15,
    fontWeight: "600",
  },
  optionLabelDanger: {
    color: theme.colors.dark.textHint,
  },
});
