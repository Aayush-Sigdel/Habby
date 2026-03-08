import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Platform,
  Alert,
  Switch,
} from "react-native";
import {
  ArrowLeft,
  Volume2,
  Vibrate,
  Timer,
  Clock,
  Trash2,
  Info,
  ChevronRight,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { useAppContext } from "../contexts/AppContext";
import theme from "../constants/theme";

// ==========================================
// SETTINGS PAGE
// ==========================================
export default function SettingsPage() {
  const router = useRouter();
  const {
    focusPreferences,
    setFocusPreferences,
    clearAllData,
  } = useAppContext();

  const updatePref = (key, value) => {
    setFocusPreferences((prev) => ({ ...prev, [key]: value }));
  };

  const handleClearData = () => {
    Alert.alert(
      "Clear All Data",
      "This will permanently delete all your habits, tasks, widgets, journal entries, and preferences. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear Everything",
          style: "destructive",
          onPress: () => {
            clearAllData();
            Alert.alert("Done", "All data has been cleared.");
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={24} color={theme.colors.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 60 }}
      >
        {/* ── Focus Timer ── */}
        <Text style={styles.sectionTitle}>Focus Timer</Text>
        <View style={styles.card}>
          <SettingRow
            icon={Volume2}
            iconColor={theme.colors.primary}
            iconBg={theme.colors.primaryBg}
            label="Sound"
            subtitle="Play sound when timer ends"
            value={focusPreferences.soundEnabled}
            onToggle={(v) => updatePref("soundEnabled", v)}
          />
          <Divider />
          <SettingRow
            icon={Vibrate}
            iconColor={theme.colors.secondary}
            iconBg={theme.colors.primaryBg}
            label="Vibration"
            subtitle="Vibrate when timer ends"
            value={focusPreferences.vibrationEnabled}
            onToggle={(v) => updatePref("vibrationEnabled", v)}
          />
          <Divider />
          <SettingRow
            icon={Timer}
            iconColor={theme.colors.accent}
            iconBg={theme.colors.accentBg}
            label="Auto-start Breaks"
            subtitle="Automatically start break after focus"
            value={focusPreferences.autoStartBreaks}
            onToggle={(v) => updatePref("autoStartBreaks", v)}
          />
          <Divider />
          <SettingRow
            icon={Clock}
            iconColor={theme.colors.warning}
            iconBg={theme.colors.warningBg}
            label="Tick Sound"
            subtitle="Soft tick while timer is running"
            value={focusPreferences.tickSound}
            onToggle={(v) => updatePref("tickSound", v)}
          />
        </View>

        {/* ── Data ── */}
        <Text style={styles.sectionTitle}>Data</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.settingRow} onPress={handleClearData} activeOpacity={0.6}>
            <View style={[styles.settingIconWrap, { backgroundColor: theme.colors.dangerBg }]}>
              <Trash2 size={18} color={theme.colors.danger} strokeWidth={2} />
            </View>
            <View style={styles.settingContent}>
              <Text style={[styles.settingLabel, { color: theme.colors.danger }]}>Clear All Data</Text>
              <Text style={styles.settingSubtitle}>Delete all habits, tasks, journals & preferences</Text>
            </View>
            <ChevronRight size={18} color={theme.colors.border} />
          </TouchableOpacity>
        </View>

        {/* ── About ── */}
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={[styles.settingIconWrap, { backgroundColor: theme.colors.successBg }]}>
              <Info size={18} color={theme.colors.success} strokeWidth={2} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>Version</Text>
              <Text style={styles.settingSubtitle}>1.0.0</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// ==========================================
// SUB-COMPONENTS
// ==========================================
const SettingRow = ({ icon: Icon, iconColor, iconBg, label, subtitle, value, onToggle }) => (
  <View style={styles.settingRow}>
    <View style={[styles.settingIconWrap, { backgroundColor: iconBg }]}>
      <Icon size={18} color={iconColor} strokeWidth={2} />
    </View>
    <View style={styles.settingContent}>
      <Text style={styles.settingLabel}>{label}</Text>
      {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
    </View>
    <Switch
      value={value}
      onValueChange={onToggle}
      trackColor={{ false: theme.colors.trackInactive, true: theme.colors.trackActive }}
      thumbColor={theme.colors.white}
      ios_backgroundColor={theme.colors.trackInactive}
    />
  </View>
);

const Divider = () => <View style={styles.divider} />;

// ==========================================
// STYLES
// ==========================================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },

  header: {
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 40) + 12 : 56,
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: theme.colors.textPrimary,
  },

  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginHorizontal: 24,
    marginTop: 28,
    marginBottom: 10,
  },

  card: {
    marginHorizontal: 16,
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    overflow: "hidden",
  },

  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  settingIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  settingContent: {
    flex: 1,
    marginLeft: 12,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: theme.colors.textPrimary,
  },
  settingSubtitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },

  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.surfaceMuted,
    marginLeft: 64,
  },
});
