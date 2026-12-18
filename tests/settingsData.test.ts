import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { accents, initialData, type Data } from '../src/domain/model';
import { launch, reconcile } from '../src/domain/timer';

// Exercise the real Settings callbacks with controllable Android dialogs and
// permissions. The store's latest snapshot can advance before another render.
function setup(t: TestContext) {
  const data = initialData();
  data.photos = [{ id: 'photo-1', uri: 'file:///private/scene.jpg' }];
  const backup = initialData();
  backup.focus = { '2026-12-18': 900 };
  backup.prefs.notifyTimer = true;
  const permission = Promise.withResolvers<boolean>();
  const widget = Promise.withResolvers<void>();
  const events: string[] = [];
  const state = {
    latest: data,
    pauseWidget: false,
    refuseSave: false,
    widgetFailures: 0,
    published: [] as Data[],
    busy: false,
    commits: 0,
    resets: 0,
    clears: 0,
    prompts: 0,
    alerts: [] as string[],
    restored: [] as Data[],
  };
  type Action = () => void | Promise<void>;
  const actions: Record<string, Action> = {};
  function capture(
    _type: unknown,
    props: {
      label?: string;
      onPress?: Action;
      onValueChange?: (enabled: boolean) => Promise<void>;
    },
  ) {
    if (props.label && props.onPress) actions[props.label] = props.onPress;
    if (props.label === 'Timer alerts') actions.enableTimer = () => props.onValueChange!(true);
  }
  const mocks: Record<string, unknown> = {
    react: {
      useState: () => [false, (busy: boolean) => (state.busy = busy)],
      useRef: () => ({ current: 0 }),
      useCallback: (fn: Action) => fn,
    },
    'react/jsx-runtime': { jsx: capture, jsxs: capture },
    'react-native': { Alert: { alert: (title: string) => state.alerts.push(title) } },
    'expo-router': {
      useFocusEffect: (effect: () => Action) => (actions.blur = effect()),
      router: { dismissAll() {}, replace() {}, dismissTo() {} },
    },
    '../src/components/icons': {},
    '../src/components/ui': {
      palettes: Object.fromEntries(accents.map((accent) => [accent, []])),
      s: {},
      Confirm(_title: string, _message: string, label: string, confirm: Action) {
        actions[label] = confirm;
      },
    },
    '../src/store': {
      useFlow: () => ({
        data,
        snapshot: () => state.latest,
        configure(patch: Partial<Data['prefs']>) {
          state.latest = { ...state.latest, prefs: { ...state.latest.prefs, ...patch } };
        },
        change(recipe: (d: Data) => Data) {
          const next = recipe(state.latest);
          if (next === state.latest || state.refuseSave) return false;
          events.push('save');
          state.latest = next;
          state.commits++;
          return true;
        },
        hideNotice() {},
        notify() {},
      }),
    },
    '../src/services/alerts': {
      askForAlerts() {
        state.prompts++;
        return permission.promise;
      },
      resetAlerts: async () => state.resets++,
      refreshAlerts: (next: Data) => state.restored.push(next),
    },
    '../src/services/device': {
      readBackup: async () => backup,
      clearPhotos: async () => state.clears++,
    },
    '../src/services/countdown': { showCountdown: async () => {} },
    '../src/services/widgets': {
      widgetsAvailable: true,
      async clearWidget() {
        events.push('clearing');
        if (state.pauseWidget) await widget.promise;
        if (state.widgetFailures > 0) {
          state.widgetFailures--;
          throw Error('Widget unavailable');
        }
        events.push('cleared');
      },
      async publishWidget(d: Data) {
        state.published.push(d);
      },
    },
    '../src/services/purchases': { useShop: () => ({ owned: new Set() }) },
    '../src/services/play': {},
  };
  for (const path of [...Object.keys(mocks), '../app/settings']) {
    const id = require.resolve(path);
    const before = require.cache[id];
    if (path in mocks) require.cache[id] = { loaded: true, exports: mocks[path] } as NodeJS.Module;
    else delete require.cache[id];
    t.after(() => {
      if (before) require.cache[id] = before;
      else delete require.cache[id];
    });
  }
  require('../app/settings').default();
  return { actions, permission, data, backup, state, widget, events };
}

test('a delayed restore permission cannot repopulate cleared data or reset alerts again', async (t) => {
  const { actions, permission, state } = setup(t);
  await actions['Restore backup']();
  const pending = actions.Restore();
  assert.equal(state.busy, true);
  actions['Clear local data']();
  await actions['Clear data']();
  permission.resolve(true);
  await pending;
  assert.deepEqual(state.latest, initialData());
  assert.equal(state.commits, 1);
  assert.equal(state.clears, 1);
  assert.equal(state.resets, 1);
  assert.deepEqual(state.restored, []);
  assert.equal(state.busy, false);
});

test('newer requests and leaving Settings invalidate delayed confirmations', async (t) => {
  const { actions, state } = setup(t);
  actions['Clear local data']();
  await actions['Restore backup']();
  await actions['Clear data']();
  actions.blur();
  await actions.Restore();
  assert.equal(state.commits, 0);
  assert.equal(state.prompts, 0);
  assert.equal(state.clears, 0);
  assert.equal(state.resets, 0);
});

test('a delayed timer permission cannot re-enable alerts after clearing data', async (t) => {
  const { actions, permission, state } = setup(t);
  const pending = actions.enableTimer();
  actions['Clear local data']();
  await actions['Clear data']();
  permission.resolve(true);
  await pending;
  assert.deepEqual(state.latest, initialData());
});

test('a delayed clear stops before deleting photos or reminders when the snapshot changed', async (t) => {
  const { actions, state, data } = setup(t);
  actions['Clear local data']();
  const updated = { ...data, focus: { '2026-12-18': 600 } };
  state.latest = updated;
  await actions['Clear data']();
  assert.equal(state.latest, updated);
  assert.equal(state.clears, 0);
  assert.equal(state.resets, 0);
  assert.deepEqual(state.alerts, ['Data changed']);
});

test('a restore waiting on permissions preserves a session settled since confirmation', async (t) => {
  const { actions, permission, state, data } = setup(t);
  await actions['Restore backup']();
  const pending = actions.Restore();
  const session = launch(data.routines[1], Date.now());
  const finished = reconcile({ ...data, session }, session.deadline!);
  assert.equal(finished.session, null);
  state.latest = finished;
  permission.resolve(true);
  await pending;
  assert.equal(state.latest, finished);
  assert.equal(state.resets, 0);
  assert.deepEqual(state.alerts, ['Data changed']);
  assert.equal(state.busy, false);
});

test('a current restore preserves device photos and honors denied permission', async (t) => {
  const { actions, permission, state, data, backup } = setup(t);
  await actions['Restore backup']();
  permission.resolve(false);
  await actions.Restore();
  assert.equal(state.latest.photos, data.photos);
  assert.deepEqual(state.latest.focus, backup.focus);
  assert.equal(state.latest.prefs.notifyTimer, false);
  assert.equal(state.latest.prefs.onboarded, true);
  assert.equal(state.resets, 1);
  assert.deepEqual(state.restored, [state.latest]);
  assert.equal(state.busy, false);
});

test('clear waits for the launcher cache before committing an empty database', async (t) => {
  const { actions, state, data, events, widget } = setup(t);
  state.pauseWidget = true;
  actions['Clear local data']();
  const reset = actions['Clear data']();
  assert.deepEqual(events, ['clearing']);
  assert.equal(state.latest, data);
  assert.equal(state.clears + state.resets, 0);
  widget.resolve();
  await reset;
  assert.deepEqual(events, ['clearing', 'cleared', 'save']);
  assert.deepEqual(state.latest, initialData());
  assert.equal(state.busy, false);
  assert.equal(state.clears, 1);
  assert.equal(state.resets, 1);
});

for (const race of ['late edit', 'navigation', 'save failure'] as const) {
  test('launcher recovers the latest totals on ' + race + ' during clear', async (t) => {
    const { actions, state, data, widget } = setup(t);
    state.pauseWidget = true;
    actions['Clear local data']();
    const reset = actions['Clear data']();
    if (race === 'late edit') state.latest = { ...data, focus: { '2026-12-18': 300 } };
    if (race === 'navigation') actions.blur();
    if (race === 'save failure') state.refuseSave = true;
    widget.resolve();
    await reset;
    assert.equal(state.commits, 0);
    assert.equal(state.clears + state.resets, 0);
    assert.deepEqual(state.published, [state.latest]);
    assert.deepEqual(state.alerts, race === 'late edit' ? ['Data changed'] : []);
  });
}

test('a temporary widget error retries after clearing and cannot block erasure', async (t) => {
  const { actions, state, events } = setup(t);
  state.widgetFailures = 1;
  actions['Clear local data']();
  await actions['Clear data']();
  assert.deepEqual(events, ['clearing', 'save', 'clearing', 'cleared']);
  assert.deepEqual(state.latest, initialData());
  assert.equal(state.clears, 1);
  assert.equal(state.resets, 1);
  assert.deepEqual(state.alerts, []);
});

test('a failed cleanup still resets all other stores and reports what needs attention', async (t) => {
  const { actions, state } = setup(t);
  state.widgetFailures = 2;
  actions['Clear local data']();
  await actions['Clear data']();
  assert.deepEqual(state.latest, initialData());
  assert.equal(state.clears, 1);
  assert.equal(state.resets, 1);
  assert.deepEqual(state.alerts, ['Cleanup incomplete']);
});
