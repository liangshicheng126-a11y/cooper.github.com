/** 更新记录：从 GitHub 的上线记录读取，整理成中文条目，再存进自己的数据库。 */
import { get, post } from "./api.js";
import { NIUNIU_SHAS, TITLES_ZH } from "./titles-zh.js";

const COMMITS = "https://api.github.com/repos/liangshicheng126-a11y/cooper.github.com/commits";
/** 日志从 2026 年 12 月 1 日开始。 */
const START = Date.parse("2026-12-01T00:00:00+09:00");
/** 晚一点才推送的改动，日期可能更早，所以每次往回多看几天。 */
const OVERLAP_MS = 3 * 86_400_000;

const KIND_OF = { feat: "feat", fix: "fix", style: "style", perf: "perf", revert: "revert" };
const hasChinese = (text) => /[\u4e00-\u9fff]/.test(text);

export function readCommit({ sha, commit }) {
  const [first, ...rest] = commit.message.replaceAll("\\n", "\n").split("\n");
  const short = sha.slice(0, 7);
  const match = first.match(/^([a-zA-Z]+)(?:\(([^)]*)\))?!?:\s*(.+)$/);
  const [type, scope, plain] = match ? [match[1].toLowerCase(), match[2] ?? "", match[3]] : ["", "", first];

  const project =
    NIUNIU_SHAS.has(short) || /niuniu/i.test(`${type} ${scope} ${hasChinese(first) ? "" : first} ${first.slice(0, 8)}`)
      ? "niuniu"
      : /xinggui/i.test(`${type} ${scope}`)
        ? "xinggui"
        : /^log$/i.test(scope)
          ? "log"
          : "site";
  let kind = KIND_OF[type] ?? (match && /^(chore|docs|ci|test|refactor|build|assets)$/.test(type) ? "upkeep" : "change");
  let title = plain.replace(/^niuniu\s*[:：]?\s*/i, "").trim();
  if (TITLES_ZH[short]) {
    const [knownKind, knownTitle] = TITLES_ZH[short].split("|");
    kind = knownKind;
    title = knownTitle;
  }
  const detail = rest
    .filter((line) => !/^\s*(Co-Authored-By|Signed-off-by|Claude-Session)\s*:/i.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { sha, at: Date.parse(commit.committer.date), project, kind, title, detail: hasChinese(detail) ? detail : "" };
}

/** 读取新的改动并保存；返回这次读到几条。 */
export async function syncUpdates(newest) {
  const since = new Date(Math.max(START, newest ? newest - OVERLAP_MS : START)).toISOString();
  let total = 0;
  for (let page = 1; page <= 10; page++) {
    const response = await fetch(`${COMMITS}?per_page=100&page=${page}&since=${since}`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) throw new Error(`github ${response.status}`);
    const commits = await response.json();
    const updates = commits.filter((item) => item.parents.length < 2).map(readCommit);
    if (updates.length) await post("updates", { updates });
    total += updates.length;
    if (commits.length < 100) break;
  }
  return total;
}

export const loadUpdates = () => get("updates", { tz: -new Date().getTimezoneOffset() });
