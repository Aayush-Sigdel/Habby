// Prepare local English copy and Android artwork for review. No uploads.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { packs, scenes } from '../src/domain/catalog';
import { launchChecklist } from './launch';

const instructions = readFileSync('Intstrctuon.md', 'utf8');
const draft = readFileSync('docs/LISTING.md', 'utf8');
const blocks = Array.from(draft.matchAll(/```text\r?\n([\s\S]*?)\r?\n```/g), (m) => m[1].trim());
assert.equal(blocks.length, 4, 'Review changed copy sections');
const [title, short, full, extra] = blocks;
for (const [value, max] of [
  [title, 30],
  [short, 80],
  [full + '\n\n' + extra, 4000],
] as const) {
  assert(value.length > 0 && value.length <= max, 'Listing text exceeds ' + max + ' characters');
}
const entries = new Map<string, string | Buffer>([
  ['Flow-Launch.html', launchChecklist()],
  ['Intstrctuon.md', instructions],
  ['en-US/title.txt', title],
  ['en-US/short_description.txt', short],
  ['en-US/full_description.txt', full + '\n\n' + extra],
]);

function csvRow(fields: string[]) {
  return fields.map((field) => '"' + field.replaceAll('"', '""') + '"').join(',');
}

assert.equal(packs.length, 6, 'Review the six-pack listing before changing the catalog');
assert.equal(new Set(packs.map((pack) => pack.id)).size, packs.length, 'Duplicate product ID');
const prices = [csvRow(['Product ID', 'Name', 'Base price (USD)', 'Description', 'Scenes'])];
const sceneCounts: number[] = [];
const products = packs.map(({ id, title, description, priceUsdCents }) => {
  assert(/^flow_[a-z0-9_]+$/.test(id), 'Check product ID ' + id);
  assert(title.trim() && description.trim(), 'Missing product copy for ' + id);
  assert(Number.isSafeInteger(priceUsdCents) && priceUsdCents > 0, 'Check USD price for ' + id);
  const usd = (priceUsdCents / 100).toFixed(2);
  const names = scenes.filter((scene) => scene.pack === id).map((scene) => scene.title);
  assert(names.length && names.every((name) => name.trim()), 'Check scenes for ' + id);
  const row = ['`' + id + '`', title, names.length, '$' + usd].join(' | ');
  assert(draft.includes(row) && instructions.includes(row), 'Update the price tables for ' + id);
  sceneCounts.push(names.length);
  prices.push(csvRow([id, title, usd, description, names.join(' | ')]));
  return [
    title,
    id,
    description,
    'Base price for manual entry (USD): ' + usd,
    'Included scenes (' + names.length + '): ' + names.join(', '),
  ].join('\n');
});
assert.deepEqual(
  sceneCounts.sort((a, b) => a - b),
  [2, 2, 2, 8, 8, 8],
  'Review listing scene counts',
);
entries.set('products/one-time-products.txt', products.join('\n\n'));
entries.set('products/price-sheet.csv', prices.join('\r\n') + '\r\n');

function png(name: string, width: number, height: number, alpha = false) {
  const data = readFileSync(join('docs/store', name));
  assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', name);
  assert.equal(data.toString('ascii', 12, 16), 'IHDR');
  assert.equal(data.readUInt32BE(16), width, name);
  assert.equal(data.readUInt32BE(20), height, name);
  assert.equal(data[24], 8, 'Expected 8-bit channels in ' + name);
  assert.equal(data[25], alpha ? 6 : 2, 'Check RGB / alpha in ' + name);
  assert(data.length <= (alpha ? 1 : 8) * 1024 * 1024, 'Check file size of ' + name);
  return data;
}
entries.set('en-US/images/icon.png', png('icon.png', 512, 512, true));
entries.set('en-US/images/featureGraphic.png', png('feature.png', 1024, 500));
const names = readdirSync('docs/store/screens')
  .filter((s) => s.endsWith('.png'))
  .sort();
assert(names.length >= 2 && names.length <= 8, 'Expected two to eight phone screens');
const digests = new Set<string>();
for (const name of names) {
  const image = png('screens/' + name, 1080, 1920);
  digests.add(createHash('sha256').update(image).digest('hex'));
  entries.set('en-US/images/phoneScreenshots/' + name, image);
}
assert.equal(digests.size, names.length, 'Check for duplicate screenshots');

mkdirSync('.expo', { recursive: true });
const output = mkdtempSync('.expo/listing-');
for (const [name, content] of entries) {
  mkdirSync(join(output, name, '..'), { recursive: true });
  writeFileSync(join(output, name), content);
}
console.log(
  names.length,
  'screens checked with icon, feature graphic, listing and paid packs. Price sheet for manual entry only.',
);
console.log(output);
