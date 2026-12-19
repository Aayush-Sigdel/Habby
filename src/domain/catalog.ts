import type { Data } from './model';
import { points } from './habits';

export const packs = [
  { id: 'flow_midnight', title: 'Midnight', description: 'Two still scenes under the stars.' },
  { id: 'flow_nature', title: 'Nature', description: 'Two quiet landscapes in warm light.' },
  {
    id: 'flow_pixel_worlds',
    title: 'Pixel Worlds',
    description: 'Two moving pixel scenes. Motion is optional.',
  },
] as const;
export type PackId = (typeof packs)[number]['id'];
export const isPack = (key: string): key is PackId => packs.some((p) => p.id === key);
export type Scene = { id: string; title: string; pack?: PackId; earned?: number; photo?: string };
export const scenes: Scene[] = [
  { id: 'meadow', title: 'Meadow' },
  { id: 'plain', title: 'Still' },
  { id: 'evening', title: 'Blue hour' },
  { id: 'blossom', title: 'Bloom', earned: 50 },
  { id: 'lighthouse', title: 'Beacon', pack: 'flow_midnight' },
  { id: 'aurora', title: 'Aurora', pack: 'flow_midnight' },
  { id: 'lagoon', title: 'First light', pack: 'flow_nature' },
  { id: 'dunes', title: 'Dunes', pack: 'flow_nature' },
  { id: 'island', title: 'Sky garden', pack: 'flow_pixel_worlds' },
  { id: 'city', title: 'Neon rain', pack: 'flow_pixel_worlds' },
];
export function gallery(data: Data): Scene[] {
  return [
    ...scenes,
    ...data.photos.map((p, i) => ({
      id: p.id,
      title: 'My photo ' + (data.photos.length - i),
      photo: p.uri,
    })),
  ];
}
export function unlocked(item: Scene, data: Data, owned: PackId[]) {
  return item.pack ? owned.includes(item.pack) : !item.earned || points(data) >= item.earned;
}
export function activeScene(d: Data, owned: PackId[]) {
  const current = gallery(d).find((s) => s.id === d.prefs.scene);
  return current && unlocked(current, d, owned) ? current : scenes[0];
}
export type Receipt = {
  productId: string;
  purchaseToken?: string | null;
  purchaseState: string;
  dataAndroid?: string | null;
  signatureAndroid?: string | null;
  isAcknowledgedAndroid?: boolean | null;
  transactionDate?: number;
};
export type Verification = 'owned' | 'pending' | 'revoked';
export type MissingSince = Partial<Record<PackId, number>>;
export type PurchaseCache = { owned: PackId[]; missingSince?: MissingSince };

// Play may briefly return a stale inventory after a purchase. Require two
// successful reads a day apart to revoke *by absence*. An explicit revocation
// from the verifier takes effect immediately. A price listing is independent.
export const inventoryGraceMs = 24 * 60 * 60 * 1000;

export async function syncOwnership(
  cached: PackId[],
  receipts: Receipt[],
  verify: (id: PackId, token: string) => Promise<Verification>,
  inventoryAt?: number,
  previous?: MissingSince,
) {
  const owned = new Set(cached.filter(isPack));
  const confirmed = new Set<PackId>();
  const pending = new Set<PackId>();
  const tokens = new Map<PackId, Set<string>>();
  const revoked = new Set<string>();
  let failed = false;

  for (const item of receipts) {
    const id = item?.productId;
    if (!id || typeof id !== 'string') {
      failed = true;
      continue;
    }
    if (!isPack(id)) continue;
    if (item.purchaseState === 'pending') continue;
    const token = item.purchaseToken;
    if (item.purchaseState !== 'purchased' || typeof token !== 'string' || !token.trim()) {
      failed = true;
      continue;
    }
    const group = tokens.get(id) ?? new Set<string>();
    group.add(token);
    tokens.set(id, group);
  }

  // One slow request should not delay acknowledgement of the other packs.
  // Keep at most one request in flight per SKU and deduplicate redeliveries.
  await Promise.all(
    [...tokens].map(async ([id, group]) => {
      for (const token of group) {
        try {
          const status = await verify(id, token);
          if (status === 'owned') confirmed.add(id);
          else if (status === 'revoked') {
            revoked.add(id + ':' + token);
            owned.delete(id);
          } else if (status === 'pending') {
            owned.delete(id);
            pending.add(id);
          } else failed = true;
        } catch {
          failed = true;
        }
      }
    }),
  );

  // A stale pending row for the same refunded token must not block repurchase.
  for (const item of receipts) {
    if (
      item?.purchaseState === 'pending' &&
      isPack(item.productId) &&
      (typeof item.purchaseToken !== 'string' ||
        !revoked.has(item.productId + ':' + item.purchaseToken))
    )
      pending.add(item.productId);
  }

  // A repurchase and a refunded old token can appear in either order.
  for (const id of tokens.keys()) if (confirmed.has(id)) owned.add(id);
  const missing: MissingSince = {};
  for (const id of owned) {
    if (confirmed.has(id)) continue;
    const since = previous?.[id];
    if (!failed && inventoryAt !== undefined) {
      if (since !== undefined && inventoryAt - since >= inventoryGraceMs) {
        owned.delete(id);
        continue;
      }
      // Rebase after a backwards clock change. A callback or failed read
      // cannot start or advance an absence period.
      missing[id] = since !== undefined && since <= inventoryAt ? since : inventoryAt;
    } else if (since !== undefined) {
      missing[id] = since;
    }
  }
  for (const id of owned) pending.delete(id);
  return {
    owned: [...owned],
    pending: [...pending],
    failed,
    ...(Object.keys(missing).length ? { missingSince: missing } : {}),
  };
}
