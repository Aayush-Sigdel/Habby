import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activeScene,
  gallery,
  inventoryGraceMs,
  packs,
  syncOwnership,
  unlocked,
  type PackId,
  type Receipt,
  type Verification,
} from '../src/domain/catalog';
import { initialData } from '../src/domain/model';

const nature = 'flow_nature';
const midnight = 'flow_midnight';
const pixel = 'flow_pixel_worlds';
const purchased = (productId: string, purchaseToken: string | null = 'fake-token'): Receipt => ({
  productId,
  purchaseState: 'purchased',
  purchaseToken,
});
const pending = (productId: PackId): Receipt => ({ productId, purchaseState: 'pending' });
const unexpected = async (): Promise<never> => assert.fail('Unexpected verification');

test('only the six packs gate cosmetic scenes, and a revoked selection falls back safely', () => {
  const data = initialData();
  const items = gallery(data);
  assert.deepEqual(
    packs.map((p) => [p.id, p.title, p.priceUsdCents]),
    [
      [midnight, 'Midnight', 99],
      [nature, 'Nature', 99],
      [pixel, 'Pixel Worlds', 149],
      ['flow_floating_world', 'Floating World', 199],
      ['flow_painted_light', 'Painted Light', 199],
      ['flow_wings_petals', 'Wings & Petals', 199],
    ],
  );
  for (const pack of packs) {
    const members = items.filter((item) => item.pack === pack.id);
    assert.equal(members.length, [midnight, nature, pixel].includes(pack.id) ? 2 : 8);
    const otherPacks = packs.filter((p) => p.id !== pack.id).map((p) => p.id);
    for (const scene of members) {
      assert.equal(unlocked(scene, data, otherPacks), false);
      assert.equal(unlocked(scene, data, []), false);
      data.prefs.scene = scene.id;
      assert.equal(activeScene(data, [pack.id]).id, scene.id);
      assert.equal(activeScene(data, []).id, 'meadow');
      assert.equal(data.prefs.scene, scene.id);
    }
  }
  const bloom = items.find((s) => s.id === 'blossom')!;
  assert.equal(
    unlocked(
      bloom,
      data,
      packs.map((p) => p.id),
    ),
    false,
  );
  data.prefs.legacyPoints = 50;
  assert.equal(unlocked(bloom, data, []), true);
});

test('native pending never calls the verifier or grants access, including duplicate callbacks', async () => {
  const result = await syncOwnership(
    [midnight],
    [pending(nature), pending(nature), purchased('unknown')],
    unexpected,
    undefined,
  );
  assert.deepEqual(result, { owned: [midnight], pending: [nature], failed: false });
  const completed = await syncOwnership(
    result.owned,
    [purchased(nature)],
    async (id, token) => {
      assert.equal(id, nature);
      assert.equal(token, 'fake-token');
      return 'owned';
    },
    undefined,
  );
  assert.deepEqual(completed, { owned: [midnight, nature], pending: [], failed: false });
  const late = await syncOwnership(completed.owned, [pending(nature)], unexpected, undefined);
  assert.deepEqual(late, completed);
});

test('pending at Play stays locked until verified, and a cancelled payment disappears', async () => {
  const result = await syncOwnership(
    [nature],
    [purchased(nature)],
    async () => 'pending',
    1700000000000,
  );
  assert.deepEqual(result, { owned: [], pending: [nature], failed: false });
  // A native pending callback is weaker evidence than a verified pending receipt.
  const stale = await syncOwnership([nature], [pending(nature)], unexpected, 100);
  assert.deepEqual(stale.owned, [nature]);
  assert.deepEqual(stale.pending, []);
  assert.deepEqual(await syncOwnership(result.owned, [], unexpected, 1700000000000), {
    owned: [],
    pending: [],
    failed: false,
  });
});

test('a full restore rebuilds ownership, and refunds remove only the affected entitlement', async () => {
  const restored = await syncOwnership(
    [],
    [purchased(nature), purchased(midnight, 'other')],
    async () => 'owned',
    1700000000000,
  );
  assert.deepEqual(restored, { owned: [nature, midnight], pending: [], failed: false });
  const refunded = await syncOwnership(
    restored.owned,
    [purchased(midnight)],
    async () => 'revoked',
    undefined,
  );
  assert.deepEqual(refunded.owned, [nature]);
});

test('restore gives a verified pack time to reappear in Play before acting on an absence', async () => {
  const start = 1700000000000;
  const first = await syncOwnership(
    [nature, midnight],
    [purchased(midnight)],
    async () => 'owned',
    start,
  );
  assert.deepEqual(first, {
    owned: [nature, midnight],
    pending: [],
    failed: false,
    missingSince: { [nature]: start },
  });
  const stale = await syncOwnership(
    first.owned,
    [pending(nature), purchased(midnight)],
    async () => 'owned',
    start + inventoryGraceMs - 1,
    first.missingSince,
  );
  assert.deepEqual(stale, first);
  // A single listener event cannot restart the clock for unrelated packs.
  const event = await syncOwnership(
    first.owned,
    [purchased(midnight)],
    async () => 'owned',
    undefined,
    first.missingSince,
  );
  assert.deepEqual(event, first);
  const missing = await syncOwnership(
    first.owned,
    [purchased(midnight)],
    async () => 'owned',
    start + inventoryGraceMs,
    first.missingSince,
  );
  assert.deepEqual(missing, { owned: [midnight], pending: [], failed: false });
  // An explicit revocation never waits for a second missing inventory.
  const revoked = await syncOwnership(
    [nature],
    [purchased(nature)],
    async () => 'revoked',
    undefined,
    first.missingSince,
  );
  assert.deepEqual(revoked, { owned: [], pending: [], failed: false });
});

test('a new verified receipt resets missing inventory and failed lookups cannot finish it', async () => {
  const start = 1700000000000;
  const old = { [nature]: start };
  const later = start + inventoryGraceMs + 10;
  const failed = await syncOwnership(
    [nature],
    [purchased(midnight)],
    async () => {
      throw Error('offline');
    },
    later,
    old,
  );
  assert.deepEqual(failed, { owned: [nature], missingSince: old, pending: [], failed: true });
  const rebased = await syncOwnership([nature], [], unexpected, start - 12, old);
  assert.deepEqual(rebased.missingSince, { [nature]: start - 12 });
  const fresh = await syncOwnership([nature], [purchased(nature)], async () => 'owned', later, old);
  assert.deepEqual(fresh, { owned: [nature], pending: [], failed: false });
  const next = await syncOwnership(fresh.owned, [], unexpected, later + 1, fresh.missingSince);
  assert.deepEqual(next.missingSince, { [nature]: later + 1 });
});

test('a failed lookup preserves offline access but cannot grant or mask a confirmed refund', async () => {
  const original: PackId[] = [midnight, nature];
  const result = await syncOwnership(
    original,
    [purchased(pixel), purchased(nature)],
    async (id) => {
      if (id === nature) return 'revoked';
      throw Error('offline');
    },
    1700000000000,
  );
  assert.deepEqual(result, { owned: [midnight], pending: [], failed: true });
  assert.deepEqual(original, [midnight, nature]);
  const retry = await syncOwnership(
    result.owned,
    [purchased(midnight), purchased(pixel)],
    async (id) => {
      if (id === pixel) return 'owned';
      throw Error('timeout');
    },
    1700000000000,
  );
  assert.deepEqual(retry, { owned: [midnight, pixel], pending: [], failed: true });
});

test('unknown state, missing tokens and invalid verifier results cannot prove a grant or absence', async () => {
  for (const item of [
    purchased(nature, null),
    purchased(nature, '  '),
    { ...purchased(nature), purchaseState: 'unknown' },
  ]) {
    const result = await syncOwnership([pixel], [item], unexpected, 1700000000000);
    assert.deepEqual(result, { owned: [pixel], pending: [], failed: true });
  }
  const bad = await syncOwnership(
    [midnight],
    [purchased(nature)],
    async () => 'other' as Verification,
    1700000000000,
  );
  assert.deepEqual(bad, { owned: [midnight], pending: [], failed: true });
});

test('a verified repurchase beats a stale refund or pending token in either order, once per token', async () => {
  const receipts = [
    purchased(nature, 'new'),
    purchased(nature, 'new'),
    pending(nature),
    purchased(nature, 'old'),
    purchased(nature, 'waiting'),
  ];
  for (const list of [receipts, [...receipts].reverse()]) {
    const seen: string[] = [];
    const result = await syncOwnership(
      [],
      list,
      async (_, token) => {
        seen.push(token);
        if (token === 'new') return 'owned';
        return token === 'old' ? 'revoked' : 'pending';
      },
      1700000000000,
    );
    assert.deepEqual(seen.sort(), ['new', 'old', 'waiting']);
    assert.deepEqual(result, { owned: [nature], pending: [], failed: false });
  }
});

test('a token presented against two SKUs is always checked for each SKU', async () => {
  const seen: PackId[] = [];
  const result = await syncOwnership(
    [],
    [purchased(nature), purchased(pixel)],
    async (id) => {
      seen.push(id);
      return id === nature ? 'owned' : 'revoked';
    },
    1700000000000,
  );
  assert.deepEqual(seen, [nature, pixel]);
  assert.deepEqual(result.owned, [nature]);
});

test('stale pending and refunded rows for the same token do not block repurchase', async () => {
  const rows = [purchased(nature), { ...pending(nature), purchaseToken: 'fake-token' }];
  for (const list of [rows, [...rows].reverse()]) {
    assert.deepEqual(await syncOwnership([nature], list, async () => 'revoked', 1700000000000), {
      owned: [],
      pending: [],
      failed: false,
    });
  }
  const other = { ...pending(nature), purchaseToken: 'new-token' };
  assert.deepEqual(
    (await syncOwnership([], [...rows, other], async () => 'revoked', 1700000000000)).pending,
    [nature],
  );
});

test('a slow SKU cannot block another acknowledgement or start duplicate checks', async () => {
  const blocked = Promise.withResolvers<Verification>();
  const seen: string[] = [];
  const result = syncOwnership(
    [],
    [
      purchased(nature, 'first'),
      purchased(nature, 'first'),
      purchased(nature, 'second'),
      purchased(pixel, 'other'),
    ],
    async (_, token) => {
      seen.push(token);
      if (token === 'first') return blocked.promise;
      return token === 'other' ? 'owned' : 'revoked';
    },
    1700000000000,
  );
  assert.deepEqual(seen, ['first', 'other']);
  blocked.resolve('owned');
  assert.deepEqual(await result, { owned: [nature, pixel], pending: [], failed: false });
  assert.deepEqual(seen, ['first', 'other', 'second']);
});

test('Android bridge and provider with the installed expo-iap JavaScript', async (t) => {
  // Replace only the device and HTTP boundaries. Exercise the actual Expo IAP
  // product filtering, purchase decoder, request translation and listener code.
  const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
  const originalKey = process.env.EXPO_PUBLIC_PLAY_LICENSE_KEY;
  delete process.env.EXPO_PUBLIC_PLAY_LICENSE_KEY;
  const originalUrl = process.env.EXPO_PUBLIC_VERIFIER_URL;
  process.env.EXPO_PUBLIC_VERIFIER_URL = 'https://verifier.invalid';
  t.after(() => {
    if (originalKey !== undefined) process.env.EXPO_PUBLIC_PLAY_LICENSE_KEY = originalKey;
    if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_VERIFIER_URL;
    else process.env.EXPO_PUBLIC_VERIFIER_URL = originalUrl;
  });
  function mockModule(path: string, value: unknown) {
    const id = require.resolve(path);
    const previous = require.cache[id];
    require.cache[id] = { loaded: true, exports: value } as NodeJS.Module;
    t.after(() => {
      if (previous) require.cache[id] = previous;
      else delete require.cache[id];
    });
  }

  const application = 'com.pyritestudio.flow';
  const token = 'synthetic-only.123456789';
  const receipt = {
    id: 'order',
    productId: nature,
    ids: [nature],
    store: 'google',
    storeId: 'play',
    quantity: 1,
    isAutoRenewing: false,
    transactionDate: 1700000000000,
    packageNameAndroid: application,
    purchaseState: 'purchased',
    purchaseToken: token,
  };
  const option = { type: 'one-time', displayPrice: '€2', offerTokenAndroid: 'buy-token' };
  const product = {
    id: nature,
    type: 'in-app',
    platform: 'android',
    displayPrice: '€1',
    productStatusAndroid: 'ok',
  };
  const allProducts = packs.map(({ id }) => ({ ...product, id }));
  let products: unknown[] = [];
  let inventory: unknown[] = [];
  let failures = 0;
  let hang = false;
  let initializations = 0;
  let purchaseError: string | undefined;
  const checkouts: { skus: string[]; offerToken?: string }[] = [];
  const listeners = new Map<string, (event: unknown) => void>();
  const native = {
    initConnection: async () => {
      initializations++;
      return true;
    },
    endConnection: async () => true,
    fetchProducts: async () => products,
    getAvailableItems: async () => {
      if (hang) return new Promise<unknown[]>(() => {});
      if (failures > 0) {
        failures--;
        throw { code: 'service-disconnected' };
      }
      return inventory;
    },
    requestPurchase: async (request: (typeof checkouts)[number]) => {
      checkouts.push(request);
      if (purchaseError) throw { code: purchaseError };
      return [];
    },
    addListener: (name: string, callback: (event: unknown) => void) => {
      listeners.set(name, callback);
      return { remove: () => listeners.delete(name) };
    },
  };
  let saved: string | null = null;
  let cacheFails = false;
  let foreground: () => void;
  const alerts: string[] = [];
  mockModule('react-native', {
    Platform: { OS: 'android' },
    Alert: { alert: (title: string) => alerts.push(title) },
    AppState: {
      addEventListener: (_: string, listener: (state: string) => void) => {
        foreground = () => listener('active');
        return { remove: () => {} };
      },
    },
  });
  const constants = {
    executionEnvironment: 'standalone',
    ExecutionEnvironment: { StoreClient: 'storeClient' },
  };
  mockModule('expo-constants', constants);
  mockModule('expo-modules-core', {
    requireNativeModule: (name: string) => {
      assert.equal(name, 'ExpoIap');
      return native;
    },
    UnavailabilityError: Error,
  });
  mockModule('expo-secure-store', {
    getItemAsync: async () => saved,
    setItemAsync: async (_: string, value: string) => {
      if (cacheFails) throw Error('write failed');
      saved = value;
    },
    deleteItemAsync: async () => {
      saved = null;
    },
  });
  let offline = false;
  let healthWait: Promise<void> | undefined;
  let response = () => Response.json({ status: 'owned', productId: nature });
  let verifications = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(init.redirect, 'error');
    assert.equal(init.credentials, 'omit');
    if (offline) throw Error('offline');
    if (url === 'https://verifier.invalid/health') {
      await healthWait;
      return Response.json({ app: application });
    }
    assert.equal(url, 'https://verifier.invalid/verify');
    verifications++;
    assert.deepEqual(JSON.parse(String(init.body)), { productId: nature, purchaseToken: token });
    return response();
  });
  const play: typeof import('../src/services/play') = require('../src/services/play');

  await t.test(
    'pairs an eligible Buy price and token, omits unavailable, rental and preorder options',
    async () => {
      products = [
        { ...product, discountOffers: [{ ...option, rentalDetailsAndroid: {} }, option] },
        { ...product, id: pixel, productStatusAndroid: 'no-offers-available' },
        { ...product, id: midnight, discountOffers: [{ ...option, preorderDetailsAndroid: {} }] },
      ];
      assert.deepEqual(await play.prices(), { [nature]: '€2' });
      await assert.rejects(play.buy(pixel));
      await assert.rejects(play.buy(nature, '€1'));
      await play.buy(nature, '€2');
      assert.equal(checkouts.length, 1);
      assert.equal(checkouts[0].offerToken, 'buy-token');
      assert.deepEqual(checkouts[0].skus, [nature]);
      products = [
        { ...product, discountOffers: [option, { ...option, offerTokenAndroid: 'other' }] },
      ];
      assert.deepEqual(await play.prices(), {});
      await assert.rejects(play.buy(nature));
    },
  );

  await t.test(
    'rejects foreign or malformed snapshots, reconnects and verifies without trusting client flags',
    async () => {
      for (const invalid of [
        { ...receipt, store: 'amazon', storeId: 'amazon' },
        { ...receipt, packageNameAndroid: 'other.app' },
        { ...receipt, quantity: 2 },
        { ...receipt, ids: [nature, pixel] },
        null,
      ]) {
        inventory = [invalid];
        await assert.rejects(play.restore());
      }
      failures = 1;
      inventory = [receipt];
      assert.deepEqual(await play.restore(), [receipt]);
      failures = 2;
      await assert.rejects(play.restore());
      assert.equal(failures, 0);

      const before = initializations;
      assert.deepEqual(await play.restore(), [receipt]);
      assert.equal(initializations, before + 1);
      await assert.rejects(play.verify(nature, '../../invalid'));
      assert.equal(verifications, 0);
      for (const invalid of [
        () => Response.json({ status: 'owned', productId: midnight }),
        () => Response.json({ status: 'paid', productId: nature }),
        () => Response.json({ status: 'owned', productId: nature }, { status: 206 }),
        () => new Response(JSON.stringify({ status: 'owned', productId: nature })),
        () => Response.json(null),
      ]) {
        response = invalid;
        await assert.rejects(play.verify(nature, token));
      }
    },
  );

  await t.test(
    'cache rejects malformed data and drops a stale entitlement if refund persistence fails',
    async () => {
      saved = JSON.stringify([nature, {}]);
      await assert.rejects(play.cached());
      saved = JSON.stringify([nature, nature]);
      assert.deepEqual(await play.cached(), { owned: [nature] });
      cacheFails = true;
      await assert.rejects(play.cache([nature, pixel]));
      assert.deepEqual(await play.cached(), { owned: [nature] });
      await assert.rejects(play.cache([], true));
      assert.equal(saved, null);
      cacheFails = false;
    },
  );

  await t.test(
    'checkout races, cancellations, repeated restores, offline recovery and refund',
    async (trial) => {
      let shop!: ReturnType<typeof import('../src/services/purchases').useShop>;
      let cleanup!: () => void;
      mockModule('react', {
        ...require('react'),
        useState: (initial: unknown) => [
          initial,
          (next: typeof shop) => {
            shop = next;
          },
        ],
        useEffect: (start: () => () => void) => {
          cleanup = start();
        },
      });
      const { PurchasesProvider } = require('../src/services/purchases');
      products = allProducts;
      inventory = [];
      response = () => Response.json({ status: 'owned', productId: nature });
      PurchasesProvider({ children: null });
      try {
        await tick();
        const before = checkouts.length;
        shop.buy(nature);
        shop.buy(nature);
        await tick();
        assert.equal(checkouts.length, before + 1);
        assert.equal(shop.busy, true);
        const update = listeners.get('purchase-updated')!;
        listeners.get('purchase-error')!({ code: 'user-cancelled', productId: pixel });
        update({ ...receipt, store: 'amazon', storeId: 'amazon' });
        await tick();
        assert.equal(shop.busy, true);
        assert.deepEqual(shop.owned, []);
        update({ ...receipt, purchaseState: 'pending' });
        foreground();
        await tick();
        assert.deepEqual(shop.pending, [nature]);
        assert.equal(shop.busy, false);
        update(receipt);
        await tick();
        assert.deepEqual(shop.owned, [nature]);
        assert.deepEqual(shop.pending, []);
        assert.equal(saved, JSON.stringify([nature]));
        assert.ok(!saved.includes(token));
        const checked = verifications;
        update({
          ...receipt,
          purchaseToken: 'old-refunded-token',
          transactionDate: receipt.transactionDate - 1000,
        });
        await tick();
        assert.equal(verifications, checked);
        assert.deepEqual(shop.owned, [nature]);
        offline = true;
        shop.restore();
        await tick();
        assert.deepEqual(shop.owned, [nature]);
        assert.deepEqual(shop.prices, {});
        assert.equal(shop.busy, false);
        offline = false;
        inventory = [receipt];
        response = () => Response.json({ status: 'revoked', productId: nature });
        shop.restore();
        await tick();
        assert.deepEqual(shop.owned, []);
        assert.equal(saved, '[]');
        purchaseError = 'user-cancelled';
        const count = alerts.length;
        shop.buy(nature);
        await tick();
        assert.equal(alerts.length, count);
        assert.equal(shop.busy, false);
        response = () => Response.json({ status: 'owned', productId: nature });
        purchaseError = 'already-owned';
        shop.buy(nature);
        await tick();
        assert.deepEqual(shop.owned, [nature]);
        assert.equal(shop.busy, false);

        await trial.test(
          'stale Play inventory, offline restart and partial pricing',
          async (scenario) => {
            let time = 1797582600000;
            scenario.mock.method(Date, 'now', () => time);
            inventory = [];
            foreground();
            await tick();
            assert.deepEqual(shop.owned, [nature]);
            assert.deepEqual(await play.cached(), {
              owned: [nature],
              missingSince: { [nature]: time },
            });
            assert.ok(!String(saved).includes(token));
            inventory = [{ ...receipt, purchaseState: 'pending' }];
            time += 10;
            foreground();
            await tick();
            assert.deepEqual(shop.pending, []);
            assert.deepEqual(shop.owned, [nature]);

            cleanup();
            inventory = [];
            offline = true;
            time += inventoryGraceMs;
            PurchasesProvider({ children: null });
            await tick();
            assert.deepEqual(shop.owned, [nature]);
            assert.deepEqual(shop.prices, {});
            offline = false;
            products = allProducts.filter((p) => p.id !== pixel);
            shop.restore();
            await tick();
            assert.deepEqual(shop.owned, []);
            assert.deepEqual(await play.cached(), { owned: [] });
            products = allProducts;
          },
        );
      } finally {
        cleanup();
      }
      assert.equal(listeners.size, 0);
    },
  );

  await t.test(
    'one stalled native read times out and the next restore can reconnect',
    async (sub) => {
      const schedule = globalThis.setTimeout;
      sub.mock.method(globalThis, 'setTimeout', (fn: () => void, ms: number) =>
        schedule(fn, ms === 10000 ? 1 : ms),
      );
      inventory = [receipt];
      hang = true;
      await assert.rejects(play.restore(), /timed out/);
      hang = false;
      assert.deepEqual(await play.restore(), [receipt]);
    },
  );

  await t.test(
    'a late health response cannot open checkout after provider teardown and reconnection',
    async () => {
      const stop = play.listen(
        () => {},
        () => {},
      );
      await play.prices();
      const before = checkouts.length;
      const health = Promise.withResolvers<void>();
      healthWait = health.promise;
      purchaseError = undefined;
      const delayed = play.buy(nature);
      await tick();
      stop();
      await play.prices();
      health.resolve();
      await assert.rejects(delayed, /Offer changed/);
      assert.equal(checkouts.length, before);
      healthWait = undefined;
    },
  );

  await t.test('Expo Go ignores a configured URL and the native cache', async () => {
    const id = require.resolve('../src/services/play');
    const current = require.cache[id];
    const before = initializations;
    constants.executionEnvironment = constants.ExecutionEnvironment.StoreClient;
    delete require.cache[id];
    try {
      const preview: typeof play = require('../src/services/play');
      assert.equal(preview.configured, false);
      assert.deepEqual(await preview.cached(), { owned: [] });
      await assert.rejects(preview.restore());
      assert.equal(initializations, before);
    } finally {
      require.cache[id] = current;
      constants.executionEnvironment = 'standalone';
    }
  });
});
