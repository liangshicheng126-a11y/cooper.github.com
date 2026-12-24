/** Tables are made and brought up to date on first use, so no manual setup is needed. */
const TABLES = [
  `CREATE TABLE IF NOT EXISTS visits (
    id TEXT PRIMARY KEY, visitor TEXT NOT NULL, nth INTEGER NOT NULL DEFAULT 1,
    started_at INTEGER NOT NULL, last_at INTEGER NOT NULL, ms INTEGER NOT NULL DEFAULT 0,
    country TEXT, region TEXT, city TEXT, device TEXT, browser TEXT, lang TEXT,
    source TEXT NOT NULL DEFAULT 'direct', owner INTEGER NOT NULL DEFAULT 0,
    lat REAL, lng REAL, judged INTEGER NOT NULL DEFAULT 0, bot INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS visits_started ON visits (started_at)`,
  `CREATE INDEX IF NOT EXISTS visits_visitor ON visits (visitor)`,
  `CREATE TABLE IF NOT EXISTS views (
    visit TEXT NOT NULL, seq INTEGER NOT NULL, page TEXT NOT NULL,
    at INTEGER NOT NULL, ms INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (visit, seq)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS clicks (
    visit TEXT NOT NULL, seq INTEGER NOT NULL, page TEXT NOT NULL,
    url TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (visit, seq)) WITHOUT ROWID`,
  // Time spent inside the other sites, reported by public/visit.js.
  `CREATE TABLE IF NOT EXISTS stays (
    id TEXT PRIMARY KEY, site TEXT NOT NULL, visitor TEXT NOT NULL,
    started_at INTEGER NOT NULL, last_at INTEGER NOT NULL, ms INTEGER NOT NULL DEFAULT 0,
    country TEXT, region TEXT, city TEXT, device TEXT, browser TEXT,
    source TEXT NOT NULL DEFAULT 'direct', judged INTEGER NOT NULL DEFAULT 0, bot INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS stays_started ON stays (started_at)`,
  `CREATE INDEX IF NOT EXISTS stays_visitor ON stays (visitor)`,
  // Browsers that belong to the owner: never recorded, never shown.
  `CREATE TABLE IF NOT EXISTS own (
    visitor TEXT PRIMARY KEY, at INTEGER NOT NULL, how TEXT NOT NULL DEFAULT 'signed-in',
    country TEXT, region TEXT, city TEXT, device TEXT, browser TEXT)`,
  `CREATE TABLE IF NOT EXISTS updates (
    sha TEXT PRIMARY KEY, at INTEGER NOT NULL, project TEXT NOT NULL,
    kind TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '')`,
  `CREATE INDEX IF NOT EXISTS updates_at ON updates (at)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_fails (ip TEXT NOT NULL, at INTEGER NOT NULL)`,
];

/**
 * Columns added after the first version. `bot` goes last: once it is there, all of them are.
 * `then` looks once at the visits that were recorded before the column existed.
 */
const COLUMNS = [
  { add: "ALTER TABLE visits ADD COLUMN lat REAL" },
  { add: "ALTER TABLE visits ADD COLUMN lng REAL" },
  { add: "ALTER TABLE visits ADD COLUMN judged INTEGER NOT NULL DEFAULT 0" },
  {
    add: "ALTER TABLE visits ADD COLUMN bot INTEGER NOT NULL DEFAULT 0",
    then: `UPDATE visits SET bot = 1 WHERE device = 'linux'
           AND (SELECT COUNT(DISTINCT page) FROM views WHERE visit = visits.id) < 2`,
  },
];

const OLD = /no such table|no such column|has no column named/i;

async function bringUpToDate(db) {
  await db.batch(TABLES.map((sql) => db.prepare(sql)));
  for (const { add, then } of COLUMNS) {
    try {
      await db.prepare(add).run();
      if (then) await db.prepare(then).run();
    } catch (error) {
      if (!/duplicate column/i.test(String(error?.message ?? error))) throw error;
    }
  }
  await db
    .prepare(
      `INSERT OR IGNORE INTO own (visitor, at, country, region, city, device, browser)
       SELECT visitor, MAX(started_at), country, region, city, device, browser FROM visits WHERE owner = 1 GROUP BY visitor`,
    )
    .run();
}

export async function withTables(db, work) {
  try {
    return await work();
  } catch (error) {
    if (!OLD.test(String(error?.message ?? error))) throw error;
    await bringUpToDate(db);
    return work();
  }
}
