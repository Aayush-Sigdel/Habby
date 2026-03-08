import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
} from "react-native";
import BottomSheet, {
  BottomSheetTextInput,
  BottomSheetBackdrop,
  BottomSheetView,
} from "@gorhom/bottom-sheet";
import { Lock, ShieldAlert } from "lucide-react-native";
import theme from "../../constants/theme";

const ACTION_CONFIG = {
  open: { verb: "open", color: theme.colors.primary, icon: Lock },
  edit: { verb: "edit", color: theme.colors.primary, icon: Lock },
  delete: { verb: "delete", color: theme.colors.danger, icon: ShieldAlert },
};

const UnlockModal = ({
  visible,
  onClose,
  onUnlock,
  folderName,
  actionLabel = "open",
}) => {
  const sheetRef = useRef(null);
  const snapPoints = useMemo(() => ["48%"], []);

  const [attempt, setAttempt] = useState("");
  const [error, setError] = useState(false);
  const config = ACTION_CONFIG[actionLabel] || ACTION_CONFIG.open;
  const IconComponent = config.icon;

  useEffect(() => {
    if (visible) {
      setAttempt("");
      setError(false);
      sheetRef.current?.expand();
    } else {
      sheetRef.current?.close();
    }
  }, [visible]);

  const handleUnlock = () => {
    const success = onUnlock(attempt);
    if (!success) {
      setError(true);
      setAttempt("");
    }
  };

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={0.4}
      />
    ),
    []
  );

  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      snapPoints={snapPoints}
      enablePanDownToClose
      onClose={onClose}
      backdropComponent={renderBackdrop}
      backgroundStyle={styles.sheetBackground}
      handleIndicatorStyle={styles.handle}
      keyboardBehavior="extend"
      android_keyboardInputMode="adjustResize"
    >
      <BottomSheetView style={styles.content}>
        {/* Icon */}
        <View style={[styles.iconWrapper, { backgroundColor: config.color + "14" }]}>
          <IconComponent color={config.color} size={26} strokeWidth={2} />
        </View>

        <Text style={styles.title}>
          {actionLabel === "delete" ? "Confirm Delete" : "Locked Folder"}
        </Text>
        <Text style={styles.subtitle}>
          {folderName
            ? `Enter password to ${config.verb} "${folderName}".`
            : `Enter password to ${config.verb} this folder.`}
        </Text>

        <BottomSheetTextInput
          style={[styles.input, error && styles.inputError]}
          placeholder="Enter password"
          placeholderTextColor={theme.colors.textSecondary}
          value={attempt}
          onChangeText={(text) => {
            setAttempt(text);
            setError(false);
          }}
          secureTextEntry
          onSubmitEditing={handleUnlock}
        />

        {error && (
          <Text style={styles.errorText}>Incorrect password. Try again.</Text>
        )}

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={onClose}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.actionBtn,
              { backgroundColor: config.color },
              !attempt && styles.actionBtnDisabled,
            ]}
            onPress={handleUnlock}
            activeOpacity={0.8}
            disabled={!attempt}
          >
            <Text style={styles.actionBtnText}>
              {actionLabel === "delete"
                ? "Delete"
                : actionLabel === "edit"
                ? "Edit"
                : "Unlock"}
            </Text>
          </TouchableOpacity>
        </View>
      </BottomSheetView>
    </BottomSheet>
  );
};

export default UnlockModal;

const styles = StyleSheet.create({
  sheetBackground: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  handle: {
    backgroundColor: theme.colors.border,
    width: 40,
  },
  content: {
    flex: 1,
    paddingHorizontal: theme.spacing.l,
    paddingTop: theme.spacing.s,
    alignItems: "center",
  },
  iconWrapper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: theme.spacing.m,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.l,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: theme.spacing.s,
  },
  input: {
    width: "100%",
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.medium,
    padding: 16,
    fontSize: 16,
    color: theme.colors.textPrimary,
    fontWeight: "500",
    textAlign: "center",
    marginBottom: theme.spacing.s,
    borderWidth: 2,
    borderColor: theme.colors.transparent,
  },
  inputError: {
    borderColor: theme.colors.danger,
    backgroundColor: theme.colors.dangerBg,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: theme.spacing.s,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: theme.spacing.m,
    width: "100%",
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: theme.borderRadius.medium,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
  cancelText: {
    color: theme.colors.textPrimary,
    fontWeight: "700",
    fontSize: 15,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: theme.borderRadius.medium,
    alignItems: "center",
  },
  actionBtnDisabled: {
    opacity: 0.4,
  },
  actionBtnText: {
    color: theme.colors.textInverse,
    fontWeight: "700",
    fontSize: 15,
  },
});
