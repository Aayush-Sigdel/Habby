import React from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Platform,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Bell, Check, Timer, Calendar as CalendarIcon } from "lucide-react-native";
import theme from "../../constants/theme";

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

  return (
    <View style={styles.schedulerContainer}>
      <View style={styles.sharedTimeModule}>
        <View style={styles.moduleHeader}>
          <Timer color={theme.colors.textPrimary} size={16} strokeWidth={3} />
          <Text style={styles.moduleTitle}>SCHEDULE</Text>
        </View>
        
        <Text style={styles.dateTimePreview}>
          {showDate && selectedDateLabel ? `${selectedDateLabel} • ` : ""}{selectedTimeLabel}
        </Text>

        <View style={styles.pickerRow}>
          {showDate && (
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
          )}
          <DateTimePicker
            value={(() => {
              const d = new Date();
              d.setHours(hour, minute, 0, 0);
              return d;
            })()}
            mode="time"
            display={Platform.OS === "ios" ? "spinner" : "default"}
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

      <View style={styles.featureModulesRow}>
        {/* Reminder Module */}
        <Pressable
          onPress={() => setReminderEnabled(!reminderEnabled)}
          style={[
            styles.featureModule,
            reminderEnabled && {
              backgroundColor: theme.colors.primary,
              borderColor: theme.colors.textPrimary,
            },
          ]}
        >
          <View
            style={[
              styles.moduleStatusBadge,
              reminderEnabled && {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.textPrimary,
              },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                reminderEnabled && { color: theme.colors.textPrimary },
              ]}
            >
              {reminderEnabled ? "ARMED" : "OFF"}
            </Text>
          </View>
          <Bell
            color={reminderEnabled ? theme.colors.surface : theme.colors.textPrimary}
            size={20}
            strokeWidth={3}
          />
          <Text
            style={[
              styles.moduleLabel,
              reminderEnabled && { color: theme.colors.surface },
            ]}
          >
            NOTIFY ME
          </Text>
        </Pressable>

        {/* Calendar Module */}
        <Pressable
          onPress={onSyncCalendar}
          disabled={calendarSyncing}
          style={styles.featureModule}
        >
          <View
            style={[
              styles.moduleStatusBadge,
              { backgroundColor: theme.colors.accent },
            ]}
          >
            <Text style={[styles.statusText, { color: theme.colors.textPrimary }]}>
              {calendarSyncing ? "..." : lastSyncLabel ? "DONE" : "SYNC"}
            </Text>
          </View>
          <Check color={theme.colors.textPrimary} size={20} strokeWidth={3} />
          <Text style={styles.moduleLabel}>CALENDAR</Text>
        </Pressable>
      </View>

      {onSyncCalendar && (
        <Pressable
          onPress={onSyncCalendar}
          disabled={calendarSyncing}
          style={[
            styles.calendarSyncButton,
            calendarSyncing && styles.calendarSyncButtonDisabled,
          ]}
        >
          <View style={styles.calendarSyncHeader}>
            <Text style={styles.calendarSyncTitle}>SYNC TO CALENDAR</Text>
            <View style={styles.calendarSyncPill}>
              <Text style={styles.calendarSyncPillText}>
                {calendarSyncing ? "SYNCING" : lastSyncLabel ? "DONE" : "READY"}
              </Text>
            </View>
          </View>
          <Text style={styles.calendarSyncHint}>
            {lastSyncLabel
              ? `Last synced: ${lastSyncLabel}`
              : `Create event for ${showDate ? selectedDateLabel : "today"} at ${selectedTimeLabel}.`}
          </Text>
        </Pressable>
      )}

      <Text style={styles.schedulerHint}>
        {reminderEnabled
          ? `Daily reminder armed for ${selectedTimeLabel}.`
          : "Reminder is off. Time is still used for calendar sync."}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  schedulerContainer: {
    backgroundColor: theme.colors.surface,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
    borderBottomWidth: 6,
  },
  sharedTimeModule: {
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 12,
    padding: 10,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    marginBottom: 12,
  },
  moduleHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  moduleTitle: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 1,
  },
  dateTimePreview: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 8,
  },
  pickerRow: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  datePicker: {
    width: "100%",
    height: Platform.OS === "ios" ? 42 : 46,
  },
  timePicker: {
    width: "100%",
    height: Platform.OS === "ios" ? 88 : 46,
  },
  featureModulesRow: {
    flexDirection: "row",
    gap: 10,
  },
  featureModule: {
    flex: 1,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 4,
  },
  moduleStatusBadge: {
    position: "absolute",
    top: -8,
    right: -4,
    backgroundColor: theme.colors.textPrimary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
  },
  statusText: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.surface,
  },
  moduleLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginTop: 6,
    letterSpacing: 0.5,
  },
  calendarSyncButton: {
    marginTop: 10,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  calendarSyncButtonDisabled: {
    opacity: 0.75,
  },
  calendarSyncHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  calendarSyncTitle: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  calendarSyncPill: {
    backgroundColor: theme.colors.accent,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: theme.colors.textPrimary,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  calendarSyncPillText: {
    color: theme.colors.textPrimary,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  calendarSyncHint: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 16,
  },
  schedulerHint: {
    fontSize: 10,
    fontWeight: "800",
    color: theme.colors.textSecondary,
    textAlign: "center",
    marginTop: 12,
    lineHeight: 15,
  },
});
