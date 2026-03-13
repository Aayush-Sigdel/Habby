import React, { useMemo, useState } from "react";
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
  Circle,
  RefreshCcw,
  Crown,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { useAppContext } from "../contexts/AppContext";
import { useSubscription } from "../contexts/SubscriptionContext";
import theme from "../constants/theme";
import LottieView from "lottie-react-native";
import { haptics } from "../utils/haptics";

// ==========================================
// SETTINGS PAGE
// ==========================================
export default function SettingsPage() {
  const router = useRouter();
  const { isProActive, appUserId, restorePurchases } = useSubscription();
  const {
    focusPreferences,
    setFocusPreferences,
    homePreferences,
    setHomePreferences,
    widgets,
    clearAllData,
  } = useAppContext();

  const listWidgets = useMemo(
    () => widgets.filter((widget) => widget.type === "list"),
    [widgets],
  );
  const selectedWidgetId =
    listWidgets.find((widget) => widget.id === homePreferences.pinnedTaskWidgetId)?.id ||
    listWidgets[0]?.id ||
    null;

  const updatePref = (key, value) => {
    setFocusPreferences((prev) => ({ ...prev, [key]: value }));
  };

  const handleClearData = () => {
    Alert.alert(
      "Reset App Data",
      "This will replace your current habits, tasks, widgets, journal entries, and preferences with the starter workspace. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Restore Starter Data",
          style: "destructive",
          onPress: async () => {
            await clearAllData();
            Alert.alert("Done", "Starter data restored.");
          },
        },
      ]
    );
  };

  const handleSelectWidget = (widgetId) => {
    haptics.selection();
    setHomePreferences((prev) => ({
      ...prev,
      pinnedTaskWidgetId: widgetId,
    }));
  };

  const handleRestoreSubscription = async () => {
    try {
      const active = await restorePurchases();
      if (active) {
        Alert.alert("Restored", "Your subscription is active now.");
      } else {
        Alert.alert("Nothing to restore", "No active purchases were found.");
      }
    } catch (error) {
      Alert.alert("Restore failed", error?.message || "Please try again.");
    }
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

        {/* ── Home ── */}
        <Text style={styles.sectionTitle}>Home</Text>
        <View style={styles.card}>
          <View style={styles.homeSelectorIntro}>
            <LottieView
              source={require("../assets/animations/friends.json")}
              autoPlay
              loop
              style={styles.homeSelectorAnimation}
            />
            <View style={styles.homeSelectorCopy}>
              <Text style={styles.settingLabel}>Pinned Task Widget</Text>
              <Text style={styles.settingSubtitle}>
                Home will show one task widget by default. Choose which list appears there.
              </Text>
            </View>
          </View>

          {listWidgets.length === 0 ? (
            <View style={styles.homeSelectorEmpty}>
              <Text style={styles.homeSelectorEmptyText}>No list widgets yet</Text>
              <Text style={styles.settingSubtitle}>Create a task widget first to pin it on Home.</Text>
            </View>
          ) : (
            listWidgets.map((widget, index) => {
              const isSelected = widget.id === selectedWidgetId;
              const total = widget.items?.length || 0;
              const pending = (widget.items || []).filter((item) => !item.completed).length;

              return (
                <React.Fragment key={widget.id}>
                  {index > 0 && <Divider />}
                  <TouchableOpacity
                    style={styles.widgetOptionRow}
                    activeOpacity={0.75}
                    onPress={() => handleSelectWidget(widget.id)}
                  >
                    <View style={styles.widgetOptionContent}>
                      <Text style={styles.widgetOptionTitle}>{widget.title}</Text>
                      <Text style={styles.widgetOptionMeta}>
                        {pending} pending · {total} total
                      </Text>
                    </View>
                    <View style={styles.widgetOptionCheck}>
                      {isSelected ? (
                        <View style={styles.widgetOptionCheckActive}>
                          <Text style={styles.widgetOptionCheckMark}>✓</Text>
                        </View>
                      ) : (
                        <Circle size={18} color={theme.colors.border} strokeWidth={2} />
                      )}
                    </View>
                  </TouchableOpacity>
                </React.Fragment>
              );
            })
          )}
        </View>

        {/* ── Data ── */}
        <Text style={styles.sectionTitle}>Data</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.settingRow} onPress={handleClearData} activeOpacity={0.6}>
            <View style={[styles.settingIconWrap, { backgroundColor: theme.colors.dangerBg }]}>
              <Trash2 size={18} color={theme.colors.danger} strokeWidth={2} />
            </View>
            <View style={styles.settingContent}>
              <Text style={[styles.settingLabel, { color: theme.colors.danger }]}>Reset App Data</Text>
              <Text style={styles.settingSubtitle}>Restore fresh starter habits, tasks, journal entries, and preferences</Text>
            </View>
            <ChevronRight size={18} color={theme.colors.border} />
          </TouchableOpacity>
        </View>

        {/* ── Account ── */}
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={[styles.settingIconWrap, { backgroundColor: theme.colors.primaryBg }]}>
              <Crown size={18} color={theme.colors.primary} strokeWidth={2} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>{appUserId ?? "Anonymous user"}</Text>
              <Text style={styles.settingSubtitle}>
                {isProActive ? "Pro subscriber" : "Free plan"}
              </Text>
            </View>
          </View>
          <Divider />
          <TouchableOpacity style={styles.settingRow} onPress={handleRestoreSubscription} activeOpacity={0.6}>
            <View style={[styles.settingIconWrap, { backgroundColor: theme.colors.primaryBg }]}>
              <RefreshCcw size={18} color={theme.colors.primary} strokeWidth={2} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>Restore Purchases</Text>
              <Text style={styles.settingSubtitle}>Use this after reinstalling the app.</Text>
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

  homeSelectorIntro: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 12,
  },
  homeSelectorAnimation: {
    width: 54,
    height: 54,
  },
  homeSelectorCopy: {
    flex: 1,
  },
  homeSelectorEmpty: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  homeSelectorEmptyText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
  },
  widgetOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  widgetOptionContent: {
    flex: 1,
    paddingRight: 12,
  },
  widgetOptionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: "600",
  },
  widgetOptionMeta: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  widgetOptionCheck: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  widgetOptionCheckActive: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  widgetOptionCheckMark: {
    color: theme.colors.white,
    fontSize: 12,
    fontWeight: "800",
  },
});
