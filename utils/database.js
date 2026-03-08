import * as SQLite from "expo-sqlite";

// ─────────────────────────────────────────────────────────────────────────────
// Single key-value table. Fast reads (sync), simple API.
// ─────────────────────────────────────────────────────────────────────────────

let db = null;

function getDB() {
  if (!db) {
    db = SQLite.openDatabaseSync("habby.db");
    db.execSync(
      `CREATE TABLE IF NOT EXISTS kv (
        key   TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );`
    );
  }
  return db;
}

// ── Read ────────────────────────────────────────────────────────────────────
export function getItem(key) {
  try {
    const row = getDB().getFirstSync("SELECT value FROM kv WHERE key = ?;", [key]);
    return row ? JSON.parse(row.value) : null;
  } catch (e) {
    console.warn("[DB] getItem error:", key, e);
    return null;
  }
}

// ── Write ───────────────────────────────────────────────────────────────────
export function setItem(key, value) {
  try {
    getDB().runSync(
      "INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?);",
      [key, JSON.stringify(value)]
    );
  } catch (e) {
    console.warn("[DB] setItem error:", key, e);
  }
}

// ── Delete ──────────────────────────────────────────────────────────────────
export function removeItem(key) {
  try {
    getDB().runSync("DELETE FROM kv WHERE key = ?;", [key]);
  } catch (e) {
    console.warn("[DB] removeItem error:", key, e);
  }
}

// ── Bulk read (returns object) ──────────────────────────────────────────────
export function getAll() {
  try {
    const rows = getDB().getAllSync("SELECT key, value FROM kv;");
    const data = {};
    for (const row of rows) {
      try {
        data[row.key] = JSON.parse(row.value);
      } catch {
        data[row.key] = row.value;
      }
    }
    return data;
  } catch (e) {
    console.warn("[DB] getAll error:", e);
    return {};
  }
}

// ── Nuke (for debugging) ───────────────────────────────────────────────────
export function clearAll() {
  try {
    getDB().execSync("DELETE FROM kv;");
  } catch (e) {
    console.warn("[DB] clearAll error:", e);
  }
}
