// Run against the local QA server. Counts mounted rows, not retail frame rates.
import { strict as assert } from 'node:assert';
import { chromium } from 'playwright';
import { initialData, type Habit } from '../src/domain/model';
import { dateKey, everyday, shift } from '../src/domain/dates';

async function check() {
  const origin = process.env.FLOW_QA_ORIGIN ?? 'http://localhost:8081';
  const today = dateKey();
  const before = initialData();
  before.prefs.onboarded = true;
  before.prefs.motion = false;
  const log = Object.fromEntries(Array.from({ length: 180 }, (_, i) => [shift(today, -i - 1), 1]));
  before.habits = Array.from({ length: 100 }, (_, i): Habit => ({
    title: 'Book ' + i,
    id: 'book-' + i,
    kind: 'check',
    tone: 'blue',
    icon: 'book',
    unit: 'times',
    rules: [{ days: everyday, target: 1, from: shift(today, -181) }],
    log,
  }));
  before.lists = [
    {
      title: 'Trips',
      id: 'trips',
      type: 'list',
      pinned: false,
      text: '',
      items: Array.from({ length: 400 }, (_, i) => ({
        id: 'task-' + i,
        title: 'Task ' + i,
        done: false,
      })),
    },
  ];
  const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] });
  const errors: string[] = [];
  let high = 0;
  try {
    for (const [path, start, last, prefix] of [
      ['home', 'Complete Book 0', 'Complete Book 99', 'Complete Book '],
      ['habits', 'Edit Book 0', 'Edit Book 99', 'Edit Book '],
      ['calendar?view=week', 'Complete Book 0', 'Complete Book 99', 'Complete Book '],
      ['tasks', 'Complete Task 0', 'Complete Task 399', 'Complete Task '],
    ]) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      });
      page.setDefaultTimeout(60000);
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.addInitScript((d) => localStorage.setItem('flow-qa', d), JSON.stringify(before));
      await page.goto(origin + '/' + path, { timeout: 150000 });
      const first = page.locator(':not([inert],[inert] *)[aria-label="' + start + '"]');
      const final = page.locator(':not([inert],[inert] *)[aria-label="' + last + '"]');
      const rows = page.locator(':not([inert],[inert] *)[aria-label^="' + prefix + '"]');
      await first.waitFor();
      await page.waitForTimeout(800);
      const mounted = await rows.count();
      high = Math.max(high, mounted);
      assert(mounted >= 1);
      const nodes = await page.locator('body *').count();
      console.log(path, 'mounted', mounted, 'DOM nodes', nodes);
      if (start.startsWith('Complete ')) {
        await first.click();
        await page.waitForFunction((isTask) => {
          const d = JSON.parse(localStorage.getItem('flow-qa')!);
          return isTask
            ? d.lists[0].items[0].done === true
            : Object.keys(d.habits[0].log).length === 181;
        }, path === 'tasks');
        await page.getByRole('button', { name: 'Undo', exact: true }).click();
        await first.waitFor();
      }
      // Check the entire collection is reachable with variable-height rows.
      for (let pass = 0; pass < 28; pass++) {
        const atEnd = await page.evaluate((selector) => {
          const row = document.querySelector(
            ':not([inert],[inert] *)[aria-label^="' + selector + '"]',
          );
          let el = row?.parentElement;
          while (
            el &&
            (!/auto|scroll/.test(getComputedStyle(el).overflowY) ||
              el.scrollHeight <= el.clientHeight)
          )
            el = el.parentElement;
          if (!el) return false;
          el.scrollTop = el.scrollHeight;
          return true;
        }, prefix);
        if (!atEnd) throw Error('Missing scroll parent at ' + path);
        await page.waitForTimeout(270);
        if (await final.isVisible()) break;
      }
      await final.waitFor({ timeout: 9000 });
      await final.scrollIntoViewIfNeeded();
      const endCount = await rows.count();
      console.log(path, 'reached last row, mounted', endCount);
      high = Math.max(high, endCount);
      await page.close();
    }
    assert.deepEqual(errors, []);
    assert(high < 80, 'Too many rows remain mounted');
  } finally {
    await browser.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
