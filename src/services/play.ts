import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import type { ExpoPurchaseError, ProductAndroid, Purchase } from 'expo-iap';
import { Platform } from 'react-native';
import {
  packs,
  isPack,
  type PackId,
  type Receipt,
  type Verification,
  type PurchaseCache,
  type MissingSince,
} from '@/domain/catalog';

const app = 'com.pyritestudio.flow';
const preview =
  Platform.OS !== 'android' || Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const base = process.env.EXPO_PUBLIC_VERIFIER_URL?.replace(/\/+$/, '') ?? '';
const license = process.env.EXPO_PUBLIC_PLAY_LICENSE_KEY?.replace(/\s/g, '') ?? '';
const remote = /^https:\/\/[a-z\d-]+(?:\.[a-z\d-]+)*(?::\d{1,5})?$/i.test(base);
const local = !!license && !base;
export const configured = !preview && (local || (remote && !license));

// Keep the two verification modes exclusive. A network failure or an invalid
// server URL must never change how we decide that a purchase is genuine.
type FlowPlay = {
  keyIsValid(key: string): Promise<boolean>;
  isOnline(): Promise<boolean>;
  verify(
    key: string,
    json: string,
    signature: string,
    sku: string,
    token: string,
  ): Promise<boolean>;
};
function deviceVerifier(): FlowPlay {
  if (!configured || !local) throw Error('Local verifier unavailable');
  return require('expo-modules-core').requireNativeModule('FlowPlay');
}

// Expo Go doesn't ship the native module. Type imports above are erased.
function nativePlay(): typeof import('expo-iap') {
  if (!configured) throw Error('Google Play purchases are disabled');
  return require('expo-iap');
}

const key = 'flow.verified-packs.v1';
export async function cached(): Promise<PurchaseCache> {
  if (preview) return { owned: [] };
  const raw = await SecureStore.getItemAsync(key);
  if (!raw) return { owned: [] };
  const value = JSON.parse(raw);
  // Most installations only need the original array of verified IDs.
  const ids = Array.isArray(value) ? value : value?.owned;
  if (!Array.isArray(ids) || !ids.every(isPack)) throw Error('Invalid purchase cache');
  const owned = [...new Set<PackId>(ids)];
  const missingSince: MissingSince = {};
  for (const id of owned) {
    const since = value.missingSince?.[id];
    if (Number.isSafeInteger(since) && since > 0) missingSince[id] = since;
  }
  return { owned, ...(Object.keys(missingSince).length ? { missingSince } : {}) };
}

export async function cache(owned: PackId[], removing = false, missingSince?: MissingSince) {
  if (preview || !owned.every(isPack)) throw Error('Invalid purchase cache');
  const ids = [...new Set(owned)];
  const data = missingSince ? { owned: ids, missingSince } : ids;
  try {
    await SecureStore.setItemAsync(key, JSON.stringify(data));
  } catch (error) {
    // A failed replacement must not resurrect a refunded pack on restart.
    if (removing) await SecureStore.deleteItemAsync(key);
    throw error;
  }
}

async function server(path: string, init?: RequestInit) {
  if (!configured) throw Error('Missing verifier');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 17000);
  try {
    const url = base + path;
    const response = await fetch(url, {
      ...init,
      credentials: 'omit',
      redirect: 'error',
      signal: controller.signal,
    });
    if (
      response.status !== 200 ||
      response.redirected ||
      !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')
    )
      throw Error('Verification failed');
    const value = await response.json();
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw Error('Invalid verifier reply');
    return value;
  } finally {
    clearTimeout(timeout);
  }
}

async function health() {
  if (local) {
    const verifier = deviceVerifier();
    if (!(await bounded(verifier.keyIsValid(license))) || !(await bounded(verifier.isOnline())))
      throw Error('Google Play verification unavailable');
  } else if ((await server('/health')).app !== app) throw Error('Verifier unavailable');
}

export async function verify(
  productId: PackId,
  purchaseToken: string,
  receipt?: Receipt,
): Promise<Verification> {
  if (
    !isPack(productId) ||
    typeof purchaseToken !== 'string' ||
    !/^[A-Za-z0-9._~-]{12,4096}$/.test(purchaseToken)
  )
    throw Error('Invalid purchase');
  if (local) {
    if (
      !receipt ||
      receipt.productId !== productId ||
      receipt.purchaseToken !== purchaseToken ||
      receipt.purchaseState !== 'purchased' ||
      !receipt.dataAndroid ||
      !receipt.signatureAndroid ||
      typeof receipt.isAcknowledgedAndroid !== 'boolean' ||
      !(await bounded(
        deviceVerifier().verify(
          license,
          receipt.dataAndroid,
          receipt.signatureAndroid,
          productId,
          purchaseToken,
        ),
      ))
    )
      throw Error('Play signature verification failed');
    return 'owned';
  }
  const r = await server('/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId, purchaseToken }),
  });
  if (r.productId !== productId || !['owned', 'revoked', 'pending'].includes(r.status))
    throw Error('Invalid verification response');
  return r.status;
}

// Called only after a verified, completed purchase has granted access. A
// failed acknowledgement is retried by the next Google Play inventory sync.
export async function acknowledge(item: Receipt) {
  if (!local || item.isAcknowledgedAndroid !== false) return;
  if (!isPack(item.productId) || item.purchaseState !== 'purchased' || !item.purchaseToken)
    throw Error('Incomplete purchase');
  await connect();
  if (!(await bounded(nativePlay().acknowledgePurchaseAndroid(item.purchaseToken))))
    throw Error('Play acknowledgement failed');
}

let ready: Promise<boolean> | undefined;
let generation = 0;
// A hung bridge must not block the next purchase callback or restore forever.
// Only bound native reads and setup. Never retry a checkout automatically.
async function bounded<T>(operation: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('Google Play timed out')), 10000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function connect() {
  const connection = (ready ??= bounded(nativePlay().initConnection()));
  try {
    if (!(await connection) || ready !== connection) throw Error('Play unavailable');
  } catch (error) {
    if (ready === connection) ready = undefined;
    throw error;
  }
}

function disconnected(error: unknown) {
  const code = (error as { code?: unknown } | null)?.code;
  const { ErrorCode } = nativePlay();
  return (
    code === ErrorCode.ServiceDisconnected ||
    code === ErrorCode.ConnectionClosed ||
    code === ErrorCode.NotPrepared
  );
}

async function query<T>(read: () => Promise<T>, retry = true): Promise<T> {
  const session = generation;
  await connect();
  const connection = ready;
  try {
    const value = await bounded(read());
    if (session !== generation) throw Error('Billing connection changed');
    return value;
  } catch (error) {
    if (ready === connection) ready = undefined;
    // A read can recover after Play drops the service. Share the new init
    // across the concurrent prices and inventory queries.
    if (retry && session === generation && disconnected(error)) return query(read, false);
    throw error;
  }
}

type Offer = { price: string; token?: string };
let offers = new Map<PackId, Offer>();
function permanentOffer(product: ProductAndroid): Offer | undefined {
  if (product.productStatusAndroid != null && product.productStatusAndroid !== 'ok') return;
  const options = product.discountOffers;
  if (options != null && !Array.isArray(options)) return;
  if (!options?.length) {
    if (typeof product.displayPrice === 'string' && product.displayPrice.trim())
      return { price: product.displayPrice };
    return;
  }
  // Flow sells one permanent Buy option. Never display one option and launch another.
  const eligible = options.filter(
    (option) =>
      option?.type === 'one-time' &&
      option.rentalDetailsAndroid == null &&
      option.preorderDetailsAndroid == null &&
      typeof option.displayPrice === 'string' &&
      option.displayPrice.trim() &&
      typeof option.offerTokenAndroid === 'string' &&
      option.offerTokenAndroid.trim(),
  );
  if (eligible.length !== 1) return;
  return { price: eligible[0].displayPrice, token: eligible[0].offerTokenAndroid! };
}

export async function prices() {
  const items = await query(() =>
    nativePlay().fetchProducts({ type: 'in-app', skus: packs.map((p) => p.id) }),
  );
  const next = new Map<PackId, Offer>();
  for (const item of items ?? []) {
    if (item.platform !== 'android' || item.type !== 'in-app' || !isPack(item.id)) continue;
    const offer = permanentOffer(item);
    if (offer) next.set(item.id, offer);
  }
  offers = next;
  return Object.fromEntries([...offers].map(([id, offer]) => [id, offer.price]));
}

// expo-iap supports several Android stores. Only a single Google Play line
// for this app belongs on the verifier, including on listener redelivery.
function fromPlay(item: Purchase) {
  return (
    item?.store === 'google' &&
    (item.storeId == null || item.storeId === 'play') &&
    (!('packageNameAndroid' in item) ||
      item.packageNameAndroid == null ||
      item.packageNameAndroid === app) &&
    item.quantity === 1 &&
    typeof item.productId === 'string' &&
    !!item.productId.trim() &&
    (item.ids == null ||
      (Array.isArray(item.ids) && item.ids.length === 1 && item.ids[0] === item.productId))
  );
}

export async function restore() {
  const receipts = await query(() => nativePlay().getAvailablePurchases());
  if (!Array.isArray(receipts) || !receipts.every(fromPlay)) throw Error('Invalid Play inventory');
  // A cached, empty Play response by itself is not a revocation.
  await health();
  return receipts;
}

export async function buy(id: PackId, expectedPrice?: string) {
  const offer = offers.get(id);
  if (!offer || (expectedPrice !== undefined && expectedPrice !== offer.price))
    throw Error('Offer changed');
  await connect();
  const connection = ready;
  await health();
  const current = offers.get(id);
  if (
    !connection ||
    ready !== connection ||
    current?.price !== offer.price ||
    current.token !== offer.token
  )
    throw Error('Offer changed');
  try {
    await nativePlay().requestPurchase({
      type: 'in-app',
      request: { google: { skus: [id], ...(offer.token ? { offerToken: offer.token } : {}) } },
    });
  } catch (error) {
    if (ready === connection && disconnected(error)) ready = undefined;
    throw error;
  }
}

export function listen(
  onReceipt: (r: Receipt) => void,
  onError: (cancelled: boolean, error?: ExpoPurchaseError) => void,
) {
  const { purchaseUpdatedListener, purchaseErrorListener, ErrorCode, endConnection } = nativePlay();
  const updated = purchaseUpdatedListener((item) => {
    if (fromPlay(item) && isPack(item.productId)) onReceipt(item);
  });
  let errors: ReturnType<typeof purchaseErrorListener>;
  try {
    errors = purchaseErrorListener((error) => {
      if (disconnected(error)) ready = undefined;
      if (error.code !== ErrorCode.PurchaseInProgress)
        onError(error.code === ErrorCode.UserCancelled, error);
    });
  } catch (error) {
    updated.remove();
    throw error;
  }
  return () => {
    updated.remove();
    errors.remove();
    generation++;
    ready = undefined;
    offers.clear();
    void endConnection().catch(() => {});
  };
}
