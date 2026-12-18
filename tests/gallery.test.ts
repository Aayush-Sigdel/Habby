import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { initialData, type Data, type Photo } from '../src/domain/model';

function gallery(t: TestContext) {
  const result = Promise.withResolvers<Photo | undefined>();
  const state = {
    busy: false,
    calls: 0,
    removed: [] as Photo[],
    data: initialData(),
    save: true,
  };
  let upload!: () => Promise<void>;
  let blur!: () => void;
  function capture(_type: unknown, props: { label?: string; onPress: typeof upload }) {
    if (props.label === 'Use my photo') upload = props.onPress;
  }
  const mocks: Record<string, unknown> = {
    react: {
      useState: (value: unknown) => [value, (v: boolean) => (state.busy = v)],
      useRef: () => ({ current: null }),
      useCallback: (fn: unknown) => fn,
    },
    'react/jsx-runtime': { jsx: capture, jsxs: capture },
    'expo-router': { useFocusEffect: (fn: () => typeof blur) => (blur = fn()) },
    'react-native': { useWindowDimensions: () => ({ width: 390 }) },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
    'expo-status-bar': {},
    '../src/components/ui': { useTheme: () => ({}), s: {} },
    '../src/components/Sprout': { useMotion: () => false },
    '../src/components/Scene': {},
    '../src/components/icons': {},
    '../src/components/SessionClock': {},
    '../src/services/play': { configured: false },
    '../src/services/purchases': { useShop: () => ({ owned: [], pending: [], prices: {} }) },
    '../src/services/device': {
      pickPhoto() {
        state.calls++;
        return result.promise;
      },
      async removePhoto(photo: Photo) {
        state.removed.push(photo);
      },
    },
    '../src/store': {
      useFlow() {
        return {
          data: state.data,
          change(fn: (d: Data) => Data) {
            if (!state.save) return false;
            state.data = fn(state.data);
            return true;
          },
        };
      },
    },
  };
  for (const path of [...Object.keys(mocks), '../app/(focus)/background']) {
    const id = require.resolve(path);
    const before = require.cache[id];
    if (path in mocks) require.cache[id] = { loaded: true, exports: mocks[path] } as NodeJS.Module;
    else delete require.cache[id];
    t.after(() => {
      if (before) require.cache[id] = before;
      else delete require.cache[id];
    });
  }
  require('../app/(focus)/background').default();
  return { upload, blur, result, state };
}

const photo = { id: 'photo-new', uri: 'file:///private/scenes/photo-new.jpg' };
test('two quick taps start one picker and commit a single background', async (t) => {
  const { upload, result, state } = gallery(t);
  const first = upload();
  await upload();
  assert.equal(state.busy, true);
  assert.equal(state.calls, 1);
  result.resolve(photo);
  await first;
  assert.equal(state.busy, false);
  assert.deepEqual(state.data.photos, [photo]);
  assert.equal(state.data.prefs.scene, photo.id);
  assert.deepEqual(state.removed, []);
});
for (const outcome of ['cancel', 'leave', 'write failure']) {
  test('photo import handles ' + outcome + ' without changing the current scene', async (t) => {
    const { upload, blur, result, state } = gallery(t);
    const before = state.data;
    const reading = upload();
    if (outcome === 'leave') blur();
    if (outcome === 'write failure') state.save = false;
    result.resolve(outcome === 'cancel' ? undefined : photo);
    await reading;
    assert.equal(state.data, before);
    assert.deepEqual(state.removed, outcome === 'cancel' ? [] : [photo]);
    if (outcome !== 'leave') assert.equal(state.busy, false);
  });
}
