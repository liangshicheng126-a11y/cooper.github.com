/** 更新记录：左边月历，改得越多越亮；右边是选中那天改了什么，或者搜索结果。 */
import { area, choices, h, icon } from "./dom.js";
import { dayName, daySlot, midnight, shortDay } from "./format.js";
import { enter, enterRows, play } from "./motion.js";

const PROJECTS = { site: "个人网站", niuniu: "牛牛运动", xinggui: "星轨", log: "网站日志" };
const KINDS = { feat: "新增", fix: "修复", style: "样式", perf: "提速", change: "调整", revert: "撤回", upkeep: "维护" };
const KIND_ORDER = Object.keys(KINDS);
const SHOWN = 8;
const MAX_FOUND = 80;

const monthOf = (ms) => new Date(ms).setDate(1);
const monthStart = (ms) => midnight(monthOf(ms));
const nextMonth = (ms, step) => {
  const d = new Date(monthStart(ms));
  d.setMonth(d.getMonth() + step);
  return d.getTime();
};

/** 把搜到的词标出来。 */
function marked(text, word) {
  if (!word) return text;
  const parts = [];
  const [low, find] = [text.toLowerCase(), word.toLowerCase()];
  let from = 0;
  for (let at = low.indexOf(find); at >= 0; at = low.indexOf(find, from)) {
    parts.push(text.slice(from, at), h("mark", {}, text.slice(at, at + find.length)));
    from = at + find.length;
  }
  return [...parts, text.slice(from)];
}

export function updatesView({ state, onRetry }) {
  let project = "all";
  let word = "";
  let day = null;
  let month = null;
  const expanded = new Set();

  const pool = () => (state.updates ?? []).filter((update) => project === "all" || update.project === project);
  const found = () => {
    const low = word.toLowerCase();
    return pool().filter((update) => `${update.title}\n${update.detail}`.toLowerCase().includes(low));
  };
  const perDay = (updates) => {
    const days = new Map();
    updates.forEach((update) => days.set(midnight(update.at), (days.get(midnight(update.at)) ?? 0) + 1));
    return days;
  };

  /* ---------- 月历 ---------- */

  const calendar = area(h("div", { class: "calendar" }), ({ counts, month: shown, day: chosen, first, last }) => {
    const days = new Map(counts);
    const most = Math.max(...days.values(), 1);
    const start = new Date(shown);
    const length = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
    // 一周从周一开始
    const lead = (start.getDay() + 6) % 7;
    const move = (step) => {
      month = nextMonth(month, step);
      draw();
      play(calendar.node.querySelector(".dates"), [{ opacity: 0, transform: `translateX(${step * 16}px)` }, { opacity: 1, transform: "none" }], { duration: 240 });
    };
    const cells = Array.from({ length }, (_, index) => {
      const at = new Date(start.getFullYear(), start.getMonth(), index + 1).getTime();
      const count = days.get(at) ?? 0;
      const future = at > midnight(Date.now());
      return h(
        "button",
        {
          type: "button",
          class: `date${count ? " has" : ""}`,
          disabled: !count,
          "data-key": `date-${at}`,
          "aria-pressed": String(at === chosen),
          "aria-label": `${dayName(at)}，${future ? "还没到" : count ? `${count} 处改动` : "没有改动"}`,
          title: count ? `${count} 处改动` : undefined,
          // 改得越多越亮；开平方让一天 40 处不至于把其他日子都压暗
          vars: { "--heat": count ? 0.16 + 0.84 * Math.sqrt(count / most) : 0, "--first": index === 0 ? lead + 1 : "auto" },
          onClick: () => pick(at),
        },
        String(index + 1),
      );
    });
    return [
      h(
        "header",
        { class: "calendar-head" },
        h("h3", {}, `${start.getFullYear()} 年 ${start.getMonth() + 1} 月`),
        h("p", { class: "muted" }, `${days.size ? [...days].filter(([at]) => monthStart(at) === shown).reduce((sum, [, n]) => sum + n, 0) : 0} 处改动`),
        h("button", { type: "button", class: "icon-button", "data-key": "month-back", "aria-label": "上个月", disabled: shown <= first, onClick: () => move(-1) }, icon("left")),
        h("button", { type: "button", class: "icon-button", "data-key": "month-next", "aria-label": "下个月", disabled: shown >= last, onClick: () => move(1) }, icon("right")),
      ),
      h("div", { class: "weekdays", "aria-hidden": "true" }, ["一", "二", "三", "四", "五", "六", "日"].map((name) => h("span", {}, name))),
      h("div", { class: "dates" }, cells),
      h("p", { class: "scale muted", "aria-hidden": "true" }, "少", [0.16, 0.44, 0.72, 1].map((heat) => h("i", { vars: { "--heat": heat } })), "多"),
    ];
  });

  /* ---------- 一条改动、一天的改动 ---------- */

  function item(update) {
    const kind = h("span", { class: "kind" }, KINDS[update.kind]);
    if (!update.detail) return h("li", {}, kind, h("span", {}, marked(update.title, word)));
    const inDetail = word && update.detail.toLowerCase().includes(word.toLowerCase());
    return h(
      "li",
      {},
      kind,
      h("details", { open: inDetail || undefined }, h("summary", {}, h("span", {}, marked(update.title, word)), icon("chevron")), h("p", {}, marked(update.detail, word))),
    );
  }

  function projects(at, updates, full) {
    return Object.entries(PROJECTS).map(([key, name]) => {
      const all = updates.filter((update) => update.project === key);
      if (!all.length) return null;
      const main = all
        .filter((update) => full || update.kind !== "upkeep")
        .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || b.at - a.at);
      const upkeep = all.length - main.length;
      const id = `${at}-${key}`;
      const all_shown = full || expanded.has(id) || main.length <= SHOWN + 2;
      return h(
        "section",
        { class: "project" },
        h("h4", {}, name),
        h("ul", { class: "changes" }, (all_shown ? main : main.slice(0, SHOWN)).map(item)),
        !all_shown &&
          h(
            "button",
            {
              type: "button",
              class: "text-button",
              onClick: (event) => {
                expanded.add(id);
                const list = event.currentTarget.previousElementSibling;
                const rest = main.slice(SHOWN).map(item);
                list.append(...rest);
                event.currentTarget.remove();
                enterRows(rest, { lift: 8 });
              },
            },
            `展开其余 ${main.length - SHOWN} 处`,
          ),
        upkeep > 0 && h("p", { class: "muted upkeep" }, `${main.length ? "另有 " : ""}${upkeep} 处内部维护，页面看不出变化`),
      );
    });
  }

  const feed = area(h("div", { class: "feed" }), ({ word: search, day: chosen, today }, motion) => {
    if (!state.updates) return h("p", { class: "empty" }, "正在读取…");
    if (search) {
      const hits = found();
      if (!hits.length) {
        return h("p", { class: "empty" }, `没有找到「${search}」。`, h("small", {}, project === "all" ? "换个词试试，比如“封面”“手机”“地图”。" : `现在只搜${PROJECTS[project]}，可以切到“全部”再搜。`));
      }
      const days = new Map();
      hits.slice(0, MAX_FOUND).forEach((update) => {
        const at = midnight(update.at);
        if (!days.has(at)) days.set(at, []);
        days.get(at).push(update);
      });
      return [
        h("header", { class: "feed-head" }, h("h3", { role: "status" }, `找到 ${hits.length} 处`), h("p", { class: "muted" }, `分布在 ${perDay(hits).size} 天${hits.length > MAX_FOUND ? `，先显示最近 ${MAX_FOUND} 处` : ""}`)),
        [...days].map(([at, updates]) => h("article", { class: "found" }, h("h4", { class: "found-day" }, dayName(at)), projects(at, updates, true))),
      ];
    }
    const days = perDay(pool());
    const order = [...days.keys()];
    if (!order.length) return h("p", { class: "empty" }, "还没有改动记录。", h("small", {}, "网站每次上线后，这里会自动按天整理。"));
    const updates = pool().filter((update) => midnight(update.at) === chosen);
    const visitors = state.updateDays.get(daySlot(chosen)) ?? 0;
    const at = order.indexOf(chosen);
    const [newer, older] = [order[at - 1], order[at + 1]];
    const parts = [
      h("header", { class: "feed-head" }, h("h3", {}, dayName(chosen)), h("p", { class: "muted" }, `${updates.length} 处改动${visitors ? `，当天 ${visitors} 位访客` : ""}`)),
      projects(chosen, updates, false),
      h(
        "nav",
        { class: "feed-nav", "aria-label": "换一天" },
        older && h("button", { type: "button", class: "text-button", "data-key": "older", onClick: () => pick(older) }, icon("left"), `${shortDay(older)}，${days.get(older)} 处`),
        newer && h("button", { type: "button", class: "text-button is-end", "data-key": "newer", onClick: () => pick(newer) }, `${newer === today ? "今天" : shortDay(newer)}，${days.get(newer)} 处`, icon("right")),
      ),
    ];
    if (motion) {
      enter(parts[0], { duration: 240 });
      enterRows(parts[1].flatMap((section) => (section ? [...section.querySelectorAll("h4, .changes > li")] : [])), { delay: 40, lift: 8 });
    }
    return parts;
  });

  /* ---------- 搜索、筛选 ---------- */

  const input = h("input", {
    id: "find",
    type: "search",
    autocomplete: "off",
    spellcheck: "false",
    enterkeyhint: "search",
    onInput: () => search(input.value.trim()),
    onKeydown: (event) => {
      if (event.key !== "Escape" || !input.value) return;
      event.preventDefault();
      wipe();
    },
  });
  const clear = h("button", { type: "button", class: "icon-button", "aria-label": "清空搜索", hidden: true, onClick: () => wipe() }, icon("close"));
  function search(next) {
    word = next;
    clear.hidden = !input.value;
    draw();
  }
  function wipe() {
    input.value = "";
    search("");
    input.focus();
  }

  const filter = choices({
    label: "项目",
    options: [["all", "全部"], ...Object.entries(PROJECTS)],
    value: "all",
    onPick: (id) => {
      project = id;
      day = null;
      draw(true);
    },
    play,
  });
  const sync = h("p", { class: "muted sync", role: "status" });

  function pick(at) {
    if (word) {
      input.value = "";
      word = "";
      clear.hidden = true;
    }
    day = at;
    month = monthStart(at);
    draw(true);
  }

  function draw(motion) {
    sync.replaceChildren(state.sync, state.syncFailed ? h("button", { type: "button", class: "text-button", onClick: onRetry }, "再试一次") : "");
    const all = state.updates ?? [];
    const days = perDay(pool());
    if (!days.has(day)) day = [...days.keys()][0] ?? null;
    month ??= monthStart(day ?? Date.now());
    const [first, last] = [monthStart(all.at(-1)?.at ?? Date.now()), monthStart(Date.now())];
    const today = midnight(Date.now());
    calendar.update({ counts: [...(word ? perDay(found()) : days)], month, day: word ? null : day, first, last, today });
    feed.update({ word, day, project, today, total: all.length, newest: all[0]?.sha, visitors: [...state.updateDays] }, motion);
  }

  const node = h(
    "section",
    { class: "chapter", id: "updates", "aria-label": "更新记录" },
    h("header", { class: "section-head" }, h("h2", {}, "更新记录"), sync),
    h(
      "div",
      { class: "update-tools" },
      h("div", { class: "find" }, h("label", { for: "find" }, "搜索改动"), h("div", { class: "find-box" }, icon("search"), input, clear)),
      filter.node,
    ),
    h("div", { class: "update-columns" }, calendar.node, feed.node),
  );

  return { node, update: draw, pick };
}
