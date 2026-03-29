import { Platform } from "react-native";
import Constants from "expo-constants";

let Notifications = null;
// In SDK 53+, expo-notifications can throw when required in Expo Go if certain conditions are met.
// We check appOwnership to be safe.
if (Constants.appOwnership !== 'expo') {
  try {
    Notifications = require("expo-notifications");
  } catch (error) {
    // Fallback for environments where it's truly missing
  }
}

const REMINDER_CHANNEL_ID = "habit-reminders";

const DAY_TO_WEEKDAY = {
  Su: 1,
  Mo: 2,
  Tu: 3,
  We: 4,
  Th: 5,
  Fr: 6,
  Sa: 7,
};

let isConfigured = false;

const sortSchedule = (schedule = []) => {
  const order = ["Daily", "Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
  return [...schedule].sort((a, b) => order.indexOf(a) - order.indexOf(b));
};

export const defaultReminder = {
  enabled: false,
  hour: 9,
  minute: 0,
  ampm: "AM",
  schedule: ["Daily"],
  notificationIds: [],
};

export const normaliseReminder = (reminder) => {
  const schedule = Array.isArray(reminder?.schedule) && reminder.schedule.length > 0
    ? sortSchedule(reminder.schedule)
    : ["Daily"];

  return {
    enabled: !!reminder?.enabled,
    hour: reminder?.hour ?? defaultReminder.hour,
    minute: reminder?.minute ?? defaultReminder.minute,
    ampm: reminder?.ampm ?? defaultReminder.ampm,
    schedule,
    notificationIds: Array.isArray(reminder?.notificationIds)
      ? reminder.notificationIds
      : [],
  };
};

export const remindersEqual = (left, right) => {
  const a = normaliseReminder(left);
  const b = normaliseReminder(right);
  return (
    a.enabled === b.enabled &&
    a.hour === b.hour &&
    a.minute === b.minute &&
    a.ampm === b.ampm &&
    JSON.stringify(a.schedule) === JSON.stringify(b.schedule)
  );
};

const to24Hour = (hour, ampm) => {
  if (ampm !== "AM" && ampm !== "PM") {
    return Math.max(0, Math.min(23, hour ?? 9));
  }

  if (ampm === "AM") {
    return hour === 12 ? 0 : hour;
  }

  return hour === 12 ? 12 : hour + 12;
};

export const configureNotifications = async () => {
  if (!Notifications) return;
  try {
    if (!isConfigured) {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      isConfigured = true;
    }

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
        name: "Habit Reminders",
        importance: Notifications.AndroidImportance.HIGH,
        sound: "default",
        vibrationPattern: [0, 200, 100, 200],
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        showBadge: true,
      });
    }
  } catch (error) {
    if (__DEV__) {
      console.warn("[Notifications] Failed to configure.", error?.message);
    }
  }
};

export const ensureNotificationPermission = async () => {
  if (!Notifications) return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    let { granted } = existing;

    if (!granted && existing.canAskAgain) {
      const requested = await Notifications.requestPermissionsAsync();
      granted = requested.granted;
    }

    return granted || existing.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  } catch (error) {
    if (__DEV__) {
      console.warn("[Notifications] Permission check failed.", error?.message);
    }
    return false;
  }
};

export const cancelScheduledNotifications = async (notificationIds = []) => {
  if (!Notifications) return;
  try {
    await Promise.all(
      notificationIds.map((id) =>
        Notifications.cancelScheduledNotificationAsync(id).catch(() => {})
      ),
    );
  } catch (error) {
    console.warn("[Notifications] Cancel failed. Likely in Expo Go.", error?.message);
  }
};

const buildTrigger = (scheduleEntry, hour, minute) => {
  if (!Notifications) return null;
  if (scheduleEntry === "Daily") {
    return {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: REMINDER_CHANNEL_ID,
    };
  }

  return {
    type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
    weekday: DAY_TO_WEEKDAY[scheduleEntry],
    hour,
    minute,
    channelId: REMINDER_CHANNEL_ID,
  };
};

export const scheduleReminderNotifications = async ({ title, body, reminder }) => {
  if (!Notifications) return { granted: false, notificationIds: [] };
  const canNotify = await ensureNotificationPermission();
  if (!canNotify) {
    return { granted: false, notificationIds: [] };
  }

  try {
    const normalised = normaliseReminder(reminder);
    const hour = to24Hour(normalised.hour, normalised.ampm);
    const minute = normalised.minute;
    const schedule = normalised.schedule.includes("Daily")
      ? ["Daily"]
      : normalised.schedule;

    const notificationIds = [];
    for (const entry of schedule) {
      const trigger = buildTrigger(entry, hour, minute);
      if (!trigger) continue;
      
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: "default",
        },
        trigger,
      });
      notificationIds.push(id);
    }

    return { granted: true, notificationIds };
  } catch (error) {
    console.warn("[Notifications] Schedule failed. Likely in Expo Go.", error?.message);
    return { granted: false, notificationIds: [] };
  }
};
