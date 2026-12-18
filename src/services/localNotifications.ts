import { isRunningInExpoGo } from 'expo';
import type { NotificationResponse } from 'expo-notifications';
import { Alert, AppState, Linking, Platform } from 'react-native';
import type { Prefs } from '@/domain/model';

// Use the SDK 58 public entry point. Expo Go supports local notifications, but
// loading the package also warns about its unrelated remote push limitations.
export const preview = isRunningInExpoGo();
export const reminderChannel = 'flow-reminders';
export type Notifications = typeof import('expo-notifications');
type TimerSettings = Pick<Prefs, 'sound' | 'vibrate'>;
const hasChannels = Platform.OS === 'android' && Platform.Version >= 26;
let loaded: Notifications | undefined;
const waiting = new Set<(api: Notifications) => void>();

export function loadedNotifications() {
  return loaded;
}

export function notifications(): Notifications {
  if (!loaded) {
    const api: Notifications = require('expo-notifications');
    api.setNotificationHandler({
      handleNotification: async ({ request }) => {
        const trigger = request.trigger;
        const remote = trigger && 'type' in trigger && trigger.type === 'push';
        const show =
          !remote && (request.content.data?.kind !== 'timer' || AppState.currentState !== 'active');
        return {
          shouldPlaySound: show,
          shouldShowBanner: show,
          shouldShowList: show,
          shouldSetBadge: false,
        };
      },
    });
    loaded = api;
    for (const start of waiting) start(api);
    waiting.clear();
  }
  return loaded;
}

// Subscribe before reading SDK 58's synchronous snapshot so a tap in between
// is never missed. Only the snapshot can predate an explicit launch link.
export function watchResponses(
  receive: (response: NotificationResponse, api: Notifications, cached: boolean) => void,
) {
  let sub: ReturnType<Notifications['addNotificationResponseReceivedListener']> | undefined;
  const start = (api: Notifications) => {
    try {
      sub = api.addNotificationResponseReceivedListener((response) =>
        receive(response, api, false),
      );
    } catch {
      // A missing listener shouldn't prevent reading a cold tap.
    }
    let initial: NotificationResponse | null;
    try {
      initial = api.getLastNotificationResponse();
    } catch {
      // A partial preview client can still deliver live responses.
      return;
    }
    if (initial) receive(initial, api, true);
  };
  // Native launches can read the tap immediately, independently of scheduling.
  // Leave the package unloaded in Expo Go until local alerts are in use.
  let api = loaded;
  if (!api && !preview) {
    try {
      api = notifications();
    } catch {
      // If the scheduler loads the module later, attach then.
    }
  }
  if (api) start(api);
  else waiting.add(start);
  return () => {
    waiting.delete(start);
    sub?.remove();
  };
}

let ready: Promise<void> | undefined;
export function prepare(api: Notifications) {
  if (!ready)
    ready = (async () => {
      const options = { opensAppToForeground: true };
      const snooze = { identifier: 'later', buttonTitle: 'In 10 min', options };
      if (hasChannels)
        await api.setNotificationChannelAsync(reminderChannel, {
          name: 'Reminders',
          importance: api.AndroidImportance.HIGH,
          lockscreenVisibility: api.AndroidNotificationVisibility.PRIVATE,
        });
      await api.setNotificationCategoryAsync('flowCheck', [
        { identifier: 'done', buttonTitle: 'Mark done', options },
        snooze,
      ]);
      await api.setNotificationCategoryAsync('flowOpen', [snooze]);
    })().catch((error) => {
      ready = undefined;
      throw error;
    });
  return ready;
}

// Android owns a channel's settings after creation. Keep quiet channels visual
// and never route around a blocked channel by creating a replacement.
export async function timerChannel(api: Notifications, { sound, vibrate }: TimerSettings) {
  const id = 'timer-' + Number(sound) + Number(vibrate);
  if (!hasChannels) return id;
  const channel =
    (await api.getNotificationChannelAsync(id)) ??
    (await api.setNotificationChannelAsync(id, {
      name: 'Focus sessions',
      importance: api.AndroidImportance.HIGH,
      lockscreenVisibility: api.AndroidNotificationVisibility.PRIVATE,
      ...(sound ? {} : { sound: null }),
      enableVibrate: vibrate,
    }));
  return channel && channel.importance !== api.AndroidImportance.NONE ? id : undefined;
}

function offerSettings(title: string, message: string) {
  Alert.alert(title, message, [
    { text: 'Later' },
    { text: 'Settings', onPress: () => void Linking.openSettings().catch(() => {}) },
  ]);
}

async function requestAlerts() {
  try {
    const api = notifications();
    // Some preview clients can load the package without a working scheduler.
    if (preview) await api.getAllScheduledNotificationsAsync();
    // Android needs a channel before it can show the notification prompt.
    await prepare(api);
    const permissions = await api.getPermissionsAsync();
    if (permissions.granted) return true;
    if (permissions.canAskAgain) return (await api.requestPermissionsAsync()).granted;
    offerSettings('Reminders are off', 'Allow notifications in device settings to get alerts.');
  } catch {
    if (preview) {
      Alert.alert(
        'Reminders in Expo Go',
        'This preview can’t schedule local alerts. You can still track everything here. Use the Flow Android app to try reminders.',
      );
    } else {
      Alert.alert(
        'Reminders are off',
        'Flow couldn’t set up local alerts. Reopen Flow and try again.',
      );
    }
  }
  return false;
}

// Only explicit reminder and timer controls may request notification permission.
let asking: Promise<boolean> | undefined;
let checkingTimer: Promise<boolean> | undefined;
export function askForAlerts(timer?: TimerSettings) {
  asking ??= requestAlerts().finally(() => {
    asking = undefined;
  });
  if (!timer) return asking;
  checkingTimer ??= asking
    .then(async (granted) => {
      if (!granted) return false;
      if (await timerChannel(notifications(), timer).catch(() => undefined)) return true;
      offerSettings('Timer alerts are off', 'Check Focus sessions in notification settings.');
      return false;
    })
    .finally(() => {
      checkingTimer = undefined;
    });
  return checkingTimer;
}
