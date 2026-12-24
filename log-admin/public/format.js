/** 时间、时长和访客的写法，各个板块共用。 */
import { h } from "./dom.js";

export const DAY = 86_400_000;

export const two = (n) => String(n).padStart(2, "0");
export const clock = (ms, seconds) => {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}${seconds ? `:${two(d.getSeconds())}` : ""}`;
};
export const midnight = (ms) => new Date(ms).setHours(0, 0, 0, 0);
export const addDays = (ms, days) => {
  const d = new Date(ms);
  d.setDate(d.getDate() + days);
  return d.getTime();
};
const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const near = (ms) => ["今天", "昨天"][Math.round((midnight(Date.now()) - midnight(ms)) / DAY)];
export const shortDay = (ms) => `${new Date(ms).getMonth() + 1}月${new Date(ms).getDate()}日`;
export const dayName = (ms) => `${near(ms) ? `${near(ms)}，` : ""}${shortDay(ms)} ${WEEK[new Date(ms).getDay()]}`;
/** 刚才那一天的简短写法：今天 11:36、昨天 08:02、12月20日 */
export const moment = (ms) => (near(ms) ? `${near(ms)} ${clock(ms)}` : shortDay(ms));
/** 和服务器分天用的是同一套编号。 */
export const daySlot = (ms) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60_000) / DAY);

export function lasted(ms) {
  if (ms < 1000) return "不到 1 秒";
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return seconds % 60 ? `${minutes} 分 ${seconds % 60} 秒` : `${minutes} 分`;
  return `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分`;
}

export const visitorCode = (visitor) => `访客 ${visitor.slice(0, 4).toUpperCase()}`;

/** 每位访客一个点阵头像，由匿名编号算出来：同一个人每次都一样，一眼能认出来。 */
export function face(visitor) {
  let seed = 2166136261;
  for (const letter of visitor) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619) >>> 0;
  const next = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0;
    return (seed ^ (seed >>> 13)) >>> 0;
  };
  const [on, off] = [[], []];
  const dot = (x, y) => `M${2.5 + x * 5 - 1.8} ${2.5 + y * 5}a1.8 1.8 0 1 0 3.600 0a1.8 1.8 0 1 0-3.600 0`;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 2; x++) (next() % 100 < 52 ? on : off).push(dot(x, y), dot(3 - x, y));
  }
  if (!on.length) on.push(...off.splice(0, 4));
  return h(
    "svg",
    { viewBox: "0 0 20 20", class: `face tone-${next() % 3}`, "aria-hidden": "true" },
    h("path", { class: "off", d: off.join("") || "M0 0" }),
    h("path", { d: on.join("") }),
  );
}
