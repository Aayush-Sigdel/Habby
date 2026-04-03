import React from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Platform,
  TouchableOpacity,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Bell, Check, Timer, Calendar as CalendarIcon, Clock } from "lucide-react-native";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";

const formatDisplayDate = (date) =>
  date.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

const formatDisplayTime = (hour, minute) => {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};

export const TacticalScheduler = ({
  date,
  setDate,
  hour,
  minute,
  setTime,
  reminderEnabled,
  setReminderEnabled,
  onSyncCalendar,
  calendarSyncing,
  lastSyncLabel,
  showDate = true,
}) => {
  const selectedDateLabel = date ? formatDisplayDate(date) : "";
  const selectedTimeLabel = formatDisplayTime(hour, minute);

  const handleReminderToggle = () => {
    haptics.soft();
    setReminderEnabled(!reminderEnabled);
  };

  const handleSyncPress = () => {
    haptics.medium();
    onSyncCalendar?.();
  };

  return (
    <View style={styles.schedulerContainer}>
      {/* Time & Date Display Row */}
      <View style={styles.timeIndicatorRow}>
        <View style={styles.timeLabelBox}>
          <Clock size={14} color={theme.colors.textPrimary} strokeWidth={3} />
          <Text style={styles.timeLabelText}>
            {showDate && selectedDateLabel ? `${selectedDateLabel} @ ` : ""}{selectedTimeLabel}
          </Text>
        </View>
        {lastSyncLabel && (
          <View style={styles.syncStatusPill}>
            <Check size={10} color={theme.colors.surface} strokeWidth={5} />
            <Text style={styles.syncStatusText}>SYNCED</Text>
          </View>
        )}
      </View>

      {/* Actual Pickers */}
      <View style={styles.pickersContainer}>
        {showDate && (
          <View style={styles.pickerWrapper}>
            <Text style={styles.miniLabel}>TARGET DATE</Text>
            <DateTimePicker
              value={date || new Date()}
              mode="date"
              display={Platform.OS === "ios" ? "compact" : "default"}
              onChange={(event, selectedDate) => {
                if (selectedDate) setDate(selectedDate);
              }}
              style={styles.datePicker}
              textColor={theme.colors.textPrimary}
            />
          </View>
        )}
        <View style={styles.pickerWrapper}>
          <Text style={styles.miniLabel}>TARGET TIME</Text>
          <DateTimePicker
            value={(() => {
              const d = new Date();
              d.setHours(hour, minute, 0, 0);
              return d;
            })()}
            mode="time"
            display={Platform.OS === "ios" ? "compact" : "default"}
            onChange={(event, selectedDate) => {
              if (selectedDate) {
                setTime(selectedDate.getHours(), selectedDate.getMinutes());
              }
            }}
            style={styles.timePicker}
            textColor={theme.colors.textPrimary}
          />
        </View>
      </View>

      <View style={styles.actionsGrid}>
        {/* Reminder Toggle */}
        <TouchableOpacity
          onPress={handleReminderToggle}
          activeOpacity={0.8}
          style={[
            styles.actionModule,
            reminderEnabled && styles.actionModuleEnabled,
          ]}
        >
          <View style={[styles.statusIndicator, reminderEnabled && { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.statusText, reminderEnabled && { color: theme.colors.textPrimary }]}>
              {reminderEnabled ? "ON" : "OFF"}
            </Text>
          </View>
          <Bell
            color={reminderEnabled ? theme.colors.surface : theme.colors.textPrimary}
            size={20}
            strokeWidth={3}
          />
          <Text style={[styles.actionLabel, reminderEnabled && { color: theme.colors.surface }]}>NOTIFICATIONS</Text>
        </TouchableOpacity>

        {/* Sync Action */}
        <TouchableOpacity
          onPress={handleSyncPress}
          disabled={calendarSyncing}
          activeOpacity={0.8}
          style={[
            styles.actionModule,
            lastSyncLabel && styles.actionModuleSynced,
          ]}
        >
          <View style={[styles.statusIndicator, lastSyncLabel && { backgroundColor: theme.colors.textPrimary }]}>
            <Text style={[styles.statusText, lastSyncLabel && { color: theme.colors.surface }]}>
              {calendarSyncing ? "..." : lastSyncLabel ? "OK" : "GO"}
            </Text>
          </View>
          <CalendarIcon
            color={theme.colors.textPrimary}
            size={20}
            strokeWidth={3}
          />
          <Text style={styles.actionLabel}>{calendarSyncing ? "SYNCING..." : "SYNC CALENDAR"}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.footerHint}>
        {reminderEnabled 
          ? `Mission reminders active for ${selectedTimeLabel}.` 
          : "System notifications offline."}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  schedulerContainer: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderRadius: 24,
    padding: 16,
    borderBottomWidth: 6,
    marginBottom: 20,
  },
  timeIndicatorRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  timeLabelBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
  },
  timeLabelText: {
    fontSize: 12,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  syncStatusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
  },
  syncStatusText: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.surface,
  },
  pickersContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  pickerWrapper: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderRadius: 16,
    padding: 10,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
  },
  miniLabel: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.textSecondary,
    marginBottom: 6,
    letterSpacing: 1,
  },
  datePicker: {
    height: 34,
    width: '100%',
  },
  timePicker: {
    height: 34,
    width: '100%',
  },
  actionsGrid: {
    flexDirection: "row",
    gap: 12,
  },
  actionModule: {
    flex: 1,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
  },
  actionModuleEnabled: {
    backgroundColor: theme.colors.primary,
  },
  actionModuleSynced: {
    borderColor: theme.colors.primary,
  },
  statusIndicator: {
    position: "absolute",
    top: -8,
    right: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
    backgroundColor: theme.colors.background,
  },
  statusText: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  actionLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginTop: 8,
    letterSpacing: 0.5,
  },
  footerHint: {
    fontSize: 9,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    textAlign: "center",
    marginTop: 16,
    opacity: 0.7,
  },
});
