import { createServer } from 'node:http';

export const packageName = 'com.pyritestudio.flow';
export const products = Object.freeze([
  'flow_midnight',
  'flow_nature',
  'flow_pixel_worlds',
  'flow_floating_world',
  'flow_painted_light',
  'flow_wings_petals',
]);
const base =
  'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' +
  packageName +
  '/purchases/';
const acked = 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED';
const awaiting = 'ACKNOWLEDGEMENT_STATE_PENDING';

export function validBody(body) {
  return (
    body !== null &&
    typeof body === 'object' &&
    !Array.isArray(body) &&
    Object.keys(body).length === 2 &&
    Object.hasOwn(body, 'productId') &&
    Object.hasOwn(body, 'purchaseToken') &&
    products.includes(body.productId) &&
    typeof body.purchaseToken === 'string' &&
    /^[A-Za-z0-9._~-]{12,4096}$/.test(body.purchaseToken)
  );
}

function evaluate(purchase, productId) {
  const items = purchase?.productLineItem;
  // Malformed Play responses are retryable. Only an explicit negative
  // result should invalidate an existing offline entitlement.
  if (
    !Array.isArray(items) ||
    typeof items[0]?.productId !== 'string' ||
    !items[0].productId.trim()
  ) {
    throw Error('Missing product');
  }
  if (items.length !== 1 || items[0].productId !== productId) return 'revoked';
  const state = purchase.purchaseStateContext?.purchaseState;
  if (state === 'PENDING') return 'pending';
  if (state === 'CANCELLED') return 'revoked';
  if (state !== 'PURCHASED') throw Error('Unknown purchase state');

  const offer = items[0].productOfferDetails;
  if (offer !== undefined) {
    if (!offer || typeof offer !== 'object' || Array.isArray(offer)) throw Error('Invalid offer');
    if (offer.rentOfferDetails != null || offer.consumptionState === 'CONSUMPTION_STATE_CONSUMED')
      return 'revoked';
    if (
      offer.consumptionState !== undefined &&
      offer.consumptionState !== 'CONSUMPTION_STATE_YET_TO_BE_CONSUMED'
    )
      throw Error('Unknown consumption state');
    // A refund without revocation can leave a PURCHASED item with zero
    // refundable units. Only the original quantity must be exactly one.
    if (![undefined, 1, '1'].includes(offer.quantity)) throw Error('Unexpected quantity');
    if (![undefined, 0, '0', 1, '1'].includes(offer.refundableQuantity))
      throw Error('Unexpected refundable quantity');
    if (offer.preorderOfferDetails != null) throw Error('Unexpected preorder');
  }
  if (purchase.acknowledgementState === acked) return 'owned';
  if (purchase.acknowledgementState !== awaiting) throw Error('Unknown acknowledgment');
  return 'acknowledge';
}

// Google Play holds the durable grant. No Flow account, receipt database or consumption.
async function settle(body, request) {
  if (!validBody(body)) throw Error('Invalid verification request');
  const { productId, purchaseToken } = body;
  const token = encodeURIComponent(purchaseToken);
  // Leave time for a reply before the app's 17-second timeout.
  const signal = AbortSignal.timeout(14000);
  async function read() {
    const response = await request(base + 'productsv2/tokens/' + token, { method: 'GET', signal });
    // A new RTDN can arrive before the token is visible. Preserve this
    // distinction through the shared lookup, including after a lost POST.
    if (response.status === 404) return 'missing';
    if (response.status === 410) return 'revoked';
    if (response.status !== 200) throw Error('Play lookup failed');
    return evaluate(await response.json(), productId);
  }
  const state = await read();
  if (state !== 'acknowledge') return state;

  try {
    const ack = await request(
      base + 'products/' + productId + '/tokens/' + token + ':acknowledge',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
        signal,
      },
    );
    if (ack.status === 200 || ack.status === 204) return 'owned';
  } catch {
    // The write may have succeeded even when its response was lost.
    signal.throwIfAborted();
  }
  // Another instance may have acknowledged, or Play may have revoked the
  // transaction meanwhile. Recheck once, without blindly repeating the POST.
  const result = await read();
  if (result === 'acknowledge') throw Error('Acknowledgment incomplete');
  return result;
}

function mobileStatus(status) {
  return status === 'missing' ? 'revoked' : status;
}

export async function verify(body, request) {
  return mobileStatus(await settle(body, request));
}

export function server(request, rtdn) {
  // Share only ongoing lookups for the same product and token on this instance.
  // A later restore must observe any refund since the previous request.
  const inflight = new Map();
  function lookup(body) {
    const key = body.productId + ':' + body.purchaseToken;
    if (!inflight.has(key)) {
      inflight.set(
        key,
        settle(body, request).finally(() => inflight.delete(key)),
      );
    }
    return inflight.get(key);
  }

  return createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (req, res) => {
    function reply(code, payload = {}) {
      res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(code === 204 ? undefined : JSON.stringify(payload));
    }
    if (req.method === 'GET' && req.url === '/health') return reply(200, { app: packageName });
    const push = rtdn && req.url === '/rtdn';
    if (req.method !== 'POST' || (!push && req.url !== '/verify')) return reply(404);
    if (push && !(await rtdn.authenticate(req.headersDistinct.authorization))) return reply(401);
    const mediaType = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
    if (mediaType !== 'application/json' || req.headers['content-encoding']) return reply(415);
    const maxBytes = push ? 16384 : 8192;
    if (Number(req.headers['content-length']) > maxBytes) return reply(413);
    let body;
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBytes) return reply(413);
        chunks.push(chunk);
      }
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!push && !validBody(body)) return reply(400);
    } catch {
      return reply(400);
    }
    try {
      if (push) return reply(await rtdn.deliver(body, request, lookup));
      const status = mobileStatus(await lookup(body));
      reply(200, { productId: body.productId, status });
    } catch {
      // Never log URLs, purchase tokens, order IDs or authorization headers.
      console.error('Play verification temporarily unavailable');
      reply(503);
    }
  });
}
