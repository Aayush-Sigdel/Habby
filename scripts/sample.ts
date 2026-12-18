// Fictional data for an isolated QA installation. This script never writes
// to a device. A user must explicitly confirm any backup restore in the app.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dateKey, everyday, isDay, shift } from '../src/domain/dates';
import { initialData, type Habit } from '../src/domain/model';
import { exportData, importData } from '../src/domain/migration';

const today = process.argv[2] ?? dateKey();
if (!isDay(today)) throw new Error('Expected a local date in YYYY-MM-DD format.');
const ago = (days: number) => shift(today, -days);
const data = initialData();
const from = ago(16);
const base = { from, days: everyday, target: 1 };
const log = (dates: number[], count = 1) => Object.fromEntries(dates.map((d) => [ago(d), count]));
const habits: Habit[] = [
  {
    id: 'read',
    title: 'Read 10 pages',
    kind: 'check',
    icon: 'book',
    tone: 'lilac',
    unit: 'times',
    rules: [base],
    log: log([16, 15, 13, 11, 10, 9, 8, 7, 6, 4, 3, 2, 1, 0]),
  },
  {
    id: 'water',
    title: 'Drink water',
    kind: 'counter',
    icon: 'water',
    tone: 'blue',
    unit: 'glasses',
    rules: [{ ...base, target: 6 }],
    log: { ...log([16, 15, 14, 11, 10, 8, 7, 5, 4, 3, 1], 6), [today]: 4 },
  },
  {
    id: 'walk',
    title: 'Take a walk',
    kind: 'check',
    icon: 'walk',
    tone: 'peach',
    unit: 'times',
    rules: [{ ...base, weekly: 3 }],
    log: log([14, 12, 11, 9, 6, 4, 2]),
  },
];
data.habits = habits;
data.focus = Object.fromEntries(
  [0, 2, 4, 5, 6, 8, 10, 12, 13, 14, 15].map((d, i) => [ago(d), [25, 40, 15, 10, 50][i % 5] * 60]),
);
data.lists = [
  {
    id: 'today',
    title: 'Errands',
    type: 'list',
    pinned: true,
    text: '',
    items: [
      { id: 'groceries', title: 'Pick up fresh fruit', date: today, done: false },
      { id: 'library', title: 'Return library books', date: shift(today, 1), done: false },
      { id: 'plants', title: 'Water the plants', done: true },
    ],
  },
  {
    id: 'weekend',
    title: 'Weekend plans',
    type: 'list',
    pinned: false,
    text: '',
    items: [
      { id: 'boots', title: 'Pack hiking boots', done: false },
      { id: 'trail', title: 'Check the trail map', done: false },
    ],
  },
  {
    id: 'note',
    title: 'A small win',
    type: 'note',
    pinned: false,
    text: 'I finished a chapter before breakfast today.',
    items: [],
  },
];
data.prefs.onboarded = true;
data.prefs.compact = true;
const raw = exportData(data);
importData(raw);
if (process.argv[3] === '--stdout') {
  process.stdout.write(raw);
} else {
  const target = join('.expo', 'qa', 'Sample-' + today + '.json');
  mkdirSync(join('.expo', 'qa'), { recursive: true });
  writeFileSync(target, raw);
  console.log(target);
}
