/** Tables are made on first use, so a new database needs no manual setup. */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS visits (
    id TEXT PRIMARY KEY, visitor TEXT NOT NULL, nth INTEGER NOT NULL DEFAULT 1,
    started_at INTEGER NOT NULL, last_at INTEGER NOT NULL, ms INTEGER NOT NULL DEFAULT 0,
    country TEXT, region TEXT, city TEXT, device TEXT, browser TEXT, lang TEXT,
    source TEXT NOT NULL DEFAULT 'direct', owner INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS visits_started ON visits (started_at)`,
  `CREATE INDEX IF NOT EXISTS visits_visitor ON visits (visitor)`,
  `CREATE TABLE IF NOT EXISTS views (
    visit TEXT NOT NULL, seq INTEGER NOT NULL, page TEXT NOT NULL,
    at INTEGER NOT NULL, ms INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (visit, seq)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS clicks (
    visit TEXT NOT NULL, seq INTEGER NOT NULL, page TEXT NOT NULL,
    url TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (visit, seq)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS updates (
    sha TEXT PRIMARY KEY, at INTEGER NOT NULL, project TEXT NOT NULL,
    kind TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '')`,
  `CREATE INDEX IF NOT EXISTS updates_at ON updates (at)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_fails (ip TEXT NOT NULL, at INTEGER NOT NULL)`,
];

export async function withTables(db, work) {
  try {
    return await work();
  } catch (error) {
    if (!/no such table/i.test(String(error?.message ?? error))) throw error;
    await db.batch(SCHEMA.map((sql) => db.prepare(sql)));
    return work();
  }
}
