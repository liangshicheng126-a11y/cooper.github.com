/** 一句话小结：把数字说成大白话。只说数据里有的事，不猜原因。 */
import { lasted } from "./format.js";
import { linkName, pageName, placeName, sourceName, townName } from "./names.js";

/** 返回几段文字；写成 [文字] 的是重点，页面上会加粗。 */
export function digest(summary, { days, started }) {
  const { totals, places, sources, pages, clicks, steps } = summary;
  const when = days === 1 ? "今天" : `近 ${days} 天`;
  if (!summary.first) return ["还没有任何记录。有人打开你的网站后，那座城市会在地球上亮起来。"];
  if (totals.visitors === 0) {
    // 人数是 0 时先说清哪些没算，免得以为是坏了
    const left = [summary.own > 0 && "你自己的访问", summary.bots > 0 && `${summary.bots} 次像机器的访问`].filter(Boolean);
    return [
      left.length ? `${when}还没有别人来过。${left.join("和 ")}没有算进来。` : `${when}还没有访客。`,
      started ? "有人打开你的网站后，那座城市会在地球上亮起来。" : "换个时间范围看看，或者把网址发给别人。",
    ];
  }

  const text = [];
  const [top, second] = places;
  if (totals.visitors === 1) {
    text.push("这位访客来自", [placeName(top)]);
    if (totals.visits > 1) text.push(`，来了 ${totals.visits} 次`);
  } else if (places.length === 1) {
    text.push("访客都来自", [placeName(top)]);
  } else if (top.visitors > (second?.visitors ?? 0) && top.visitors > 1) {
    text.push([townName(top)], `来的最多（${top.visitors} 位）`);
  } else {
    text.push(`访客来自 ${places.length} 个城市，有`, [townName(top)], "和", [townName(second)]);
  }

  const named = sources.filter((row) => row.key !== "direct");
  const direct = sources.find((row) => row.key === "direct")?.visits ?? 0;
  if (!named.length) text.push(totals.visits > 1 ? "，都是直接打开网址。" : "，是直接打开网址。");
  else if (!direct && named.length === 1) text.push(`，${totals.visits > 1 ? "都" : ""}是${from(named[0].key)}。`);
  else text.push(`，${named[0].visits} 次是${from(named[0].key)}。`);

  const other = pages.find((row) => row.key !== "home");
  if (other) text.push("停留最久的是", [pageName(pages[0].key)], `（${lasted(pages[0].ms)}）`);
  else text.push(totals.visitors > 1 ? "大家都只看了首页" : "只看了首页");

  if (steps.contact > 0) {
    text.push("，", [steps.contact === totals.visitors && totals.visitors > 1 ? "所有人都看到了联系方式" : `${steps.contact} 位看到了联系方式`]);
  } else {
    text.push("，还没有人看到联系方式");
  }
  if (totals.clicks > 0) text.push(`，点进其他网址 ${totals.clicks} 次，最多的是`, [linkName(clicks[0].key)]);
  text.push("。");
  return text;
}

/** 「在微信里打开的」「从谷歌搜索来的」 */
function from(source) {
  const name = sourceName(source);
  return source.startsWith("app:") ? `${name}的` : `从${name}来的`;
}
