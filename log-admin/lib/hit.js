/**
 * Takes one report from the personal website. Each report is the whole visit so far, so a
 * lost or repeated one does no harm.
 */
import { NOTHING, readReport, readSource, text, whole } from "./visitor.js";

const SITE_ORIGINS = new Set(["https://cooperliang.top", "https://www.cooperliang.top"]);
const MAX_VISIT_MS = 12 * 3_600_000;
const MAX_NEW_VISITS_PER_DAY = 3000;

/** Only the address itself is kept; everything after "?" can carry private tokens. */
export function cleanUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "mailto:" || url.protocol === "tel:") return url.protocol;
    if (!/^https?:$/.test(url.protocol)) return null;
    return `${url.hostname}${url.pathname}`.slice(0, 160);
  } catch {
    return null;
  }
}

const PAGE = /^[a-z0-9][a-z0-9/_-]{0,79}$/;

export async function recordHit(request, db) {
  const local = new URL(request.url).hostname === "localhost";
  if (!local && !SITE_ORIGINS.has(request.headers.get("origin") ?? "")) return new Response(null, { status: 403 });
  const sender = await readReport(request, db);
  if (sender.answer) return sender.answer;
  const { body, bot } = sender;

  const now = Date.now();
  let visit = await db.prepare("SELECT started_at, visitor FROM visits WHERE id = ?").bind(body.v).first();
  if (visit && visit.visitor !== body.u) return new Response(null, { status: 409 });

  if (!visit) {
    const load = await db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM visits WHERE started_at > ?1) AS today,
                (SELECT COUNT(*) FROM visits WHERE visitor = ?2) AS before`,
      )
      .bind(now - 86_400_000, body.u)
      .first();
    if (load.today >= MAX_NEW_VISITS_PER_DAY) return NOTHING();
    visit = { started_at: now - whole(body.e, MAX_VISIT_MS) };
    await db
      .prepare(
        `INSERT INTO visits (id, visitor, nth, started_at, last_at, country, region, city, lat, lng, device, browser, lang, source, bot)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      )
      .bind(
        body.v, body.u, load.before + 1, visit.started_at, now,
        sender.country, sender.region, sender.city, sender.lat, sender.lng,
        sender.device, sender.browser, text(body.l, 12), readSource(text(body.r, 500), sender.browser), bot,
      )
      .run();
  }

  const longest = now - visit.started_at + 5000;
  const at = (offset) => visit.started_at + whole(offset, now - visit.started_at);
  const views = (Array.isArray(body.p) ? body.p : [])
    .slice(-60)
    .filter((view) => Array.isArray(view) && PAGE.test(view[1]))
    .map(([seq, page, offset, ms]) => [whole(seq, 500), page, at(offset), whole(ms, longest)]);
  const clicks = (Array.isArray(body.c) ? body.c : [])
    .slice(-30)
    .filter((click) => Array.isArray(click) && PAGE.test(click[1]))
    .map(([seq, page, url, offset]) => [whole(seq, 200), page, cleanUrl(url), at(offset)])
    .filter((click) => click[2]);

  const work = [
    // A decision made by hand in the log stays; otherwise the first real movement settles it.
    db
      .prepare("UPDATE visits SET last_at = ?1, ms = MAX(ms, ?2), bot = CASE WHEN judged = 1 THEN bot ELSE MIN(bot, ?3) END WHERE id = ?4")
      .bind(now, whole(body.m, longest), bot, body.v),
  ];
  if (views.length) {
    work.push(
      db
        .prepare(
          `INSERT INTO views (visit, seq, page, at, ms)
           SELECT ?1, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]')
           FROM json_each(?2) WHERE true
           ON CONFLICT (visit, seq) DO UPDATE SET ms = excluded.ms WHERE excluded.ms > ms AND excluded.page = page`,
        )
        .bind(body.v, JSON.stringify(views)),
    );
  }
  if (clicks.length) {
    work.push(
      db
        .prepare(
          `INSERT INTO clicks (visit, seq, page, url, at)
           SELECT ?1, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]')
           FROM json_each(?2) WHERE true
           ON CONFLICT (visit, seq) DO NOTHING`,
        )
        .bind(body.v, JSON.stringify(clicks)),
    );
  }
  await db.batch(work);
  return NOTHING();
}
