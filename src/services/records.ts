import { dataSchema, type Data } from '../domain/model';
import { migrate } from '../domain/migration';

// Keep the SQLite boundary narrow so the transaction and migration code can
// also run against real SQLite in the headless test suite.
export interface Database {
  getFirstSync<T>(sql: string): T | null;
  getAllSync<T>(sql: string): T[];
  execSync(sql: string): void;
  runSync(sql: string, ...params: string[]): unknown;
  withTransactionSync(action: () => void): void;
}

const schema = 3;
const split = ['habits', 'lists'] as const;
type Group = (typeof split)[number];
const scalar = ['routines', 'prefs', 'photos', 'focus', 'session'] as const;

function write(db: Database, key: string, item: unknown) {
  db.runSync('INSERT OR REPLACE INTO kv(key,value) VALUES(?,?)', key, JSON.stringify(item));
}

// Store order separately from the JSON for each habit or list. A check-in
// should never need to serialize a user's other logs, lists or notes.
function saveGroup(db: Database, key: Group, current: Data, previous?: Data) {
  const rows = current[key];
  const before = previous?.[key];
  if (before === rows) return;
  const old = new Map<string, { id: string }>();
  if (before) for (const item of before) old.set(item.id, item);
  let reordered = before?.length !== rows.length;
  for (const [index, item] of rows.entries()) {
    if (item.id !== before?.[index]?.id) reordered = true;
    if (old.get(item.id) !== item) write(db, key + '/' + item.id, item);
    old.delete(item.id);
  }
  for (const removed of old.keys()) db.runSync('DELETE FROM kv WHERE key=?', key + '/' + removed);
  if (reordered)
    write(
      db,
      key,
      rows.map((item) => item.id),
    );
}

export function saveRecords(db: Database, current: Data, previous?: Data) {
  db.withTransactionSync(() => {
    if (!previous) db.execSync('DELETE FROM kv; PRAGMA user_version=' + schema);
    for (const key of split) saveGroup(db, key, current, previous);
    for (const key of scalar) {
      if (!previous || current[key] !== previous[key]) write(db, key, current[key]);
    }
  });
}

function unpack(values: Map<string, unknown>) {
  for (const key of split) {
    const order = values.get(key);
    if (!Array.isArray(order)) throw Error('Missing collection');
    const rows = order.map((id) => {
      if (typeof id !== 'string') throw Error('Invalid record ID');
      const rowKey = key + '/' + id;
      const row = values.get(rowKey);
      if (!row || typeof row !== 'object' || !('id' in row) || row.id !== id)
        throw Error('Missing record');
      values.delete(rowKey);
      return row;
    });
    values.set(key, rows);
  }
  // Reject orphaned records rather than silently dropping data on the next save.
  return dataSchema.strict().parse(Object.fromEntries(values));
}

export function loadRecords(db: Database): Data {
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version;
  if (version === undefined || version < 0 || version > schema)
    throw Error('Unsupported Flow database version');
  db.execSync(
    'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS kv(key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)',
  );
  const rows = db.getAllSync<{ key: string; value: string }>('SELECT key,value FROM kv');
  const values = new Map<string, unknown>();
  for (const { key, value } of rows) values.set(key, JSON.parse(value));
  if (version === schema) return unpack(values);
  // The old key-value snapshot is untouched until every entry validates.
  const old = Object.fromEntries(values);
  const current = version === 2 ? dataSchema.strict().parse(old) : migrate(old);
  saveRecords(db, current);
  return current;
}
