// Pass the path to a development Android Metro bundle to refresh the runtime
// module inventory. Subsequent runs can regenerate from that inventory and npm ci.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const read = (p) => readFileSync(p, 'utf8');
const json = (p) => JSON.parse(read(p));
const source = 'assets/notices.json';
const runtime = process.argv[2]
  ? [...read(process.argv[2]).matchAll(/\],"node_modules\/((?:@[^/"]+\/)?[^/"]+)\//g)].map(
      (r) => r[1],
    )
  : json(source).runtime;
const inventory = [...new Set(runtime)].sort();
const all = [...new Set([...Object.keys(json('package.json').dependencies), ...inventory])].sort();
const grouped = new Map();
function add(name, content) {
  const text = content.replaceAll('\r', '').trim();
  if (!text) throw Error('Missing licence for ' + name);
  const group = grouped.get(text) ?? [];
  group.push(name);
  grouped.set(text, group);
}
const fallback = {
  'expo-router': 'expo',
  'react-devtools-core': 'react',
  'metro-runtime': '@expo/metro',
  '@react-native/asset-utils': 'react-native',
  '@react-native/normalize-colors': 'react-native',
  '@react-native/virtualized-lists': 'react-native',
};
const mit = read('node_modules/expo-iap/LICENSE').replace(/Copyright[^\n]*/, 'OWNER');
for (const name of all) {
  const dir = join('node_modules', name);
  const pkg = json(join(dir, 'package.json'));
  let notices = readdirSync(dir)
    .filter((f) => /^licen[sc]e(\.md|\.txt)?$|^copying$/i.test(f))
    .map((f) => read(join(dir, f)));
  if (!notices.length && fallback[name])
    notices = [read('node_modules/' + fallback[name] + '/LICENSE')];
  // See https://github.com/react-navigation/standard-navigation/blob/main/LICENSE
  if (name === 'standard-navigation' && !notices.length)
    notices = [mit.replace('OWNER', 'Copyright (c) 2026 React Navigation Contributors')];
  if (!notices.length) throw Error('Check the upstream licence for ' + name);
  add(name + ' ' + pkg.version, notices.join('\n\n'));
  if (existsSync(join(dir, 'LICENSE_FONT')))
    add(name.split('/')[1] + ' font', read(join(dir, 'LICENSE_FONT')));
}
// See https://github.com/hyodotdev/openiap/blob/main/LICENSE
add('OpenIAP for Android', mit.replace('OWNER', 'Copyright (c) 2025 hyo.dev'));
const notices = Array.from(grouped, ([text, packages]) => ({ packages, text }));
writeFileSync(source, JSON.stringify({ runtime: inventory, notices }, null, 2) + '\n');
console.log(
  notices.length + ' license texts for ' + all.length + ' JavaScript packages, fonts and OpenIAP.',
);
