/** What the log shows: numbers for a period, the visits themselves, and the daily update record. */

const DAY = 86_400_000;
const LIVE_MS = 40_000;
const PAGE_SIZE = 15;

const number = (params, name, fallback, min, max) => {
  const raw = params.get(name);
  const value = raw === null || raw === "" ? NaN : Number(raw);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
};

function readRange(params) {
  const now = Date.now();
  const to = number(params, "to", now + DAY, 0, now + DAY);
  return {
    from: number(params, "from", now - 7 * DAY, 0, now),
    to,
    tz: number(params, "tz", 0, -840, 840) * 60_000,
    mine: params.get("mine") === "1" ? 1 : 0,
  };
}

export async function getSummary(db, params) {
  const { from, to, tz, mine } = readRange(params);
  const unit = params.get("unit") === "hour" ? 3_600_000 : DAY;
  const until = Math.min(to, Date.now());
  // The same stretch one period earlier, e.g. yesterday up to this hour.
  const span = number(params, "span", until - from, 0, 400 * DAY);
  const inRange = "started_at >= ?1 AND started_at < ?2 AND owner <= ?3";
  const bind = (sql, ...more) => db.prepare(sql).bind(from, to, mine, ...more);

  const [totals, before, days, pages, places, sources, clicks, live] = await db.batch([
    bind(`SELECT COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS visits, COALESCE(SUM(ms), 0) AS ms FROM visits WHERE ${inRange}`),
    db
      .prepare("SELECT COUNT(DISTINCT visitor) AS visitors FROM visits WHERE started_at >= ?1 AND started_at < ?2 AND owner <= ?3")
      .bind(from - span, until - span, mine),
    bind(
      `SELECT CAST((started_at + ?4) / ?5 AS INTEGER) AS slot, COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS visits
       FROM visits WHERE ${inRange} GROUP BY slot ORDER BY slot`,
      tz,
      unit,
    ),
    bind(
      `SELECT views.page AS key, SUM(views.ms) AS ms, COUNT(DISTINCT views.visit) AS visits
       FROM views JOIN visits ON visits.id = views.visit WHERE ${inRange} GROUP BY views.page ORDER BY ms DESC LIMIT 20`,
    ),
    bind(
      `SELECT country, region, city, COUNT(DISTINCT visitor) AS visitors FROM visits
       WHERE ${inRange} GROUP BY country, region, city ORDER BY visitors DESC, COUNT(*) DESC LIMIT 20`,
    ),
    bind(`SELECT source AS key, COUNT(*) AS visits FROM visits WHERE ${inRange} GROUP BY source ORDER BY visits DESC LIMIT 20`),
    bind(
      `SELECT clicks.url AS key, COUNT(*) AS times, COUNT(DISTINCT visits.visitor) AS visitors
       FROM clicks JOIN visits ON visits.id = clicks.visit WHERE ${inRange} GROUP BY clicks.url ORDER BY times DESC LIMIT 20`,
    ),
    db.prepare("SELECT COUNT(DISTINCT visitor) AS n FROM visits WHERE last_at > ?1 AND owner <= ?2").bind(Date.now() - LIVE_MS, mine),
  ]);
  return {
    totals: { ...totals.results[0], clicks: clicks.results.reduce((sum, row) => sum + row.times, 0) },
    before: before.results[0].visitors,
    days: days.results,
    pages: pages.results,
    places: places.results,
    sources: sources.results,
    clicks: clicks.results,
    live: live.results[0].n,
  };
}

const FILTERS = {
  visitor: "visitor = ?",
  source: "source = ?",
  page: "id IN (SELECT visit FROM views WHERE page = ?)",
  click: "id IN (SELECT visit FROM clicks WHERE url = ?)",
};

export async function getVisits(db, params) {
  const { from, to, mine } = readRange(params);
  const visitor = params.get("visitor");
  const where = ["started_at < ?", "owner <= ?"];
  const values = [number(params, "before", to, 0, to), visitor ? 1 : mine];
  // One visitor's list shows everything they ever did, not only the chosen period.
  if (!visitor) {
    where.push("started_at >= ?");
    values.push(from);
  }
  for (const [name, condition] of Object.entries(FILTERS)) {
    const value = params.get(name);
    if (!value) continue;
    where.push(condition);
    values.push(value.slice(0, 200));
  }
  if (params.has("place")) {
    const [country = "", region = "", city = ""] = params.get("place").slice(0, 200).split("|");
    where.push("country = ? AND region = ? AND city = ?");
    values.push(country, region, city);
  }

  const { results } = await db
    .prepare(
      `SELECT id, visitor, nth, started_at, last_at, ms, country, region, city, device, browser, source, owner
       FROM visits WHERE ${where.join(" AND ")} ORDER BY started_at DESC LIMIT ${PAGE_SIZE + 1}`,
    )
    .bind(...values)
    .all();
  const visits = results.slice(0, PAGE_SIZE);
  if (visits.length) {
    const ids = JSON.stringify(visits.map((visit) => visit.id));
    const [views, clicks] = await db.batch([
      db.prepare("SELECT visit, page, at, ms FROM views WHERE visit IN (SELECT value FROM json_each(?)) ORDER BY seq").bind(ids),
      db.prepare("SELECT visit, page, url, at FROM clicks WHERE visit IN (SELECT value FROM json_each(?)) ORDER BY seq").bind(ids),
    ]);
    const byId = new Map(visits.map((visit) => [visit.id, Object.assign(visit, { views: [], clicks: [] })]));
    views.results.forEach(({ visit, ...view }) => byId.get(visit).views.push(view));
    clicks.results.forEach(({ visit, ...click }) => byId.get(visit).clicks.push(click));
  }
  return { visits, more: results.length > PAGE_SIZE, now: Date.now(), liveMs: LIVE_MS };
}

export async function getUpdates(db, params) {
  const { tz } = readRange(params);
  const [updates, days] = await db.batch([
    db.prepare("SELECT sha, at, project, kind, title, detail FROM updates ORDER BY at DESC LIMIT 5000"),
    db
      .prepare(
        `SELECT CAST((started_at + ?1) / ${DAY} AS INTEGER) AS slot, COUNT(DISTINCT visitor) AS visitors
         FROM visits WHERE owner = 0 GROUP BY slot`,
      )
      .bind(tz),
  ]);
  return { updates: updates.results, days: days.results };
}

const PROJECTS = new Set(["site", "niuniu", "xinggui"]);
const KINDS = new Set(["feat", "fix", "style", "perf", "change", "revert", "upkeep"]);

export async function saveUpdates(db, body) {
  const rows = (Array.isArray(body?.updates) ? body.updates : [])
    .slice(0, 300)
    .filter(
      (row) =>
        /^[a-f0-9]{40}$/.test(row?.sha ?? "") && Number.isInteger(row.at) && PROJECTS.has(row.project) &&
        KINDS.has(row.kind) && typeof row.title === "string" && typeof row.detail === "string",
    )
    .map((row) => [row.sha, row.at, row.project, row.kind, row.title.slice(0, 300), row.detail.slice(0, 1500)]);
  if (!rows.length) return { saved: 0 };
  await db
    .prepare(
      `INSERT INTO updates (sha, at, project, kind, title, detail)
       SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'),
              json_extract(value, '$[3]'), json_extract(value, '$[4]'), json_extract(value, '$[5]')
       FROM json_each(?) WHERE true
       ON CONFLICT (sha) DO UPDATE SET project = excluded.project, kind = excluded.kind, title = excluded.title, detail = excluded.detail`,
    )
    .bind(JSON.stringify(rows))
    .run();
  return { saved: rows.length };
}
