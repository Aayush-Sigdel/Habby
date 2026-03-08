import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Switch,
} from "react-native";
import BottomSheet, {
  BottomSheetScrollView,
  BottomSheetTextInput,
  BottomSheetBackdrop,
} from "@gorhom/bottom-sheet";
import { X, Plus } from "lucide-react-native";
import theme from "../../constants/theme";

const FolderFormModal = ({
  visible,
  onClose,
  onSave,
  editingItem,
  categories = [],
  onAddCategory,
}) => {
  const sheetRef = useRef(null);
  const snapPoints = useMemo(() => ["80%"], []);

  const [name, setName] = useState("");
  const [locked, setLocked] = useState(false);
  const [password, setPassword] = useState("");
  const [category, setCategory] = useState("journal");
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customCategoryName, setCustomCategoryName] = useState("");

  useEffect(() => {
    if (visible) {
      sheetRef.current?.expand();
      if (editingItem) {
        setName(editingItem.title.replace("\n", " "));
        setLocked(editingItem.isLocked);
        setPassword(editingItem.password);
        setCategory(editingItem.category || "journal");
      } else {
        setName("");
        setLocked(false);
        setPassword("");
        setCategory("journal");
      }
      setShowCustomInput(false);
      setCustomCategoryName("");
    } else {
      sheetRef.current?.close();
    }
  }, [visible, editingItem]);

  const handleSave = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), isLocked: locked, password, category });
    onClose();
  };

  const handleAddCustomCategory = () => {
    const trimmed = customCategoryName.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase().replace(/\s+/g, "_");
    if (categories.some((c) => c.key === key)) {
      setCategory(key);
    } else {
      onAddCategory?.({ key, label: trimmed });
      setCategory(key);
    }
    setShowCustomInput(false);
    setCustomCategoryName("");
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

  const selectableCategories = categories.filter((c) => c.key !== "all");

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
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>
          {editingItem ? "Edit Folder" : "New Folder"}
        </Text>
        <TouchableOpacity
          onPress={onClose}
          style={styles.closeButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <X color={theme.colors.textSecondary} size={20} />
        </TouchableOpacity>
      </View>

      <BottomSheetScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Name */}
        <Text style={styles.label}>Folder Name</Text>
        <BottomSheetTextInput
          style={styles.input}
          placeholder="e.g. Travel Diary"
          placeholderTextColor={theme.colors.textSecondary}
          value={name}
          onChangeText={setName}
        />

        {/* Category */}
        <Text style={styles.label}>Category</Text>
        <View style={styles.categoryGrid}>
          {selectableCategories.map((cat) => (
            <TouchableOpacity
              key={cat.key}
              style={[
                styles.categoryChip,
                category === cat.key && styles.categoryChipActive,
              ]}
              onPress={() => setCategory(cat.key)}
            >
              <Text
                style={[
                  styles.categoryText,
                  category === cat.key && styles.categoryTextActive,
                ]}
              >
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={styles.addCategoryChip}
            onPress={() => setShowCustomInput(true)}
          >
            <Plus size={14} color={theme.colors.accent} strokeWidth={2.5} />
            <Text style={styles.addCategoryText}>Custom</Text>
          </TouchableOpacity>
        </View>

        {showCustomInput && (
          <View style={styles.customCatRow}>
            <BottomSheetTextInput
              style={styles.customCatInput}
              placeholder="Category name"
              placeholderTextColor={theme.colors.textSecondary}
              value={customCategoryName}
              onChangeText={setCustomCategoryName}
              onSubmitEditing={handleAddCustomCategory}
              returnKeyType="done"
            />
            <TouchableOpacity
              style={[
                styles.customCatBtn,
                !customCategoryName.trim() && styles.customCatBtnDisabled,
              ]}
              onPress={handleAddCustomCategory}
              disabled={!customCategoryName.trim()}
            >
              <Text style={styles.customCatBtnText}>Add</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Lock */}
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Lock this folder</Text>
          <Switch
            value={locked}
            onValueChange={setLocked}
            trackColor={{ false: theme.colors.borderLight, true: theme.colors.accent }}
            thumbColor={theme.colors.white}
          />
        </View>

        {locked && (
          <>
            <Text style={styles.label}>Password</Text>
            <BottomSheetTextInput
              style={styles.input}
              placeholder="Enter password"
              placeholderTextColor={theme.colors.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </>
        )}

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={onClose}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveBtn, !name.trim() && styles.saveBtnDisabled]}
            onPress={handleSave}
            activeOpacity={0.8}
            disabled={!name.trim()}
          >
            <Text style={styles.saveText}>
              {editingItem ? "Update" : "Create"}
            </Text>
          </TouchableOpacity>
        </View>
      </BottomSheetScrollView>
    </BottomSheet>
  );
};

export default FolderFormModal;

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
  scrollContent: {
    paddingHorizontal: theme.spacing.l,
    paddingBottom: 40,
  },
  header: {
    paddingHorizontal: theme.spacing.l,
    paddingBottom: theme.spacing.m,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.l,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: -0.3,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.textSecondary,
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  input: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.medium,
    padding: 16,
    marginBottom: theme.spacing.m,
    fontSize: 16,
    color: theme.colors.textPrimary,
    fontWeight: "500",
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: theme.spacing.m,
  },
  categoryChip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: theme.borderRadius.round,
    backgroundColor: theme.colors.background,
  },
  categoryChipActive: {
    backgroundColor: theme.colors.primary,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.textSecondary,
  },
  categoryTextActive: {
    color: theme.colors.textInverse,
  },
  addCategoryChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: theme.borderRadius.round,
    borderWidth: 1.5,
    borderColor: theme.colors.accent,
    borderStyle: "dashed",
  },
  addCategoryText: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.accent,
  },
  customCatRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: theme.spacing.m,
  },
  customCatInput: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.medium,
    padding: 14,
    fontSize: 15,
    color: theme.colors.textPrimary,
    fontWeight: "500",
  },
  customCatBtn: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.borderRadius.medium,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  customCatBtnDisabled: {
    opacity: 0.4,
  },
  customCatBtnText: {
    color: theme.colors.white,
    fontWeight: "700",
    fontSize: 14,
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.m,
    paddingVertical: 4,
  },
  switchLabel: {
    fontSize: 16,
    color: theme.colors.textPrimary,
    fontWeight: "600",
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: theme.spacing.m,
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
  saveBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: theme.borderRadius.medium,
    backgroundColor: theme.colors.accent,
    alignItems: "center",
  },
  saveBtnDisabled: {
    opacity: 0.4,
  },
  saveText: {
    color: theme.colors.textInverse,
    fontWeight: "700",
    fontSize: 15,
  },
});
