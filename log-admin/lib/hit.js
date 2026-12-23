/**
 * Takes one report from the website. Each report is the whole visit so far, so a lost or
 * repeated one does no harm. No IP address, name or other personal detail is stored.
 */
import { isOwner } from "./auth.js";

const SITE_ORIGINS = new Set(["https://cooperliang.top", "https://www.cooperliang.top"]);
const MAX_BODY = 12_000;
const MAX_VISIT_MS = 12 * 3_600_000;
const MAX_NEW_VISITS_PER_DAY = 3000;
const PER_MINUTE = 60;
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|monitor|curl|wget|python/i;

const recent = new Map();
function tooFast(ip) {
  const now = Date.now();
  if (recent.size > 5000) recent.clear();
  const times = (recent.get(ip) ?? []).filter((t) => now - t < 60_000);
  times.push(now);
  recent.set(ip, times);
  return times.length > PER_MINUTE;
}

const whole = (value, max) => Math.min(max, Math.max(0, Math.round(Number(value)) || 0));
const text = (value, max) => (typeof value === "string" ? value.slice(0, max) : "");

export function readDevice(ua, touchPoints) {
  if (/iPhone|iPod/.test(ua)) return "iphone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return "ipad";
  if (/HarmonyOS|OpenHarmony/i.test(ua)) return "harmony";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "android" : "android-tablet";
  if (/Windows/.test(ua)) return "windows";
  if (/Macintosh|Mac OS X/.test(ua)) return "mac";
  if (/CrOS/.test(ua)) return "chromebook";
  return /Linux/.test(ua) ? "linux" : "other";
}

const BROWSERS = [
  ["wechat", /MicroMessenger/i], ["wecom", /wxwork/i], ["feishu", /Lark|Feishu/i], ["dingtalk", /DingTalk/i],
  ["qq", /\bQQ\//i], ["weibo", /Weibo/i], ["xiaohongshu", /xhsdiscover|XiaoHongShu/i], ["douyin", /aweme|BytedanceWebview/i],
  ["kakaotalk", /KAKAOTALK/i], ["naver", /NAVER\(inapp|NAVER/i], ["line", /\bLine\//i], ["instagram", /Instagram/i],
  ["facebook", /FBAN|FBAV/i], ["linkedin", /LinkedInApp/i],
  ["edge", /Edg(e|A|iOS)?\//], ["samsung", /SamsungBrowser/], ["whale", /Whale\//], ["opera", /OPR\/|Opera/],
  ["quark", /Quark/i], ["uc", /UCBrowser/i], ["qqbrowser", /MQQBrowser|QQBrowser/i], ["huawei", /HuaweiBrowser/i],
  ["miui", /MiuiBrowser/i], ["firefox", /Firefox|FxiOS/], ["chrome", /Chrome|CriOS/], ["safari", /Safari/],
];
/** Opened inside these apps, a visit has no referrer, but the app itself says where it came from. */
const IN_APP = new Set(["wechat", "wecom", "feishu", "dingtalk", "qq", "weibo", "xiaohongshu", "douyin",
  "kakaotalk", "naver", "line", "instagram", "facebook", "linkedin"]);

export function readBrowser(ua) {
  return BROWSERS.find(([, pattern]) => pattern.test(ua))?.[0] ?? "other";
}

export function readSource(referrer, browser) {
  if (IN_APP.has(browser)) return `app:${browser}`;
  try {
    const { hostname, protocol } = new URL(referrer);
    if (protocol === "android-app:") return `ref:${hostname}`.slice(0, 80);
    if (!/^https?:$/.test(protocol) || /(^|\.)cooperliang\.top$/.test(hostname)) return "direct";
    return `ref:${hostname.replace(/^(www|m)\./, "")}`.slice(0, 80);
  } catch {
    return "direct";
  }
}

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
  const done = new Response(null, { status: 204 });
  const local = new URL(request.url).hostname === "localhost";
  if (!local && !SITE_ORIGINS.has(request.headers.get("origin") ?? "")) return new Response(null, { status: 403 });

  const ua = request.headers.get("user-agent") ?? "";
  if (!ua || (BOT.test(ua) && !local)) return done;
  if (tooFast(request.headers.get("cf-connecting-ip") ?? "")) return new Response(null, { status: 429 });

  const raw = await request.text();
  if (raw.length > MAX_BODY) return new Response(null, { status: 413 });
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!/^[a-z0-9]{20}$/.test(body?.v ?? "") || !/^[a-z0-9]{16}$/.test(body?.u ?? "")) {
    return new Response(null, { status: 400 });
  }

  const now = Date.now();
  const elapsed = whole(body.e, MAX_VISIT_MS);
  const fromMe = await isOwner(request, db);
  let visit = await db.prepare("SELECT started_at, visitor, owner FROM visits WHERE id = ?").bind(body.v).first();
  if (visit && visit.visitor !== body.u) return new Response(null, { status: 409 });

  if (!visit) {
    const load = await db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM visits WHERE started_at > ?1) AS today,
                (SELECT COUNT(*) FROM visits WHERE visitor = ?2) AS before,
                (SELECT MAX(owner) FROM visits WHERE visitor = ?2) AS mine`,
      )
      .bind(now - 86_400_000, body.u)
      .first();
    if (load.today >= MAX_NEW_VISITS_PER_DAY) return done;
    const browser = readBrowser(ua);
    const cf = request.cf ?? {};
    visit = { started_at: now - elapsed, owner: fromMe || load.mine ? 1 : 0 };
    await db
      .prepare(
        `INSERT INTO visits (id, visitor, nth, started_at, last_at, country, region, city, device, browser, lang, source, owner)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      )
      .bind(
        body.v, body.u, load.before + 1, visit.started_at, now,
        text(cf.country, 4), text(cf.region, 60), text(cf.city, 60),
        readDevice(ua, whole(body.t, 20)), browser, text(body.l, 12), readSource(text(body.r, 500), browser), visit.owner,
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
    db.prepare("UPDATE visits SET last_at = ?, ms = MAX(ms, ?) WHERE id = ?").bind(now, whole(body.m, longest), body.v),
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
  // Signed in to the log on this browser: everything it ever visited was the owner.
  if (fromMe && !visit.owner) {
    work.push(db.prepare("UPDATE visits SET owner = 1 WHERE visitor = ?").bind(body.u));
  }
  await db.batch(work);
  return done;
}
