import test from 'node:test';
import { activeScene } from '../src/domain/catalog';
import assert from 'node:assert/strict';
import {
  monday,
  shift,
  dateKey,
  everyday,
  asDate,
  monthGrid,
  weekIndex,
  isDay,
  week,
  atTime,
} from '../src/domain/dates';
import { dataSchema, initialData, type Data, type Habit } from '../src/domain/model';
import { clearCompleted } from '../src/domain/clearCompleted';
import { fromAction, reminders } from '../src/domain/reminders';
import {
  record,
  points,
  progress,
  weekCount,
  changeRule,
  scheduled,
  streak,
  ruleOn,
  done,
  restoreHabit,
} from '../src/domain/habits';
import { reconcile, launch, left, pauseOrResume } from '../src/domain/timer';
import { migrate, exportData, importData, tooLarge, sizeLimit } from '../src/domain/migration';

const today = '2026-12-18';
const base: Habit = {
  id: 'h',
  title: 'Read',
  kind: 'check',
  icon: 'book',
  unit: 'pages',
  tone: 'mint',
  log: {},
  rules: [{ from: '2026-12-11', days: [0, 2, 4], target: 1 }],
};
function withHabit(h: Partial<Habit> = {}): Data {
  return { ...initialData(), habits: [{ ...base, ...h }] };
}
test('local calendar boundaries, DST, year changes and week starts', () => {
  const zone = process.env.TZ;
  try {
    for (const tz of ['America/Los_Angeles', 'Pacific/Kiritimati', 'Asia/Kathmandu']) {
      process.env.TZ = tz;
      assert.equal(shift('2026-03-08', 1), '2026-03-09');
      assert.equal(shift('2026-11-01', 1), '2026-11-02');
      assert.equal(monday('2027-01-03'), '2026-12-28');
      assert.equal(weekIndex('2026-12-20'), 6);
      assert.equal(dateKey(asDate(today)), today);
      assert.equal(monthGrid('2024-02-16').filter((k) => k.startsWith('2024-02')).length, 29);
    }
  } finally {
    if (zone) process.env.TZ = zone;
    else delete process.env.TZ;
  }
});
test('streaks count scheduled completions and keep an unfinished day open', () => {
  const h = { ...base, log: { '2026-12-14': 1, '2026-12-16': 1 } };
  assert.equal(streak(base, today), 0);
  assert.equal(streak(h, today), 2);
  assert.equal(streak(h, shift(today, 1)), 0);
  const logged = record(withHabit(h), 'h', today, 1, today);
  assert.equal(streak(logged.habits[0], shift(today, 2)), 3);
  assert.equal(progress([base], shift(today, 1)).total, 0);
  assert.equal(progress(logged.habits, today).complete, 1);
  assert.equal(scheduled(base, '2026-12-09'), false);
  assert.equal(scheduled({ ...base, archived: today }, today), false);
});
test('counter can be corrected, never exceeds goal and cannot award twice', () => {
  const d = withHabit({ kind: 'counter', rules: [{ ...base.rules[0], target: 3 }] });
  const a = record(d, 'h', today, 8, today);
  assert.equal(a.habits[0].log[today], 3);
  assert.equal(points(a), 10);
  assert.equal(points(record(a, 'h', today, 3, today)), 10);
  assert.equal(points(record(a, 'h', today, 1, today)), 0);
  assert.equal(record(a, 'h', '2026-12-21', 1, today), a);
  assert.equal(record(a, 'h', '2026-12-17', 1, today), a);
  assert.equal(points(record(a, 'h', '2026-12-14', 3, today)), 20);
});
test('edits preserve previous schedule and targets', () => {
  const rules = changeRule(base, { from: today, days: [5], target: 3 });
  const h = { ...base, rules };
  assert.equal(ruleOn(h, '2026-12-16').target, 1);
  assert.equal(scheduled(h, today), false);
  assert.equal(scheduled(h, '2026-12-19'), true);
  assert.equal(changeRule(h, { from: today, days: everyday, target: 2 }).length, 2);
});
test('flexible goals count distinct dates and do not create daily misses', () => {
  const h = {
    ...base,
    rules: [{ from: '2026-12-01', days: everyday, target: 1, weekly: 2 }],
    log: { '2026-12-12': 1, '2026-12-13': 1, '2026-12-15': 1 },
  };
  assert.equal(weekCount(h, today), 1);
  assert.equal(progress([h], today).total, 0);
  assert.equal(streak(h, today), 1);
  assert.equal(streak({ ...h, log: { ...h.log, [today]: 1 } }, today), 2);
});
test('migration only creates records from existing data and handles old week arrays', () => {
  assert.deepEqual(migrate({}), initialData());
  const d = migrate(
    {
      habits: [
        {
          id: 'h',
          title: 'Water',
          habitType: 'counter',
          counterTarget: 8,
          counters: { '2026-12-14': { 2: 4 } },
          checkedDays: [1],
          createdAt: '2026-12-01',
          reminder: { enabled: true, hour: 12, minute: 5, ampm: 'AM' },
        },
      ],
      widgets: [{ id: 'w', type: 'note', title: 'Thoughts', content: 'Hello' }],
      points: 100,
      focusStats: { [today]: 600 },
    },
    today,
  );
  assert.equal(d.habits[0].log['2026-12-16'], 4);
  assert.equal(done(d.habits[0], '2026-12-15'), true);
  assert.equal(d.habits[0].reminder, 5);
  assert.equal(d.lists[0].text, 'Hello');
  assert.equal(points(d), 100);
  assert.equal(d.prefs.onboarded, true);
  assert.equal(d.focus[today], 600);
});
const start = asDate(today).setHours(23, 58);
const routine = { id: 'r', name: 'Breathe', focus: 10, break: 2 };
const session = launch(routine, start, 'h');
const running = {
  ...withHabit({ kind: 'timer', rules: [{ from: today, days: everyday, target: 10 }] }),
  session,
};
test('paused time survives a process restart and credits the starting date exactly once', () => {
  const paused = pauseOrResume(running, start + 50000);
  const loaded = JSON.parse(JSON.stringify(paused));
  assert.equal(left(loaded.session, start + 1000000), 550000);
  const resumed = pauseOrResume(loaded, start + 1000000);
  const completed = reconcile(resumed, start + 1550000);
  assert.deepEqual(completed.focus, { [today]: 600 });
  assert.equal(done(completed.habits[0], today), true);
  assert.equal(completed.session?.phase, 'break');
  assert.equal(completed.session?.deadline, null);
  assert.equal(reconcile(completed, start + 2000000), completed);
});
test('elapsed automatic break does not create another session', () => {
  const d = { ...running, prefs: { ...running.prefs, autoBreak: true } };
  assert.equal(reconcile(d, start + 690000).session?.deadline, start + 720000);
  assert.equal(reconcile(d, start + 720000).session, null);
  assert.equal(reconcile(d, start + 720000).focus[today], 600);
});
test('portable backups exclude device data, reject duplicate IDs, invalid dates and newer versions', () => {
  const raw = exportData({ ...running, photos: [{ id: 'pic', uri: 'file:///private' }] });
  assert.equal(raw.includes('private'), false);
  assert.equal(importData(raw).session, null);
  assert.deepEqual(importData(raw).habits, running.habits);
  const { data } = JSON.parse(raw);
  assert.throws(() => importData(raw.replace('"version":2', '"version":3')));
  assert.throws(() => importData(raw.replace(today, '2026-02-30')));
  assert.throws(() =>
    importData(
      JSON.stringify({
        format: 'flow-data',
        version: 2,
        data: { ...data, habits: [...data.habits, ...data.habits] },
      }),
    ),
  );
  assert.throws(() =>
    importData(
      JSON.stringify({ format: 'flow-data', version: 2, data: { ...data, owned: ['pack'] } }),
    ),
  );
});

test('calendar grids keep all weekdays across leap centuries and date-line changes', () => {
  assert.ok(isDay('2000-02-29'));
  for (const day of [
    '1900-02-29',
    '2100-02-29',
    '2026-00-01',
    '2026-12-32',
    '2026-2-01',
    '2026-12-18T00:00:00Z',
  ]) {
    assert.equal(isDay(day), false);
  }
  assert.equal(monthGrid('2021-02-28').length, 28);
  const six = monthGrid('2026-08-31');
  assert.equal(six.length, 42);
  assert.equal(six[0], '2026-07-27');
  assert.equal(six[41], '2026-09-06');
  const zone = process.env.TZ;
  try {
    process.env.TZ = 'Pacific/Apia';
    assert.equal(shift('2011-12-31', -1), '2011-12-30');
    assert.equal(shift('2011-12-29', 1), '2011-12-30');
    assert.equal(weekIndex('2011-12-30'), 4);
    assert.equal(new Set(week('2011-12-31')).size, 7);
    const d = initialData();
    d.focus['2011-12-30'] = 60;
    assert.deepEqual(importData(exportData(d)), d);
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test('archive gaps preserve prior history, skip missed days and end on restore day', () => {
  const h = {
    ...base,
    archived: '2026-12-07',
    rules: [{ ...base.rules[0], from: '2026-12-04' }],
    log: { '2026-12-04': 1, '2026-12-14': 1, '2026-12-16': 1 },
  };
  assert.equal(restoreHabit(base, today), base);
  assert.equal(restoreHabit(h, h.archived).pauses, undefined);
  const restored = restoreHabit(h, '2026-12-14');
  assert.deepEqual(restored.pauses, [{ from: '2026-12-07', until: '2026-12-14' }]);
  assert.equal(streak(restored, today), 3);
  assert.equal(scheduled(restored, '2026-12-14'), true);
  assert.equal(progress([restored], '2026-12-11').total, 0);
  const d = withHabit(restored);
  assert.equal(record(d, 'h', '2026-12-11', 1, today), d);
  const corrected = record(d, 'h', '2026-12-04', 0, today);
  assert.equal(streak(corrected.habits[0], today), 2);
  assert.deepEqual(importData(exportData(d)).habits[0].pauses, restored.pauses);
  const merged = restoreHabit({ ...restored, archived: '2026-12-14' }, today);
  assert.deepEqual(merged.pauses, [{ from: '2026-12-07', until: today }]);
  assert.equal(h.archived, '2026-12-07');
  const later = { from: '2026-12-20', until: '2026-12-22' };
  const earlier = restoreHabit({ ...h, pauses: [later] }, '2026-12-14');
  assert.deepEqual(earlier.pauses, [...restored.pauses!, later]);
});

test('weekly streaks skip whole weeks in the archive and stop at missed active weeks', () => {
  const h: Habit = {
    ...base,
    rules: [{ from: '2026-11-23', days: everyday, target: 1, weekly: 2 }],
    log: { '2026-11-24': 1, '2026-11-25': 1, '2026-12-14': 1, '2026-12-15': 1 },
    pauses: [
      { from: '2026-11-30', until: '2026-12-09' },
      { from: '2026-12-09', until: '2026-12-14' },
    ],
  };
  assert.equal(streak(h, today), 2);
  assert.equal(streak({ ...h, pauses: [{ from: '2026-12-07', until: '2026-12-14' }] }, today), 1);
  assert.equal(weekCount(h, '2026-12-13'), 0);
  assert.equal(weekCount(h, today), 2);
  assert.equal(streak({ ...h, log: { ...h.log, '2026-12-15': 0 } }, today), 1);
});

test('functional increments use the latest count and corrections retain historical targets', () => {
  const d = withHabit({ kind: 'counter', rules: [{ ...base.rules[0], target: 4 }] });
  const add = (v: number) => v + 1;
  let current = d;
  for (let i = 0; i < 4; i++) current = record(current, 'h', today, add, today);
  assert.equal(record(current, 'h', today, add, today), current);
  assert.equal(points(current), 10);
  assert.deepEqual(d.habits[0].log, {});
  const reduced = record(current, 'h', today, (v) => v - 1, today);
  assert.equal(reduced.habits[0].log[today], 3);
  assert.equal(points(reduced), 0);
  assert.deepEqual(record(reduced, 'h', today, -100, today).habits[0].log, {});
  for (const n of [Infinity, -Infinity, NaN])
    assert.equal(
      record(d, 'h', today, () => n, today),
      d,
    );
  assert.equal(record(d, 'h', '2026-12-1', add, today), d);
  assert.equal(record(d, 'missing', today, add, today), d);
  const edited = withHabit({
    ...current.habits[0],
    rules: changeRule(current.habits[0], { ...base.rules[0], from: today, target: 2 }),
  });
  assert.equal(record(edited, 'h', today, add, today), edited);
  assert.equal(record(edited, 'h', today, (v) => v - 1, today).habits[0].log[today], 3);
  assert.equal(record(edited, 'h', '2026-12-16', 9, today).habits[0].log['2026-12-16'], 4);
  const future = changeRule(edited.habits[0], { ...base.rules[0], from: '2026-12-17', target: 6 });
  assert.deepEqual(
    future.map((r) => r.target),
    [4, 6, 2],
  );
});

test('old SQLite rows preserve IDs, pins, partial counts, routines, dates and preferences', () => {
  const zone = process.env.TZ;
  try {
    process.env.TZ = 'America/Los_Angeles';
    const d = migrate(
      {
        habits: [
          {
            id: 'h_default_2',
            title: 'Drink water',
            iconName: 'Droplets',
            habitType: 'counter',
            counterTarget: 8,
            counterUnit: 'glasses',
            repeatDays: [0, 2, 4, 6],
            checkedDays: { '2026-12-28': [0, '0', 6] },
            counters: { '2026-12-28': { 0: 4, 2: 3, 4: 0, 6: 8 } },
            createdAt: '2027-01-01',
          },
          {
            id: 123,
            title: 'Read',
            habitType: 'timer',
            timerHours: 1,
            timerMinutes: 5,
            linkedRoutineId: 123,
            checkedDays: { '2026-12-28': [5] },
            createdAt: '2026-12-28T02:12:00.000Z',
            reminder: { enabled: true, hour: 22, minute: 45 },
          },
          {
            id: 'h_default_1',
            title: 'Flower',
            iconName: 'Flower2',
            createdAt: '2026-12-28',
            counters: { '2026-12-28': { 3: 1 } },
            reminder: {
              enabled: true,
              hour: 9,
              minute: 30,
              ampm: 'PM',
              schedule: ['Mo', 'We', 'Su'],
            },
          },
          {
            id: 'stale',
            title: 'Timer',
            habitType: 'timer',
            linkedRoutineId: 'deleted',
            timerMinutes: 10,
          },
        ],
        widgets: [
          {
            id: 13,
            title: 'List',
            type: 'list',
            items: [{ id: 't1', title: 'Review', completed: true, date: '2026-12-28' }],
          },
          { id: 'w_default_2', title: 'Journal', type: 'note', content: 'First line\nSecond line' },
        ],
        homePreferences: { pinnedWidgetIds: ['13'] },
        focusTasks: [
          { id: 'focus-study', name: 'Study', focus: 25, break: 5 },
          { id: 123, name: 'Read', focus: '65', break: 0 },
          { name: '', focus: undefined },
        ],
        customBackgrounds: [{ id: 'custom_123', source: { uri: 'file:///private/photo.jpg' } }],
        selectedBackground: { id: 'custom_123' },
        focusPreferences: { soundEnabled: false, vibrationEnabled: false, autoStartBreaks: true },
        focusStats: { '2027-01-02': 3900 },
        points: 120,
      },
      '2027-01-03',
    );
    const [water, read, flower, stale] = d.habits;
    assert.equal(water.id, 'h_default_2');
    assert.equal(water.icon, 'water');
    assert.deepEqual(water.log, { '2026-12-28': 4, '2026-12-30': 3, '2027-01-03': 8 });
    assert.equal(ruleOn(water, '2026-12-28').target, 4);
    assert.equal(done(water, '2026-12-28'), true);
    assert.equal(ruleOn(water, '2026-12-29').target, 8);
    assert.equal(water.rules[0].from, '2026-12-28');
    assert.equal(read.id, '123');
    assert.equal(read.routineId, '123');
    assert.equal(read.rules[0].from, '2026-12-27');
    assert.equal(read.log['2027-01-02'], 65);
    assert.equal(read.reminder, 1365);
    assert.equal(flower.icon, 'flower');
    assert.equal(flower.rules[0].from, '2026-12-28');
    assert.deepEqual(flower.log, {});
    assert.deepEqual(flower.legacyCounts, { unit: 'times', log: { '2026-12-31': 1 } });
    assert.deepEqual(flower.rules[0].days, [0, 2, 6]);
    assert.equal(flower.reminder, 1290);
    assert.equal(stale.routineId, undefined);
    assert.equal(d.lists[0].pinned, true);
    assert.equal(d.lists[0].items[0].date, '2026-12-28');
    assert.equal(d.lists[0].items[0].done, true);
    assert.equal(d.lists[1].text, 'First line\nSecond line');
    assert.deepEqual(d.routines[2], { id: 'focus-task-2', name: 'Routine', focus: 25, break: 5 });
    assert.equal(d.prefs.scene, 'custom_123');
    assert.equal(d.prefs.sound, false);
    assert.equal(d.prefs.vibrate, false);
    assert.equal(d.prefs.autoBreak, true);
    assert.equal(points(d), 120);
    const backup = exportData(d);
    assert.ok(!backup.includes('custom_123') && !backup.includes('file://'));
    const restored = importData(backup);
    assert.deepEqual(restored.habits[2].legacyCounts, flower.legacyCounts);
    assert.equal(restored.prefs.scene, 'meadow');
    assert.deepEqual(restored.focus, { '2027-01-02': 3900 });
    assert.equal(d.prefs.scene, 'custom_123');
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test('converted Habby counts survive backups separately from check-ins, minutes and rewards', () => {
  const converted = {
    title: 'Water',
    createdAt: '2026-12-14',
    checkedDays: { '2026-12-14': [1, 2] },
    counters: { '2026-12-14': { 0: 4, Tu: 8, 2: 0 } },
  };
  const data = migrate(
    {
      habits: [
        { ...converted, id: 'c', habitType: 'check', counterUnit: ' glasses ' },
        {
          ...converted,
          id: 't',
          habitType: 'timer',
          timerMinutes: 15,
          createdAt: undefined,
          counterUnit: ' ',
        },
        { ...converted, id: 'w', habitType: 'counter', counterTarget: 8 },
        { id: 'empty', title: 'Read', counters: { '2026-12-14': { 0: 0 } } },
      ],
      focusStats: { '2026-12-15': 900 },
    },
    today,
  );
  const restored = importData(exportData(data));
  const [check, timer, counter, empty] = restored.habits;
  const amounts = { '2026-12-14': 4, '2026-12-15': 8 };
  assert.deepEqual(check.legacyCounts, { unit: 'glasses', log: amounts });
  assert.deepEqual(timer.legacyCounts, { unit: 'times', log: amounts });
  assert.equal(timer.unit, 'min');
  // An older quantity alone must not extend a custom habit's active history.
  assert.equal(timer.rules[0].from, '2026-12-15');
  assert.deepEqual(check.log, { '2026-12-15': 1, '2026-12-16': 1 });
  assert.deepEqual(timer.log, { '2026-12-15': 15, '2026-12-16': 15 });
  assert.deepEqual(counter.log, amounts);
  assert.equal('legacyCounts' in counter, false);
  assert.equal('legacyCounts' in empty, false);
  assert.equal(progress(restored.habits, '2026-12-14').complete, 0);
  assert.equal(streak(check, '2026-12-16'), 2);
  assert.deepEqual(restored.focus, { '2026-12-15': 900 });
  assert.equal(points(restored), 50);
  const edited = record(restored, 'c', '2026-12-15', 0, today);
  assert.deepEqual(edited.habits[0].legacyCounts?.log, amounts);
  assert.equal(points(edited), 40);
});

test('the three Habby starters share a start without stretching a past counter goal', () => {
  const createdAt = '2020-01-01';
  const data = migrate(
    {
      habits: [
        {
          id: 'h_default_2',
          title: 'Drink water',
          createdAt,
          habitType: 'counter',
          counterTarget: 8,
          checkedDays: { '2026-12-14': [2] },
          counters: { '2026-12-14': { 2: 5 } },
        },
        { id: 'h_default_3', title: 'Meditation', createdAt, habitType: 'timer' },
        { id: 'h_default_1', title: 'Renamed', createdAt, checkedDays: { '2026-12-14': [1] } },
      ],
    },
    today,
  );
  for (const { habits } of [data, importData(exportData(data))]) {
    assert.ok(habits.every((h) => h.rules[0].from === '2026-12-15'));
    assert.equal(progress(habits, '2026-12-14').total, 0);
    assert.equal(progress(habits, '2026-12-15').total, 3);
    assert.equal(progress(habits, '2026-12-15').complete, 1);
    assert.deepEqual(
      habits[0].rules.map((r) => [r.from, r.target]),
      [
        ['2026-12-15', 8],
        ['2026-12-16', 5],
        ['2026-12-17', 8],
      ],
    );
    assert.ok(done(habits[0], '2026-12-16'));
  }
});

test('starter dates use real activity or upgrade day and only replace exact placeholders', () => {
  const starter = { id: 'h_default_1', title: 'Read', createdAt: '2020-01-01' };
  const first = '2026-12-12';
  const timestamp = asDate(first).toISOString();
  const list = { title: 'Tasks', type: 'list' };
  const idle = migrate(
    {
      habits: [
        { ...starter, checkedDays: { '2026-12-07': [] }, counters: { '2026-12-07': { 0: 0 } } },
        { ...starter, id: 'h_default_4' },
      ],
      focusStats: { [first]: 0, '2026-12-19': 600 },
      lastEarnedDate: first,
      widgets: [
        {
          ...list,
          items: [
            { title: 'Sample', createdAt: '2020-01-01', date: first },
            { title: 'No timestamp', createdAt: 'invalid' },
          ],
        },
      ],
    },
    today,
  );
  assert.equal(idle.habits[0].rules[0].from, today);
  assert.equal(idle.habits[1].rules[0].from, '2020-01-01');
  assert.equal(exportData(idle).includes('legacyCounts'), false);
  const real = { ...starter, id: 'h_default_3', createdAt: '2026-12-16' };
  const counters = { '2026-12-07': { 5: 3 } };
  for (const activity of [
    { focusStats: { [first]: 120 } },
    { habits: [starter, real, { title: 'Swim', createdAt: timestamp }] },
    { widgets: [{ ...list, items: [{ title: 'Buy milk', createdAt: timestamp }] }] },
    { habits: [{ ...starter, counters }, real] },
    {
      habits: [starter, real, { title: 'Walk', habitType: 'counter', counterTarget: 8, counters }],
    },
  ]) {
    const migrated = migrate({ habits: [starter, real], ...activity }, today);
    const [a, b] = importData(exportData(migrated)).habits;
    assert.equal(a.rules[0].from, first);
    assert.equal(b.rules[0].from, '2026-12-16');
  }
});

test('invalid legacy dates or weekday offsets cannot roll into another valid date', () => {
  for (const change of [
    { checkedDays: { '2026-12-14': [7] } },
    { checkedDays: { '2026-02-30': [2] } },
    { checkedDays: { '2026-12-15': [0] } },
    { counters: { '2026-12-15': { 0: 2 } } },
    { counters: { '2026-12-14': { 7: 2 } } },
    { counters: { '2026-12-14': { 0: -1 } } },
    { counters: { '2026-12-14': { 0: 0.5 } } },
    { createdAt: '2026-02-30' },
    { reminder: { enabled: true, hour: 9, minute: 60 } },
  ]) {
    assert.throws(() => migrate({ habits: [{ id: 'h', title: 'Read', ...change }] }, today));
  }
});

test('the exact focus deadline, break and subsequent restart credit only the launch date', () => {
  const zone = process.env.TZ;
  try {
    process.env.TZ = 'Asia/Kathmandu';
    const begin = atTime(today, 23 * 60 + 59).getTime();
    const snapshot = { ...routine };
    const session = launch(snapshot, begin, 'h');
    snapshot.focus = 50;
    const d = { ...running, focus: { [today]: 120 }, session };
    const deadline = begin + 10 * 60000;
    assert.equal(left(session, begin - 1000000), 600000);
    assert.equal(reconcile(d, deadline - 1), d);
    process.env.TZ = 'Pacific/Kiritimati';
    const first = pauseOrResume(dataSchema.parse(JSON.parse(JSON.stringify(d))), deadline);
    assert.deepEqual(first.focus, { [today]: 720 });
    assert.equal(first.habits[0].log[today], 10);
    assert.equal(first.session?.phase, 'break');
    const resumed = pauseOrResume(first, deadline + 1000);
    assert.equal(resumed.session?.deadline, deadline + 121000);
    const finished = reconcile(resumed, deadline + 121000);
    assert.equal(finished.session, null);
    assert.equal(reconcile(finished, deadline + 900000), finished);
    assert.deepEqual(finished.focus, first.focus);
    assert.equal(points(finished), 10);
    const manual = record(running, 'h', today, 10, today);
    assert.deepEqual(manual.focus, {});
    const counted = reconcile(manual, start + 600000);
    assert.deepEqual(counted.focus, { [today]: 600 });
    assert.equal(points(counted), 10);
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test('a completed timer cannot revive a removed habit or overwrite a counter', () => {
  const session = launch({ ...routine, break: 0 }, start, 'h');
  for (const d of [
    initialData(),
    withHabit({ kind: 'counter' }),
    withHabit({ kind: 'timer', archived: today }),
  ]) {
    const result = reconcile({ ...d, session }, start + 600000);
    assert.equal(result.session, null);
    assert.equal(result.habits, d.habits);
    assert.deepEqual(result.focus, { [today]: 600 });
  }
  assert.equal(
    dataSchema.safeParse({ ...running, session: { ...session, phase: 'break' } }).success,
    false,
  );
  assert.equal(
    dataSchema.safeParse({ ...running, session: { ...session, remainingMs: 600001 } }).success,
    false,
  );
});

test('backup validation rejects nested device state, invalid references and contradictory records', () => {
  const d = withHabit();
  d.lists = [
    {
      id: 'l',
      title: 'Tasks',
      type: 'list',
      items: [{ id: 't', title: 'Read', done: false }],
      text: '',
      pinned: false,
    },
  ];
  const raw = exportData(d);
  const { data } = JSON.parse(raw);
  const rejects = (patch: object) =>
    assert.throws(() =>
      importData(JSON.stringify({ format: 'flow-data', version: 2, data: { ...data, ...patch } })),
    );
  for (const patch of [
    { session: null },
    { photos: [] },
    { habits: [], unknown: true },
    { prefs: { ...data.prefs, owned: ['flow_midnight'] } },
    { prefs: { ...data.prefs, selectedRoutine: 'missing' } },
    { routines: [] },
    { routines: [...d.routines, d.routines[0]] },
    { focus: { [today]: -1 } },
    { focus: { '2026-02-29': 1 } },
    { focus: { [today]: Number.MAX_SAFE_INTEGER + 1 } },
    { lists: [d.lists[0], d.lists[0]] },
  ])
    rejects(patch);
  for (const patch of [
    { id: '__proto__' },
    { id: '../private' },
    { routineId: 'missing', kind: 'timer' },
    { log: { '2026-12-10': 1 } },
    { log: { [today]: 0.5 } },
    { log: { [today]: 2 } },
    { kind: 'timer', log: { [today]: 1441 } },
    { log: { [today]: -1 } },
    { legacyCounts: { unit: '', log: { [today]: 1 } } },
    { legacyCounts: { unit: 'cups', log: {} } },
    { legacyCounts: { unit: 'cups', log: { '2026-02-30': 1 } } },
    { legacyCounts: { unit: 'cups', log: { [today]: 0 } } },
    { legacyCounts: { unit: 'cups', log: { [today]: 0.5 } } },
    { legacyCounts: { unit: 'cups', log: { [today]: 1 }, extra: true } },
    { reminder: 1440 },
    { rules: [] },
    { rules: [base.rules[0], base.rules[0]] },
    { rules: [{ ...base.rules[0], weekly: 2 }] },
    { rules: [{ ...base.rules[0], days: [0, 0] }] },
    { rules: [{ ...base.rules[0], target: 2 }] },
    { rules: [{ ...base.rules[0], uri: 'file:///private' }] },
    { pauses: [{ from: today, until: today }] },
    {
      pauses: [
        { from: '2026-12-14', until: today },
        { from: '2026-12-15', until: '2026-12-17' },
      ],
    },
  ])
    rejects({ habits: [{ ...base, ...patch }] });
  const list = d.lists[0],
    t = list.items[0];
  rejects({ lists: [{ ...list, type: 'note' }] });
  rejects({ lists: [{ ...list, items: [t, t] }] });
  for (const patch of [
    { reminder: 480 },
    { remindOn: today },
    { reminder: 480, date: today, remindOn: '2026-12-19' },
  ]) {
    rejects({ lists: [{ ...list, items: [{ ...t, ...patch }] }] });
  }
  assert.throws(() =>
    importData(raw.replace('"focus":{}', '"focus":{"__proto__":{"polluted":true}}')),
  );
  assert.throws(() => importData(raw.slice(0, -1)));
  assert.throws(() => importData('null'));
  assert.deepEqual(importData(raw), d);
});

test('backup size limit counts UTF-8 bytes including multibyte characters', () => {
  const boundary = '🌱'.repeat(sizeLimit / 4);
  assert.equal(tooLarge(boundary), false);
  assert.equal(tooLarge(boundary + 'a'), true);
  assert.equal(tooLarge('a'.repeat(sizeLimit + 1)), true);
});

test('a lost database version marker cannot silently erase a newer snapshot', () => {
  const d = record(withHabit(), 'h', today, 1, today);
  assert.deepEqual(migrate(d, today), d);
  assert.throws(() => migrate({ lists: [], habits: d.habits }, today));
});

test('backups cannot select a local photo and a catalog choice confers no ownership', () => {
  const d = initialData();
  const raw = exportData(d);
  assert.equal(importData(raw.replace('meadow', 'photo-abc')).prefs.scene, 'meadow');
  assert.equal(importData(raw.replace('meadow', 'custom_123')).prefs.scene, 'meadow');
  const paid = importData(raw.replace('meadow', 'lighthouse'));
  assert.equal(paid.prefs.scene, 'lighthouse');
  assert.equal(activeScene(paid, []).id, 'meadow');
  assert.deepEqual(paid.photos, []);
  assert.equal('owned' in paid, false);
});

test('an older local snapshot can export a timer after its linked routine was removed', () => {
  const d = withHabit({
    kind: 'timer',
    routineId: 'deleted',
    rules: [{ ...base.rules[0], target: 45 }],
  });
  d.prefs.selectedRoutine = 'deleted';
  const restored = importData(exportData(d));
  assert.equal(restored.habits[0].routineId, undefined);
  assert.equal(ruleOn(restored.habits[0], today).target, 45);
  assert.equal(restored.prefs.selectedRoutine, d.routines[0].id);
  assert.equal(d.habits[0].routineId, 'deleted');
  assert.equal(d.prefs.selectedRoutine, 'deleted');
});

test('a timer credit cannot turn a valid imported focus total into an unreadable database', () => {
  const d = initialData();
  d.focus[today] = Number.MAX_SAFE_INTEGER - 1;
  const restored = importData(exportData(d));
  restored.session = launch({ ...routine, break: 0 }, start);
  const completed = reconcile(restored, start + 600000);
  assert.equal(completed.focus[today], Number.MAX_SAFE_INTEGER);
  assert.deepEqual(dataSchema.parse(completed), completed);
});

test('Clear done removes only the tasks confirmed before a notification or restore', () => {
  const data = initialData();
  const original = { id: 'a', title: 'Read', done: true };
  const reopened = { id: 'b', title: 'Walk', done: true };
  const pending = { id: 'c', title: 'Water', done: false, reminder: 600, remindOn: today };
  data.lists = [
    {
      id: 'l',
      title: 'Home',
      type: 'list',
      pinned: false,
      text: '',
      items: [original, reopened, pending],
    },
  ];
  const clear = clearCompleted(data.lists[0]);
  const [alert] = reminders(data, asDate(today).setHours(9));
  const marked = fromAction(data, alert, today);
  const latest = marked.lists[0];
  const edited = {
    ...latest,
    pinned: true,
    items: latest.items.map((t) => (t === reopened ? { ...t, done: false } : t)),
  };
  const next = clear({ ...marked, lists: [edited] });
  assert.deepEqual(next.lists[0].items, [
    { ...reopened, done: false },
    { ...pending, done: true },
  ]);
  assert.equal(next.lists[0].pinned, true);
  assert.equal(clear(next), next);
  const restored = importData(exportData(data));
  assert.equal(clear(restored), restored);
  const deleted = initialData();
  assert.equal(clear(deleted), deleted);
});

test('imported tasks stay distinct after the task editor moves one into another list', () => {
  const data = initialData();
  data.lists = ['A', 'B'].map((id) => ({
    id,
    type: 'list',
    title: id,
    text: '',
    pinned: false,
    items: [{ id: 't1', title: id + ' task', done: false }],
  }));
  data.lists[1].items.push({ id: 'flow-task-1', title: 'Existing', done: true });
  // Build the old file directly. A modern export already disambiguates the IDs.
  const { data: portable } = JSON.parse(exportData(initialData()));
  const received = importData(
    JSON.stringify({ format: 'flow-data', version: 2, data: { ...portable, lists: data.lists } }),
  );
  const [source, destination] = received.lists;
  assert.equal(source.items[0].id, 't1');
  assert.equal(destination.items[1].id, 'flow-task-1');
  const moved = {
    ...received,
    lists: [
      { ...source, items: [] },
      { ...destination, items: [...destination.items, source.items[0]] },
    ],
  };
  const reopened = dataSchema.parse(JSON.parse(JSON.stringify(moved)));
  assert.equal(new Set(reopened.lists[1].items.map((t) => t.id)).size, 3);
  assert.deepEqual(
    reopened.lists[1].items.map((t) => t.title),
    ['B task', 'Existing', 'A task'],
  );
  assert.deepEqual(importData(exportData(reopened)), reopened);

  // A device that had already saved the move must still be able to open.
  const priorMove = {
    ...data,
    lists: [{ ...data.lists[1], items: data.lists.flatMap((l) => l.items) }],
  };
  const repaired = dataSchema.parse(priorMove);
  assert.deepEqual(dataSchema.parse(priorMove), repaired);
  assert.equal(new Set(repaired.lists[0].items.map((t) => t.id)).size, 3);
  assert.equal(priorMove.lists[0].items[1].id, 't1');
});

test('editing a linked routine during focus and undoing a removal preserve all completed minutes', () => {
  const d = withHabit({
    kind: 'timer',
    routineId: 'focus-study',
    rules: [{ from: today, target: 25, days: everyday }],
  });
  const s = launch({ id: 'h', name: base.title, focus: 25, break: 5 }, start, 'h');
  const resize = (data: Data, target: number): Data => ({
    ...data,
    routines: data.routines.map((r) => (r.id === 'focus-study' ? { ...r, focus: target } : r)),
    habits: data.habits.map((h) => ({
      ...h,
      rules: changeRule(h, { ...ruleOn(h, today), from: today, target }),
    })),
  });
  const edited = resize({ ...d, session: s }, 5);
  const finished = reconcile(
    dataSchema.parse(JSON.parse(JSON.stringify(edited))),
    start + 25 * 60000,
  );
  assert.equal(finished.focus[today], 1500);
  assert.equal(finished.habits[0].log[today], 25);
  const removed = record(finished, 'h', today, 0, today);
  const undone = record(removed, 'h', today, finished.habits[0].log[today], today);
  const increased = resize(undone, 25);
  assert.equal(done(increased.habits[0], today), true);
  assert.equal(importData(exportData(increased)).habits[0].log[today], 25);
  assert.deepEqual(increased.focus, { [today]: 1500 });
  assert.equal(points(increased), 10);
});

test('manual corrections across midnight overlap a linked timer without adding the session twice', () => {
  const tomorrow = shift(today, 1);
  const partial = withHabit({
    kind: 'timer',
    rules: [{ from: today, target: 15, days: everyday }],
    log: { [today]: 5 },
  });
  const active = { ...partial, session: launch(routine, start, 'h') };
  const checked = record(active, 'h', today, 15, tomorrow);
  const corrected = record(checked, 'h', today, 5, tomorrow);
  const unchecked = record(checked, 'h', today, 0, tomorrow);
  for (const [snapshot, minutes] of [
    [active, 15],
    [checked, 15],
    [corrected, 15],
    [unchecked, 10],
  ] as const) {
    const restored = dataSchema.parse(JSON.parse(JSON.stringify(snapshot)));
    const credit = reconcile(restored, start + 600000);
    assert.deepEqual(credit.habits[0].log, { [today]: minutes });
    assert.deepEqual(credit.focus, { [today]: 600 });
    assert.equal(reconcile(credit, start + 1200000), credit);
    assert.equal(exportData(snapshot).includes('initialMinutes'), false);
  }
});

test('legacy text longer than the new editor limits survives migration, reopen and backup intact', () => {
  const title = '🌤️'.repeat(4097),
    unit = 'x'.repeat(4097),
    content = 'z'.repeat(100001);
  const legacy = {
    habits: [{ id: 'h', title, habitType: 'counter', counterUnit: unit, counterTarget: 8 }],
    widgets: [
      { id: 'note', type: 'note', title, content },
      { id: 'tasks', type: 'list', title, items: [{ id: 't', title, completed: false }] },
    ],
    focusTasks: [{ id: 'r', name: title, focus: 25, break: 5 }],
  };
  const next = migrate(legacy, today);
  const reopened = dataSchema.parse(JSON.parse(JSON.stringify(next)));
  const backup = importData(exportData(reopened));
  assert.equal(backup.habits[0].title, title);
  assert.equal(backup.habits[0].unit, unit);
  assert.equal(backup.lists[0].title, title);
  assert.equal(backup.lists[0].text, content);
  assert.equal(backup.lists[1].items[0].title, title);
  assert.equal(backup.routines[0].name, title);
});

test('an incomplete modern snapshot or malformed completion flag cannot be rewritten as legacy data', () => {
  assert.throws(() => migrate({ habits: [{ ...base, log: { [today]: 1 } }] }, today));
  const legacyCounts = { unit: 'glasses', log: { [today]: 3 } };
  assert.throws(() => migrate({ habits: [{ title: 'Drink', legacyCounts }] }, today));
  assert.throws(() => migrate({ focus: { [today]: 3600 } }, today));
  assert.throws(() =>
    migrate(
      {
        widgets: [
          {
            id: 'L',
            type: 'list',
            title: 'List',
            items: [{ id: 't', title: 'Task', completed: 'false' }],
          },
        ],
      },
      today,
    ),
  );
});

test('backup import rejects duplicate fields before a second value overwrites saved history', () => {
  const d = withHabit({ log: { [today]: 1 } });
  d.focus[today] = 3600;
  d.lists = [
    {
      type: 'note',
      id: 'n',
      title: 'Quoted: "label"',
      pinned: false,
      items: [],
      text: '{"key":1,"key":2}: \\ " \\ : 🌸',
    },
  ];
  const raw = exportData(d);
  assert.deepEqual(importData(raw), d);
  assert.deepEqual(importData(JSON.stringify(JSON.parse(raw), null, 2)), d);
  const key = '"' + today + '"';
  assert.throws(
    () => importData(raw.replace(key + ':3600', key + ':3600,' + key + ':0')),
    /Duplicate backup field/,
  );
  assert.throws(
    () => importData(raw.replace(key + ':1', key + ':1,"\\u0032026-12-18":0')),
    /Duplicate backup field/,
  );
  assert.throws(
    () => importData(raw.replace('"data":', '"data":{},"data":')),
    /Duplicate backup field/,
  );
});

test('orphaned split records cannot be mistaken for a blank legacy installation', () => {
  assert.throws(() => migrate({ 'habits/h': { ...base, log: { [today]: 1 } } }, today));
  assert.throws(() =>
    migrate({ 'lists/w': { id: 'w', type: 'note', title: 'Journal', text: 'Saved' } }, today),
  );
});

test('oversized Habby routines and timer goals migrate without losing check-ins or focus history', () => {
  const data = migrate(
    {
      focusTasks: [
        { id: 'r', name: 'Long', focus: 1441, break: 2000 },
        { id: 's', name: 'At limit', focus: 1440, break: 0 },
      ],
      habits: [
        { id: 'a', title: 'Read', habitType: 'timer', linkedRoutineId: 'r', timerMinutes: 1441 },
        { id: 'b', title: 'Work', habitType: 'timer', timerHours: 24, timerMinutes: 5 },
        { id: 'c', title: 'Study', habitType: 'timer', linkedRoutineId: 'r' },
        { id: 'd', title: 'Rest', habitType: 'timer', linkedRoutineId: 'r', timerMinutes: 10 },
      ].map((h) => ({ ...h, checkedDays: { '2026-12-14': [4] } })),
      focusStats: { [today]: 90000 },
    },
    today,
  );
  const reopened = dataSchema.parse(JSON.parse(JSON.stringify(data)));
  const restored = importData(exportData(reopened));
  assert.deepEqual(restored.routines, [
    { id: 'r', name: 'Long', focus: 1440, break: 1440 },
    { id: 's', name: 'At limit', focus: 1440, break: 0 },
  ]);
  assert.deepEqual(
    restored.habits.map((h) => h.rules[0].target),
    [1440, 1440, 1440, 10],
  );
  assert.deepEqual(
    restored.habits.map((h) => h.log[today]),
    [1440, 1440, 1440, 10],
  );
  assert.deepEqual(restored.focus, { [today]: 90000 });
  // Only legacy rows get this compatibility adjustment.
  const backup = JSON.parse(exportData(reopened));
  backup.data.routines[0].focus = 1441;
  assert.throws(() => importData(JSON.stringify(backup)));
});

test('unchanged built-in routine links keep the five-minute breaks from AppContext', () => {
  const habits = ['focus-meditation', 'focus-custom'].map((linkedRoutineId, i) => ({
    id: 'h_default_' + i,
    title: 'Focus',
    habitType: 'timer',
    linkedRoutineId,
    timerMinutes: i ? 25 : 10,
  }));
  const restored = importData(exportData(migrate({ habits }, today)));
  assert.deepEqual(
    restored.habits.map((h) => h.routineId),
    ['focus-meditation', 'focus-custom'],
  );
  for (const h of restored.habits) {
    const r = restored.routines.find((r) => r.id === h.routineId)!;
    assert.equal(r.focus, ruleOn(h, today).target);
    assert.equal(r.break, 5);
  }
  // An explicitly edited routine collection remains authoritative.
  const custom = migrate(
    { habits, focusTasks: [{ id: 'focus-custom', name: 'Custom', focus: 25, break: 12 }] },
    today,
  );
  assert.equal(custom.routines.length, 1);
  assert.equal(custom.routines[0].break, 12);
  assert.equal(custom.habits[0].routineId, undefined);
});

test('checked counters keep actual quantities and only completed past days get a lower goal', () => {
  const d = migrate(
    {
      habits: [
        {
          id: 'water',
          title: 'Water',
          habitType: 'counter',
          counterTarget: 10,
          createdAt: '2026-12-10',
          repeatDays: [0, 1, 2, 3, 4, 5, 6],
          // Unordered weeks, consecutive overrides across Sunday, and a duplicate check.
          checkedDays: { '2026-12-14': [4, 3, 1, 0, 0], '2026-12-07': ['Su', 'Fr'] },
          counters: {
            '2026-12-14': { 0: 8, 1: 4, 2: 3, 3: 0, 4: 8 },
            '2026-12-07': { 6: 5, 5: 12 },
          },
        },
      ],
    },
    today,
  );
  const reopened = dataSchema.parse(JSON.parse(JSON.stringify(d)));
  const restored = importData(exportData(reopened));
  const [h] = restored.habits;
  assert.deepEqual(h.log, {
    '2026-12-11': 10,
    '2026-12-12': 12,
    '2026-12-13': 5,
    '2026-12-14': 8,
    '2026-12-15': 4,
    '2026-12-16': 3,
    [today]: 8,
  });
  assert.deepEqual(
    h.rules.map((r) => [r.from, r.target]),
    [
      ['2026-12-10', 10],
      ['2026-12-13', 5],
      ['2026-12-14', 8],
      ['2026-12-15', 4],
      ['2026-12-16', 10],
    ],
  );
  for (const day of ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15'])
    assert.equal(done(h, day), true);
  for (const day of ['2026-12-16', '2026-12-17', today, shift(today, 1)]) {
    assert.equal(ruleOn(h, day).target, 10);
    assert.equal(done(h, day), false);
  }
  assert.equal(points(restored), 50);
  const corrected = record(restored, h.id, '2026-12-14', 7, today);
  assert.equal(done(corrected.habits[0], '2026-12-14'), false);
  assert.equal(points(corrected), 40);
});
