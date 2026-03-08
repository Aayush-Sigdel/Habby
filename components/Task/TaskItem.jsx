import React, { useRef } from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";

import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  LinearTransition,
} from "react-native-reanimated";

import { Swipeable } from "react-native-gesture-handler";
import { Trash2, Edit2, Circle, CheckCircle2 } from "lucide-react-native";
import theme from "../../constants/theme";

const TaskItem = ({ task, onToggle, onDelete, onEdit }) => {
  const scale = useSharedValue(1);
  const swipeableRef = useRef(null);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    scale.value = withSequence(
      withSpring(0.85, { damping: 12 }),
      withSpring(1, { damping: 10, stiffness: 200 }),
    );
    onToggle(task.id);
  };

  const handleEdit = () => {
    swipeableRef.current?.close();
    onEdit(task);
  };

  const renderRightActions = () => (
    <View style={styles.swipeActionsContainer}>
      <Pressable style={styles.editSwipeBtn} onPress={handleEdit}>
        <Edit2 color={theme.colors.dark.textPrimary} size={20} />
      </Pressable>
      <Pressable
        style={styles.deleteSwipeBtn}
        onPress={() => onDelete(task.id)}
      >
        <Trash2 color={theme.colors.dark.textPrimary} size={20} />
      </Pressable>
    </View>
  );

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      overshootRight={false}
    >
      <Animated.View
        layout={LinearTransition.springify().damping(16)}
        style={styles.taskCard}
      >
        <Pressable style={styles.taskContent} onPress={handlePress}>
          <Animated.View style={animatedStyle}>
            {task.completed ? (
              <CheckCircle2 color={theme.colors.success} size={24} />
            ) : (
              <Circle color={theme.colors.dark.textMuted} size={24} />
            )}
          </Animated.View>
          <Text
            style={[
              styles.taskTitle,
              task.completed && styles.taskTitleCompleted,
            ]}
          >
            {task.title}
          </Text>
        </Pressable>
      </Animated.View>
    </Swipeable>
  );
};

export default TaskItem;

const styles = StyleSheet.create({
  taskCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.colors.dark.border,
  },
  taskContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 18,
    paddingHorizontal: 16,
    gap: 14,
  },
  taskTitle: {
    color: theme.colors.dark.textPrimary,
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
  },
  taskTitleCompleted: {
    color: theme.colors.dark.textMuted,
    textDecorationLine: "line-through",
  },
  swipeActionsContainer: {
    flexDirection: "row",
    alignItems: "stretch",
    marginBottom: 12,
    marginLeft: 12,
    borderRadius: 20,
    overflow: "hidden",
  },
  editSwipeBtn: {
    backgroundColor: theme.colors.primary,
    justifyContent: "center",
    alignItems: "center",
    width: 70,
  },
  deleteSwipeBtn: {
    backgroundColor: theme.colors.danger,
    justifyContent: "center",
    alignItems: "center",
    width: 70,
  },
});
