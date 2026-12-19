import test from 'node:test';
import assert from 'node:assert/strict';
import { atTime, dateKey, everyday, fmtTime, nextReminderDay, shift } from '../src/domain/dates';
import { dataSchema, initialData, type Data, type Habit, type Task } from '../src/domain/model';
import { fromAction, reminders, stillDue } from '../src/domain/reminders';
import { migrate, exportData, importData } from '../src/domain/migration';
import { record, points, changeRule, weekCount, streak, progress } from '../src/domain/habits';
import { launch, pauseOrResume, reconcile } from '../src/domain/timer';

const today = '2026-12-18';
const next = shift(today, 1);
const now = atTime(today, 8 * 60).getTime();
const habit: Habit = {
  id: 'h',
  title: 'Read',
  kind: 'check',
  icon: 'book',
  tone: 'mint',
  unit: 'times',
  rules: [{ from: '2026-12-01', target: 1, days: everyday }],
  log: {},
  reminder: 540,
};
const task: Task = { id: 't', title: 'Return books', done: false, reminder: 540, remindOn: today };
function withTasks(...items: Task[]): Data {
  return {
    ...initialData(),
    lists: [{ id: 'l', title: 'Inbox', type: 'list', text: '', pinned: false, items }],
  };
}
function withHabit(changes: Partial<Habit> = {}): Data {
  return { ...initialData(), habits: [{ ...habit, ...changes }] };
}

test('undated reminders target exactly one future local occurrence and survive a backup', () => {
  assert.equal(nextReminderDay(481, now), today);
  assert.equal(nextReminderDay(480, now), next);
  assert.equal(nextReminderDay(0, now), next);
  const d = importData(
    exportData(
      withTasks(
        { ...task, reminder: 0, remindOn: next },
        { ...task, id: 'done', done: true },
        { ...task, id: 'past', reminder: 480 },
        { ...task, id: 'due', date: next, remindOn: undefined },
        { ...task, id: 'no-alert', date: next, reminder: undefined, remindOn: undefined },
      ),
    ),
  );
  const upcoming = reminders(d, now);
  assert.deepEqual(
    upcoming.map((r) => [r.id, r.day, r.time]),
    [
      ['t', next, atTime(next, 0).getTime()],
      ['due', next, atTime(next, 540).getTime()],
    ],
  );
  assert.deepEqual(reminders(d, upcoming[1].time), []);
  assert.deepEqual(reminders(d, atTime(shift(today, 8), 0).getTime()), []);
});

test('legacy task reminders without an explicit daily schedule remain one-off alarms', () => {
  const d = migrate(
    {
      widgets: [
        {
          type: 'list',
          id: 16,
          title: 'Inbox',
          items: [
            {
              id: 99,
              title: 'Pay bill',
              reminder: { enabled: true, hour: 12, minute: 0, ampm: 'AM' },
            },
            {
              id: 100,
              title: 'Visit',
              date: next,
              reminder: { enabled: true, hour: 12, minute: 5, ampm: 'PM' },
            },
          ],
        },
      ],
    },
    today,
  );
  const [bill, visit] = d.lists[0].items;
  assert.equal(bill.date, undefined);
  assert.equal(bill.remindOn, next);
  assert.equal(bill.reminder, 0);
  assert.equal(visit.date, next);
  assert.equal(visit.reminder, 725);
  const alarms = reminders(d, now);
  assert.equal(alarms.length, 2);
  assert.deepEqual(reminders(d, alarms[1].time), []);
});

test('task action checks the original list, day, title and reminder, even after snoozing', () => {
  const d = withTasks(task);
  d.lists.push({ ...d.lists[0], id: 'other' });
  const [r] = reminders(d, now);
  assert.equal(fromAction(d, r, shift(today, -1)), d);
  const snoozed = { ...r, time: r.time + 600000 };
  assert.ok(stillDue(d, snoozed));
  for (const t of [
    { ...task, done: true },
    { ...task, reminder: 541 },
    { ...task, remindOn: next },
    { ...task, title: 'Other' },
  ]) {
    const changed = withTasks(t);
    assert.equal(stillDue(changed, snoozed), false);
    assert.equal(fromAction(changed, r, today), changed);
  }
  assert.equal(stillDue(withTasks(), r), false);
  const saved = fromAction(d, snoozed, next);
  assert.equal(saved.lists[0].items[0].done, true);
  assert.equal(saved.lists[1].items[0].done, false);
  assert.equal(fromAction(saved, r, next), saved);
  assert.equal(stillDue(saved, snoozed), false);
  assert.equal(d.lists[0].items[0].done, false);
});

test('habit actions are idempotent and never fill counters, timers, or malformed dates', () => {
  const d = withHabit();
  const [r, tomorrow] = reminders(d, now);
  assert.equal(fromAction(d, tomorrow, today), d);
  const marked = fromAction(d, r, next);
  assert.deepEqual(marked.habits[0].log, { [today]: 1 });
  assert.equal(points(marked), 10);
  assert.equal(fromAction(marked, r, next), marked);
  assert.equal(stillDue(marked, r), false);
  assert.equal(reminders(marked, now)[0].day, next);
  assert.equal(fromAction(d, { ...r, day: '2026-11-31' }, today), d);
  for (const edit of [
    { title: 'Renamed' },
    { reminder: 0 },
    { reminder: undefined },
    { archived: today },
    { pauses: [{ from: today, until: next }] },
  ]) {
    const changed = withHabit(edit);
    assert.equal(stillDue(changed, r), false);
    assert.equal(fromAction(changed, r, today), changed);
  }
  for (const kind of ['counter', 'timer'] as const) {
    const partial = withHabit({
      kind,
      rules: [{ from: today, days: everyday, target: 3 }],
      log: { [today]: 2 },
    });
    const [open] = reminders(partial, now);
    assert.equal(open.checkable, false);
    assert.ok(stillDue(partial, open));
    assert.equal(fromAction(partial, open, today), partial);
    assert.equal(fromAction(partial, { ...open, checkable: true }, today), partial);
    assert.equal(fromAction(partial, r, today), partial);
  }
});

test('weekly completion suppresses the rest of that week including pending actions', () => {
  const d = withHabit({ rules: [{ ...habit.rules[0], weekly: 2 }], log: { '2026-12-14': 1 } });
  const [friday] = reminders(d, now);
  const full = record(d, 'h', '2026-12-17', 1, today);
  assert.equal(reminders(full, now)[0].day, '2026-12-21');
  assert.equal(stillDue(full, friday), false);
  assert.equal(fromAction(full, friday, today), full);
  const corrected = record(full, 'h', '2026-12-14', 0, today);
  assert.ok(stillDue(corrected, friday));
  assert.equal(reminders(corrected, now)[0].day, today);
});

test('rolling plans respect rest days, pauses, changed rules, archive and elapsed times', () => {
  const d = withHabit({
    pauses: [{ from: next, until: '2026-12-21' }],
    rules: [...habit.rules, { from: '2026-12-21', days: [0], target: 1 }],
  });
  assert.deepEqual(
    reminders(d, atTime(today, 540).getTime()).map((r) => r.day),
    ['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11'],
  );
  assert.deepEqual(reminders(withHabit({ archived: today }), now), []);
  assert.equal(reminders(withHabit(), now).length, 30);
  assert.equal(reminders(withHabit(), now).at(-1)?.day, shift(today, 29));
});

test('a running timer reserves focus and automatic break alarms within the alert budget', () => {
  const d = withTasks(
    ...Array.from({ length: 370 }, (_, i) => ({ ...task, id: String(i), reminder: 900 - i })),
  );
  d.prefs.autoBreak = true;
  d.session = launch(d.routines[0], now);
  assert.ok(reminders(d, now).every((r) => r.kind !== 'timer'));
  d.prefs.notifyTimer = true;
  const plan = reminders(d, now);
  assert.equal(plan.length, 360);
  const alarms = plan.filter((r) => r.kind === 'timer');
  assert.deepEqual(
    alarms.map((r) => [r.time, r.title, r.checkable]),
    [
      [now + 25 * 60000, 'Focus complete', false],
      [now + 30 * 60000, 'Break complete', false],
    ],
  );
  assert.equal(stillDue(d, alarms[0]), false);
  assert.equal(fromAction(d, { ...alarms[0], checkable: true }, today), d);
  assert.equal(plan.find((r) => r.kind === 'task')?.id, '369');
  assert.equal(plan.at(-1)?.id, '12');
  assert.ok(reminders(pauseOrResume(d, now), now).every((r) => r.kind !== 'timer'));
  const resting = reconcile(d, alarms[0].time);
  assert.deepEqual(
    reminders(resting, alarms[0].time).filter((r) => r.kind === 'timer'),
    alarms.slice(1),
  );
  d.prefs.autoBreak = false;
  assert.deepEqual(
    reminders(d, now).filter((r) => r.kind === 'timer'),
    alarms.slice(0, 1),
  );
});

test('plans follow the local clock across DST gaps, repeated hours and time zone changes', () => {
  const zone = process.env.TZ;
  try {
    process.env.TZ = 'America/Los_Angeles';
    const day = '2026-03-08';
    const spring = atTime(day, 0).getTime();
    const d = withHabit({ rules: [{ from: day, days: everyday, target: 1 }], reminder: 150 });
    const [first, second] = reminders(d, spring);
    assert.equal(new Date(first.time).getHours(), 3);
    assert.equal(new Date(second.time).getHours(), 2);
    assert.equal(first.day, day);
    assert.match(fmtTime(150), /^2:30/);
    const fall = atTime('2026-11-01', 90).getTime();
    assert.equal(nextReminderDay(90, fall), '2026-11-02');
    const events = reminders(withTasks({ ...task, remindOn: day }), spring);
    process.env.TZ = 'Asia/Kathmandu';
    const [moved] = reminders(withTasks({ ...task, remindOn: day }), spring - 86400000);
    assert.notEqual(moved.time, events[0].time);
    assert.equal(dateKey(new Date(moved.time)), day);
    assert.equal(new Date(moved.time).getHours(), 9);
    process.env.TZ = 'Pacific/Apia';
    const skipped = reminders(
      withHabit({ rules: [{ ...habit.rules[0], from: '2011-12-29' }] }),
      atTime('2011-12-29', 0).getTime(),
    );
    assert.deepEqual(
      skipped.slice(0, 2).map((r) => r.day),
      ['2011-12-29', '2011-12-31'],
    );
    assert.equal(new Set(skipped.map((r) => r.time)).size, skipped.length);
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test('changing recurrence midweek cannot reuse fixed-day completions to suppress weekly alerts', () => {
  const prior = withHabit({ log: { '2026-12-14': 1, '2026-12-15': 1 } });
  const weekly = { from: today, target: 1, days: everyday, weekly: 2 };
  const h = { ...prior.habits[0], rules: changeRule(prior.habits[0], weekly) };
  const edited = importData(exportData({ ...prior, habits: [h] }));
  assert.equal(weekCount(h, today), 0);
  assert.equal(streak(h, today), 0);
  assert.equal(progress([h], '2026-12-14').complete, 1);
  const [friday] = reminders(edited, now);
  assert.equal(friday.day, today);
  const first = fromAction(edited, friday, today);
  assert.equal(reminders(first, now)[0].day, next);
  const full = record(first, 'h', next, 1, next);
  assert.equal(reminders(full, now)[0].day, '2026-12-21');
  assert.equal(streak(full.habits[0], next), 1);

  const backToFixed = {
    ...first.habits[0],
    rules: changeRule(first.habits[0], { from: next, target: 1, days: everyday }),
  };
  const later = record({ ...first, habits: [backToFixed] }, 'h', next, 1, next);
  assert.equal(weekCount(later.habits[0], today), 1);
});

test('legacy Daily tasks preserve their start, midnight and repeat flag through reopen and backup', () => {
  const reminder = { enabled: true, hour: 12, minute: 0, ampm: 'AM', schedule: ['Daily'] };
  const items = [
    { id: 'midnight', title: 'Midnight', reminder },
    { id: 'dated', title: 'Dated', date: next, reminder: { ...reminder, hour: 9 } },
    { id: 'off', title: 'Off', reminder: { ...reminder, enabled: false } },
    { id: 'complete', title: 'Complete', completed: true, reminder },
    { id: 'single', title: 'Single', date: next, reminder: { ...reminder, schedule: [] } },
  ];
  const migrated = migrate({ widgets: [{ id: 'l', type: 'list', title: 'Inbox', items }] }, today);
  const reopened = dataSchema.parse(JSON.parse(JSON.stringify(migrated)));
  const d = importData(exportData(reopened));
  const [midnight, dated, off, complete, single] = d.lists[0].items;
  assert.equal(midnight.daily, true);
  assert.equal(midnight.reminder, 0);
  assert.equal(midnight.remindOn, next);
  assert.equal(midnight.date, undefined);
  assert.equal(dated.daily, true);
  assert.equal(dated.date, next);
  assert.equal(dated.remindOn, next);
  assert.equal(off.daily, undefined);
  assert.equal(off.reminder, undefined);
  assert.equal(complete.daily, true);
  assert.equal(complete.done, true);
  assert.equal(single.daily, undefined);
  const plan = reminders(d, now);
  assert.equal(plan.length, 59);
  assert.deepEqual(
    plan.slice(0, 4).map((r) => [r.day, r.title]),
    [
      [next, 'Midnight'],
      [next, 'Single'],
      [next, 'Dated'],
      [shift(today, 2), 'Midnight'],
    ],
  );
  assert.equal(plan.at(-1)?.day, shift(today, 29));
  assert.equal(reminders(d, atTime(shift(today, 48), 0).getTime()).length, 59);
});

test('daily requires a boolean, an enabled reminder and a consistent start day', () => {
  const good = withTasks(
    { ...task, daily: true },
    { ...task, id: 'dated', daily: true, date: next, remindOn: undefined },
    { id: 'off', title: 'Off', done: false, daily: false },
  );
  assert.equal(dataSchema.safeParse(good).success, true);
  for (const diff of [
    { daily: true, reminder: undefined, remindOn: undefined },
    { daily: true, reminder: undefined, date: today, remindOn: undefined },
    { daily: true, remindOn: undefined },
    { daily: true, date: next },
    { daily: 'true' },
  ]) {
    const invalid = JSON.parse(exportData(withTasks(task)));
    Object.assign(invalid.data.lists[0].items[0], diff);
    assert.equal(dataSchema.safeParse({ ...initialData(), ...invalid.data }).success, false);
    assert.throws(() => importData(JSON.stringify(invalid)));
  }
});

test('daily alerts start at the due date, roll for 30 local dates and stop on one completion', () => {
  const daily = { ...task, date: shift(today, -8), remindOn: undefined, daily: true };
  const d = withTasks(daily);
  const alarms = reminders(d, now);
  assert.deepEqual(
    alarms.map((r) => r.day),
    Array.from({ length: 30 }, (_, i) => shift(today, i)),
  );
  assert.equal(reminders(d, alarms[0].time).length, 29);
  assert.equal(reminders(d, atTime(next, 480).getTime()).at(-1)?.day, shift(today, 30));
  assert.equal(fromAction(d, alarms[1], today), d);
  const marked = fromAction(d, alarms[1], next);
  assert.equal(marked.lists[0].items[0].done, true);
  assert.equal(fromAction(marked, alarms[0], next), marked);
  assert.equal(stillDue(marked, alarms[2]), false);
  assert.deepEqual(reminders(marked, now), []);
  const later = shift(today, 30);
  const future = withTasks(
    { ...daily, date: later },
    { ...task, id: 'one-off', date: later, remindOn: later },
  );
  assert.deepEqual(
    reminders(future, now).map((r) => r.id),
    ['one-off'],
  );
  assert.deepEqual(
    reminders(future, atTime(next, 480).getTime()).map((r) => r.day),
    [later, later],
  );
});

test('daily snoozes cross midnight but become stale after schedule, start, title or list edits', () => {
  const daily = { ...task, daily: true, reminder: 1438 };
  const d = withTasks(daily);
  const [first, second] = reminders(d, now);
  const snooze = JSON.parse(JSON.stringify({ ...second, time: second.time + 600000 }));
  assert.equal(dateKey(new Date(snooze.time)), shift(next, 1));
  assert.equal(stillDue(d, snooze), true);
  assert.equal(stillDue(d, { ...snooze, minutes: undefined }), false);
  assert.equal(fromAction(d, snooze, shift(next, 1)).lists[0].items[0].done, true);
  assert.equal(stillDue(d, { ...first, day: shift(today, -1) }), false);
  assert.equal(stillDue(d, { ...first, list: 'other' }), false);
  assert.equal(stillDue(withTasks(task), first), false);
  for (const edit of [
    { remindOn: next },
    { remindOn: shift(today, -1) },
    { daily: false, remindOn: next },
    { title: 'Edited' },
    { reminder: 0 },
    { done: true },
  ]) {
    const changed = withTasks({ ...daily, ...edit });
    assert.equal(stillDue(changed, snooze), false);
    assert.equal(fromAction(changed, snooze, shift(next, 1)), changed);
  }
  const single = withTasks({ ...daily, daily: false });
  assert.equal(stillDue(single, first), false);
  assert.equal(stillDue(d, reminders(single, now)[0]), false);
});

test('notifications bound Unicode previews without exposing full labels or accepting a same-prefix rename', () => {
  const prefix = 'x'.repeat(148);
  const title = prefix + '🌻' + '私'.repeat(4097) + 'Z';
  const renamed = title.slice(0, -1) + 'Y';
  for (const kind of ['task', 'habit'] as const) {
    const make = (title: string) =>
      kind === 'habit' ? withHabit({ title }) : withTasks({ ...task, title });
    const d = importData(exportData(make(title)));
    const [alarm] = reminders(d, now);
    const snooze = JSON.parse(JSON.stringify({ ...alarm, time: alarm.time + 600000 }));
    assert.equal(snooze.title, prefix + '…');
    assert.ok(JSON.stringify(snooze).length < 400);
    assert.ok(!JSON.stringify(snooze).includes('私'));
    assert.ok(stillDue(d, snooze));
    const marked = fromAction(d, snooze, today);
    if (kind === 'habit') {
      assert.equal(marked.habits[0].log[today], 1);
      assert.equal(marked.habits[0].title, title);
    } else {
      assert.equal(marked.lists[0].items[0].done, true);
      assert.equal(marked.lists[0].items[0].title, title);
    }
    assert.equal(fromAction(marked, snooze, today), marked);
    for (const other of [renamed, snooze.title]) {
      const changed = make(other);
      const [replacement] = reminders(changed, now);
      assert.equal(replacement.title, snooze.title);
      assert.equal(stillDue(changed, snooze), false);
      assert.equal(fromAction(changed, snooze, today), changed);
      assert.equal(stillDue(changed, replacement), true);
    }
  }
});

test('notification boundaries keep whole emoji, combining marks and exact-limit strings', () => {
  const fitting = '🌻'.repeat(75);
  const [intact] = reminders(withTasks({ ...task, title: fitting }), now);
  assert.equal(intact.title, fitting);
  assert.equal(intact.id, task.id);
  for (const [length, cluster] of [
    [148, '🌻'],
    [148, 'e\u0301'],
    [146, '👩🏿‍💻'],
    [147, '🇳🇵'],
  ] as const) {
    const prefix = 'a'.repeat(length);
    const title = prefix + cluster + 'more';
    const daily = { ...task, id: 't'.repeat(120), title, daily: true };
    const d = withTasks(daily);
    const [r] = reminders(d, now);
    assert.equal(r.title, prefix + '…');
    assert.ok(r.title.length <= 150);
    assert.ok(r.id.length <= 150);
    assert.equal(stillDue(d, JSON.parse(JSON.stringify(r))), true);
    assert.equal(fromAction(d, r, today).lists[0].items[0].done, true);
    assert.equal(stillDue(withTasks({ ...daily, daily: false }), r), false);
  }
});

test('bounded plans keep the earliest daily tasks and stable task-before-habit order on ties', () => {
  const many = Array.from({ length: 1500 }, (_, i) => ({
    ...task,
    id: 'a' + i,
    title: 'Alarm ' + i,
    daily: true,
    reminder: 600,
  }));
  const d = withTasks(...many, { ...task, id: 'last', reminder: 500 });
  d.habits = [{ ...habit, reminder: 501 }];
  const plan = reminders(d, now);
  assert.equal(plan.length, 360);
  assert.deepEqual(
    plan.slice(0, 2).map((r) => r.id),
    ['last', 'h'],
  );
  assert.deepEqual(
    plan.slice(2).map((r) => r.title),
    many.slice(0, 358).map((t) => t.title),
  );
  assert.ok(plan.every((r) => r.day === today));

  const tied = withTasks(
    { ...task, daily: true, title: 'Daily' },
    { ...task, id: 'once', title: 'One-off' },
  );
  tied.lists.push({
    ...tied.lists[0],
    id: 'other',
    items: [{ ...task, id: 'other', title: 'Other list' }],
  });
  tied.habits = [habit];
  assert.deepEqual(
    reminders(tied, now)
      .slice(0, 6)
      .map((r) => r.title),
    ['Daily', 'One-off', 'Other list', 'Read', 'Daily', 'Read'],
  );
});

test('daily task alarms use wall time, including spring gaps, fall repeats and skipped dates', () => {
  const zone = process.env.TZ;
  try {
    process.env.TZ = 'America/Los_Angeles';
    const d = withTasks({ ...task, remindOn: '2011-01-01', daily: true, reminder: 150 });
    const spring = reminders(d, atTime('2026-03-08', 0).getTime());
    assert.equal(new Date(spring[0].time).getHours(), 3);
    assert.equal(new Date(spring[1].time).getHours(), 2);
    d.lists[0].items[0].reminder = 90;
    const fall = reminders(d, atTime('2026-11-01', 0).getTime());
    assert.equal(fall[1].time - fall[0].time, 25 * 3600000);
    assert.equal(reminders(d, fall[0].time)[0].day, '2026-11-02');
    process.env.TZ = 'Pacific/Apia';
    const plan = reminders(d, atTime('2011-12-29', 0).getTime());
    assert.deepEqual(
      plan.slice(0, 2).map((r) => r.day),
      ['2011-12-29', '2011-12-31'],
    );
    assert.equal(new Set(plan.map((r) => r.time)).size, plan.length);
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});
