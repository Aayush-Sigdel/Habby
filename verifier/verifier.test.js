import test from 'node:test';
import assert from 'node:assert/strict';
import { packageName, products, validBody, verify, server } from './verifier.js';

const item = { productId: 'flow_nature', purchaseToken: 'test-token.abcdefghijklmnop' };
const payload = {
  productLineItem: [{ productId: item.productId }],
  purchaseStateContext: { purchaseState: 'PURCHASED' },
  acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING',
};
const acknowledged = { ...payload, acknowledgementState: 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED' };
const withOffer = (offer) => ({
  ...payload,
  productLineItem: [{ productId: item.productId, productOfferDetails: offer }],
});
const status = (code) => new Response(null, { status: code });
const lookupOnly = (data) =>
  verify(item, async (_, opts) => {
    assert.equal(opts.method, 'GET');
    return Response.json(data);
  });

async function endpoint(t, request) {
  const app = server(request);
  await new Promise((resolve, reject) => app.once('error', reject).listen(0, '127.0.0.1', resolve));
  t.after(() => app.close());
  const origin = 'http://127.0.0.1:' + app.address().port;
  const post = (body, headers = { 'Content-Type': 'application/json' }) =>
    fetch(origin + '/verify', { method: 'POST', headers, body, duplex: 'half' });
  return { app, origin, post };
}

test('binds the exact package, SKU and token and acknowledges without consuming', async () => {
  assert.equal(packageName, 'com.pyritestudio.flow');
  assert.deepEqual(products, [
    'flow_midnight',
    'flow_nature',
    'flow_pixel_worlds',
    'flow_floating_world',
    'flow_painted_light',
    'flow_wings_petals',
  ]);
  const root =
    'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.pyritestudio.flow/purchases/';
  for (const productId of products) {
    const seen = [];
    const state = await verify({ ...item, productId }, async (url, opts) => {
      seen.push([opts.method, url, opts.body]);
      if (opts.method === 'GET')
        return Response.json({ ...payload, productLineItem: [{ productId }] });
      assert.equal(opts.headers['Content-Type'], 'application/json');
      return status(204);
    });
    assert.equal(state, 'owned');
    assert.deepEqual(seen, [
      ['GET', root + 'productsv2/tokens/' + item.purchaseToken, undefined],
      [
        'POST',
        root + 'products/' + productId + '/tokens/' + item.purchaseToken + ':acknowledge',
        '{}',
      ],
    ]);
  }
});

test('restores acknowledged permanent purchases and never acknowledges an ineligible transaction', async () => {
  assert.equal(await lookupOnly(acknowledged), 'owned');
  const permanent = withOffer({
    quantity: 1,
    refundableQuantity: 1,
    consumptionState: 'CONSUMPTION_STATE_YET_TO_BE_CONSUMED',
  });
  assert.equal(
    await lookupOnly({ ...permanent, acknowledgementState: acknowledged.acknowledgementState }),
    'owned',
  );
  assert.equal(
    await lookupOnly({ ...payload, purchaseStateContext: { purchaseState: 'PENDING' } }),
    'pending',
  );
  for (const data of [
    { ...payload, purchaseStateContext: { purchaseState: 'CANCELLED' } },
    { ...payload, productLineItem: [{ productId: 'flow_midnight' }] },
    { ...payload, productLineItem: [...payload.productLineItem, { productId: 'flow_midnight' }] },
    withOffer({ rentOfferDetails: {} }),
    withOffer({ consumptionState: 'CONSUMPTION_STATE_CONSUMED' }),
  ])
    assert.equal(await lookupOnly(data), 'revoked');
  for (const code of [404, 410])
    assert.equal(await verify(item, async () => status(code)), 'revoked');
});

test('unexpected or malformed Play data is retryable without a grant, revocation or acknowledgement', async () => {
  for (const data of [
    null,
    {},
    { ...payload, productLineItem: [] },
    { ...payload, productLineItem: [null] },
    { ...payload, productLineItem: [{ productId: 42 }] },
    { ...payload, purchaseStateContext: { purchaseState: 'UNRECOGNIZED' } },
    { ...payload, acknowledgementState: undefined },
    { ...payload, acknowledgementState: 'UNRECOGNIZED' },
    withOffer(null),
    withOffer('invalid'),
    withOffer({ quantity: 0 }),
    withOffer({ quantity: 2 }),
    withOffer({ refundableQuantity: -1 }),
    withOffer({ refundableQuantity: 2 }),
    withOffer({ refundableQuantity: '00' }),
    withOffer({ refundableQuantity: '01' }),
    withOffer({ refundableQuantity: false }),
    withOffer({ refundableQuantity: null }),
    withOffer({ quantity: '1.0' }),
    withOffer({ quantity: true }),
    withOffer({ preorderOfferDetails: {} }),
    withOffer({ consumptionState: 'UNRECOGNIZED' }),
  ]) {
    const methods = [];
    await assert.rejects(
      verify(item, async (_, opts) => {
        methods.push(opts.method);
        return Response.json(data);
      }),
    );
    assert.deepEqual(methods, ['GET']);
  }
  await assert.rejects(verify(item, async () => new Response('{')));
  for (const code of [202, 206, 400, 401, 403, 429, 500, 503])
    await assert.rejects(verify(item, async () => status(code)));
});

test('a competing acknowledgement or a lost reply requires a fresh, matching Play result', async () => {
  for (const [final, expected] of [
    [acknowledged, 'owned'],
    [{ ...acknowledged, purchaseStateContext: { purchaseState: 'CANCELLED' } }, 'revoked'],
    [{ ...payload, purchaseStateContext: { purchaseState: 'PENDING' } }, 'pending'],
    [{ ...acknowledged, productLineItem: [{ productId: 'flow_midnight' }] }, 'revoked'],
    [payload, undefined],
  ]) {
    for (const error of [409, 500, 'lost']) {
      const methods = [];
      const result = verify(item, async (_, opts) => {
        methods.push(opts.method);
        if (opts.method === 'GET') return Response.json(methods.length === 1 ? payload : final);
        if (error === 'lost') throw Error('Connection dropped');
        return status(error);
      });
      if (expected) assert.equal(await result, expected);
      else await assert.rejects(result, /incomplete/);
      assert.deepEqual(methods, ['GET', 'POST', 'GET']);
    }
  }
});

test('the verifier never forwards malformed tokens, extra fields or client-supplied package and state', async () => {
  assert.equal(validBody(item), true);
  assert.equal(validBody({ ...item, purchaseToken: 'a'.repeat(4096) }), true);
  let calls = 0;
  for (const body of [
    null,
    undefined,
    [],
    'invalid',
    {},
    { productId: item.productId },
    { ...item, productId: 'arbitrary' },
    { ...item, packageName },
    { ...item, purchaseState: 'purchased' },
    ...[
      null,
      123,
      '',
      'a'.repeat(11),
      'a'.repeat(4097),
      '../../../secrets',
      'malformed/token',
      'malformed%2ftoken',
      'token-with-newline\n',
      'token?query=1',
      'contains spaces',
    ].map((purchaseToken) => ({ ...item, purchaseToken })),
  ]) {
    assert.equal(validBody(body), false);
    await assert.rejects(
      verify(body, async () => {
        calls++;
        return status(410);
      }),
      /Invalid verification request/,
    );
  }
  assert.equal(calls, 0);
});

test('HTTP only accepts bounded JSON, exposes no token, and health requires no credentials', async (t) => {
  let calls = 0;
  const { origin, post } = await endpoint(t, async () => {
    calls++;
    return Response.json(acknowledged);
  });
  const raw = JSON.stringify(item);
  const health = await fetch(origin + '/health');
  assert.equal(health.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await health.json(), { app: packageName });
  assert.equal((await fetch(origin + '/verify')).status, 404);
  assert.equal((await fetch(origin + '/verify?unexpected=1', { method: 'POST' })).status, 404);
  assert.equal((await post(raw, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal(
    (await post(raw, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' })).status,
    415,
  );
  for (const bad of [
    '{',
    'null',
    '[]',
    JSON.stringify({ ...item, productId: 'arbitrary' }),
    JSON.stringify({ ...item, extra: true }),
  ]) {
    assert.equal((await post(bad)).status, 400);
  }
  assert.equal((await post('a'.repeat(8193))).status, 413);
  async function* chunks() {
    yield Buffer.from('é'.repeat(4096));
    yield Buffer.from('!');
  }
  assert.equal((await post(chunks())).status, 413);
  assert.equal(calls, 0);
  const response = await post(raw, { 'Content-Type': 'application/json; charset=utf-8' });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { productId: item.productId, status: 'owned' });
  assert.equal(calls, 1);
});

test('concurrent restores share one acknowledgement, isolate SKUs and recheck later refunds', async (t) => {
  const methods = [];
  let refunded = false;
  const allArrived = Promise.withResolvers();
  const { app, post } = await endpoint(t, async (_, opts) => {
    methods.push(opts.method);
    await allArrived.promise;
    if (refunded) return status(410);
    return opts.method === 'GET' ? Response.json(payload) : status(204);
  });
  let received = 0;
  app.on('request', (req) =>
    req.on('end', () => {
      if (++received === 3) setImmediate(allArrived.resolve);
    }),
  );
  const lookup = async (body) => (await post(JSON.stringify(body))).json();
  const first = await Promise.all([
    lookup(item),
    lookup(item),
    lookup({ ...item, productId: 'flow_midnight' }),
  ]);
  assert.deepEqual(first, [
    { productId: item.productId, status: 'owned' },
    { productId: item.productId, status: 'owned' },
    { productId: 'flow_midnight', status: 'revoked' },
  ]);
  assert.deepEqual(methods, ['GET', 'GET', 'POST']);
  refunded = true;
  assert.deepEqual(await lookup(item), { productId: item.productId, status: 'revoked' });
  assert.deepEqual(methods, ['GET', 'GET', 'POST', 'GET']);
});

test('upstream exceptions yield a redacted 503 and do not poison subsequent lookups', async (t) => {
  let calls = 0;
  const log = t.mock.method(console, 'error', () => {});
  const { post } = await endpoint(t, async (url) => {
    if (++calls === 1) throw Error('sensitive ' + url);
    return Response.json(acknowledged);
  });
  const unavailable = await post(JSON.stringify(item));
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), {});
  assert.equal(log.mock.calls.length, 1);
  assert.deepEqual(log.mock.calls[0].arguments, ['Play verification temporarily unavailable']);
  assert.deepEqual(await (await post(JSON.stringify(item))).json(), {
    productId: item.productId,
    status: 'owned',
  });
});

test('a refund without revocation preserves a purchased pack for both quantity encodings', async () => {
  for (const zero of [0, '0']) {
    const data = {
      ...withOffer({
        quantity: 1,
        refundableQuantity: zero,
        consumptionState: 'CONSUMPTION_STATE_YET_TO_BE_CONSUMED',
      }),
      acknowledgementState: acknowledged.acknowledgementState,
    };
    assert.equal(await lookupOnly(data), 'owned');
    for (const [purchaseState, expected] of [
      ['CANCELLED', 'revoked'],
      ['PENDING', 'pending'],
    ]) {
      assert.equal(
        await lookupOnly({ ...data, purchaseStateContext: { purchaseState } }),
        expected,
      );
    }
    assert.equal(
      await lookupOnly(
        withOffer({ refundableQuantity: zero, consumptionState: 'CONSUMPTION_STATE_CONSUMED' }),
      ),
      'revoked',
    );
  }
});

test('a purchased single unit can be acknowledged with zero or one refundable units', async () => {
  const methods = [];
  let refundableQuantity = '0';
  const play = async (_, { method }) => {
    methods.push(method);
    return method === 'GET'
      ? Response.json(
          withOffer({
            purchaseOptionId: 'buy',
            quantity: '1',
            refundableQuantity,
            consumptionState: 'CONSUMPTION_STATE_YET_TO_BE_CONSUMED',
          }),
        )
      : status(200);
  };
  assert.equal(await verify(item, play), 'owned');
  refundableQuantity = '1';
  assert.equal(await verify(item, play), 'owned');
  assert.deepEqual(methods, ['GET', 'POST', 'GET', 'POST']);
});
