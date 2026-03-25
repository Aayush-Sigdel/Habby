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
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  taskContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 12,
  },
  taskTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    flex: 1,
    letterSpacing: 0.5,
  },
  taskTitleCompleted: {
    color: theme.colors.textSecondary,
    textDecorationLine: "line-through",
  },
  swipeActionsContainer: {
    flexDirection: "row",
    alignItems: "stretch",
    marginBottom: 10,
    marginLeft: 8,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  editSwipeBtn: {
    backgroundColor: theme.colors.primary,
    justifyContent: "center",
    alignItems: "center",
    width: 60,
  },
  deleteSwipeBtn: {
    backgroundColor: theme.colors.danger,
    justifyContent: "center",
    alignItems: "center",
    width: 60,
  },
});
