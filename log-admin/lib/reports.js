/** What the log shows: numbers for a period, the visits themselves, the other sites, and the daily update record. */
import { SITES, siteForClick } from "../public/sites.js";
import { text } from "./visitor.js";

const DAY = 86_400_000;
const LIVE_MS = 40_000;
const PAGE_SIZE = 15;
/** People kept per site; the totals beside them count everyone. */
const MAX_PEOPLE = 60;
/** The latest visitors named on the overview. */
const RECENT = 6;

/** The owner's own browsers never appear anywhere. */
const OTHERS = "visitor NOT IN (SELECT visitor FROM own)";

const number = (params, name, fallback, min, max) => {
  const raw = params.get(name);
  const value = raw === null || raw === "" ? NaN : Number(raw);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
};

function readRange(params) {
  const now = Date.now();
  return {
    from: number(params, "from", now - 7 * DAY, 0, now),
    to: number(params, "to", now + DAY, 0, now + DAY),
    tz: number(params, "tz", 0, -840, 840) * 60_000,
  };
}

/** How far into the website a visit got. The names are the only ones a request may ask for. */
const STEPS = {
  works: "id IN (SELECT visit FROM views WHERE page = 'portfolio' OR page LIKE 'portfolio/%')",
  cases:
    "(id IN (SELECT visit FROM views WHERE page LIKE 'portfolio/%') OR id IN (SELECT visit FROM clicks WHERE url NOT IN ('mailto:', 'tel:')))",
  contact: "(id IN (SELECT visit FROM views WHERE page = 'contact') OR id IN (SELECT visit FROM clicks WHERE url IN ('mailto:', 'tel:')))",
};

export async function getSummary(db, params, cf = {}) {
  const { from, to, tz } = readRange(params);
  const unit = params.get("unit") === "hour" ? 3_600_000 : DAY;
  const until = Math.min(to, Date.now());
  // The same stretch one period earlier, e.g. yesterday up to this hour.
  const span = number(params, "span", until - from, 0, 400 * DAY);
  const inRange = `started_at >= ?1 AND started_at < ?2 AND bot = 0 AND ${OTHERS}`;
  const bind = (sql, ...more) => db.prepare(sql).bind(from, to, ...more);
  const step = (condition) => `COUNT(DISTINCT CASE WHEN ${condition} THEN visitor END)`;

  const [totals, before, days, pages, places, sources, devices, clicks, live, edges, recent] = await db.batch([
    bind(
      `SELECT COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS visits, COALESCE(SUM(ms), 0) AS ms,
              ${step(STEPS.works)} AS works, ${step(STEPS.cases)} AS cases, ${step(STEPS.contact)} AS contact
       FROM visits WHERE ${inRange}`,
    ),
    db
      .prepare(`SELECT COUNT(DISTINCT visitor) AS visitors FROM visits WHERE ${inRange}`)
      .bind(from - span, until - span),
    bind(
      `SELECT CAST((started_at + ?3) / ?4 AS INTEGER) AS slot, COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS visits
       FROM visits WHERE ${inRange} GROUP BY slot ORDER BY slot`,
      tz,
      unit,
    ),
    bind(
      `SELECT views.page AS key, SUM(views.ms) AS ms, COUNT(DISTINCT views.visit) AS visits
       FROM views JOIN visits ON visits.id = views.visit WHERE ${inRange} GROUP BY views.page ORDER BY ms DESC LIMIT 20`,
    ),
    bind(
      `SELECT country, region, city, AVG(lat) AS lat, AVG(lng) AS lng, COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS visits,
              MAX(last_at) AS last_at
       FROM visits WHERE ${inRange} GROUP BY country, region, city ORDER BY visitors DESC, visits DESC LIMIT 60`,
    ),
    bind(`SELECT source AS key, COUNT(*) AS visits FROM visits WHERE ${inRange} GROUP BY source ORDER BY visits DESC LIMIT 20`),
    bind(`SELECT device AS key, COUNT(DISTINCT visitor) AS visitors FROM visits WHERE ${inRange} GROUP BY device ORDER BY visitors DESC`),
    bind(
      `SELECT clicks.url AS key, COUNT(*) AS times, COUNT(DISTINCT visits.visitor) AS visitors
       FROM clicks JOIN visits ON visits.id = clicks.visit WHERE ${inRange} GROUP BY clicks.url ORDER BY times DESC LIMIT 40`,
    ),
    db.prepare(`SELECT COUNT(DISTINCT visitor) AS n FROM visits WHERE last_at > ?1 AND bot = 0 AND ${OTHERS}`).bind(Date.now() - LIVE_MS),
    bind(
      `SELECT (SELECT MIN(started_at) FROM visits) AS first,
              (SELECT COUNT(*) FROM visits WHERE started_at >= ?1 AND started_at < ?2 AND bot = 1 AND ${OTHERS}) AS bots,
              (SELECT COUNT(*) FROM own) AS own`,
    ),
    // One row per person: their latest visit. With MAX(), SQLite takes the other columns from that visit.
    bind(
      `SELECT latest.*,
              (SELECT COUNT(DISTINCT page) FROM views WHERE visit = latest.id) AS seen,
              (SELECT page FROM views WHERE visit = latest.id GROUP BY page ORDER BY SUM(ms) DESC LIMIT 1) AS longest
       FROM (SELECT id, visitor, nth, MAX(started_at) AS started_at, last_at, ms, country, region, city, device, browser
             FROM visits WHERE ${inRange} GROUP BY visitor ORDER BY last_at DESC LIMIT ${RECENT}) AS latest
       ORDER BY latest.last_at DESC`,
    ),
  ]);
  const { works, cases, contact, ...sums } = totals.results[0];
  return {
    totals: { ...sums, clicks: clicks.results.reduce((sum, row) => sum + row.times, 0) },
    before: before.results[0].visitors,
    days: days.results,
    steps: { works, cases, contact },
    pages: pages.results,
    places: places.results,
    recent: recent.results,
    sources: sources.results,
    devices: devices.results,
    clicks: clicks.results,
    live: live.results[0].n,
    ...edges.results[0],
    now: Date.now(),
    liveMs: LIVE_MS,
    // Where the owner is reading this from: the lines on the globe lead here. It is not stored.
    here: Number.isFinite(Number(cf.latitude)) && cf.latitude !== undefined
      ? { country: text(cf.country, 4), region: text(cf.region, 60), city: text(cf.city, 60), lat: Number(cf.latitude), lng: Number(cf.longitude) }
      : null,
  };
}

const FILTERS = {
  visitor: "visitor = ?",
  source: "source = ?",
  page: "id IN (SELECT visit FROM views WHERE page = ?)",
  click: "id IN (SELECT visit FROM clicks WHERE url = ?)",
  places: "COALESCE(country, '') || '|' || COALESCE(region, '') || '|' || COALESCE(city, '') IN (SELECT value FROM json_each(?))",
  devices: "device IN (SELECT value FROM json_each(?))",
};
/** These two arrive as lists; anything else in their place would make the database refuse the question. */
const LISTS = new Set(["places", "devices"]);
const isList = (value) => {
  try {
    return Array.isArray(JSON.parse(value));
  } catch {
    return false;
  }
};

export async function getVisits(db, params) {
  const { from, to } = readRange(params);
  const visitor = params.get("visitor");
  const where = ["started_at < ?", OTHERS];
  const values = [number(params, "before", to, 0, to)];
  if (params.get("bots") !== "1") where.push("bot = 0");
  // One visitor's list shows everything they ever did, not only the chosen period.
  if (!visitor) {
    where.push("started_at >= ?");
    values.push(from);
  }
  for (const [name, condition] of Object.entries(FILTERS)) {
    const value = params.get(name);
    if (!value || (LISTS.has(name) && !isList(value))) continue;
    where.push(condition);
    values.push(value.slice(0, 2000));
  }
  const step = params.get("step");
  if (Object.hasOwn(STEPS, step ?? "")) where.push(STEPS[step]);

  const { results } = await db
    .prepare(
      `SELECT id, visitor, nth, started_at, last_at, ms, country, region, city, device, browser, source, bot
       FROM visits WHERE ${where.join(" AND ")} ORDER BY started_at DESC LIMIT ${PAGE_SIZE + 1}`,
    )
    .bind(...values)
    .all();
  const visits = results.slice(0, PAGE_SIZE);
  if (visits.length) {
    const ids = JSON.stringify(visits.map((visit) => visit.id));
    const people = JSON.stringify([...new Set(visits.map((visit) => visit.visitor))]);
    const [views, clicks, stays] = await db.batch([
      db.prepare("SELECT visit, page, at, ms FROM views WHERE visit IN (SELECT value FROM json_each(?)) ORDER BY seq").bind(ids),
      db.prepare("SELECT visit, page, url, at FROM clicks WHERE visit IN (SELECT value FROM json_each(?)) ORDER BY seq").bind(ids),
      db
        .prepare(
          `SELECT visitor, site, started_at, ms FROM stays
           WHERE visitor IN (SELECT value FROM json_each(?)) AND source = 'site' ORDER BY started_at LIMIT 1000`,
        )
        .bind(people),
    ]);
    const byId = new Map(visits.map((visit) => [visit.id, Object.assign(visit, { views: [], clicks: [] })]));
    views.results.forEach(({ visit, ...view }) => byId.get(visit).views.push(view));
    const free = [...stays.results];
    clicks.results
      .sort((a, b) => a.at - b.at)
      .forEach(({ visit, ...click }) => {
        // The stay that began right after this click, by the same visitor, in the site it leads to.
        const site = siteForClick(click.url)?.key;
        const who = byId.get(visit).visitor;
        const index = free.findIndex(
          (stay) => stay.site === site && stay.visitor === who && stay.started_at > click.at - 5000 && stay.started_at < click.at + 10 * 60_000,
        );
        byId.get(visit).clicks.push({ ...click, stayed: index < 0 ? null : free.splice(index, 1)[0].ms });
      });
  }
  return { visits, more: results.length > PAGE_SIZE, now: Date.now(), liveMs: LIVE_MS };
}

/** Every site of the owner's: how often it was opened, by whom, and how long they stayed. */
export async function getSites(db, params) {
  const { from, to } = readRange(params);
  const inRange = `started_at >= ?1 AND started_at < ?2 AND bot = 0 AND ${OTHERS}`;
  const bind = (sql) => db.prepare(sql).bind(from, to);
  const who = "country, region, city, device, browser";
  const [home, homePeople, stayTotals, stayPeople, clicks, first] = await db.batch([
    bind(`SELECT COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS visits, COALESCE(SUM(ms), 0) AS ms FROM visits WHERE ${inRange}`),
    // With MAX(), SQLite takes the other columns from the latest visit.
    bind(
      `SELECT visitor, ${who}, source, MAX(started_at) AS at, COUNT(*) AS visits, SUM(ms) AS ms FROM visits
       WHERE ${inRange} GROUP BY visitor ORDER BY at DESC LIMIT ${MAX_PEOPLE}`,
    ),
    bind(`SELECT site, COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS visits, COALESCE(SUM(ms), 0) AS ms FROM stays WHERE ${inRange} GROUP BY site`),
    bind(
      `SELECT site, visitor, ${who}, source, MAX(started_at) AS at, COUNT(*) AS visits, SUM(ms) AS ms,
              visitor IN (SELECT visitor FROM visits) AS known FROM stays
       WHERE ${inRange} GROUP BY site, visitor ORDER BY at DESC LIMIT 600`,
    ),
    bind(
      `SELECT clicks.url, visits.visitor, ${who}, MAX(clicks.at) AS at, COUNT(*) AS times
       FROM clicks JOIN visits ON visits.id = clicks.visit WHERE ${inRange} GROUP BY clicks.url, visits.visitor ORDER BY at DESC LIMIT 600`,
    ),
    db.prepare("SELECT MIN(started_at) AS first FROM stays"),
  ]);

  const sites = new Map(SITES.map(({ key }) => [key, { key, clicks: 0, visitors: 0, visits: 0, ms: 0, people: [] }]));
  Object.assign(sites.get("cooper"), home.results[0], { people: homePeople.results.map((person) => ({ ...person, known: 1 })) });
  stayTotals.results.forEach(({ site, ...sums }) => sites.has(site) && Object.assign(sites.get(site), sums));
  stayPeople.results.forEach(({ site, ...person }) => sites.get(site)?.people.push(person));

  const others = [];
  for (const { url, times, ...person } of clicks.results) {
    const site = sites.get(siteForClick(url)?.key);
    if (!site) {
      const known = others.find((row) => row.url === url);
      if (known) known.times += times;
      else others.push({ url, times });
      continue;
    }
    site.clicks += times;
    const known = site.people.find((row) => row.visitor === person.visitor);
    if (known) {
      known.clicks = (known.clicks ?? 0) + times;
    } else {
      // Clicked through, but the other site has nothing on them: opened before it kept time, or left at once.
      site.people.push({ ...person, source: "site", visits: 0, ms: null, clicks: times, known: 1 });
      site.visitors += 1;
    }
  }
  for (const site of sites.values()) site.people = site.people.sort((a, b) => b.at - a.at).slice(0, MAX_PEOPLE);
  return { sites: [...sites.values()], others: others.sort((a, b) => b.times - a.times).slice(0, 12), first: first.results[0].first };
}

const STATUS_MS = 10 * 60_000;

/** Whether each site opens right now. Asked at most every ten minutes, unless `fresh`. */
export async function getStatus(db, params) {
  const saved = await db.prepare("SELECT value FROM settings WHERE key = 'status'").first();
  const last = saved ? JSON.parse(saved.value) : null;
  if (last && Date.now() - last.at < (params.get("fresh") === "1" ? 20_000 : STATUS_MS)) return last;
  const sites = await Promise.all(
    SITES.map(async ({ key, url }) => {
      const started = Date.now();
      try {
        const response = await fetch(url, {
          redirect: "follow",
          headers: { "User-Agent": "Mozilla/5.0 (compatible; CooperLog/1.0; +https://cooperliang.top/)" },
          signal: AbortSignal.timeout(9000),
        });
        await response.body?.cancel();
        return { key, code: response.status, ms: Date.now() - started };
      } catch {
        return { key, code: 0, ms: Date.now() - started };
      }
    }),
  );
  const status = { at: Date.now(), sites };
  await db
    .prepare("INSERT INTO settings (key, value) VALUES ('status', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value")
    .bind(JSON.stringify(status))
    .run();
  return status;
}

const isVisitor = (value) => typeof value === "string" && /^[a-z0-9]{16}$/.test(value);

/** "This is me": from now on that browser is neither recorded nor shown. It can be taken back. */
export async function setOwn(db, body) {
  if (!isVisitor(body?.visitor)) return { error: "input" };
  if (body.own === false) {
    await db.prepare("DELETE FROM own WHERE visitor = ?").bind(body.visitor).run();
  } else {
    await db
      .prepare(
        `INSERT OR REPLACE INTO own (visitor, at, how, country, region, city, device, browser)
         SELECT ?1, ?2, 'button', country, region, city, device, browser FROM
           (SELECT started_at, country, region, city, device, browser FROM visits WHERE visitor = ?1
            UNION ALL SELECT started_at, country, region, city, device, browser FROM stays WHERE visitor = ?1)
         ORDER BY started_at DESC LIMIT 1`,
      )
      .bind(body.visitor, Date.now())
      .run();
  }
  return {};
}

export async function getOwn(db) {
  const { results } = await db
    .prepare("SELECT visitor, at, how, country, region, city, device, browser FROM own ORDER BY at DESC LIMIT 100")
    .all();
  return { own: results };
}

/** The owner's word on whether a visit was a person or a machine outweighs the guess. */
export async function setBot(db, body) {
  if (typeof body?.visit !== "string" || typeof body.bot !== "boolean") return { error: "input" };
  await db.prepare("UPDATE visits SET bot = ?, judged = 1 WHERE id = ?").bind(body.bot ? 1 : 0, body.visit).run();
  return {};
}

export async function getUpdates(db, params) {
  const { tz } = readRange(params);
  const [updates, days] = await db.batch([
    db.prepare("SELECT sha, at, project, kind, title, detail FROM updates ORDER BY at DESC LIMIT 5000"),
    db
      .prepare(
        `SELECT CAST((started_at + ?1) / ${DAY} AS INTEGER) AS slot, COUNT(DISTINCT visitor) AS visitors
         FROM visits WHERE bot = 0 AND ${OTHERS} GROUP BY slot`,
      )
      .bind(tz),
  ]);
  return { updates: updates.results, days: days.results };
}

const PROJECTS = new Set(["site", "niuniu", "xinggui", "log"]);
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
