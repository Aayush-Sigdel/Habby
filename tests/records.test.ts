import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { type Database, loadRecords, saveRecords } from '../src/services/records';
import { type Habit, initialData } from '../src/domain/model';
import { points, progress, record } from '../src/domain/habits';
import { exportData, importData } from '../src/domain/migration';
import { everyday } from '../src/domain/dates';

function setup() {
  const actual = new DatabaseSync(':memory:');
  const writes: string[] = [];
  const db: Database = {
    getFirstSync<T>(sql: string) {
      return (actual.prepare(sql).get() ?? null) as T | null;
    },
    getAllSync<T>(sql: string) {
      return actual.prepare(sql).all() as T[];
    },
    execSync: (sql) => actual.exec(sql),
    runSync(sql, ...params) {
      writes.push(params[0]);
      return actual.prepare(sql).run(...params);
    },
    withTransactionSync(work) {
      actual.exec('BEGIN');
      try {
        work();
        actual.exec('COMMIT');
      } catch (error) {
        actual.exec('ROLLBACK');
        throw error;
      }
    },
  };
  function seed(version: number, snapshot: Record<string, unknown>) {
    db.execSync(
      'PRAGMA user_version=' +
        version +
        '; CREATE TABLE kv(key TEXT PRIMARY KEY NOT NULL,value TEXT NOT NULL)',
    );
    for (const [key, value] of Object.entries(snapshot))
      db.runSync('INSERT INTO kv VALUES(?,?)', key, JSON.stringify(value));
  }
  function snapshot() {
    return {
      version: actual.prepare('PRAGMA user_version').get(),
      rows: actual.prepare('SELECT * FROM kv ORDER BY key').all(),
    };
  }
  return { db, writes, seed, snapshot };
}

function habit(id: string): Habit {
  return {
    id,
    title: 'Read',
    kind: 'check',
    unit: 'times',
    icon: 'book',
    tone: 'mint',
    rules: [{ from: '2026-01-01', days: everyday, target: 1 }],
    log: {},
  };
}
test('SQLite creates an empty install and can reopen without writes', () => {
  const { db, writes } = setup();
  const data = loadRecords(db);
  assert.deepEqual(data, initialData());
  writes.length = 0;
  assert.deepEqual(loadRecords(db), data);
  assert.deepEqual(writes, []);
});
test('upgrades the original kv format and preserves entries when reopened', () => {
  const { db, seed } = setup();
  seed(0, {
    widgets: [{ id: 1, type: 'note', title: 'Note', content: 'café 🌱' }],
    focusStats: { '2026-01-02': 900 },
  });
  const state = loadRecords(db);
  assert.equal(state.lists[0].text, 'café 🌱');
  assert.equal(loadRecords(db).focus['2026-01-02'], 900);
  assert.deepEqual(loadRecords(db).lists, state.lists);
});
test('v2 migration preserves order, a check-in writes just one record and deletes leave no orphans', () => {
  const { db, writes, seed, snapshot } = setup();
  const day = '2026-12-17';
  const state = initialData();
  state.habits = Array.from({ length: 500 }, (_, i) => habit('book-' + i));
  seed(2, state);
  const before = loadRecords(db);
  writes.length = 0;
  const next = record(before, 'book-99', day, 1, day);
  saveRecords(db, next, before);
  assert.deepEqual(writes, ['habits/book-99']);
  assert.deepEqual(loadRecords(db), next);
  const edit = { ...next, habits: [next.habits[99], next.habits[51]] };
  saveRecords(db, edit, next);
  assert.equal(
    snapshot().rows.some((r) => r.key === 'habits/book-0'),
    false,
  );
  assert.deepEqual(loadRecords(db), edit);
  saveRecords(db, initialData(), edit);
  assert.deepEqual(loadRecords(db), initialData());
  assert.equal(snapshot().rows.length, Object.keys(initialData()).length);
});
test('failed migration and aborted multi-record changes roll back every entry and the version', () => {
  const { db, seed, snapshot } = setup();
  const sample = { ...initialData(), habits: [habit('a')] };
  seed(2, sample);
  db.execSync(
    "CREATE TRIGGER reject BEFORE INSERT ON kv WHEN NEW.key='prefs' BEGIN SELECT RAISE(ABORT,'disk full'); END",
  );
  const before = snapshot();
  assert.throws(() => loadRecords(db), /disk full/);
  assert.deepEqual(snapshot(), before);
  db.execSync('DROP TRIGGER reject');
  const migrated = loadRecords(db);
  db.execSync(
    "CREATE TRIGGER reject BEFORE INSERT ON kv WHEN NEW.key='prefs' BEGIN SELECT RAISE(ABORT,'disk full'); END",
  );
  assert.throws(
    () =>
      saveRecords(
        db,
        { ...migrated, habits: [], prefs: { ...migrated.prefs, onboarded: true } },
        migrated,
      ),
    /disk full/,
  );
  assert.deepEqual(loadRecords(db), migrated);
});
test('missing, malformed and newer databases fail closed with original records intact', () => {
  for (const version of [0, 2, 3, 4]) {
    const { db, seed, snapshot } = setup();
    seed(version, { habits: ['unknown'] });
    const before = snapshot();
    assert.throws(() => loadRecords(db));
    assert.deepEqual(snapshot(), before);
  }
  const { db, seed, snapshot } = setup();
  seed(2, initialData());
  db.execSync("UPDATE kv SET value='{' WHERE key='lists'");
  const before = snapshot();
  assert.throws(() => loadRecords(db));
  assert.deepEqual(snapshot(), before);
});

// Habby 922f3ef wrote only changed keys as JSON with no version marker.
function upgradeAndReload(rows: Record<string, unknown>) {
  const { db, seed, snapshot } = setup();
  seed(0, rows);
  loadRecords(db);
  assert.equal(snapshot().version?.user_version, 3);
  return loadRecords(db);
}

test('a saved contract or focus history skips onboarding even without collection rows', () => {
  // AppContext granted a streak bonus before either starter collection was written.
  const firstLaunch = { points: 120, streak: 1, lastEarnedDate: '2026-03-08', earnedTodayIds: [] };
  assert.equal(upgradeAndReload(firstLaunch).prefs.onboarded, false);
  for (const activity of [
    { homePreferences: { onboardingCompleted: true } },
    { focusStats: { '2026-03-08': 1500 } },
  ]) {
    const saved = upgradeAndReload({ ...firstLaunch, ...activity });
    assert.equal(saved.prefs.onboarded, true);
    assert.deepEqual(saved.habits, []);
    assert.deepEqual(saved.lists, []);
  }
});

test('starter dates and former counter quantities survive SQLite upgrade, edits and restore', () => {
  const { db, seed } = setup();
  const createdAt = '2020-01-01';
  seed(0, {
    habits: [
      { id: 'h_default_1', title: 'Read', createdAt, checkedDays: {} },
      {
        id: 'h_default_2',
        title: 'Water',
        createdAt,
        habitType: 'check',
        counterUnit: 'glasses',
        counters: { '2026-03-02': { 6: 4 } },
      },
      {
        id: 'h_default_3',
        title: 'Meditate',
        createdAt,
        habitType: 'timer',
        timerMinutes: 10,
        checkedDays: { '2026-03-09': [0] },
        counters: { '2026-03-09': { 0: 3 } },
      },
    ],
    focusStats: { '2026-03-09': 600 },
    points: 120,
  });
  loadRecords(db);
  const reopened = loadRecords(db);
  const edited = record(reopened, 'h_default_2', '2026-03-09', 1, '2026-03-09');
  saveRecords(db, edited, reopened);
  const restored = importData(exportData(loadRecords(db)));
  const other = setup();
  saveRecords(other.db, restored, loadRecords(other.db));
  const saved = loadRecords(other.db);
  for (const { habits, focus } of [reopened, saved]) {
    assert.ok(habits.every((h) => h.rules[0].from === '2026-03-08'));
    assert.equal(progress(habits, '2026-03-07').total, 0);
    assert.equal(progress(habits, '2026-03-08').complete, 0);
    assert.equal('legacyCounts' in habits[0], false);
    assert.deepEqual(habits[1].legacyCounts, { unit: 'glasses', log: { '2026-03-08': 4 } });
    assert.deepEqual(habits[2].legacyCounts, { unit: 'times', log: { '2026-03-09': 3 } });
    assert.deepEqual(habits[2].log, { '2026-03-09': 10 });
    assert.deepEqual(focus, { '2026-03-09': 600 });
  }
  assert.deepEqual(reopened.habits[1].log, {});
  assert.deepEqual(saved.habits[1].log, { '2026-03-09': 1 });
  assert.equal(points(reopened), 120);
  assert.equal(points(saved), 130);
});

test('invalid converted counts leave the original Habby rows intact', () => {
  const { db, seed, snapshot } = setup();
  seed(0, {
    habits: [{ title: 'Read', habitType: 'timer', counters: { '2026-03-02': { 1: -1 } } }],
  });
  const before = snapshot();
  assert.throws(() => loadRecords(db), /Invalid legacy count/);
  assert.deepEqual(snapshot(), before);
});

test('editing a routine in Habby left the habit goal and daily focus totals independent', () => {
  // Settings changed focusTasks only. The timer recorded seconds separately from checkmarks.
  const meditation = { id: 'focus-meditation', name: 'Meditation', focus: 15, break: 3 };
  const saved = upgradeAndReload({
    habits: [
      {
        id: 'h_default_3',
        title: 'Meditation',
        subtitle: 'Everyday',
        iconName: 'heart',
        color: '#364F6B',
        habitType: 'timer',
        timerHours: 0,
        timerMinutes: 10,
        linkedRoutineId: meditation.id,
        timerElapsed: {},
        createdAt: '2020-01-01',
        checkedDays: { '2026-03-02': [6], '2026-03-09': [0] },
      },
    ],
    focusTasks: [meditation, { id: 'focus-custom', name: 'Custom', focus: 25, break: 5 }],
    focusStats: { '2026-03-08': 600, '2026-03-09': 900 },
  });
  const [habit] = saved.habits;
  assert.deepEqual(
    saved.routines.find((r) => r.id === habit.routineId),
    meditation,
  );
  assert.equal(habit.rules[0].target, 10);
  assert.equal(habit.rules[0].from, '2026-03-08');
  assert.equal('legacyCounts' in habit, false);
  assert.deepEqual(habit.log, { '2026-03-08': 10, '2026-03-09': 10 });
  assert.deepEqual(saved.focus, { '2026-03-08': 600, '2026-03-09': 900 });
});
