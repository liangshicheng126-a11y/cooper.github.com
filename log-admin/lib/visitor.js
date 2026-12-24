/**
 * What every report has in common: who may send one, how often, and what is read from it.
 * No IP address, name or other personal detail is stored.
 */
import { isOwner } from "./auth.js";

const MAX_BODY = 12_000;
const PER_MINUTE = 60;
const CRAWLER = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|monitor|curl|wget|python/i;
/** Networks that rent out servers. People sit behind them too, with a VPN, so this alone decides nothing. */
const SERVERS =
  /amazon|aws|google|microsoft|azure|digitalocean|ovh|hetzner|linode|akamai|vultr|choopa|constant company|oracle|alibaba|aliyun|tencent|huawei cloud|contabo|m247|datacamp|leaseweb|cloudflare|fastly|scaleway|hostinger|colocrossing|psychz|quadranet|zenlayer|censys|palo alto|facebook|meta platforms|bytedance|baidu|yandex/i;

const recent = new Map();
function tooFast(ip) {
  const now = Date.now();
  if (recent.size > 5000) recent.clear();
  const times = (recent.get(ip) ?? []).filter((t) => now - t < 60_000);
  times.push(now);
  recent.set(ip, times);
  return times.length > PER_MINUTE;
}

export const whole = (value, max) => Math.min(max, Math.max(0, Math.round(Number(value)) || 0));
export const text = (value, max) => (typeof value === "string" ? value.slice(0, max) : "");
/** A tenth of a degree is about the size of a city, no finer than the city name kept beside it. */
const degree = (value) => (value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Math.round(Number(value) * 10) / 10);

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

/** `here`: a referrer from the site itself says nothing about where the visitor came from. */
export function readSource(referrer, browser, here = /(^|\.)cooperliang\.top$/) {
  if (IN_APP.has(browser)) return `app:${browser}`;
  try {
    const { hostname, protocol } = new URL(referrer);
    if (protocol === "android-app:") return `ref:${hostname}`.slice(0, 80);
    if (!/^https?:$/.test(protocol) || here.test(hostname)) return "direct";
    return `ref:${hostname.replace(/^(www|m)\./, "")}`.slice(0, 80);
  } catch {
    return "direct";
  }
}

/**
 * Looks automatic: nobody ever touched, moved or typed anything, on a machine that is
 * usually a server. Anyone who does move is a person, whatever network they are on.
 */
const looksAutomatic = (touched, device, network) => (!touched && (device === "linux" || SERVERS.test(network)) ? 1 : 0);

export const NOTHING = () => new Response(null, { status: 204 });
const refuse = (status) => ({ answer: new Response(null, { status }) });

/** Returns `{ answer }` when there is nothing to record, otherwise everything known about the sender. */
export async function readReport(request, db) {
  const ua = request.headers.get("user-agent") ?? "";
  const local = new URL(request.url).hostname === "localhost";
  if (!ua || (CRAWLER.test(ua) && !local)) return { answer: NOTHING() };
  if (tooFast(request.headers.get("cf-connecting-ip") ?? "")) return refuse(429);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return refuse(413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return refuse(400);
  }
  if (!/^[a-z0-9]{20}$/.test(body?.v ?? "") || !/^[a-z0-9]{16}$/.test(body?.u ?? "")) return refuse(400);

  const cf = request.cf ?? {};
  const browser = readBrowser(ua);
  const device = readDevice(ua, whole(body.t, 20));
  const from = { country: text(cf.country, 4), region: text(cf.region, 60), city: text(cf.city, 60) };
  const sender = {
    body,
    browser,
    device,
    ...from,
    lat: degree(cf.latitude),
    lng: degree(cf.longitude),
    bot: looksAutomatic(body.h === 1, device, text(cf.asOrganization, 120)),
  };

  // The owner's own browsers are remembered once and never recorded.
  if (await isOwner(request, db)) {
    await db
      .prepare("INSERT OR IGNORE INTO own (visitor, at, country, region, city, device, browser) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(body.u, Date.now(), from.country, from.region, from.city, device, browser)
      .run();
    return { answer: NOTHING() };
  }
  if (await db.prepare("SELECT 1 FROM own WHERE visitor = ?").bind(body.u).first()) return { answer: NOTHING() };
  return sender;
}
