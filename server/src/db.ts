import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseSyncT } from 'node:sqlite';

// Loaded via require so bundlers keep the `node:` prefix of this builtin.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

let db: DatabaseSyncT | null = null;

/** Node's built-in SQLite in /tmp (writable on Vercel). Each visitor workspace is seeded on first use. */
export function getDb(): DatabaseSyncT {
  if (db) return db;
  db = new DatabaseSync(process.env.SQLITE_FILE || '/tmp/hammock.db');
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS policies (ws TEXT PRIMARY KEY, name TEXT NOT NULL, calendar TEXT NOT NULL, annual_days REAL NOT NULL, accrual TEXT NOT NULL,
      carryover_cap REAL NOT NULL, start_year INTEGER NOT NULL, start_balance REAL NOT NULL, sick_days REAL NOT NULL, max_negative REAL NOT NULL, workdays TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS entries (id INTEGER PRIMARY KEY AUTOINCREMENT, ws TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, type TEXT NOT NULL,
      half_day INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS entries_ws ON entries(ws, start);
    CREATE TABLE IF NOT EXISTS custom_holidays (id INTEGER PRIMARY KEY AUTOINCREMENT, ws TEXT NOT NULL, date TEXT NOT NULL, name TEXT NOT NULL, UNIQUE(ws, date));
  `);
  return db;
}
