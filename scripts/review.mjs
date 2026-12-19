import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const dest = resolve(process.argv[2] ?? '.expo/review');
mkdirSync(dest, { recursive: true });
const offline = join(dest, 'Flow-Review.html');
const bytes = (path) => readFileSync(path, 'base64');
const paths = (folder) =>
  existsSync('docs/' + folder)
    ? readdirSync('docs/' + folder)
        .filter((f) => f.endsWith('.png'))
        .sort()
        .map((f) => folder + '/' + f)
    : [];
const screens = [
  ...paths('screens/before'),
  ...paths('screens/after'),
  ...paths('store/screens'),
  ...paths('screens/android'),
];
const images = Object.fromEntries(
  [...screens, 'store/feature.png', 'store/icon.png'].map((file) => [
    file,
    'data:image/png;base64,' + bytes('docs/' + file),
  ]),
);
const type = [
  ['600', 'SemiBold'],
  ['900', 'Black'],
]
  .map(([weight, name]) => {
    const font = weight + name;
    const data = bytes(
      'node_modules/@expo-google-fonts/nunito/' + font + '/Nunito_' + font + '.ttf',
    );
    return (
      '@font-face{font-family:Nunito;font-weight:' +
      weight +
      ';src:url(data:font/ttf;base64,' +
      data +
      ')}'
    );
  })
  .join('');
function datedExample(day) {
  return execFileSync(process.execPath, ['--import', 'tsx', 'scripts/sample.ts', day, '--stdout'], {
    encoding: 'utf8',
  });
}
const sample = datedExample('2026-01-15');
const source = readFileSync('docs/review.html', 'utf8');
const output = source
  .replace('<style>', '<style>' + type)
  .replace(
    '<script>',
    () =>
      '<script>window.flowSample=' +
      sample.replaceAll('<', '\\u003c') +
      ';window.flowFiles=' +
      JSON.stringify(images) +
      ';',
  );
writeFileSync(offline, output);
const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('Unexpected network request');
  });
  await page.goto(pathToFileURL(offline).href, { waitUntil: 'load', timeout: 120000 });
  const settle = () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.images)
          .filter((i) => i.src)
          .map((image) => image.decode()),
      );
    });
  await settle();
  const gallery = await page.evaluate(() => captures.map(({ url }) => url));
  assert.deepEqual(
    gallery.sort(),
    screens.sort(),
    'Update the gallery to match the captured files.',
  );
  await page.emulateMedia({ media: 'print' });
  const issues = await page.evaluate(() =>
    Array.from(document.querySelectorAll('section'))
      .filter((s) => {
        const { top, bottom } = s.getBoundingClientRect();
        return Array.from(s.children).some((child) => {
          const bounds = child.getBoundingClientRect();
          return (
            bounds.top < top + 22 ||
            bounds.bottom > bottom - 52 ||
            bounds.left < 0 ||
            bounds.right > 1280
          );
        });
      })
      .map((s) => s.id),
  );
  assert.deepEqual(issues, [], 'Check print margins for ' + issues.join(', '));
  const pdf = await page.pdf({
    path: join(dest, 'Flow-Review.pdf'),
    preferCSSPageSize: true,
    printBackground: true,
    outline: true,
    tagged: true,
  });
  const count = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
  assert.equal(count, await page.locator('section').count());
  if (process.env.FLOW_REPORT_PROOF) {
    await page.locator('#intro').screenshot({ path: join(dest, 'cover-proof.png') });
    await page.locator('#reward').screenshot({ path: join(dest, 'reward-proof.png') });
  }
  await page.emulateMedia({ media: 'screen' });
  await page.locator('#galleryButton').click();
  await settle();
  const shots = await page.locator('#grid img').count();
  assert.equal(shots, screens.length);
  await page.locator('#groups').getByRole('button', { name: 'Focus', exact: true }).click();
  await page.locator('#grid button').first().click();
  await page.keyboard.press('ArrowRight');
  await page.getByText('Focus · Running', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#reviewButton').click();
  await page.setViewportSize({ width: 360, height: 760 });
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 360);
  await page.locator('#trialButton').click();
  for (const width of [320, 360, 412, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    if (process.env.FLOW_REPORT_PROOF && (width === 320 || width === 1280)) {
      await page.screenshot({ path: join(dest, 'trial-' + width + '.png'), fullPage: true });
    }
  }
  const fileFromButton = async (selector) => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator(selector).click(),
    ]);
    return [download.suggestedFilename(), readFileSync(await download.path(), 'utf8')];
  };
  // Check a leap day and ordinary day on either side of a calendar boundary.
  for (const instant of ['2028-03-01T12:00:00', '2027-01-02T12:00:00']) {
    await page.clock.setFixedTime(new Date(instant));
    const [filename, sample] = await fileFromButton('#sample');
    const day = filename.slice(12, -5);
    assert.match(day, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(sample, datedExample(day), 'Downloaded sample must match the app fixture');
  }
  const first = page.getByLabel('First check-in result');
  const seconds = page.getByLabel('First check-in seconds');
  assert(await page.locator('#exportTrial').isDisabled());
  await first.selectOption('1');
  assert(await page.locator('#timingHint').isVisible());
  await page.getByRole('button', { name: 'Start clock' }).click();
  assert(await page.locator('#participant').isDisabled());
  await page.getByRole('button', { name: 'Stop clock' }).click();
  assert(Number(await seconds.inputValue()) > 0);
  await seconds.fill('30');
  assert.equal(await page.locator('#tally0').innerText(), '1 of 1 met the goal');
  await page.locator('#participant').selectOption({ value: '1' });
  assert.equal(await seconds.inputValue(), '');
  await first.selectOption('1');
  await seconds.fill('30.1');
  await page.getByLabel('Flexible schedule result').selectOption('2');
  assert.equal(await page.locator('#tally0').innerText(), '1 of 2 met the goal');
  assert.equal(await page.locator('#countResults').innerText(), '3 of 25 attempts recorded');
  const [, csv] = await fileFromButton('#exportTrial');
  assert.equal(csv.trim().split('\r\n').length, 26);
  assert(csv.includes('1,First check-in,On their own,30,yes'));
  assert(csv.includes('2,First check-in,On their own,30.1,no'));
  assert(csv.includes('2,Flexible schedule,Needed help,,no'));
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.locator('#clearTrial').click();
  assert.equal(await seconds.inputValue(), '30.1');
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#clearTrial').click();
  assert.equal(await page.locator('#countResults').innerText(), '0 of 25 attempts recorded');
  assert(await page.locator('#exportTrial').isDisabled());
  console.log('Verified the usability worksheet, sample backups, clock, CSV and reset.');
  assert.deepEqual(errors, []);
  console.log('Offline gallery and print checks passed.', shots, 'screens and', count, 'pages.');
} finally {
  await browser.close();
}
