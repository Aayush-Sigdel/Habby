import assert from 'node:assert/strict';
import test from 'node:test';
import { everyday } from '../src/domain/dates';
import { initialData, type Habit } from '../src/domain/model';
import { launch, pauseOrResume } from '../src/domain/timer';
import { createWidgetWriter, widgetSnapshot, type WidgetBridge } from '../src/domain/widget';
import * as fallback from '../src/services/widgets';

const day = '2026-12-31';
const habit: Habit = {
  id: 'private-id',
  title: 'Private text',
  kind: 'counter',
  icon: 'book',
  unit: 'Private unit',
  tone: 'mint',
  rules: [{ from: day, days: everyday, target: 2 }],
  log: { [day]: 2 },
};

function onboarded() {
  const data = initialData();
  data.prefs.onboarded = true;
  return data;
}

test('widget uses local dates and separates flexible goals from daily progress', () => {
  const data = onboarded();
  data.habits = [
    habit,
    { ...habit, id: 'weekly', rules: [{ ...habit.rules[0], weekly: 2 }] },
    { ...habit, id: 'paused', pauses: [{ from: day, until: '2027-01-01' }] },
    { ...habit, id: 'archived', archived: day },
    { ...habit, id: 'partial', log: { [day]: 1 } },
  ];
  const snapshot = widgetSnapshot(data, day);
  assert.deepEqual(snapshot, {
    version: 1,
    active: true,
    days: [
      { day, complete: 1, total: 2, weekly: 1 },
      { day: '2027-01-01', complete: 0, total: 3, weekly: 1 },
    ],
    timer: null,
  });
  data.habits = [data.habits[1]];
  assert.deepEqual(widgetSnapshot(data, day)?.days[0], { day, complete: 0, total: 0, weekly: 1 });
  data.habits = [{ ...habit, rules: [{ ...habit.rules[0], days: [0] }] }];
  assert.equal(widgetSnapshot(data, day)?.active, true);
  assert.equal(widgetSnapshot(data, day)?.days[0].total, 0);
  data.habits = [];
  assert.equal(widgetSnapshot(data, day)?.active, false);
  assert.equal(widgetSnapshot(initialData(), day), null);
  assert.throws(() => widgetSnapshot(data, '2026-02-29'), /date/);
});

test('Focus exposes only phase and timing without settling sessions or exporting private fields', () => {
  const data = onboarded();
  const now = new Date(2026, 11, 31, 23, 59).getTime();
  const routine = { ...data.routines[0], name: 'Private routine', focus: 3 };
  data.habits = [habit];
  data.photos = [{ id: 'photo', uri: 'file:///private.jpg' }];
  data.lists = [
    { id: 'note', title: 'Secret', type: 'note', text: 'Private', pinned: true, items: [] },
  ];
  data.session = launch(routine, now, habit.id);
  const snapshot = widgetSnapshot(data, day);
  assert.deepEqual(snapshot?.timer, { phase: 'focus', deadline: now + 180000, remainingMs: null });
  assert.doesNotMatch(JSON.stringify(snapshot), /private|routine|photo|secret|habitId|\.jpg/i);
  const paused = pauseOrResume(data, now + 1000);
  assert.deepEqual(widgetSnapshot(paused, day)?.timer, {
    phase: 'focus',
    deadline: null,
    remainingMs: 179000,
  });
  data.session.phase = 'break';
  assert.equal(widgetSnapshot(data, day)?.timer?.phase, 'break');
  assert.deepEqual(data.focus, {});
});

test('rapid changes share a write and every caller can retry after a native failure', async () => {
  const writes: string[] = [];
  const write = createWidgetWriter({
    async publish(json) {
      writes.push(json);
      if (writes.length === 1) throw new Error('storage full');
    },
    async clear() {
      assert.fail('unexpected clear');
    },
  });
  const data = onboarded();
  const first = write(widgetSnapshot(data, day));
  data.habits = [habit];
  const next = widgetSnapshot(data, day);
  const second = write(next);
  await Promise.all([
    assert.rejects(first, /storage full/),
    assert.rejects(second, /storage full/),
  ]);
  assert.deepEqual(writes, [JSON.stringify(next)]);
  await write(next);
  assert.equal(writes.length, 2);
});

test('an in-flight save finishes before clear and a later restore cannot cancel that clear', async () => {
  const calls: string[] = [];
  const pending = Promise.withResolvers<void>();
  const write = createWidgetWriter({
    async publish() {
      calls.push('publish');
      if (calls.length === 1) await pending.promise;
    },
    async clear() {
      calls.push('clear');
    },
  });
  const snapshot = widgetSnapshot(onboarded(), day);
  const first = write(snapshot);
  await Promise.resolve();
  const rest = [write(snapshot), write(null), write(null), write(snapshot)];
  await Promise.resolve();
  assert.deepEqual(calls, ['publish']);
  pending.resolve();
  await Promise.all([first, ...rest]);
  assert.deepEqual(calls, ['publish', 'clear', 'publish']);
});

test('Android service skips Expo Go and missing bridges and clears on reset', async (t) => {
  const expo = require.resolve('expo');
  const service = require.resolve('../src/services/widgets.android');
  for (const id of [expo, service]) {
    const before = require.cache[id];
    t.after(() => {
      if (before) require.cache[id] = before;
      else delete require.cache[id];
    });
  }
  let loads = 0;
  type NativeWidgets = WidgetBridge & { requestWidget?(): Promise<boolean> };
  function load(go: boolean, bridge: NativeWidgets | null): typeof fallback {
    delete require.cache[service];
    require.cache[expo] = {
      loaded: true,
      exports: {
        isRunningInExpoGo: () => go,
        requireOptionalNativeModule(name: string) {
          assert.equal(name, 'FlowWidget');
          loads++;
          return bridge;
        },
      },
    } as NodeJS.Module;
    return require(service);
  }
  const calls: string[] = [];
  let pinRequests = 0;
  const bridge = {
    async requestWidget() {
      pinRequests++;
      if (pinRequests === 3) throw new Error('lost foreground');
      return pinRequests === 1;
    },
    async publish(json: string) {
      calls.push(json);
    },
    async clear() {
      calls.push('clear');
      if (calls.length === 2) throw new Error('clear failed');
    },
  };
  for (const api of [fallback, load(true, bridge)]) {
    assert.equal(api.widgetsAvailable, false);
    assert.equal(await api.requestWidget(), false);
    await api.publishWidget(onboarded(), day);
    await api.clearWidget();
  }
  assert.equal(loads, 0);
  const missing = load(false, null);
  assert.equal(missing.widgetsAvailable, false);
  assert.equal(await missing.requestWidget(), false);
  await missing.publishWidget(onboarded(), day);
  await missing.clearWidget();
  assert.deepEqual(calls, []);
  const android = load(false, bridge);
  assert.equal(android.widgetsAvailable, true);
  await android.publishWidget(onboarded(), day);
  await assert.rejects(android.publishWidget(initialData(), day), /clear failed/);
  await android.clearWidget();
  assert.deepEqual(calls, [JSON.stringify(widgetSnapshot(onboarded(), day)), 'clear', 'clear']);
  assert.equal(pinRequests, 0);
  assert.equal(await android.requestWidget(), true);
  assert.equal(await android.requestWidget(), false);
  assert.equal(await android.requestWidget(), false);
  assert.equal(pinRequests, 3);
  const older = load(false, { publish: bridge.publish, clear: bridge.clear });
  assert.equal(older.widgetsAvailable, true);
  assert.equal(await older.requestWidget(), false);
});
