import React, { useRef, useEffect } from "react";
import {
  StyleSheet,
  View,
  TextInput,
  TouchableOpacity,
  Animated as RNAnimated,
  Platform,
} from "react-native";
import { Search, X } from "lucide-react-native";
import theme from "../../constants/theme";

const SearchBar = ({ value, onChangeText, placeholder = "Search journals..." }) => {
  const clearOpacity = useRef(new RNAnimated.Value(0)).current;

  useEffect(() => {
    RNAnimated.timing(clearOpacity, {
      toValue: value.length > 0 ? 1 : 0,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }, [value]);

  return (
    <View style={styles.container}>
      <View style={styles.iconWrapper}>
        <Search color={theme.colors.textSecondary} size={18} strokeWidth={2.5} />
      </View>

      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSecondary}
        value={value}
        onChangeText={onChangeText}
        returnKeyType="search"
        autoCorrect={false}
        selectionColor={theme.colors.primary}
      />

      <RNAnimated.View style={{ opacity: clearOpacity }}>
        <TouchableOpacity
          style={styles.clearButton}
          onPress={() => onChangeText("")}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.6}
        >
          <View style={styles.clearIcon}>
            <X color={theme.colors.white} size={12} strokeWidth={3} />
          </View>
        </TouchableOpacity>
      </RNAnimated.View>
    </View>
  );
};

export default SearchBar;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    marginHorizontal: theme.spacing.l,
    borderRadius: theme.borderRadius.large,
    paddingHorizontal: theme.spacing.m,
    height: Platform.OS === "ios" ? 52 : 50,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  iconWrapper: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    color: theme.colors.textPrimary,
    paddingVertical: 0,
    letterSpacing: 0.2,
  },
  clearButton: {
    marginLeft: 8,
  },
  clearIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: theme.colors.textSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
});
