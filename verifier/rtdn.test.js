import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { createRtdn } from './rtdn.js';
import { packageName, products, server } from './verifier.js';

const config = {
  RTDN_AUDIENCE: 'https://flow-rtdn.example.invalid',
  RTDN_PUSH_SERVICE_ACCOUNT: 'play-push@flow-test.iam.gserviceaccount.com',
  RTDN_TOPIC: 'projects/flow-test/topics/play-orders',
  RTDN_SUBSCRIPTION: 'projects/flow-test/subscriptions/play-push',
};
const pushConfig = {
  pushEndpoint: config.RTDN_AUDIENCE + '/rtdn',
  oidcToken: {
    serviceAccountEmail: config.RTDN_PUSH_SERVICE_ACCOUNT,
    audience: config.RTDN_AUDIENCE,
  },
};
const binding = { name: config.RTDN_SUBSCRIPTION, topic: config.RTDN_TOPIC, pushConfig };
const subscriptionUrl = 'https://pubsub.googleapis.com/v1/' + binding.name;
const publisher =
  'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' +
  packageName +
  '/purchases/';
const item = { productId: 'flow_nature', purchaseToken: 'synthetic-only.abc123456' };
const order = {
  productLineItem: [{ productId: item.productId }],
  purchaseStateContext: { purchaseState: 'PURCHASED' },
  acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING',
};
const owned = { ...order, acknowledgementState: 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED' };
const pending = { ...order, purchaseStateContext: { purchaseState: 'PENDING' } };
const cancelled = { ...order, purchaseStateContext: { purchaseState: 'CANCELLED' } };
const notice = {
  version: '1.0',
  notificationType: 1,
  sku: item.productId,
  purchaseToken: item.purchaseToken,
};
function wrap(fields = { oneTimeProductNotification: notice }) {
  const event = { version: '1.0', eventTimeMillis: '1700000000000', packageName, ...fields };
  return {
    subscription: binding.name,
    message: {
      messageId: '12345',
      data: Buffer.from(JSON.stringify(event)).toString('base64'),
      attributes: { is_test_purchase: 'true', future_attribute: 'ignored' },
    },
  };
}

// Use real Google library signature, issuer, audience and time validation.
// Only the certificate transport is substituted. The key never leaves this process.
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
function authorization(overrides = {}) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: 'https://accounts.google.com',
    sub: '123456789',
    aud: config.RTDN_AUDIENCE,
    email: config.RTDN_PUSH_SERVICE_ACCOUNT,
    email_verified: true,
    iat: now - 100,
    exp: now + 600,
    ...overrides,
  };
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const data = encode({ alg: 'RS256', kid: 'test' }) + '.' + encode(claims);
  const signature = sign('RSA-SHA256', Buffer.from(data), privateKey);
  return 'Bearer ' + data + '.' + signature.toString('base64url');
}
const valid = authorization();
const status = (code) => new Response(null, { status: code });

async function endpoint(t, env = config) {
  const oidc = new OAuth2Client();
  oidc.transporter.request = async () => ({
    data: { test: publicKey.export({ type: 'spki', format: 'pem' }) },
    headers: new Headers(),
  });
  const push = createRtdn(env, oidc);
  const calls = [];
  const checks = [];
  const upstream = {
    subscription: () => Response.json(binding),
    play: () => Response.json(owned),
  };
  const app = server(async (url, init) => {
    if (url === subscriptionUrl) {
      checks.push(init);
      return upstream.subscription();
    }
    calls.push([init.method, url, init.body]);
    return upstream.play(init.method);
  }, push);
  await new Promise((resolve, reject) => app.once('error', reject).listen(0, '127.0.0.1', resolve));
  t.after(() => app.close());
  const origin = 'http://127.0.0.1:' + app.address().port;
  const send = (body = wrap(), auth = valid, path = '/rtdn', headers = {}) =>
    fetch(origin + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(auth && { Authorization: auth }),
        ...headers,
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  return { send, upstream, calls, checks, oidc, push };
}

test('RTDN is off by default and incomplete or unsafe configuration cannot start', async (t) => {
  const { send, checks, calls } = await endpoint(t, {});
  assert.equal((await send()).status, 404);
  assert.equal(checks.length + calls.length, 0);
  assert.deepEqual(await (await send(item, null, '/verify')).json(), {
    productId: item.productId,
    status: 'owned',
  });
  for (const key of Object.keys(config)) {
    assert.throws(() => createRtdn({ ...config, [key]: undefined }), /Invalid RTDN/);
  }
  for (const patch of [
    { RTDN_PUSH_SERVICE_ACCOUNT: 'buyer@example.com' },
    { RTDN_PUSH_SERVICE_ACCOUNT: 'play-push@other-test.iam.gserviceaccount.com' },
    { RTDN_AUDIENCE: 'http://example.invalid' },
    { RTDN_AUDIENCE: config.RTDN_AUDIENCE + '/rtdn' },
    { RTDN_AUDIENCE: 'https://name@example.invalid' },
    { RTDN_SUBSCRIPTION: binding.name + '?extra' },
    { RTDN_SUBSCRIPTION: binding.topic },
    { RTDN_TOPIC: 'projects/other-test/topics/play-orders' },
    { RTDN_TOPIC: binding.topic + '/extra' },
  ])
    assert.throws(() => createRtdn({ ...config, ...patch }), /Invalid RTDN/);
});

test('OIDC rejects missing, altered, expired, unverified and misdirected identities before I/O', async (t) => {
  const { send, oidc, push, checks, calls } = await endpoint(t);
  const log = t.mock.method(console, 'error', () => {});
  for (const auth of [
    null,
    'Basic text',
    'Bearer bad',
    valid.split('.').slice(0, 2).join('.') + '.invalid',
    authorization({ iss: 'https://issuer.invalid' }),
    authorization({ email: 'another@flow-test.iam.gserviceaccount.com' }),
    authorization({ email_verified: false }),
    authorization({ email_verified: 'true' }),
    authorization({ aud: config.RTDN_AUDIENCE + '/rtdn' }),
    authorization({ exp: Math.floor(Date.now() / 1000) - 1 }),
  ])
    assert.equal((await send(wrap(), auth)).status, 401);
  assert.equal(await push.authenticate([valid, valid]), false);
  oidc.transporter.request = async () => {
    throw Error('certificate service unavailable');
  };
  assert.equal((await send()).status, 401);
  assert.equal(log.mock.calls.length, 0);
  assert.equal(checks.length + calls.length, 0);
});

test('checks exact subscription and fetches the actual topic and authenticated push settings', async (t) => {
  const { send, upstream, checks, calls } = await endpoint(t);
  assert.equal((await send({ ...wrap(), subscription: binding.name + '-other' })).status, 403);
  assert.equal(checks.length, 0);
  for (const patch of [
    { name: binding.name + '-other' },
    { topic: binding.topic + '-other' },
    { detached: true },
    { pushConfig: {} },
    { pushConfig: { ...pushConfig, noWrapper: {} } },
    { pushConfig: { ...pushConfig, pushEndpoint: 'https://elsewhere.invalid/rtdn' } },
    { pushConfig: { ...pushConfig, oidcToken: { ...pushConfig.oidcToken, audience: 'other' } } },
    {
      pushConfig: {
        ...pushConfig,
        oidcToken: { ...pushConfig.oidcToken, serviceAccountEmail: 'other' },
      },
    },
  ]) {
    upstream.subscription = () => Response.json({ ...binding, ...patch });
    assert.equal((await send({ ...wrap(), topic: binding.topic })).status, 403);
  }
  const log = t.mock.method(console, 'error', () => {});
  upstream.subscription = () => status(503);
  assert.equal((await send()).status, 503);
  assert.equal(log.mock.calls.length, 1);
  assert.ok(checks.every((init) => init.method === 'GET' && init.signal instanceof AbortSignal));
  assert.equal(calls.length, 0);
});

test('only accepts bounded wrapped JSON and never processes conflicting or corrupt notifications', async (t) => {
  const { send, calls, checks } = await endpoint(t);
  assert.equal((await send(wrap(), valid, '/rtdn?extra')).status, 404);
  assert.equal((await send(wrap(), valid, '/rtdn', { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await send('a'.repeat(16385))).status, 413);
  for (const message of [
    {},
    { data: '' },
    { data: [1] },
    { data: wrap().message.data + '!' },
    { data: Buffer.from('invalid JSON').toString('base64') },
    { data: Buffer.from([0xff]).toString('base64') },
  ])
    assert.equal((await send({ ...wrap(), message })).status, 400);
  for (const patch of [
    { notificationType: '1' },
    { sku: null },
    { purchaseToken: null },
    { purchaseToken: 'bad/token' },
  ]) {
    const body = wrap({ oneTimeProductNotification: { ...notice, ...patch } });
    assert.equal((await send(body)).status, 400);
  }
  const mixed = wrap({ oneTimeProductNotification: notice, testNotification: {} });
  assert.equal((await send(mixed)).status, 400);
  assert.equal(calls.length + checks.length, 0);
});

test('test, cancellation, voided, unrelated and unsupported events finish without Play writes or reads', async (t) => {
  const { send, calls, checks } = await endpoint(t);
  for (const fields of [
    { testNotification: { version: '1.0' } },
    { subscriptionNotification: notice },
    { voidedPurchaseNotification: { purchaseToken: item.purchaseToken, productType: 2 } },
    { pendingRefundReviewNotification: {} },
    { packageName: 'another.app', oneTimeProductNotification: notice },
    { oneTimeProductNotification: { ...notice, notificationType: 2 } },
    { oneTimeProductNotification: { ...notice, notificationType: 999 } },
    { oneTimeProductNotification: { ...notice, sku: 'another_product' } },
  ])
    assert.equal((await send(wrap(fields))).status, 204);
  assert.equal(checks.length, 8);
  assert.equal(calls.length, 0);
});

test('off-device purchase and reward delivery checks Products V2 and acknowledges each eligible SKU', async (t) => {
  const { send, upstream, calls } = await endpoint(t);
  for (const sku of products) {
    for (const notificationType of [1, 3]) {
      const purchaseToken = item.purchaseToken + '.' + sku + '.' + notificationType;
      const body = wrap({
        oneTimeProductNotification: {
          ...notice,
          sku,
          notificationType,
          purchaseToken,
          future: true,
        },
        future: { ignored: true },
      });
      const line = [{ productId: sku, productOfferDetails: { quantity: 1 } }];
      let acked = false;
      upstream.play = (method) => {
        if (method === 'GET')
          return Response.json({ ...(acked ? owned : order), productLineItem: line });
        acked = true;
        return status(204);
      };
      const result = await send(body);
      assert.equal(result.status, 204);
      assert.equal(await result.text(), '');
      // A later duplicate consults Play again and sees the previous acknowledgement.
      assert.equal((await send(body)).status, 204);
      const get = ['GET', publisher + 'productsv2/tokens/' + purchaseToken, undefined];
      assert.deepEqual(calls.splice(0), [
        get,
        ['POST', publisher + 'products/' + sku + '/tokens/' + purchaseToken + ':acknowledge', '{}'],
        get,
      ]);
    }
  }
});

test('missing and pending orders request redelivery until Play confirms payment, even after restart', async (t) => {
  const first = await endpoint(t);
  first.upstream.play = () => status(404);
  assert.equal((await first.send()).status, 503);
  assert.deepEqual(await (await first.send(item, null, '/verify')).json(), {
    productId: item.productId,
    status: 'revoked',
  });
  first.upstream.play = () => Response.json(pending);
  assert.equal((await first.send()).status, 503);
  assert.deepEqual(await (await first.send(item, null, '/verify')).json(), {
    productId: item.productId,
    status: 'pending',
  });
  assert.deepEqual(first.calls.map(([method]) => method), ['GET', 'GET', 'GET', 'GET']);
  const next = await endpoint(t);
  next.upstream.play = (method) => (method === 'GET' ? Response.json(order) : status(200));
  assert.equal((await next.send()).status, 204);
  assert.deepEqual(next.calls.map(([method]) => method), ['GET', 'POST']);
});

test('terminal and already acknowledged results complete with no additional Play write', async (t) => {
  const { send, upstream, calls } = await endpoint(t);
  for (const data of [
    cancelled,
    owned,
    { ...order, productLineItem: [{ productId: 'flow_midnight' }] },
    { ...order, productLineItem: [...order.productLineItem, ...order.productLineItem] },
    ...[{ rentOfferDetails: {} }, { consumptionState: 'CONSUMPTION_STATE_CONSUMED' }].map(
      (productOfferDetails) => ({
        ...order,
        productLineItem: [{ productId: item.productId, productOfferDetails }],
      }),
    ),
  ]) {
    upstream.play = () => Response.json(data);
    assert.equal((await send()).status, 204);
  }
  upstream.play = () => status(410);
  assert.equal((await send()).status, 204);
  assert.ok(calls.every(([method]) => method === 'GET'));
});

test('lookup failures remain retryable, redact credentials and do not poison later deliveries', async (t) => {
  const { send, upstream, calls } = await endpoint(t);
  const log = t.mock.method(console, 'error', () => {});
  for (const failure of [
    () => status(403),
    () => status(429),
    () => status(500),
    () => Response.json({}),
    () => new Response('{'),
    () => {
      throw Error(valid + ' ' + item.purchaseToken);
    },
  ]) {
    upstream.play = failure;
    const result = await send();
    assert.equal(result.status, 503);
    assert.deepEqual(await result.json(), {});
  }
  assert.equal(log.mock.calls.length, 6);
  for (const entry of log.mock.calls)
    assert.deepEqual(entry.arguments, ['Play verification temporarily unavailable']);
  upstream.play = () => Response.json(owned);
  assert.equal((await send()).status, 204);
  assert.ok(calls.every(([method]) => method === 'GET'));
});

test('failed or lost acknowledgement retries unless a fresh read confirms the final state', async (t) => {
  const { send, upstream, calls } = await endpoint(t);
  t.mock.method(console, 'error', () => {});
  for (const [final, expected] of [
    [owned, 204],
    [cancelled, 204],
    [pending, 503],
    [order, 503],
    [404, 503],
    [500, 503],
  ]) {
    for (const failure of [409, 500, 'lost']) {
      upstream.play = (method) => {
        if (calls.length === 1) return Response.json(order);
        if (method === 'POST') {
          if (failure === 'lost') throw Error('connection lost');
          return status(failure);
        }
        return typeof final === 'number' ? status(final) : Response.json(final);
      };
      assert.equal((await send()).status, expected);
      assert.deepEqual(calls.splice(0).map(([method]) => method), ['GET', 'POST', 'GET']);
    }
  }
});

test('two concurrent deliveries share only the active Play operation', async (t) => {
  const { send, upstream, calls, checks } = await endpoint(t);
  const gate = Promise.withResolvers();
  upstream.subscription = () => {
    if (checks.length === 2) setImmediate(gate.resolve);
    return Response.json(binding);
  };
  upstream.play = async (method) => {
    await gate.promise;
    return method === 'GET' ? Response.json(order) : status(204);
  };
  const results = await Promise.all([send(), send()]);
  assert.deepEqual(results.map((result) => result.status), [204, 204]);
  assert.deepEqual(calls.map(([method]) => method), ['GET', 'POST']);
  upstream.play = () => Response.json(cancelled);
  assert.equal((await send()).status, 204);
  assert.equal(calls.length, 3);
});

test('separate mobile and RTDN services reconcile competing acknowledgements through Play', async (t) => {
  const mobile = await endpoint(t, {});
  const worker = await endpoint(t);
  const bothReading = Promise.withResolvers();
  let reads = 0;
  let writes = 0;
  let accepted = false;
  async function play(method) {
    if (method === 'GET') {
      if (++reads === 2) bothReading.resolve();
      if (accepted) return Response.json(owned);
      await bothReading.promise;
      return Response.json(order);
    }
    writes++;
    if (accepted) return status(409);
    accepted = true;
    return status(204);
  }
  mobile.upstream.play = worker.upstream.play = play;
  const [purchase, push] = await Promise.all([mobile.send(item, null, '/verify'), worker.send()]);
  assert.equal(push.status, 204);
  assert.deepEqual(await purchase.json(), { productId: item.productId, status: 'owned' });
  assert.equal(writes, 2);
  assert.equal(reads, 3);
  assert.equal(mobile.checks.length, 0);
  assert.equal(worker.checks.length, 1);
});
