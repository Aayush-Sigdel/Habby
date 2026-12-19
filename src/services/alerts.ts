import { Alert, AppState } from 'react-native';
import type { NotificationRequest } from 'expo-notifications';
import type { Data } from '@/domain/model';
import { dateKey, isDay } from '@/domain/dates';
import { type Reminder, reminders, stillDue } from '@/domain/reminders';
import {
  type Notifications,
  loadedNotifications,
  notifications,
  prepare,
  preview,
  reminderChannel,
  timerChannel,
  watchResponses,
} from './localNotifications';
export { askForAlerts } from './localNotifications';

const prefix = 'flow:';
const snoozed = 'later:' + prefix;
const tenMinutes = 10 * 60 * 1000;
function key(r: Reminder) {
  return prefix + [r.kind, r.list ?? '', r.id, r.time].join(':');
}
function ours(id: string) {
  return typeof id === 'string' && /^(?:later:)?flow:(?:habit::|task:|timer::)/.test(id);
}

function managed({ identifier, trigger }: NotificationRequest) {
  // Flow's original repeating requests used random IDs and a dedicated channel.
  return (
    ours(identifier) ||
    (!preview && trigger && 'channelId' in trigger && trigger.channelId === 'habit-reminders')
  );
}

// Notification data can outlive an edit, an upgrade or even a restore.
// Accept only our local requests and retain the original wall time across snoozes.
function readReminder({ identifier, content, trigger }: NotificationRequest): Reminder | undefined {
  if (
    !ours(identifier) ||
    !content.data ||
    (trigger && 'type' in trigger && trigger.type === 'push')
  )
    return;
  const { kind, id, list, day, title, time, checkable, minutes } = content.data;
  if (
    (kind !== 'habit' && kind !== 'task' && kind !== 'timer') ||
    typeof id !== 'string' ||
    !id ||
    typeof title !== 'string' ||
    title !== content.title ||
    typeof day !== 'string' ||
    !isDay(day) ||
    typeof time !== 'number' ||
    !Number.isSafeInteger(time) ||
    typeof checkable !== 'boolean'
  )
    return;
  const r: Reminder = { kind, id, day, title, time, checkable };
  if (kind === 'timer') {
    return !checkable && identifier.startsWith(key(r) + ':timer-') ? r : undefined;
  }
  if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 0 || minutes >= 1440)
    return;
  r.minutes = minutes;
  if (kind === 'task') {
    if (typeof list !== 'string' || !list || !checkable) return;
    r.list = list;
  }
  if (identifier === key(r) || identifier === 'later:' + key(r)) return r;
}

// SDK 58 persists a request before setting the Android alarm. If even the
// rollback fails, don't mistake that cached row for a successful schedule.
const unconfirmed = new Set<string>();
async function schedule(api: Notifications, r: Reminder, identifier: string, channelId: string) {
  try {
    await api.scheduleNotificationAsync({
      identifier,
      content: {
        title: r.title,
        body: r.kind === 'timer' ? 'Open Flow to see your session.' : 'A little time for yourself.',
        data: { ...r },
        categoryIdentifier: r.kind === 'timer' ? undefined : r.checkable ? 'flowCheck' : 'flowOpen',
      },
      trigger: { type: api.SchedulableTriggerInputTypes.DATE, date: r.time, channelId },
    });
    unconfirmed.delete(identifier);
  } catch (error) {
    await api.cancelScheduledNotificationAsync(identifier).catch(() => unconfirmed.add(identifier));
    throw error;
  }
}

let latest: Data | undefined;
let generation = 0;
let queue = Promise.resolve();
let warned = false;
let plannedTimers: { identifier: string; timer: Reminder }[] = [];
// Native installs also need a first pass to remove alarms from earlier versions.
let syncedEmpty = preview;

function failed() {
  if (!preview && !warned && AppState.currentState === 'active') {
    warned = true;
    Alert.alert('Check reminders', 'Android could not schedule all alerts. Reopen Flow to retry.');
  }
}
function hasAlerts(d: Data) {
  return (
    d.prefs.notifyTimer ||
    d.habits.some((h) => h.reminder !== undefined) ||
    d.lists.some((l) => l.items.some((t) => t.reminder !== undefined))
  );
}

// The plan is newest first. Android can deliver an alarm after JS has
// advanced to the next phase, or while we are reading the notification shade.
function backgroundCompletion(d: Data, now: number) {
  if (AppState.currentState === 'active') return;
  return plannedTimers.find(
    ({ timer }) => timer.time <= now && (!d.session || d.session.id === timer.id),
  );
}

export function refreshAlerts(d: Data) {
  const previous = latest?.session;
  // A user edit before expiry invalidates the old deadlines, including the
  // automatic break. Natural completion can happen while Flow is backgrounded.
  if (
    !d.prefs.notifyTimer ||
    (d.session !== previous && (!previous?.deadline || previous.deadline > Date.now()))
  )
    plannedTimers = [];
  latest = d;
  const mine = ++generation;
  queue = queue
    .then(async () => {
      if (mine !== generation || (syncedEmpty && !hasAlerts(d))) return;
      const api = notifications();
      const current = (await api.getAllScheduledNotificationsAsync()).filter(managed);
      if (mine !== generation) return;
      const now = Date.now();
      const desired = reminders(d, now);
      const allowed =
        !!(current.length || desired.length || plannedTimers.length) &&
        (await api.getPermissionsAsync()).granted;
      if (mine !== generation) return;
      const needsTimer = plannedTimers.length > 0 || desired.some((r) => r.kind === 'timer');
      const channel =
        allowed && d.prefs.notifyTimer && needsTimer
          ? await timerChannel(api, d.prefs).catch(() => undefined)
          : undefined;
      if (mine !== generation) return;
      const completion = channel ? backgroundCompletion(d, now) : undefined;
      plannedTimers = completion ? [completion] : [];
      const plan = new Map<string, Reminder>();
      if (allowed && desired.length) {
        if (desired.some((r) => r.kind !== 'timer')) await prepare(api);
        if (mine !== generation) return;
        for (const r of desired) {
          if (r.kind !== 'timer') plan.set(key(r), r);
          else if (channel) {
            const id = key(r) + ':' + channel;
            plannedTimers.unshift({ identifier: id, timer: r });
            plan.set(id, r);
          }
        }
      }
      syncedEmpty = false;
      for (const request of current) {
        if (mine !== generation) return;
        const { identifier } = request;
        const old = unconfirmed.has(identifier) ? undefined : readReminder(request);
        const next = plan.get(identifier);
        if (old && identifier === completion?.identifier) continue;
        if (
          old &&
          next &&
          old.title === next.title &&
          old.day === next.day &&
          old.minutes === next.minutes &&
          old.checkable === next.checkable
        ) {
          plan.delete(identifier);
          continue;
        }
        if (
          allowed &&
          old &&
          identifier.startsWith(snoozed) &&
          old.time > Date.now() &&
          old.time <= Date.now() + tenMinutes &&
          stillDue(d, old)
        )
          continue;
        await api.cancelScheduledNotificationAsync(identifier);
        unconfirmed.delete(identifier);
      }
      if (mine !== generation) return;
      // Read the shade after cancellation so a request delivered during
      // cancellation is also covered. Habit cards keep their own rules.
      const shown = await api.getPresentedNotificationsAsync().catch(() => undefined);
      if (mine !== generation) return;
      const keep = backgroundCompletion(d, Date.now())?.identifier;
      let visible = !shown;
      for (const { request } of shown ?? []) {
        if (mine !== generation) return;
        if (!managed(request)) continue;
        const r = readReminder(request);
        if (r && (r.kind === 'timer' ? request.identifier === keep : stillDue(d, r))) {
          visible = true;
        } else {
          await api.dismissNotificationAsync(request.identifier).catch(() => {
            visible = true;
          });
        }
      }
      if (!current.length && !plan.size) syncedEmpty = !visible;
      let failedSchedule = false;
      for (const [identifier, r] of plan) {
        if (mine !== generation) return;
        const target = r.kind === 'timer' ? channel : reminderChannel;
        if (!target || r.time <= Date.now()) continue;
        try {
          await schedule(api, r, identifier, target);
        } catch {
          failedSchedule = true;
        }
      }
      if (mine !== generation) return;
      if (failedSchedule) failed();
      else warned = false;
    })
    .catch(() => {
      if (mine === generation && hasAlerts(d)) failed();
    });
}

function snooze(api: Notifications, info: Reminder) {
  const now = Date.now();
  if (dateKey(new Date(info.time)) !== dateKey(new Date(now))) return;
  const r = { ...info, time: now + tenMinutes };
  queue = queue
    .then(async () => {
      if (!latest || !stillDue(latest, r) || !(await api.getPermissionsAsync()).granted) return;
      await prepare(api);
      if (!latest || !stillDue(latest, r) || r.time <= Date.now()) return;
      syncedEmpty = false;
      await schedule(api, r, 'later:' + key(r), reminderChannel);
    })
    .catch(failed);
}

// The same tap can arrive via both the snapshot and a queued event, even
// across a listener remount. Keep its identity with the other alert state.
let lastResponse = '';
export function listen(onAction: (r: Reminder, mark: boolean, cached: boolean) => void) {
  return watchResponses((response, api, cached) => {
    const request = response.notification.request;
    if (!ours(request.identifier)) return;
    try {
      api.clearLastNotificationResponse();
    } catch {
      // Still handle the tap and deduplicate it locally if the host can't clear it.
    }
    if (lastResponse === request.identifier) return;
    const info = readReminder(request);
    if (!info || !latest || info.time > Date.now()) return;
    lastResponse = request.identifier;
    if (response.actionIdentifier === api.DEFAULT_ACTION_IDENTIFIER) {
      onAction(info, false, cached);
      return;
    }
    if (info.day > dateKey() || !stillDue(latest, info)) return;
    if (response.actionIdentifier === 'later') snooze(api, info);
    else if (response.actionIdentifier === 'done' && info.checkable) onAction(info, true, cached);
  });
}

// Serialize cleanup with both refresh and snooze so an in-flight write cannot
// recreate an erased alert or remove a newly restored reminder.
export function resetAlerts(): Promise<void> {
  ++generation;
  latest = undefined;
  lastResponse = '';
  plannedTimers = [];
  const reset = queue.then(async () => {
    const api = preview ? loadedNotifications() : notifications();
    if (!api) return;
    if (preview) {
      for (const { identifier } of await api.getAllScheduledNotificationsAsync()) {
        if (ours(identifier)) await api.cancelScheduledNotificationAsync(identifier);
      }
      for (const { request } of await api.getPresentedNotificationsAsync()) {
        if (ours(request.identifier)) await api.dismissNotificationAsync(request.identifier);
      }
      const last = api.getLastNotificationResponse();
      if (last && ours(last.notification.request.identifier)) api.clearLastNotificationResponse();
    } else {
      // Attempt both even if one Android operation fails. The caller reports
      // any incomplete cleanup, and the queue must wait for both to finish.
      const cleanup = await Promise.allSettled([
        api.cancelAllScheduledNotificationsAsync(),
        api.dismissAllNotificationsAsync(),
      ]);
      api.clearLastNotificationResponse();
      for (const result of cleanup) if (result.status === 'rejected') throw result.reason;
    }
    syncedEmpty = true;
    unconfirmed.clear();
    warned = false;
  });
  queue = reset.catch(() => {});
  return reset;
}
