// Browser layout and interaction regression checks. All device APIs are stubbed
// by the .web.ts adapters. Native billing, alerts and file pickers need a device.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.env.FLOW_QA_ORIGIN ?? 'http://localhost:8081';
const dir = resolve(process.env.FLOW_QA_OUT ?? '.expo/qa');
const width = Number(process.env.FLOW_QA_WIDTH || 390);
const height = Number(process.env.FLOW_QA_HEIGHT || 844);
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] });
const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
// Pin a single non-lazy development graph across reloads. Fast Refresh can
// otherwise reset a partially edited form during a multi-screen walkthrough.
let snapshot;
await p.routeWebSocket(/\/hot(?:\?|$)/, () => {});
await p.route('**/index.bundle?*', async (route) => {
  const source = new URL(route.request().url());
  source.searchParams.set('lazy', 'false');
  snapshot ??= route.fetch({ url: source.toString(), timeout: 150000 });
  await route.fulfill({ response: await snapshot });
});
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
p.on('dialog', (dialog) => dialog.accept());
p.setDefaultTimeout(10000);
// Expo Router 58 keeps inactive tabs mounted with the HTML inert attribute.
const active = p.locator(':not([inert], [inert] *)');
const role = (type, name) =>
  p
    .getByRole(type, { name, exact: typeof name === 'string' })
    .and(active)
    .first();
const click = (name, type = 'button') => role(type, name).click();
const tab = (name) => click(name, 'tab');
const check = (name) => click(name, 'checkbox');
const wait = (name) =>
  p.getByText(name, { exact: true }).and(active).filter({ visible: true }).first().waitFor();
const fill = (name, text) => role('textbox', name).fill(text);
const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('flow-qa')));
const back = () => click('Back');
const goto = (path) => p.goto(url + path, { timeout: 160000 });
const clockActions = {
  focus: 'Start focus',
  'blue-hour': 'Start focus',
  running: 'Pause',
  sunrise: 'Pause',
  paused: 'Resume',
  complete: 'Start break',
  break: 'Pause',
};

async function focusControl(label) {
  const [control, nav] = await Promise.all([
    role('button', label).boundingBox(),
    role('tab', 'Focus').boundingBox(),
  ]);
  assert(
    control &&
      nav &&
      control.height >= 48 &&
      control.y >= 0 &&
      control.y + control.height <= nav.y + 0.5,
    label + ' must be fully visible above the tab bar',
  );
  return control;
}

// Inspect the computed accessibility names, including icon-only buttons.
// Browser geometry catches regressions in shared styles. It cannot measure
// Android hitSlop or verify the order of announcements in TalkBack.
const devtools = await p.context().newCDPSession(p);
const controls = new Set([
  'button',
  'tab',
  'switch',
  'checkbox',
  'radio',
  'link',
  'textbox',
  'spinbutton',
]);
async function checkControls(screen) {
  const { nodes } = await devtools.send('Accessibility.getFullAXTree');
  const unnamed = nodes
    .filter((n) => !n.ignored && controls.has(n.role?.value) && !n.name?.value?.trim())
    .map((n) => n.role.value);
  assert.deepEqual(unnamed, [], screen + ' has unlabeled controls');

  const small = await p.evaluate(() => {
    const interactive = document.querySelectorAll(
      '[role="button"],[role="tab"],[role="switch"],[role="checkbox"],[role="radio"],a[href],input:not([type="hidden"]),textarea',
    );
    return Array.from(interactive).flatMap((el) => {
      if (el.closest('[aria-hidden="true"],[inert],[aria-disabled="true"]')) return [];
      const { left, top, width, height } = el.getBoundingClientRect();
      if (!width || !height || (width >= 43.9 && height >= 43.9)) return [];
      // Exclude offscreen items and controls behind a sheet.
      if (!el.contains(document.elementFromPoint(left + width / 2, top + height / 2))) return [];
      return [{ label: el.getAttribute('aria-label') || el.innerText, width, height }];
    });
  });
  assert.deepEqual(small, [], screen + ' contains a target smaller than 44 × 44');
}

let shots = 0;
async function shot(name) {
  await p.waitForTimeout(460);
  await p.evaluate(() => document.fonts.ready);
  const overflow = await p.evaluate(() => {
    const nodes = document.querySelectorAll(
      '[role="button"],[role="checkbox"],input,textarea,[role="heading"],[role="timer"]',
    );
    return Array.from(nodes).flatMap((el) => {
      if (el.closest('[aria-hidden=true], [inert]')) return [];
      const box = el.getBoundingClientRect();
      if (!box.width || box.y < 0 || box.y > innerHeight) return [];
      return box.right > innerWidth + 2 || box.left < -2
        ? [el.getAttribute('aria-label') || el.innerText]
        : [];
    });
  });
  await checkControls(name);
  if (clockActions[name]) await focusControl(clockActions[name]);
  // Seven dates at 48 dp need 336 dp before card borders or gutters.
  // Preserve one readable week at 44 dp on the smallest supported phone.
  const selector = {
    today: '[aria-label^="View "]',
    habits: '[aria-label^="Read a book, "]',
    week: '[aria-label*=" scheduled"]',
    calendar: '[aria-label*=" scheduled"]',
  }[name];
  if (selector) {
    const cells = await p
      .locator('[role="button"]' + selector)
      .and(active)
      .evaluateAll((nodes) =>
        nodes
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width)
          .map((r) => [r.width, r.height]),
      );
    assert(cells.length >= 7, name + ' missing date controls');
    for (const [w, h] of cells) {
      assert(w >= (width >= 348 ? 47.9 : 43.9) && h >= 48, name + ' date target ' + w + ' × ' + h);
    }
  }
  await p.screenshot({ path: dir + '/' + name + '.png' });
  console.log(name, p.url().slice(url.length));
  shots++;
  assert.deepEqual(overflow, [], name + ' controls outside viewport ' + JSON.stringify(overflow));
}
try {
  await goto('/');
  await wait('Start a habit');
  // Keep the eye and arm layers independent so the mascot can move without
  // sending layout events for each individual shape in the scene on Android.
  const art = await p.evaluate(async () => {
    const layers = Array.from(document.images);
    await Promise.all(layers.map((layer) => layer.decode()));
    return {
      files: layers.map((layer) => layer.src.match(/[^/]+\.png/)?.[0]).sort(),
      shapes: document.querySelectorAll('svg :is(path,rect,circle,ellipse,polyline,polygon,line)')
        .length,
    };
  });
  assert.deepEqual(art.files, ['arm.png', 'eyes.png', 'hello.png', 'meadow.png']);
  assert(art.shapes <= 12, 'Unexpected vector work on the welcome screen');
  await shot('welcome');
  await click('Start a habit');
  await wait('Pick one habit');
  await shot('choose');
  await click(/^Read a book/);
  await wait('Create habit');
  await shot('habit');
  await click('Create habit');
  await wait('0 of 1 done');
  await shot('first-habit');
  await check('Complete Read a book');
  await wait('1 of 1 done');
  await shot('celebrate');
  await click('Undo');
  await wait('0 of 1 done');
  await check('Complete Read a book');
  await click('Add habit');
  await fill('Habit name', 'Drink water');
  await click('Count');
  await fill('Daily target', '6');
  await fill('Unit', 'glasses');
  await click('water icon');
  await click('blue');
  await shot('counter');
  // The browser adapter denies alerts. Keep the entry and disclose what changed.
  await click('Reminder', 'switch');
  await click('Create habit');
  await wait('Habit saved without a reminder');
  assert.equal((await state()).habits[1].reminder, undefined);
  await click('OK');
  await click('Increase Drink water');
  await click('Increase Drink water');
  await click('Decrease Drink water');
  await wait('1 / 6 glasses');
  await click('Set total for Drink water');
  await fill('Total', '20');
  assert.equal(await role('button', 'Save total').isDisabled(), true);
  await fill('Total', '4');
  await shot('counter-total');
  await click('Save total');
  await wait('4 / 6 glasses');
  await click('Undo');
  await wait('1 / 6 glasses');
  await click('Set total for Drink water');
  await fill('Total', '3');
  await click('Cancel');
  assert.deepEqual(Object.values((await state()).habits[1].log), [1]);
  await click('Add habit');
  await fill('Habit name', 'Meditate');
  await click('Timer');
  await fill('Minutes per day', '5');
  await click('Thursday');
  await click('Weekly goal');
  await click('4 days');
  await click('Specific days');
  assert.equal(await role('button', 'Thursday').getAttribute('aria-pressed'), 'false');
  assert.equal(await role('button', 'Tuesday').getAttribute('aria-pressed'), 'true');
  await click('Weekly goal');
  assert.equal(await role('button', '4 days').getAttribute('aria-pressed'), 'true');
  await click('3 days');
  await shot('weekly-goal');
  await click('Create habit');
  await wait('0/3 this week');
  await shot('home');
  await click('Start Meditate');
  await wait('Pause');
  await role('progressbar', 'Focus progress').waitFor();
  await p
    .getByText(/^Finishes at /)
    .first()
    .waitFor();
  await shot('running');
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('flow-qa'));
    d.session.deadline = Date.now() + 60000;
    localStorage.setItem('flow-qa', JSON.stringify(d));
  });
  await p.reload();
  await wait('Pause');
  await shot('sunrise');
  assert.ok(
    Number(await role('progressbar', 'Focus progress').getAttribute('aria-valuenow')) >= 80,
  );
  await click('Pause');
  await wait('Resume');
  await shot('paused');
  const before = await state();
  assert.equal(before.session.deadline, null);
  await p.reload();
  await wait('Resume');
  assert.deepEqual((await state()).session, before.session);
  await click('Resume');
  await wait('Pause');
  // Simulate returning after Android killed the process and the deadline passed.
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('flow-qa'));
    d.session.deadline = Date.now() - 100;
    // Start these habits two days earlier so a past entry can be corrected.
    const start = new Date(d.habits[0].rules[0].from + 'T12:00:00Z');
    start.setUTCDate(start.getUTCDate() - 2);
    d.habits[0].rules[0].from = d.habits[1].rules[0].from = start.toISOString().slice(0, 10);
    localStorage.setItem('flow-qa', JSON.stringify(d));
  });
  await p.reload();
  await wait('Start focus');
  let data = await state();
  assert.equal(Object.values(data.focus)[0], 300);
  assert.equal(Object.values(data.habits[2].log)[0], 5);
  assert.equal(data.session, null);
  await shot('focus');
  if (width === 320) {
    // In a short window the details scroll independently of the controls.
    await p.setViewportSize({ width, height: 480 });
    await p.waitForTimeout(340);
    const beforeScroll = await focusControl('Start focus');
    const header = role('button', 'Focus settings');
    const initialHeader = await header.boundingBox();
    assert(initialHeader && initialHeader.y >= 0);
    const amount = await role('timer').evaluate((el) => {
      for (let parent = el.parentElement; parent; parent = parent.parentElement) {
        if (
          parent.scrollHeight > parent.clientHeight + 10 &&
          ['scroll', 'auto'].includes(getComputedStyle(parent).overflowY)
        ) {
          parent.scrollTop = parent.scrollHeight;
          return parent.scrollTop;
        }
      }
      return 0;
    });
    assert(amount > 0, 'Short windows must allow the session details to scroll');
    await p.waitForTimeout(240);
    assert.deepEqual(await focusControl('Start focus'), beforeScroll);
    assert.deepEqual(
      await header.boundingBox(),
      initialHeader,
      'Keep the header below the status bar',
    );
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(340);
  }
  await click('Focus week');
  await wait('Focus days · 1');
  await shot('focus-week');
  await back();
  await wait('Start focus');
  await click('Timer backgrounds');
  await wait('Essentials');
  await shot('background');
  assert.equal(await role('button', 'Restore purchases').count(), 0);
  for (const scene of [
    'Aurora',
    'Sky garden',
    'First light',
    'Bloom',
    'Neon rain',
    'Beacon',
    'Dunes',
  ]) {
    await click('Preview ' + scene);
    await p.getByRole('dialog').getByRole('timer').waitFor();
    await shot(scene.toLowerCase().replaceAll(' ', '-'));
    assert.equal(await role('button', 'Use background').count(), 0);
    await click('Close preview');
    await role('button', 'Close preview').waitFor({ state: 'hidden' });
  }
  for (const [pack, title, artist] of [
    ['Floating World', 'Moon terrace', 'Utagawa Hiroshige'],
    ['Painted Light', 'River mist', 'Louis Hayet'],
    ['Wings & Petals', 'White egret', 'Yang Ki-hun'],
  ]) {
    const toggle = 'Show all 8 scenes in ' + pack;
    const target = 'Preview ' + title;
    assert.equal(await role('button', target).count(), 0);
    await click(toggle);
    await click(target);
    await wait('Art by ' + artist);
    const dialog = p.getByRole('dialog');
    await dialog.getByRole('timer').waitFor();
    assert.equal(await role('button', 'Use background').count(), 0);
    await click('View artwork');
    await dialog.getByRole('timer').waitFor({ state: 'hidden' });
    await click('Show timer');
    await dialog.getByRole('timer').waitFor();
    await click('Close preview');
    await dialog.waitFor({ state: 'hidden' });
    await click('Show fewer scenes in ' + pack);
    assert.equal(await role('button', target).count(), 0);
  }
  await click('Preview Blue hour');
  await click('Use background');
  await wait('Start focus');
  assert.equal((await state()).prefs.scene, 'evening');
  await shot('blue-hour');
  await click('Choose a routine');
  await wait('Routines');
  await shot('routines');
  await click('New routine');
  await fill('Name', 'Quick reset');
  await fill('Focus minutes', '2');
  await fill('Break minutes', '1');
  await shot('routine');
  await click('Save & select');
  await click(/^Quick reset/);
  await wait('02:00');
  await click('Start focus');
  await wait('Pause');
  await click('End session');
  await wait('Start focus');
  assert.equal((await state()).session, null);
  // Simulate the last few seconds of a visible focus interval. Only a
  // successfully stored completion earns a sun. A break earns no minutes.
  await click('Start focus');
  await wait('Pause');
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('flow-qa'));
    d.session.deadline = Date.now() + 6700;
    localStorage.setItem('flow-qa', JSON.stringify(d));
  });
  await p.reload();
  await wait('Pause');
  await wait('2 min saved · 7 min today');
  await wait('Start break');
  assert.equal((await state()).session.phase, 'break');
  assert.equal(Object.values((await state()).focus)[0], 420);
  await shot('complete');
  // Completion feedback must leave both immediate actions reachable.
  await role('button', 'Skip break').click({ trial: true, timeout: 1800 });
  await click('Start break');
  await wait('Pause');
  await role('progressbar', 'Break progress').waitFor();
  await shot('break');
  await click('Pause');
  await wait('Resume break');
  await wait('Break paused');
  await click('Resume break');
  await wait('Pause');
  await click('Skip break');
  await wait('Start focus');
  await p.reload();
  await wait('7 min today');
  assert.equal((await state()).session, null);
  assert.deepEqual(Object.values((await state()).focus), [420]);
  await tab('Habits');
  await wait('3 active');
  await shot('habits');
  await click('Edit Drink water');
  await wait('Edit habit');
  await shot('edit-habit');
  assert.equal(await role('textbox', 'Unit').isEditable(), false);
  assert.equal(await role('textbox', 'Daily target').isEditable(), true);
  await click('Archive habit');
  await wait('2 active');
  await shot('archived');
  await click('Restore');
  await wait('3 active');
  await click('Calendar');
  await wait('Progress');
  await shot('calendar');
  // Future and adjacent-month dates are still tappable. Check the actual
  // colors of the number and its cell, including the ancestor opacity.
  const ratios = await p
    .locator('[aria-label*=" scheduled"]')
    .and(active)
    .evaluateAll((cells) => {
      function luminance(color) {
        const [r, g, b] = color.match(/\d+/g).map((n) => {
          const c = Number(n) / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
      return cells
        .filter((cell) => cell.getBoundingClientRect().width > 0)
        .map((cell) => {
          const numeral = [...cell.querySelectorAll('*')].find(
            (el) => !el.childElementCount && /^\d+$/.test(el.textContent),
          );
          if (!numeral) throw Error('Missing date numeral');
          let el = numeral;
          while (el && el !== cell.parentElement) {
            if (Number(getComputedStyle(el).opacity) < 1) return 0;
            el = el.parentElement;
          }
          const a = luminance(getComputedStyle(numeral).color);
          const b = luminance(getComputedStyle(numeral.parentElement).backgroundColor);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        });
    });
  assert.ok(
    ratios.length >= 28 && Math.min(...ratios) >= 4.5,
    'Date contrast ' + Math.min(...ratios),
  );
  await click('Week');
  await shot('week');
  await click('Day');
  await shot('day');
  await click('Previous Day');
  await wait('Tap to correct a past check-in. A manual timer check-in won’t add focus minutes.');
  await check('Complete Read a book');
  await click('Increase Drink water');
  await click('Set total for Drink water');
  await fill('Total', '3');
  await click('Save total');
  await wait('3 / 6 glasses');
  await shot('past-day');
  await click('Undo');
  await wait('1 / 6 glasses');
  const previousDay = await state();
  assert.equal(Object.keys(previousDay.habits[0].log).length, 2);
  assert.equal(Object.keys(previousDay.habits[1].log).length, 2);
  await check('Undo Read a book');
  await click('Week');
  await role('button', /0 of 2 scheduled, some progress/).waitFor();
  await click('Day');
  await click('Decrease Drink water');
  assert.deepEqual((await state()).habits[0].log, data.habits[0].log);
  await click('Next Day');
  await wait('1 / 6 glasses');
  await click('Next Day');
  await p.getByText('Planned', { exact: true }).first().waitFor();
  assert.equal(await role('button', 'Increase Drink water').count(), 0);
  await back();
  await tab('Tasks');
  await wait('Add your first task');
  await shot('tasks-empty');
  await click('Add your first task');
  await fill('Task', 'Pick up coffee');
  await shot('task');
  await click('Reminder', 'switch');
  await click('Repeat daily', 'switch');
  await shot('repeat-task');
  await click('Add task');
  await wait('Task saved without a reminder');
  const unalerted = (await state()).lists[0].items[0];
  assert.equal(unalerted.reminder, undefined);
  assert.equal(unalerted.daily, undefined);
  await click('OK');
  await click('Pin Inbox');
  await check('Complete Pick up coffee');
  await role('button', 'Clear 1 completed task from Inbox').waitFor();
  await click('Undo');
  await role('checkbox', 'Complete Pick up coffee').waitFor();
  await click('New list');
  await fill('Title', 'Weekend');
  await shot('list');
  await click('Create list');
  await click('New note');
  await fill('Title', 'A small win');
  await fill('Note', 'I made time to read this morning.');
  await shot('note');
  await click('Create note');
  await wait('A small win');
  await shot('tasks');
  await tab('Today');
  await wait('Pinned tasks');
  await shot('today');
  await check('Complete Pick up coffee');
  await wait('No tasks due today.');
  assert.ok((await state()).lists[0].items[0].done);
  await click('Settings');
  await wait('Appearance');
  await shot('settings');
  assert.equal(await role('button', 'Restore purchases').count(), 0);
  await click('Compact spacing', 'switch');
  await click('Animations', 'switch');
  await click('Keep screen on', 'switch');
  await click('Iris');
  data = await state();
  assert.ok(data.prefs.compact && !data.prefs.motion && data.prefs.keepAwake);
  assert.equal(data.prefs.accent, 'Iris');
  await role('button', 'Save backup').scrollIntoViewIfNeeded();
  await shot('backup');
  for (const [name, route] of [
    ['Help', 'help'],
    ['Contact', 'contact'],
    ['Privacy policy', 'privacy'],
    ['Open source', 'credits'],
    ['Terms of use', 'terms'],
  ]) {
    await click(name);
    await role('heading', name).waitFor();
    await shot(route);
    await back();
    await wait('Appearance');
  }
  await click('Clear local data');
  await wait('Start a habit');
  assert.equal((await state()).habits.length, 0);
  await click('Explore first');
  await wait('Try a habit');
  await shot('explore');
  // A former counter retains its quantities without earning a second check-in.
  const converted = {
    ...data.habits[0],
    log: {},
    legacyCounts: {
      unit: 'pages',
      log: { '2025-02-07': 4, '2025-02-08': 7 },
    },
  };
  await p.evaluate((h) => {
    const d = JSON.parse(localStorage.getItem('flow-qa'));
    d.habits = [h];
    localStorage.setItem('flow-qa', JSON.stringify(d));
  }, converted);
  await goto('/habit?id=' + converted.id);
  await wait('Earlier counts');
  await wait('7 pages');
  await click('Older entry');
  await wait('4 pages');
  await click('Newer entry');
  await wait('7 pages');
  await goto('/calendar?day=2025-02-07');
  await wait('Earlier counts');
  await wait('4 pages');
  assert.deepEqual((await state()).habits[0].log, {});
  assert.deepEqual(errors, []);
  console.log('PASS', width + '×' + height, shots, 'screens');
} catch (e) {
  console.error(
    'At',
    p.url(),
    (await p.locator('body').ariaSnapshot()).slice(-1500),
    errors.map((x) => x.slice(0, 240)),
  );
  await p.screenshot({ path: dir + '/failure.png' });
  throw e;
} finally {
  await browser.close();
}
