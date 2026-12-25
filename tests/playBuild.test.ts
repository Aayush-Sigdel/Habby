import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync } from 'node:crypto';
import test from 'node:test';
import { playConfig, checkPlayBundle } from '../scripts/play-build';
import { packs, scenes } from '../src/domain/catalog';
const { packageName, products } = require('../verifier/verifier.js');
import { readFileSync } from 'node:fs';

const appId = 'com.pyritestudio.flow';
const key = generateKeyPairSync('rsa', { modulusLength: 2048 })
  .publicKey.export({ type: 'spki', format: 'der' })
  .toString('base64');

test('Android, Play and optional server use the same app ID and SKUs', () => {
  assert.equal(JSON.parse(readFileSync('app.json', 'utf8')).android.package, appId);
  assert.equal(packageName, appId);
  assert.deepEqual(
    products,
    packs.map((p) => p.id),
  );
});

test('art packs have distinct offline portraits, thumbnails and documented credits', () => {
  const sources = readFileSync('docs/ART_SOURCES.md', 'utf8');
  const works = scenes.filter((scene) => scene.credit);
  assert.equal(works.length, 24);
  assert.equal(new Set(scenes.map((scene) => scene.id)).size, scenes.length);
  const files = new Set<string>();
  for (const { id, credit, title, pack } of works) {
    assert(pack && credit);
    const portrait = 'assets/scenes/' + id + '.webp';
    assert(sources.includes('[' + title + '](../' + portrait + ') | ' + credit + ' |'));
    for (const file of [portrait, 'assets/scenes/' + id + '-thumb.webp']) {
      const data = readFileSync(file);
      assert.equal(data.toString('ascii', 8, 12), 'WEBP', file);
      const digest = createHash('sha256').update(data).digest('hex');
      assert(!files.has(digest), 'Duplicate image ' + file);
      files.add(digest);
    }
  }
});

test('paid builds require one verification method and keep setup credentials empty', () => {
  const url = 'https://example.invalid';
  assert.deepEqual(playConfig('paid', key + '\n'), { key, base: '' });
  assert.deepEqual(playConfig('paid', '', url + '/'), { key: '', base: url });
  assert.deepEqual(playConfig('internal-setup', key, url), { key: '', base: '' });
  assert.throws(() => playConfig('unknown'));
  assert.throws(() => playConfig('paid'));
  assert.throws(() => playConfig('paid', key, url));
  assert.throws(() => playConfig('paid', 'not a public key'));
  assert.throws(() => playConfig('paid', key + '!'));
  for (const base of [
    'http://example.invalid',
    'https://user@example.invalid',
    'https://example.invalid/path',
    'https://example.invalid\nNEW=bad',
  ]) {
    assert.throws(() => playConfig('paid', '', base));
  }
});

test('an archive with a missing or mismatched billing setting fails its bundle check', () => {
  const app = [appId, ...packs.map((p) => p.id), key];
  const config = playConfig('paid', key);
  checkPlayBundle(Buffer.from(app.join('|')), config);
  for (const item of app) {
    assert.throws(() =>
      checkPlayBundle(Buffer.from(app.filter((x) => x !== item).join('|')), config),
    );
  }
});

test('Android local mode checks receipts and grants the right pack before acknowledgement', async (t) => {
  const sku = 'flow_nature';
  const token = 'purchased.synthetic-123';
  const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
  const originalUrl = process.env.EXPO_PUBLIC_VERIFIER_URL;
  const originalKey = process.env.EXPO_PUBLIC_PLAY_LICENSE_KEY;
  process.env.EXPO_PUBLIC_VERIFIER_URL = '';
  process.env.EXPO_PUBLIC_PLAY_LICENSE_KEY = key;
  t.after(() => {
    if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_VERIFIER_URL;
    else process.env.EXPO_PUBLIC_VERIFIER_URL = originalUrl;
    if (originalKey === undefined) delete process.env.EXPO_PUBLIC_PLAY_LICENSE_KEY;
    else process.env.EXPO_PUBLIC_PLAY_LICENSE_KEY = originalKey;
  });
  function replaceModule(name: string, value: unknown) {
    const id = require.resolve(name);
    const original = require.cache[id];
    require.cache[id] = { loaded: true, exports: value } as NodeJS.Module;
    t.after(() => {
      if (original) require.cache[id] = original;
      else delete require.cache[id];
    });
  }
  let shop!: ReturnType<typeof import('../src/services/purchases').useShop>;
  let cleanup!: () => void;
  let online = true;
  let acknowledged = 0;
  let checks = 0;
  let requests = 0;
  let attempts = 0;
  let saved: string | null = null;
  let serverCalls = 0;
  let accessBeforeAck = false;
  const listeners = new Map<string, (value: unknown) => void>();
  const receipt = {
    id: 'fixture',
    productId: sku,
    ids: [sku],
    store: 'google',
    storeId: 'play',
    quantity: 1,
    isAutoRenewing: false,
    transactionDate: 1750000000000,
    packageNameAndroid: appId,
    purchaseState: 'purchased',
    purchaseToken: token,
    signatureAndroid: 'signature',
    dataAndroid: 'original receipt',
    isAcknowledgedAndroid: false,
  };
  let inventory: unknown[] = [];
  const bridge = {
    initConnection: async () => true,
    endConnection: async () => true,
    fetchProducts: async () => [
      {
        id: sku,
        type: 'in-app',
        platform: 'android',
        displayPrice: '€2.00',
        productStatusAndroid: 'ok',
      },
    ],
    getAvailableItems: async () => inventory,
    requestPurchase: async () => {
      requests++;
      return [];
    },
    addListener: (name: string, cb: (v: unknown) => void) => {
      listeners.set(name, cb);
      return { remove: () => listeners.delete(name) };
    },
    acknowledgePurchaseAndroid: async (value: string) => {
      attempts++;
      accessBeforeAck = shop.owned.includes(sku);
      if (value !== token || attempts === 1) return { responseCode: 2 };
      acknowledged++;
      return { responseCode: 0 };
    },
  };
  const verifier = {
    keyIsValid: async (value: string) => value === key,
    isOnline: async () => online,
    verify: async (k: string, data: string, sig: string, id: string, tok: string) => {
      checks++;
      return (
        k === key &&
        data === receipt.dataAndroid &&
        sig === receipt.signatureAndroid &&
        id === sku &&
        tok === token
      );
    },
  };
  replaceModule('expo-constants', {
    executionEnvironment: 'standalone',
    ExecutionEnvironment: { StoreClient: 'storeClient' },
  });
  replaceModule('react-native', {
    Platform: { OS: 'android' },
    Alert: { alert: () => {} },
    AppState: { addEventListener: () => ({ remove: () => {} }) },
  });
  replaceModule('expo-modules-core', {
    requireNativeModule: (name: string) => {
      if (name === 'FlowPlay') return verifier;
      if (name === 'ExpoIap') return bridge;
      throw Error('unexpected native module');
    },
    UnavailabilityError: Error,
  });
  replaceModule('expo-secure-store', {
    getItemAsync: async () => saved,
    setItemAsync: async (_: string, v: string) => {
      saved = v;
    },
  });
  replaceModule('react', {
    ...require('react'),
    useState: (init: unknown) => [init, (v: typeof shop) => (shop = v)],
    useEffect: (start: () => () => void) => {
      cleanup = start();
    },
  });
  t.mock.method(globalThis, 'fetch', async () => {
    serverCalls++;
    throw Error('No server requests in on-device mode');
  });
  const play: typeof import('../src/services/play') = require('../src/services/play');
  const { PurchasesProvider } = require('../src/services/purchases');
  assert.equal(play.configured, true);
  PurchasesProvider({ children: null });
  try {
    await tick();
    assert.equal(shop.prices[sku], '€2.00');
    const update = listeners.get('purchase-updated')!;
    shop.buy(sku);
    shop.buy(sku);
    await tick();
    assert.equal(requests, 1);
    update({ ...receipt, packageNameAndroid: 'other.app' });
    update({ ...receipt, purchaseState: 'pending' });
    await tick();
    assert.deepEqual(shop.pending, [sku]);
    assert.equal(checks, 0);
    assert.equal(attempts, 0);
    update({ ...receipt, signatureAndroid: 'incorrect' });
    await tick();
    assert.deepEqual(shop.owned, []);
    assert.equal(checks, 1);
    assert.equal(attempts, 0);
    update(receipt);
    await tick();
    assert.equal(accessBeforeAck, true);
    assert.equal(saved, JSON.stringify([sku]));
    assert.deepEqual(shop.pending, []);
    assert.equal(acknowledged, 0);
    inventory = [receipt];
    shop.restore();
    await tick();
    assert.equal(acknowledged, 1);
    inventory = [{ ...receipt, isAcknowledgedAndroid: true }];
    shop.restore();
    await tick();
    assert.equal(attempts, 2);
    online = false;
    await assert.rejects(play.restore());
    await assert.rejects(play.buy(sku));
    assert.equal(requests, 1);
    assert.deepEqual(shop.owned, [sku]);
    assert.equal(serverCalls, 0);
  } finally {
    cleanup();
  }
});
