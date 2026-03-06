import React, { useRef, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import theme from "../../constants/theme";

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

const ChipItem = ({ category, isActive, onPress }) => {
  const scale = useSharedValue(1);

  useEffect(() => {
    scale.value = withSpring(isActive ? 1.05 : 1, {
      damping: 14,
      stiffness: 200,
    });
  }, [isActive]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedTouchable
      style={[styles.chip, isActive && styles.chipActive, animatedStyle]}
      onPress={() => onPress(category.key)}
      activeOpacity={0.7}
    >
      <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
        {category.label}
      </Text>
      {isActive && <View style={styles.activeDot} />}
    </AnimatedTouchable>
  );
};

const FilterChips = ({ categories, activeKey, onSelect }) => {
  const scrollRef = useRef(null);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scrollContainer}
      contentContainerStyle={styles.scrollContent}
    >
      {categories.map((category) => (
        <ChipItem
          key={category.key}
          category={category}
          isActive={activeKey === category.key}
          onPress={onSelect}
        />
      ))}
    </ScrollView>
  );
};

export default FilterChips;

const styles = StyleSheet.create({
  scrollContainer: {
    marginTop: theme.spacing.m,
    marginBottom: theme.spacing.s,
    maxHeight: 48,
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.l,
    gap: 8,
    alignItems: "center",
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: theme.borderRadius.round,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: {
    backgroundColor: theme.colors.surface,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  chipText: {
    color: theme.colors.textSecondary,
    fontWeight: "600",
    fontSize: 13,
    letterSpacing: 0.3,
  },
  chipTextActive: {
    color: theme.colors.textPrimary,
    fontWeight: "700",
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.accent,
    marginTop: 4,
  },
});
