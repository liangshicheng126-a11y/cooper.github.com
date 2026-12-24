/**
 * Takes one report from public/visit.js, which runs on the other sites: which site, and how
 * long someone has had it on screen so far. A repeated or lost report does no harm.
 */
import { siteFor } from "../public/sites.js";
import { NOTHING, readReport, readSource, text, whole } from "./visitor.js";

const MAX_STAY_MS = 12 * 3_600_000;
const MAX_NEW_STAYS_PER_DAY = 3000;

/** The browser itself says which site is asking; only the folder comes from the report. */
function askingSite(request, body, local) {
  try {
    const { protocol, hostname } = new URL(local ? text(body.o, 80) : (request.headers.get("origin") ?? ""));
    const site = protocol === "https:" ? siteFor(hostname, text(body.p, 80)) : undefined;
    return site?.key === "cooper" ? undefined : site;
  } catch {
    return undefined;
  }
}

export async function recordStay(request, db) {
  const local = new URL(request.url).hostname === "localhost";
  const sender = await readReport(request, db);
  if (sender.answer) return sender.answer;
  const { body, bot } = sender;
  const site = askingSite(request, body, local);
  if (!site) return new Response(null, { status: 403 });

  const now = Date.now();
  let stay = await db.prepare("SELECT started_at, visitor, site FROM stays WHERE id = ?").bind(body.v).first();
  if (stay && (stay.visitor !== body.u || stay.site !== site.key)) return new Response(null, { status: 409 });
  if (!stay) {
    const { today } = await db.prepare("SELECT COUNT(*) AS today FROM stays WHERE started_at > ?").bind(now - 86_400_000).first();
    if (today >= MAX_NEW_STAYS_PER_DAY) return NOTHING();
    stay = { started_at: now - whole(body.e, MAX_STAY_MS) };
    const source = body.f === 1 ? "site" : readSource(text(body.r, 500), sender.browser, /^$/);
    const from = source.slice(4);
    await db
      .prepare(
        `INSERT INTO stays (id, site, visitor, started_at, last_at, country, region, city, device, browser, source, bot)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      )
      .bind(
        body.v, site.key, body.u, stay.started_at, now,
        sender.country, sender.region, sender.city, sender.device, sender.browser,
        site.hosts.includes(from) ? "direct" : /(^|\.)cooperliang\.top$/.test(from) ? "site" : source, bot,
      )
      .run();
  }
  await db
    .prepare("UPDATE stays SET last_at = ?1, ms = MAX(ms, ?2), bot = CASE WHEN judged = 1 THEN bot ELSE MIN(bot, ?3) END WHERE id = ?4")
    .bind(now, whole(body.m, now - stay.started_at + 5000), bot, body.v)
    .run();
  return NOTHING();
}
