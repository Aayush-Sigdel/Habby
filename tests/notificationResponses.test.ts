import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { act, createContext, createElement, StrictMode } from 'react';
import type { NotificationRequestInput, NotificationResponse } from 'expo-notifications';
import { mapNotificationResponse } from 'expo-notifications/build/utils/mapNotificationResponse';
import { atTime, dateKey } from '../src/domain/dates';
import { initialData, type Data } from '../src/domain/model';
import { reminders, type Reminder } from '../src/domain/reminders';
import { launch } from '../src/domain/timer';

const day = dateKey();
const now = atTime(day, 600).getTime();
const tap = 'expo.modules.notifications.actions.DEFAULT';
const task: Reminder = {
  kind: 'task',
  title: 'Read',
  id: 'read',
  list: 'inbox',
  time: now,
  day,
  minutes: 600,
  checkable: true,
};
const habit: Reminder = { ...task, kind: 'habit', list: undefined };
function session() {
  const data = initialData();
  data.prefs.onboarded = data.prefs.notifyTimer = true;
  data.session = launch(data.routines[0], now - 25 * 60000);
  return data;
}
const [timer] = reminders(session(), now - 1);
function withTask() {
  const data = initialData();
  data.prefs.onboarded = true;
  data.lists.push({
    id: 'inbox',
    type: 'list',
    title: 'Inbox',
    pinned: false,
    text: '',
    items: [{ id: 'read', title: 'Read', done: false, reminder: 600, remindOn: day }],
  });
  return data;
}

// Android's NotificationSerializer passes the local payload as dataString.
function response(r: Reminder, actionIdentifier = tap) {
  const channel = r.kind === 'timer' ? ':timer-11' : '';
  const identifier = ['flow', r.kind, r.list ?? '', r.id, r.time].join(':') + channel;
  return mapNotificationResponse({
    actionIdentifier,
    notification: {
      date: now,
      request: {
        identifier,
        content: { title: r.title, dataString: JSON.stringify(r) },
        trigger: { type: 'date' },
      },
    },
  } as unknown as NotificationResponse);
}

// Mount the real provider, Entry and SDK 58 focus effects. Hold each
// router action until the test commits the path, like Router's queued actions.
async function mount(
  t: TestContext,
  last: NotificationResponse | null,
  { data = session(), path = '/', preview = false, unavailable = '' } = {},
) {
  t.mock.method(Date, 'now', () => now);
  const replaced: string[] = [];
  const navigated: string[] = [];
  const saved: Data[] = [];
  const scheduled: NotificationRequestInput[] = [];
  const router = {
    replace: (href: string) => replaced.push(href),
    navigate: (href: string) => navigated.push(href),
  };
  const navigation = { isFocused: () => path === '/', addListener: () => () => {} };
  let listener: ((value: NotificationResponse) => void) | undefined;
  const api = {
    DEFAULT_ACTION_IDENTIFIER: tap,
    setNotificationHandler() {},
    addNotificationResponseReceivedListener(fn: typeof listener) {
      listener = fn;
      return { remove: () => (listener = undefined) };
    },
    getLastNotificationResponse: () => last,
    clearLastNotificationResponse: () => (last = null),
    getAllScheduledNotificationsAsync: async () => [],
    getPresentedNotificationsAsync: async () => [],
    getPermissionsAsync: async () => ({ granted: true }),
    AndroidImportance: { HIGH: 4 },
    AndroidNotificationVisibility: { PRIVATE: 0 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
    async setNotificationChannelAsync() {},
    async setNotificationCategoryAsync() {},
    async scheduleNotificationAsync(request: NotificationRequestInput) {
      scheduled.push(request);
    },
  };
  if (unavailable) {
    Object.assign(api, {
      [unavailable]: () => {
        throw Error('Notification API unavailable');
      },
    });
  }
  const subscription = () => ({ remove() {} });
  function stub(name: string, exports?: unknown) {
    const id = require.resolve(name);
    const previous = require.cache[id];
    if (exports) require.cache[id] = { loaded: true, exports } as NodeJS.Module;
    else delete require.cache[id];
    t.after(() => {
      if (previous) require.cache[id] = previous;
      else delete require.cache[id];
    });
  }
  stub('react-native', {
    Platform: { OS: 'android', Version: 27 },
    AppState: { currentState: 'active', addEventListener: subscription },
    AccessibilityInfo: {
      isReduceMotionEnabled: async () => true,
      addEventListener: subscription,
      announceForAccessibility() {},
      getRecommendedTimeoutMillis: async () => 3500,
    },
  });
  stub('expo', { isRunningInExpoGo: () => preview });
  stub('expo-notifications', api);
  stub('expo-haptics', {});
  stub('../src/services/storage', { load: () => data, save: (next: Data) => saved.push(next) });
  stub('../src/services/alerts');
  stub('../src/services/localNotifications');
  stub('../src/store');
  stub('../app/index');
  stub('expo-router/build/react-navigation/native/index', {
    useNavigation: () => navigation,
    NavigationContainerRefContext: createContext(navigation),
  });
  stub('expo-router/build/useNavigation', { useNavigation: () => navigation });
  stub('expo-router/build/link/useLoadedNavigation');
  stub('expo-router/build/useFocusEffect');
  stub('expo-router', {
    router,
    useRouter: () => router,
    usePathname: () => path,
    ...require('expo-router/build/useFocusEffect'),
  });

  // All children render null, so React only needs a root event target.
  const { createRoot } = require('react-dom/client');
  const window = { HTMLIFrameElement: class {} };
  Object.assign(globalThis, { window, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot({
    nodeType: 1,
    tagName: 'DIV',
    addEventListener() {},
    ownerDocument: { defaultView: window, addEventListener() {} },
  });
  t.after(async () => {
    await act(() => root.unmount());
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  });
  const { FlowProvider, initialLoad }: typeof import('../src/store') = require('../src/store');
  const Entry = require('../app/index').default;
  const initial = initialLoad();
  const commit = async (next: string) => {
    path = next;
    await act(async () => {
      const children = path === '/' ? createElement(Entry) : null;
      const provider = createElement(FlowProvider, { initial, children });
      root.render(createElement(StrictMode, null, provider));
    });
  };
  const send = async (value: NotificationResponse) => {
    assert.ok(listener);
    await act(async () => listener?.((last = value)));
  };
  await commit(path);
  return {
    initial,
    saved,
    scheduled,
    replaced,
    navigated,
    commit,
    send,
    api,
    listening: () => !!listener,
  };
}

test('cold Focus complete replaces the index once and never replays after Back', async (t) => {
  const data = session();
  const [focus] = reminders(data, now - 1);
  const app = await mount(t, response(focus), { data });
  assert.equal(app.initial.session?.phase, 'break');
  assert.equal(app.initial.session.deadline, null);
  assert.equal(app.initial.focus[day], 1500);
  assert.deepEqual(app.replaced, ['/(main)/focus']);
  assert.equal(app.api.getLastNotificationResponse(), null);
  await app.commit('/focus');
  await app.commit('/home');
  await app.send(response(focus));
  assert.deepEqual(app.navigated, []);
  assert.equal(app.saved.length, 1);
});

test('a response during the home replacement waits for its commit, then navigates once', async (t) => {
  const app = await mount(t, null);
  assert.deepEqual(app.replaced, ['/(main)/home']);
  await app.send(response(timer));
  assert.deepEqual(app.navigated, []);
  assert.deepEqual(app.replaced, ['/(main)/home']);
  await app.commit('/home');
  assert.deepEqual(app.navigated, ['/(main)/focus']);
  await app.commit('/focus');
  await app.send(response(task));
  await app.commit('/tasks');
  await app.send(response(habit));
  assert.deepEqual(app.navigated, ['/(main)/focus', '/(main)/tasks', '/(main)/home']);
});

test('cold task tap opens Tasks, even with a settled timer', async (t) => {
  const app = await mount(t, response(task));
  assert.deepEqual(app.replaced, ['/(main)/tasks']);
  await app.commit('/tasks');
  assert.deepEqual(app.navigated, []);
});

test('an explicit widget link wins over the snapshot and still accepts live taps', async (t) => {
  const app = await mount(t, response(task), { path: '/focus' });
  assert.deepEqual(app.replaced, []);
  assert.deepEqual(app.navigated, []);
  await app.send(response(habit));
  assert.deepEqual(app.navigated, ['/(main)/home']);
});

test('fresh Expo Go opens Welcome without loading notifications', async (t) => {
  const app = await mount(t, null, { data: initialData(), preview: true });
  assert.deepEqual(app.replaced, ['/(onboarding)/welcome']);
  assert.equal(app.listening(), false);
  assert.equal(require('../src/services/localNotifications').loadedNotifications(), undefined);
});

test('Expo Go with reminders handles a tap when the SDK loads after entry', async (t) => {
  const app = await mount(t, response(task), { data: withTask(), preview: true });
  assert.equal(app.listening(), true);
  assert.deepEqual(app.replaced, ['/(main)/home']);
  await app.commit('/home');
  assert.deepEqual(app.navigated, ['/(main)/tasks']);
});

test('a cached response cannot bypass onboarding', async (t) => {
  const app = await mount(t, response(timer), { data: initialData() });
  assert.deepEqual(app.replaced, ['/(onboarding)/welcome']);
  await app.commit('/welcome');
  assert.deepEqual(app.navigated, []);
});

test('an unavailable snapshot never blocks startup or later live taps', async (t) => {
  const app = await mount(t, null, { unavailable: 'getLastNotificationResponse' });
  assert.deepEqual(app.replaced, ['/(main)/home']);
  await app.commit('/home');
  await app.send(response(timer));
  assert.deepEqual(app.navigated, ['/(main)/focus']);
});

test('a cached break tap works without a live listener or a remaining session', async (t) => {
  const data = session();
  data.prefs.autoBreak = true;
  data.session = launch(data.routines[0], now - 30 * 60000);
  const [, rest] = reminders(data, now - 6 * 60000);
  const app = await mount(t, response(rest), {
    data,
    unavailable: 'addNotificationResponseReceivedListener',
  });
  assert.equal(app.initial.session, null);
  assert.deepEqual(app.replaced, ['/(main)/focus']);
});

test('a host unable to clear its snapshot still opens the tab only once', async (t) => {
  const app = await mount(t, response(timer), { unavailable: 'clearLastNotificationResponse' });
  assert.deepEqual(app.replaced, ['/(main)/focus']);
  await app.commit('/focus');
  await app.commit('/home');
  await app.send(response(timer));
  assert.deepEqual(app.navigated, []);
});

test('Mark done applies once to the current task without opening Tasks', async (t) => {
  const app = await mount(t, response(task, 'done'), { data: withTask() });
  assert.deepEqual(app.replaced, ['/(main)/home']);
  await app.commit('/home');
  await app.send(response(task, 'done'));
  assert.equal(app.saved.length, 1);
  assert.equal(app.saved[0].lists[0].items[0].done, true);
  assert.deepEqual(app.navigated, []);
});

test('In 10 min keeps the original task setting and schedules one snooze without navigation', async (t) => {
  const app = await mount(t, response(task, 'later'), { data: withTask() });
  assert.deepEqual(app.replaced, ['/(main)/home']);
  await app.commit('/home');
  await app.send(response(task, 'later'));
  assert.equal(app.scheduled.length, 1);
  const later = now + 600000;
  assert.equal(app.scheduled[0].identifier, 'later:flow:task:inbox:read:' + later);
  assert.deepEqual(app.scheduled[0].content.data, { ...task, time: later });
  assert.deepEqual(app.saved, []);
  assert.deepEqual(app.navigated, []);
});

test('foreign, future, push, mismatched and stale responses do not open a tab or edit data', async (t) => {
  const foreign = response(timer);
  foreign.notification.request.identifier = 'another-project';
  const app = await mount(t, foreign, { data: withTask() });
  assert.equal(app.api.getLastNotificationResponse(), foreign);
  assert.deepEqual(app.replaced, ['/(main)/home']);
  await app.commit('/home');
  const push = response(timer);
  push.notification.request.trigger = { type: 'push' };
  await app.send(push);
  await app.send(response({ ...timer, time: now + 1 }));
  const mismatched = response(timer);
  mismatched.notification.request.content.title = 'Other';
  await app.send(mismatched);
  await app.send(response({ ...task, title: 'Before rename' }, 'done'));
  await app.send(response(timer, 'done'));
  assert.deepEqual(app.navigated, []);
  assert.deepEqual(app.saved, []);
});
