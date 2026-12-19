import { OAuth2Client } from 'google-auth-library';
import { packageName, products, validBody } from './verifier.js';

// Standard project IDs and user-managed service account IDs share these rules.
const identityId = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
const resourceId = /^[a-zA-Z][a-zA-Z0-9_.-]{2,254}$/;
const bearer = /^Bearer ([a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+)$/i;
const otherEvents = [
  'subscriptionNotification',
  'voidedPurchaseNotification',
  'pendingRefundReviewNotification',
  'testNotification',
];

function decode(message) {
  const data = message?.data;
  if (typeof data !== 'string' || !data) throw Error('Missing notification');
  // Buffer.from alone silently discards invalid base64 characters.
  const bytes = Buffer.from(data, 'base64');
  if (bytes.toString('base64') !== data) throw Error('Invalid encoding');
  const event = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  if (typeof event?.packageName !== 'string' || !event.packageName) throw Error('Missing package');
  const notice = event.oneTimeProductNotification;
  if (event.packageName !== packageName || notice == null) return;
  if (otherEvents.some((key) => event[key] != null)) throw Error('Conflicting notifications');
  if (!Number.isInteger(notice.notificationType)) throw Error('Invalid notification');
  // PURCHASED and REWARDED can both require acknowledgement. A cancellation
  // must never initiate a Play write, even if a prior state is still visible.
  if (notice.notificationType !== 1 && notice.notificationType !== 3) return;
  if (typeof notice.sku !== 'string' || !notice.sku) throw Error('Missing product');
  if (!products.includes(notice.sku)) return;
  const item = { productId: notice.sku, purchaseToken: notice.purchaseToken };
  if (!validBody(item)) throw Error('Invalid purchase');
  return item;
}

export function createRtdn(env, client) {
  const {
    RTDN_PUSH_SERVICE_ACCOUNT: email,
    RTDN_AUDIENCE: audience,
    RTDN_TOPIC: topic,
    RTDN_SUBSCRIPTION: subscription,
  } = env;
  if ([email, audience, topic, subscription].every((v) => v == null || v === '')) return;
  const project = subscription?.split('/')[1] ?? '';
  const account = email?.split('@')[0] ?? '';
  const matches = (name, kind) => {
    const id = name?.split('/')[3] ?? '';
    return resourceId.test(id) && name === 'projects/' + project + '/' + kind + '/' + id;
  };
  if (
    !identityId.test(project) ||
    !matches(topic, 'topics') ||
    !matches(subscription, 'subscriptions') ||
    !identityId.test(account) ||
    email !== account + '@' + project + '.iam.gserviceaccount.com' ||
    !audience?.startsWith('https://') ||
    !URL.canParse(audience) ||
    new URL(audience).origin !== audience
  )
    throw Error('Invalid RTDN configuration');

  const oidc = client ?? new OAuth2Client({ transporterOptions: { timeout: 3500 } });
  async function authenticate(headers) {
    const idToken = headers?.length === 1 && bearer.exec(headers[0])?.[1];
    if (!idToken) return false;
    try {
      const ticket = await oidc.verifyIdToken({ idToken, audience });
      const p = ticket.getPayload();
      return (
        (p?.iss === 'https://accounts.google.com' || p?.iss === 'accounts.google.com') &&
        p.aud === audience &&
        p.email === email &&
        p.email_verified === true &&
        Number.isSafeInteger(p.exp) &&
        p.exp > Date.now() / 1000
      );
    } catch {
      // The library's error text can include the full JWT. Any non-2xx
      // response also lets Pub/Sub retry a certificate fetch failure.
      return false;
    }
  }

  async function deliver(envelope, request, lookup) {
    if (envelope?.subscription !== subscription) return 403;
    let item;
    try {
      item = decode(envelope.message);
    } catch {
      return 400;
    }
    // Wrapped pushes identify a subscription but carry no trusted topic.
    // Only look up the configured resource, never a URL supplied by a caller.
    const response = await request('https://pubsub.googleapis.com/v1/' + subscription, {
      method: 'GET',
      signal: AbortSignal.timeout(7500),
    });
    if (response.status !== 200) throw Error('Subscription lookup failed');
    const binding = await response.json();
    const push = binding?.pushConfig;
    if (
      binding?.name !== subscription ||
      binding.topic !== topic ||
      binding.detached ||
      push?.pushEndpoint !== audience + '/rtdn' ||
      push.noWrapper != null ||
      push.oidcToken?.serviceAccountEmail !== email ||
      push.oidcToken.audience !== audience
    )
      return 403;

    if (!item) return 204;
    const status = await lookup(item);
    // Only finish delivery after a definitive Play result. Pub/Sub retains
    // and redelivers the message on every other outcome, including a crash.
    return status === 'owned' || status === 'revoked' ? 204 : 503;
  }

  return { authenticate, deliver };
}
