// Build a Metro-independent DEBUG APK for manual Android QA. Never sign or submit it.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const native = join(root, 'android');
const gradle = join(native, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
const expo = createRequire(import.meta.url).resolve('expo/bin/cli');
if (!existsSync(gradle)) throw Error('Generate the Android project first with npm run prebuild.');
const env = {
  ...process.env,
  NODE_ENV: 'development',
  EXPO_PUBLIC_EMBED_PREVIEW: '1',
  EXPO_PUBLIC_VERIFIER_URL: '',
  EXPO_PUBLIC_PLAY_LICENSE_KEY: '',
};
function run(command, args, cwd) {
  const child = spawnSync(command, args, {
    cwd,
    env,
    stdio: 'inherit',
    shell: command.endsWith('.bat'),
  });
  if (child.error) throw child.error;
  if (child.status !== 0) throw Error('Debug preview step failed.');
}

const dir = mkdtempSync(join(tmpdir(), 'flow-debug-'));
try {
  const assets = join(dir, 'assets'),
    res = join(dir, 'res'),
    js = join(assets, 'index.android.bundle');
  mkdirSync(assets);
  mkdirSync(res);
  run(
    process.execPath,
    [
      expo,
      'export:embed',
      '--platform',
      'android',
      '--dev',
      'true',
      '--minify',
      'false',
      '--entry-file',
      'index.js',
      '--bundle-output',
      js,
      '--assets-dest',
      res,
      '--max-workers',
      '1',
    ],
    root,
  );
  if (!/__DEV__\s*=\s*true/.test(readFileSync(js, 'utf8').slice(0, 500)))
    throw Error('Expected development JavaScript.');
  run(
    gradle,
    [
      ':app:assembleDebug',
      '--init-script',
      join(root, 'scripts', 'preview.gradle'),
      '-PflowDebugDir=' + dir,
      '-Pexpo.useLegacyPackaging=true',
      '-PreactNativeArchitectures=arm64-v8a,x86_64',
      '--max-workers=1',
      '--no-parallel',
      '--no-daemon',
      '-Dorg.gradle.jvmargs=-Xmx2350m -XX:MaxMetaspaceSize=720m -XX:ActiveProcessorCount=2',
      '-Pkotlin.compiler.execution.strategy=in-process',
      '--console=plain',
    ],
    native,
  );
  console.log('Debug APK', resolve(native, 'app/build/outputs/apk/debug/app-debug.apk'));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
