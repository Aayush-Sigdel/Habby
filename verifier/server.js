import { GoogleAuth } from 'google-auth-library';
import { createRtdn } from './rtdn.js';
import { server } from './verifier.js';

const rtdn = createRtdn(process.env);
const scopes = ['https://www.googleapis.com/auth/androidpublisher'];
if (rtdn) scopes.push('https://www.googleapis.com/auth/pubsub');
const auth = new GoogleAuth({ scopes });

// The metadata service may stall before fetch starts. Bound that wait by
// the same verification deadline so a stuck lookup cannot retain a token.
async function accessToken(signal) {
  signal.throwIfAborted();
  const expired = Promise.withResolvers();
  const abort = () => expired.reject(signal.reason);
  signal.addEventListener('abort', abort, { once: true });
  try {
    return await Promise.race([auth.getAccessToken(), expired.promise]);
  } finally {
    signal.removeEventListener('abort', abort);
  }
}

async function request(url, init) {
  const token = await accessToken(init.signal);
  if (!token) throw Error('No credentials');
  const response = await fetch(url, {
    ...init,
    headers: { ...init.headers, Authorization: 'Bearer ' + token },
    signal: AbortSignal.any([init.signal, AbortSignal.timeout(7500)]),
    redirect: 'error',
  });
  if (!response.ok || init.method === 'POST') await response.body?.cancel();
  return response;
}

server(request, rtdn).listen(Number(process.env.PORT || 8080), '0.0.0.0');
