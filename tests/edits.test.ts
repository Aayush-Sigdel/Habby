import test from 'node:test';
import assert from 'node:assert/strict';
import {
  archiveHabit,
  endSession,
  offScheduleEntries,
  saveHabit,
  saveTask,
} from '../src/domain/edits';
import { initialData, type Data, type Habit, type List } from '../src/domain/model';
import { exportData } from '../src/domain/migration';
import { progress } from '../src/domain/habits';
import { launch } from '../src/domain/timer';
import { everyday } from '../src/domain/dates';

const first = '2026-12-10',
  today = '2026-12-17';
const read: Habit = {
  id: 'h',
  title: 'Read',
  kind: 'check',
  icon: 'book',
  unit: 'times',
  tone: 'mint',
  log: { [first]: 1 },
  rules: [{ from: first, days: everyday, target: 1 }],
};
test('an alert completed during a type change preserves the latest check-in', () => {
  const d = { ...initialData(), habits: [read] };
  const stale: Habit = {
    ...read,
    log: {},
    kind: 'counter',
    unit: 'pages',
    rules: [{ from: today, days: everyday, target: 10 }],
  };
  assert.equal(saveHabit(d, stale, true), d);
  const renamed = saveHabit(d, { ...read, title: 'Book', log: {} }, true);
  assert.deepEqual(renamed.habits[0].log, read.log);
  assert.doesNotThrow(() => exportData(renamed));
});
test('recorded amounts keep their original unit even across stale edits', () => {
  const water: Habit = {
    ...read,
    kind: 'counter',
    unit: 'glasses',
    rules: [{ from: first, days: everyday, target: 8 }],
    log: { [first]: 8 },
  };
  const d = { ...initialData(), habits: [water] };
  const draft = { ...water, unit: 'litres', log: {} };
  assert.equal(saveHabit(d, draft, true), d);
  const renamed = saveHabit(d, { ...water, title: 'Water' }, true);
  assert.equal(renamed.habits[0].title, 'Water');
  assert.equal(renamed.habits[0].unit, 'glasses');
  assert.equal(renamed.habits[0].log[first], 8);
  const empty = { ...d, habits: [{ ...water, log: {} }] };
  assert.equal(saveHabit(empty, draft, true).habits[0].unit, 'litres');
});

test('editing a migrated habit keeps earlier quantities separate from its current check-ins', () => {
  const legacyCounts = { unit: 'pages', log: { [first]: 4 } };
  const d = { ...initialData(), habits: [{ ...read, legacyCounts, log: {} }] };
  const renamed = saveHabit(d, { ...read, log: {}, title: 'New name' }, true);
  assert.deepEqual(renamed.habits[0].legacyCounts, legacyCounts);
  assert.equal(progress(renamed.habits, first).complete, 0);
  assert.doesNotThrow(() => exportData(renamed));
});

test('reopening a historical day cannot move the archive date', () => {
  const d = archiveHabit({ ...initialData(), habits: [read] }, read.id, first);
  assert.equal(archiveHabit(d, read.id, today), d);
  assert.equal(d.habits[0].archived, first);
  assert.equal(progress(d.habits, first).total, 0);
  assert.deepEqual(offScheduleEntries(d.habits, first), d.habits);
});
test('an edited schedule leaves same-day progress visible separately', () => {
  const changed = { ...read, rules: [{ from: first, days: [0], target: 1 }] };
  assert.equal(progress([changed], first).total, 0);
  assert.deepEqual(offScheduleEntries([changed], first), [changed]);
  assert.deepEqual(offScheduleEntries([changed], today), []);
});
test('moving a task keeps the completion from a notification', () => {
  const item = { id: 'task', title: 'Water the plants', done: true };
  const list: List = {
    id: 'a',
    type: 'list',
    title: 'House',
    text: '',
    pinned: false,
    items: [item],
  };
  const other: List = { ...list, id: 'b', title: 'Today', items: [] };
  const d = { ...initialData(), lists: [list, other] };
  const draft = { ...item, done: false, title: 'Plants' };
  const next = saveTask(d, draft, 'b', 'a');
  assert.equal(next.lists[0].items.length, 0);
  assert.deepEqual(next.lists[1].items, [{ ...draft, done: true }]);
  assert.equal(saveTask(d, draft, 'missing', 'a'), d);
});
test('a late End confirmation credits a completed session once and leaves a new break alone', () => {
  const d: Data = initialData();
  const now = Date.now();
  const session = launch({ id: 's', name: 'Study', focus: 2, break: 1 }, now);
  d.session = session;
  const early = endSession(d, session, now + 119999);
  assert.equal(early.session, null);
  assert.deepEqual(early.focus, {});
  const complete = endSession(d, session, now + 120000);
  assert.equal(complete.focus[session.day], 120);
  assert.equal(complete.session?.phase, 'break');
  assert.equal(endSession(complete, session, now + 120001), complete);
});
