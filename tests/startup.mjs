// Exercise a development client that downloaded the JS but lost connectivity
// before all of its fonts and illustration layers arrived.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.env.FLOW_QA_ORIGIN ?? 'http://localhost:8081';
const dir = resolve(process.env.FLOW_QA_OUT ?? '.expo/qa/startup');
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] });
const sizes = [
  [320, 480],
  [320, 520],
  [320, 568],
  [360, 610],
  [390, 844],
];
const fail = [];
async function welcome(width, height, mode) {
  const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
  p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => fail.push(e.message));
  await p.routeWebSocket(/\/hot(?:\?|$)/, () => {});
  const stalled = new Set();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const delayed = mode === 'delayed';
  const broken = mode === 'broken';
  if (broken || delayed) {
    await p.route(/(Nunito_[^/]+\.ttf|\b(eyes|meadow)\.png)/i, async (route) => {
      const src = route.request().url();
      stalled.add(src);
      if (broken) return route.abort();
      await gate;
      return route.continue();
    });
  }
  try {
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const start = p.getByRole('button', { name: 'Start a habit' });
    const explore = p.getByRole('button', { name: 'Explore first' });
    const heading = p.getByRole('heading').first();
    await start.waitFor({ timeout: 60000 });
    const placeholder = p.locator('img[src^="data:image/png;base64,"]');
    if (broken || delayed) {
      await placeholder.waitFor({ state: 'attached' });
      await placeholder.evaluate((img) => img.decode());
      await p.waitForTimeout(150);
      assert(Array.from(stalled).some((s) => s.includes('eyes.png')));
      assert(Array.from(stalled).some((s) => s.includes('meadow.png')));
      assert(Array.from(stalled).some((s) => s.includes('.ttf')));
      assert(!(await heading.evaluate((el) => getComputedStyle(el).fontFamily)).includes('Nunito'));
      // React Native Web uses the img for accessibility and a sibling
      // with a CSS background for the visible pixels.
      const painted = p.locator('div[style*="data:image/png;base64,"]');
      assert((await painted.boundingBox())?.width > 50);
      const opacity = await painted.evaluate((el) => {
        let alpha = 1;
        for (; el; el = el.parentElement) alpha *= Number(getComputedStyle(el).opacity);
        return alpha;
      });
      assert.equal(opacity, 1, 'The inline mascot must be visible');
    } else {
      await p.evaluate(() => Promise.all(Array.from(document.images).map((el) => el.decode())));
    }
    for (const button of [start, explore]) {
      const box = await button.boundingBox();
      assert(
        box && box.y >= 0 && box.height >= 48 && box.y + box.height <= height + 0.5,
        mode + ' ' + width + '×' + height + ' ' + JSON.stringify(box),
      );
    }
    // A normal Playwright screenshot waits on the exact font downloads being held.
    const client = await p.context().newCDPSession(p);
    const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(
      dir + '/' + mode + '-' + width + 'x' + height + '.png',
      Buffer.from(data, 'base64'),
    );
    if (delayed) {
      release();
      await p.waitForFunction(() => !document.querySelector('img[src^="data:image/png;base64,"]'));
      await p.waitForFunction(() =>
        getComputedStyle(document.querySelector('[role=heading],h1')).fontFamily.includes('Nunito'),
      );
      await p.evaluate(() => Promise.all(Array.from(document.images).map((el) => el.decode())));
      assert.equal(await start.count(), 1);
    }
    if (broken) {
      await explore.click();
      await p.waitForURL('**/home');
    } else {
      await start.click();
      await p.getByText('Pick one habit', { exact: true }).waitFor();
    }
    console.log('PASS', mode, width + '×' + height, stalled.size, 'intercepted');
  } finally {
    release();
    await p.close();
  }
}
try {
  for (const mode of ['delayed', 'broken']) await welcome(320, 520, mode);
  for (const [w, h] of sizes) await welcome(w, h, 'short');
  assert.deepEqual(fail, []);
} finally {
  await browser.close();
}
