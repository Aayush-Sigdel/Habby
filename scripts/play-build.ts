import { createPublicKey } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { packs } from '../src/domain/catalog';

const packageName = 'com.pyritestudio.flow';

export function playConfig(mode: string, keyText = '', url = '') {
  if (mode === 'internal-setup') return { key: '', base: '' };
  if (mode !== 'paid') throw Error('Choose paid or internal-setup.');
  const key = keyText.replace(/\s/g, '');
  const base = url.replace(/\/+$/, '');
  if (key && url) throw Error('Use only one Play verification mode per build.');
  if (key) {
    try {
      const bytes = Buffer.from(key, 'base64');
      const rsa = createPublicKey({ key: bytes, type: 'spki', format: 'der' });
      if (
        rsa.asymmetricKeyType !== 'rsa' ||
        (rsa.asymmetricKeyDetails?.modulusLength ?? 0) < 2048 ||
        rsa.export({ format: 'der', type: 'spki' }).toString('base64') !== key
      )
        throw Error();
    } catch {
      throw Error(
        'Set EXPO_PUBLIC_PLAY_LICENSE_KEY to the public licensing key from Play Console for com.pyritestudio.flow.',
      );
    }
  } else if (!base) {
    throw Error(
      'Paid packs need EXPO_PUBLIC_PLAY_LICENSE_KEY. Use internal-setup only for the first Play Console setup upload.',
    );
  } else if (
    !/^https:\/\/[a-z\d-]+(?:\.[a-z\d-]+)+(?::\d{1,5})?$/i.test(base) ||
    new URL(base).origin !== base
  ) {
    throw Error('The optional verifier must be an HTTPS origin without a path.');
  }
  return { key, base };
}

export function checkPlayBundle(bundle: Buffer, config: ReturnType<typeof playConfig>) {
  for (const value of [packageName, ...packs.map((pack) => pack.id), config.key, config.base]) {
    if (value && !bundle.includes(value)) {
      throw Error(
        'The embedded app is missing its Play package, pack IDs or verification configuration.',
      );
    }
  }
}

async function main() {
  const env = process.env;
  if (JSON.parse(readFileSync('app.json', 'utf8')).android.package !== packageName)
    throw Error('Review the Android application ID before building.');
  const config = playConfig(
    env.FLOW_BUILD_MODE ?? '',
    env.EXPO_PUBLIC_PLAY_LICENSE_KEY,
    env.EXPO_PUBLIC_VERIFIER_URL,
  );
  if (process.argv[2] === 'check') {
    checkPlayBundle(readFileSync(process.argv[3]), config);
    return;
  }
  if (!env.GITHUB_OUTPUT) throw Error('Missing Actions output file.');
  if (config.base) {
    const res = await fetch(config.base + '/health', {
      redirect: 'error',
      signal: AbortSignal.timeout(17000),
    });
    if (res.status !== 200 || (await res.json()).app !== packageName)
      throw Error('The verifier must be live and configured for com.pyritestudio.flow.');
  }
  if (!config.key && !config.base)
    console.log(
      '::warning::Internal setup only. Checkout is disabled. Never promote this version to production.',
    );
  appendFileSync(env.GITHUB_OUTPUT, 'key=' + config.key + '\nbase=' + config.base + '\n');
}

if (process.argv[1]?.endsWith('/play-build.ts')) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : 'Could not check Play settings.');
    process.exitCode = 1;
  });
}
