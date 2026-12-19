import React, { createContext, useContext, useEffect, useState } from 'react';
import { Alert, AppState } from 'react-native';
import {
  isPack,
  syncOwnership,
  type PackId,
  type Receipt,
  type PurchaseCache,
  type MissingSince,
} from '@/domain/catalog';
import * as play from './play';

type Shop = {
  owned: PackId[];
  pending: PackId[];
  prices: Partial<Record<PackId, string>>;
  busy: boolean;
  buy: (id: PackId) => void;
  restore: () => void;
};

const empty: Shop = {
  owned: [],
  pending: [],
  prices: {},
  busy: false,
  buy: () => {},
  restore: () => {},
};
const Store = createContext<Shop | null>(null);
export function useShop() {
  return useContext(Store)!;
}

export function PurchasesProvider({ children }: { children: React.ReactNode }) {
  const [shop, setShop] = useState(empty);
  useEffect(() => watchPurchases(setShop), []);
  return <Store.Provider value={shop}>{children}</Store.Provider>;
}

function watchPurchases(publish: (shop: Shop) => void) {
  let active = true;
  let shop: Shop = { ...empty, buy, restore: () => refresh(true) };
  let work = Promise.resolve();
  let saved: PurchaseCache | undefined;
  let missingSince: MissingSince | undefined;
  // In-memory only. An older cancelled order can be redelivered after a repurchase.
  const verifiedAt = new Map<PackId, number>();
  let off: (() => void) | undefined;
  let refreshQueued = false;
  let operation: { id: PackId | 'restore' } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function update(patch: Partial<Shop>) {
    if (!active) return;
    shop = { ...shop, ...patch };
    publish(shop);
  }

  // Serialize the initial cache read, Play snapshots, callbacks and cache writes.
  function enqueue(task: () => Promise<void>) {
    work = work.then(async () => {
      if (active) await task();
    });
  }

  // Lock synchronously, before React renders. A duplicate callback for a
  // different pack must not release a later purchase or a manual restore.
  function begin(id: PackId | 'restore') {
    const current = { id };
    operation = current;
    update({ busy: true });
    timer = setTimeout(() => finish(current), 60000);
    return current;
  }

  function finish(current: typeof operation) {
    if (!current || operation !== current) return;
    clearTimeout(timer);
    operation = undefined;
    update({ busy: false });
  }

  async function apply(items: Receipt[], full: boolean) {
    const pending = new Set(shop.pending);
    const confirmed = new Map<PackId, number>();
    const completed: Receipt[] = [];
    const result = await syncOwnership(
      shop.owned,
      items,
      async (id, token) => {
        const item = items.find(
          (entry) =>
            entry?.productId === id &&
            entry.purchaseToken === token &&
            entry.purchaseState === 'purchased',
        );
        const status = await play.verify(id, token, item);
        if (status === 'owned' && item) {
          completed.push(item);
          const date = item.transactionDate;
          if (date && Number.isSafeInteger(date))
            confirmed.set(id, Math.max(date, confirmed.get(id) ?? 0));
        }
        pending.delete(id);
        return status;
      },
      full ? Date.now() : undefined,
      missingSince,
    );
    if (!active) return result;
    const complete = full && !result.failed;
    if (complete) pending.clear();
    missingSince = result.missingSince;
    for (const id of verifiedAt.keys()) if (!result.owned.includes(id)) verifiedAt.delete(id);
    for (const [id, date] of confirmed) verifiedAt.set(id, date);
    for (const id of result.pending) pending.add(id);
    for (const id of result.owned) pending.delete(id);
    update({ owned: result.owned, pending: [...pending] });

    // Access is granted above. Retry unacknowledged purchases even if the
    // pack was already cached. A storage error must not stop acknowledgement.
    await Promise.all(
      completed.map(async (item) => {
        try {
          await play.acknowledge(item);
        } catch {
          result.failed = true;
        }
      }),
    );

    // After a failed SecureStore read, a partial callback cannot reconstruct
    // the other packs. Wait for a complete restore before replacing the cache.
    if (!saved && !complete) return result;
    if (
      saved?.owned.length === result.owned.length &&
      saved.owned.every(
        (id) => result.owned.includes(id) && saved?.missingSince?.[id] === missingSince?.[id],
      )
    )
      return result;
    const removing = saved?.owned.some((id) => !result.owned.includes(id));
    try {
      await play.cache(result.owned, removing, missingSince);
      saved = { owned: result.owned, missingSince };
    } catch (error) {
      if (removing) saved = undefined;
      throw error;
    }
    return result;
  }

  function refresh(manual = false) {
    if (!active || (manual ? operation : refreshQueued)) return;
    if (!play.configured) {
      if (manual)
        Alert.alert('Preview only', 'Google Play purchases are not configured in this build.');
      return;
    }
    if (!off) {
      if (manual) Alert.alert('Google Play unavailable', 'Restart Flow and try again.');
      return;
    }
    // Returning from the checkout sheet can produce a stale Play snapshot
    // immediately after the purchase event. It cannot revoke by absence.
    const checkout = operation?.id !== 'restore' ? operation : undefined;
    const current = manual ? begin('restore') : undefined;
    refreshQueued = true;
    enqueue(async () => {
      refreshQueued = false;
      try {
        const [prices, receipts] = await Promise.all([
          play.prices().catch(() => ({})),
          play.restore().catch(() => undefined),
        ]);
        if (!active) return;
        // Wait for both reads, even on a failure. A late price update must
        // not replace the offers associated with the next successful restore.
        if (!receipts) {
          update({ prices: {} });
          throw Error('Play unavailable');
        }
        // Inventory and verifier availability determine ownership. Regional
        // offer prices determine only whether a new checkout is possible.
        const result = await apply(receipts, !checkout);
        update({ prices });
        if (
          checkout &&
          checkout.id !== 'restore' &&
          (result.owned.includes(checkout.id) || result.pending.includes(checkout.id))
        )
          finish(checkout);
        if (!manual || !active || current !== operation) return;
        if (result.failed || result.missingSince)
          Alert.alert(
            'Some packs could not be verified',
            'Try Restore purchases again when you are online.',
          );
        else if (result.pending.length)
          Alert.alert(
            'Payment pending',
            'Pending packs unlock after Google Play confirms payment.',
          );
        else Alert.alert(result.owned.length ? 'Your packs are ready' : 'No purchases found');
      } catch {
        if (manual && active && current === operation)
          Alert.alert(
            'Could not restore',
            'Check your connection and Google Play account, then try again.',
          );
      } finally {
        finish(current);
      }
    });
  }

  function onReceipt(item: Receipt) {
    const id = item.productId;
    if (!isPack(id)) return;
    const current = operation?.id === id ? operation : undefined;
    enqueue(async () => {
      // Inventory restores always reconcile against Play. This ordering guard
      // applies only to a single, delayed listener event, never a full restore.
      if (item.transactionDate && item.transactionDate < (verifiedAt.get(id) ?? 0)) return;
      const before = shop;
      try {
        const result = await apply([item], false);
        if (!active) return;
        if (result.failed) throw Error('Retry verification');
        if (result.pending.includes(id) && !before.pending.includes(id)) {
          Alert.alert(
            'Payment pending',
            'Your pack will unlock after Google Play confirms payment.',
          );
        } else if (result.owned.includes(id) && !before.owned.includes(id)) {
          Alert.alert('Your pack is ready', 'Choose a scene to use it.');
        } else if (current && !result.owned.includes(id) && !result.pending.includes(id)) {
          Alert.alert('Purchase unavailable', 'If you already paid, try Restore purchases.');
        }
      } catch {
        if (active)
          Alert.alert('Checking your purchase', 'Try Restore purchases again when you are online.');
      } finally {
        finish(current);
      }
    });
  }

  function onError(
    cancelled: boolean,
    error?: { code?: string; productId?: string; productIds?: string[] },
  ) {
    if (!active || !operation || operation.id === 'restore') return;
    if (error?.productId && error.productId !== operation.id) return;
    if (
      Array.isArray(error?.productIds) &&
      error.productIds.length &&
      !error.productIds.includes(operation.id)
    )
      return;
    if (error?.code === 'purchase-in-progress') return;
    finish(operation);
    if (cancelled || error?.code === 'user-cancelled') return;
    if (error?.code === 'already-owned') {
      refresh(true);
      return;
    }
    Alert.alert('Purchase unavailable', 'If you already paid, try Restore purchases.');
  }

  async function buy(id: PackId) {
    if (
      !active ||
      operation ||
      !shop.prices[id]?.trim() ||
      shop.owned.includes(id) ||
      shop.pending.includes(id)
    )
      return;
    const current = begin(id);
    try {
      await play.buy(id, shop.prices[id]);
    } catch (error) {
      if (operation === current) onError(false, error as { code?: string });
    }
  }

  enqueue(async () => {
    saved = await play.cached().catch(() => undefined);
    missingSince = saved?.missingSince;
    update({ owned: saved?.owned ?? [] });
  });
  if (play.configured) {
    try {
      off = play.listen(onReceipt, onError);
    } catch {
      // Missing billing support must not prevent use of the offline app.
    }
  }
  refresh();
  const sub = off
    ? AppState.addEventListener('change', (state) => {
        if (state === 'active') refresh();
      })
    : undefined;
  return () => {
    active = false;
    clearTimeout(timer);
    sub?.remove();
    off?.();
  };
}
