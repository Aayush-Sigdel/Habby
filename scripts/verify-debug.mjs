// Verify the self-contained Android debug APK, never a release artifact.
// Requires Android build-tools 37.0.0 and unzip.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
assert(sdk, 'Set ANDROID_HOME');
const tools = join(sdk, 'build-tools', process.env.FLOW_BUILD_TOOLS ?? '37.0.0');
const apk = 'android/app/build/outputs/apk/debug/app-debug.apk';
const config = JSON.parse(readFileSync('app.json', 'utf8'));
const read = (program, args) => execFileSync(program, args, { maxBuffer: 96 * 1024 * 1024 });
const dump = (...args) => read(join(tools, 'aapt'), ['dump', ...args]).toString();
const details = dump('badging', apk);
const signed = read(join(tools, 'apksigner'), ['verify', '--print-certs', apk]).toString();
assert(signed.includes('CN=Android Debug'), 'Expected the Android debug certificate');
assert(details.includes("compileSdkVersion='37'"));
assert(details.includes('application-debuggable'), 'Expected a debug APK');
assert(
  details.includes(
    "package: name='" +
      config.android.package +
      "' versionCode='" +
      config.android.versionCode +
      "' versionName='" +
      config.version +
      "'",
  ),
);
assert(details.includes("sdkVersion:'24'"));
assert(details.includes("targetSdkVersion:'36'"));
console.log(
  details
    .split('\n')
    .filter((x) => /^(package:|sdkVersion:|targetSdkVersion:|native-code:)/.test(x))
    .join('\n'),
);
const permissions = Array.from(
  dump('permissions', apk).matchAll(/uses-permission.*name='([^']+)'/g),
  (r) => r[1],
);
const allowed = new Set([
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.VIBRATE',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  config.android.package + '.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
  'com.android.vending.BILLING',
]);
assert.deepEqual(
  permissions.filter((name) => !allowed.has(name)),
  [],
  'Review new permissions',
);
for (const permission of ['com.android.vending.BILLING', 'android.permission.POST_NOTIFICATIONS'])
  assert(permissions.includes(permission));
console.log('Permissions', permissions);
const xml = dump('xmltree', apk, 'AndroidManifest.xml');
const main = xml
  .split(/\bE: activity \(/)
  .find((block) => block.includes('="' + config.android.package + '.MainActivity"'));
const changes = main?.match(/android:configChanges.*?\)=(?:\(type 0x\w+\))?(0x[\da-f]+)/i);
const CONFIG_FONT_SCALE = 0x40000000;
assert(changes && Number(changes[1]) & CONFIG_FONT_SCALE, 'Handle Android font changes in place');
const provider = xml.indexOf(config.android.package + '.widget.FlowWidgetProvider');
assert(provider > 0 && /android:exported.*\)0x0\b/.test(xml.slice(provider, provider + 185)));
assert(/android:usesCleartextTraffic.*\)0x0\b/.test(xml));
assert(xml.includes('android.appwidget.action.APPWIDGET_UPDATE'));
assert(/android:allowBackup.*\)0x0\b/.test(xml));
for (const key of [
  'firebase_messaging_auto_init_enabled',
  'firebase_analytics_collection_enabled',
]) {
  const start = xml.indexOf(key);
  assert(start > 0 && /android:value.*\)0x0\b/.test(xml.slice(start, start + 210)), key);
}
const file = (name) => read('unzip', ['-p', apk, name]);
const bundle = file('assets/index.android.bundle').toString('utf8');
assert(/__DEV__\s*=\s*true/.test(bundle.slice(0, 600)), 'Expected development JavaScript');
assert(
  bundle.includes('FlowWidget') && bundle.includes('FlowTimer') && bundle.includes('FlowPlay'),
);
assert(bundle.includes(config.android.package), 'Expected Play package in JS');
const fallback = JSON.parse(readFileSync('assets/illustrations/fallback.json', 'utf8')).uri;
assert(
  fallback.startsWith('data:image/png;base64,') && bundle.includes(fallback),
  'Mango needs a complete embedded pose for unavailable artwork',
);
assert(!bundle.includes('/async-require/messageSocket.native.js'), 'Unexpected Metro socket');
assert(
  /"EXPO_PUBLIC_VERIFIER_URL"\s*:\s*\{[^}]*value:\s*""/.test(bundle),
  'Expected checkout to be disabled in the offline preview',
);
assert(
  /"EXPO_PUBLIC_PLAY_LICENSE_KEY"\s*:\s*\{[^}]*value:\s*""/.test(bundle),
  'Expected no Play licensing key in the offline preview',
);
read(join(tools, 'zipalign'), ['-c', '-P', '16', '4', apk]);
const entries = read('unzip', ['-Z1', apk]).toString().split('\n');
// The standalone debug build must have every layer of Mango, even offline.
// The debug resource pipeline leaves these PNGs and font files unchanged.
function requireAsset(suffix, source) {
  const matching = entries.filter((f) => f.startsWith('res/') && f.endsWith(suffix));
  assert.equal(matching.length, 1, source + ' must have a single packaged copy');
  assert(file(matching[0]).equals(readFileSync(source)), 'Stale APK asset ' + source);
}
const art = [
  'arm',
  'eyes',
  'hello',
  'happy',
  'quiet',
  'cheer',
  'meadow',
  'mini',
  'focus',
  'evening',
];
for (const name of art) {
  requireAsset('/assets_illustrations_' + name + '.png', 'assets/illustrations/' + name + '.png');
}
for (const name of readdirSync('assets/scenes').filter((name) => name.endsWith('.webp'))) {
  requireAsset('/assets_scenes_' + name.replaceAll('-', ''), 'assets/scenes/' + name);
}
const weights = ['600SemiBold', '700Bold', '800ExtraBold', '900Black'];
for (const weight of weights) {
  const font = 'Nunito_' + weight + '.ttf';
  requireAsset(
    '_' + font.toLowerCase(),
    join('node_modules', '@expo-google-fonts', 'nunito', weight, font),
  );
}
console.log(art.length + ' illustrations and ' + weights.length + ' fonts match the project');
const libraries = entries.filter((f) => /^lib\/.*\.so$/.test(f));
const archs = ['arm64-v8a', 'x86_64'];
assert.deepEqual([...new Set(libraries.map((f) => f.split('/')[1]))].sort(), archs);
for (const arch of archs) assert(libraries.includes('lib/' + arch + '/libappmodules.so'));
for (const path of libraries) {
  // Android arm64-v8a and x86_64 both use ELF64 little-endian. Inspect PT_LOAD
  // entries independently of ZIP compression and alignment.
  const lib = file(path);
  assert.equal(lib.readUInt32BE(0), 0x7f454c46);
  assert.equal(lib[4], 2);
  assert.equal(lib[5], 1);
  const start = Number(lib.readBigUInt64LE(32));
  const size = lib.readUInt16LE(54),
    count = lib.readUInt16LE(56);
  let loads = 0;
  for (let i = 0; i < count; i++) {
    const at = start + i * size;
    if (lib.readUInt32LE(at) !== 1) continue;
    loads++;
    assert(lib.readBigUInt64LE(at + 48) >= 16384n, path + ' segment alignment');
    assert.equal(
      lib.readBigUInt64LE(at + 8) % 16384n,
      lib.readBigUInt64LE(at + 16) % 16384n,
      path + ' load address',
    );
  }
  assert(loads > 0);
}
console.log(libraries.length + ' native libraries meet 16 KB alignment checks');
console.log('SHA-256', createHash('sha256').update(readFileSync(apk)).digest('hex'));
