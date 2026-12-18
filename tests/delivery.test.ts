import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import type { NotificationRequestInput } from 'expo-notifications';
import { dateKey, everyday } from '../src/domain/dates';
import { initialData, type Data } from '../src/domain/model';
import { launch, pauseOrResume, reconcile } from '../src/domain/timer';

type Request = NotificationRequestInput & { identifier: string };
const start = new Date(2026, 11, 18, 10).getTime();
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function setup(t: TestContext, platform = 'android', preview = false) {
  const state = {
    now: start,
    granted: true,
    prompts: 0,
    dialogs: 0,
    channelCalls: 0,
    currentState: 'active',
    failSchedule: 0,
    failCancel: 0,
  };
  t.mock.method(Date, 'now', () => state.now);
  const scheduled = new Map<string, Request>();
  const shown = new Map<string, Request>();
  const channels = new Map<string, { importance: number; sound?: null }>();
  const canceled: string[] = [];
  const api = {
    AndroidImportance: { HIGH: 6, NONE: 2 },
    AndroidNotificationVisibility: { PRIVATE: 2 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
    setNotificationHandler() {},
    async setNotificationCategoryAsync() {},
    async getPermissionsAsync() {
      return { granted: state.granted, canAskAgain: true };
    },
    async requestPermissionsAsync() {
      state.prompts++;
      return { granted: state.granted };
    },
    async getNotificationChannelAsync(id: string) {
      state.channelCalls++;
      return channels.get(id) ?? null;
    },
    async setNotificationChannelAsync(id: string, settings: { importance: number }) {
      state.channelCalls++;
      channels.set(id, settings);
      return settings;
    },
    async getAllScheduledNotificationsAsync() {
      return [...scheduled.values()];
    },
    async getPresentedNotificationsAsync() {
      return [...shown.values()].map((request) => ({ request }));
    },
    async dismissNotificationAsync(id: string) {
      shown.delete(id);
    },
    async cancelScheduledNotificationAsync(id: string) {
      canceled.push(id);
      if (state.failCancel > 0) {
        state.failCancel--;
        throw Error('cancel failed');
      }
      scheduled.delete(id);
    },
    async scheduleNotificationAsync(request: Request) {
      scheduled.set(request.identifier, request);
      if (state.failSchedule > 0) {
        state.failSchedule--;
        throw Error('alarm failed after saving');
      }
      return request.identifier;
    },
  };
  const mocks: Record<string, unknown> = {
    'react-native': {
      Platform: { OS: platform, Version: 35 },
      AppState: state,
      Alert: { alert: () => state.dialogs++ },
    },
    expo: { isRunningInExpoGo: () => preview },
    'expo-notifications': api,
  };
  for (const path of [
    ...Object.keys(mocks),
    '../src/services/alerts',
    '../src/services/localNotifications',
  ]) {
    const id = require.resolve(path);
    const before = require.cache[id];
    if (path in mocks) require.cache[id] = { loaded: true, exports: mocks[path] } as NodeJS.Module;
    else delete require.cache[id];
    t.after(() => {
      if (before) require.cache[id] = before;
      else delete require.cache[id];
    });
  }
  const alerts: typeof import('../src/services/alerts') = require('../src/services/alerts');
  const data = initialData();
  data.session = launch(data.routines[0], start);
  data.prefs.notifyTimer = true;
  const refresh = async (next: Data = data) => {
    alerts.refreshAlerts(next);
    await flush();
  };
  const deliver = (request: Request) => {
    scheduled.delete(request.identifier);
    shown.set(request.identifier, request);
  };
  return { data, state, alerts, refresh, scheduled, shown, deliver, channels, canceled, api };
}

test('late Android delivery survives background reconciliation until return, newest phase only', async (t) => {
  const { data, state, scheduled, shown, deliver, refresh } = setup(t);
  data.prefs.autoBreak = true;
  await refresh();
  const [focus, rest] = [...scheduled.values()];
  assert.equal(scheduled.size, 2);
  state.currentState = 'background';
  state.now = data.session!.deadline!;
  const onBreak = reconcile(data, state.now);
  await refresh(onBreak);
  assert.ok(scheduled.has(focus.identifier));
  deliver(focus);
  await refresh(onBreak);
  assert.deepEqual([...shown.values()], [focus]);
  state.now = onBreak.session!.deadline!;
  deliver(rest);
  const done = reconcile(onBreak, state.now);
  await refresh(done);
  assert.deepEqual([...shown.values()], [rest]);
  state.currentState = 'active';
  await refresh(done);
  assert.equal(shown.size, 0);
  assert.equal(scheduled.size, 0);
});

test('delivery during a refresh survives until Flow returns to the foreground', async (t) => {
  const { data, state, api, scheduled, shown, deliver, refresh } = setup(t);
  await refresh();
  const [focus] = scheduled.values();
  state.currentState = 'background';
  const read = api.getPresentedNotificationsAsync;
  api.getPresentedNotificationsAsync = async () => {
    state.now = data.session!.deadline!;
    deliver(focus);
    return read();
  };
  await refresh();
  assert.deepEqual([...shown.values()], [focus]);
  api.getPresentedNotificationsAsync = read;
  const pausedBreak = reconcile(data, state.now);
  await refresh(pausedBreak);
  assert.equal(shown.size, 1);
  state.currentState = 'active';
  await refresh(pausedBreak);
  assert.equal(shown.size, 0);
});

test('pause, replacement, reset and opt-out clear timer cards without touching habits or unrelated IDs', async (t) => {
  const { data, refresh, scheduled, shown, deliver } = setup(t);
  const day = dateKey(new Date(start));
  data.habits.push({
    id: 'read',
    title: 'Read',
    kind: 'check',
    icon: 'book',
    tone: 'mint',
    unit: 'times',
    rules: [{ from: day, target: 1, days: everyday }],
    log: {},
    reminder: 540,
  });
  const habit = {
    identifier: 'flow:habit::read:' + (start - 3600000),
    trigger: null,
    content: {
      title: 'Read',
      data: {
        kind: 'habit',
        id: 'read',
        day,
        time: start - 3600000,
        title: 'Read',
        minutes: 540,
        checkable: true,
      },
    },
  };
  const foreign = { identifier: 'flow:status:other', trigger: null, content: {} };
  shown.set(habit.identifier, habit);
  shown.set(foreign.identifier, foreign);
  scheduled.set(foreign.identifier, foreign);
  for (const next of [
    pauseOrResume(data, start + 1000),
    { ...data, session: launch(data.routines[1], start + 5000) },
    { ...data, session: null },
    { ...data, prefs: { ...data.prefs, notifyTimer: false } },
  ]) {
    await refresh();
    const timer = [...scheduled.values()].find((r) => r.content.data?.kind === 'timer')!;
    deliver(timer);
    await refresh(next);
    assert.deepEqual([...shown.values()], [habit, foreign]);
    assert.ok(scheduled.has(foreign.identifier));
    assert.ok(!scheduled.has(timer.identifier));
  }
});

test('a pause during an in-flight schedule removes both planned phases', async (t) => {
  const { data, api, alerts, refresh, scheduled } = setup(t);
  data.prefs.autoBreak = true;
  const schedule = api.scheduleNotificationAsync;
  api.scheduleNotificationAsync = async (request) => {
    alerts.refreshAlerts(pauseOrResume(data, start + 1000));
    return schedule(request);
  };
  await refresh();
  assert.equal(scheduled.size, 0);
});

test('silent channels remain visual, blocked channels and revoked permission stay quiet', async (t) => {
  const { data, alerts, state, channels, refresh, scheduled } = setup(t);
  channels.set('timer-11', { importance: 4, sound: null });
  await refresh();
  assert.equal(scheduled.size, 1);
  assert.equal(channels.get('timer-11')?.sound, null);
  channels.set('timer-11', { importance: 2 });
  await refresh();
  await refresh();
  assert.equal(scheduled.size, 0);
  assert.equal(channels.get('timer-11')?.importance, 2);
  assert.equal(state.dialogs, 0);
  assert.deepEqual(
    await Promise.all([
      alerts.askForAlerts(data.prefs),
      alerts.askForAlerts(),
      alerts.askForAlerts(data.prefs),
    ]),
    [false, true, false],
  );
  assert.equal(state.dialogs, 1);
  channels.set('timer-11', { importance: 6 });
  await refresh();
  assert.equal(scheduled.size, 1);
  state.granted = false;
  await refresh();
  assert.equal(scheduled.size, 0);
  assert.equal(state.prompts, 0);
  assert.equal(state.dialogs, 1);
  await Promise.all([alerts.askForAlerts(), alerts.askForAlerts()]);
  assert.equal(state.prompts, 1);
});

test('timer channel errors leave task delivery available and retry on return', async (t) => {
  const { api, data, refresh, scheduled, state } = setup(t);
  data.lists.push({
    id: 'inbox',
    type: 'list',
    title: 'Inbox',
    pinned: false,
    text: '',
    items: [
      { id: 'read', title: 'Read', reminder: 720, done: false, remindOn: dateKey(new Date(start)) },
    ],
  });
  const lookup = api.getNotificationChannelAsync;
  api.getNotificationChannelAsync = async () => {
    throw Error('unavailable');
  };
  await refresh();
  assert.deepEqual(
    [...scheduled.values()].map((r) => r.content.data?.kind),
    ['task'],
  );
  api.getNotificationChannelAsync = lookup;
  await refresh();
  assert.equal(scheduled.size, 2);
  assert.equal(state.dialogs, 0);
});

test('failed schedules roll back and retry even when the first cancellation also fails', async (t) => {
  const { data, state, refresh, scheduled, canceled } = setup(t);
  data.prefs.autoBreak = true;
  state.failSchedule = 2;
  state.failCancel = 1;
  await refresh();
  assert.equal(canceled.length, 2);
  assert.equal(scheduled.size, 1);
  assert.equal(state.dialogs, 1);
  await refresh();
  assert.equal(scheduled.size, 2);
  assert.deepEqual(canceled, [canceled[0], canceled[1], canceled[0]]);
  await refresh();
  assert.equal(canceled.length, 3);
  assert.equal(state.dialogs, 1);
});

test('iPhone Expo Go preview schedules local timers without Android channels', async (t) => {
  const { data, alerts, state, scheduled, refresh } = setup(t, 'ios', true);
  assert.equal(await alerts.askForAlerts(data.prefs), true);
  await refresh();
  assert.equal(scheduled.size, 1);
  assert.equal(state.channelCalls, 0);
  assert.equal(state.prompts, 0);
  assert.equal(state.dialogs, 0);
});
