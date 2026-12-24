/** 总览：一屏看完重点。每个点是一位访客。 */
import { digest } from "./digest.js";
import { area, choices, h, icon } from "./dom.js";
import { DAY, addDays, clock, daySlot, dayName, face, lasted, midnight, moment, shortDay, two, visitorCode } from "./format.js";
import { globeView } from "./globe.js";
import { enter, enterRows, play, rollNumber } from "./motion.js";
import { APPS, DEVICES, pageName, placeKey, placeName, spotOf, townName } from "./names.js";
import { openPanel } from "./panel.js";
import { SITES } from "./sites.js";

export const RANGES = [
  ["1", "今天"],
  ["7", "近 7 天"],
  ["30", "近 30 天"],
  ["90", "近 90 天"],
];
export const rangeName = (range) => RANGES.find(([id]) => id === range)[1];
export const rangeStart = (range) => addDays(midnight(Date.now()), 1 - Number(range));

/** 一列点最多叠这么高；人再多就改用柱子。 */
const MAX_STACK = 12;
const PLOT = 96;
/** 浏览路径一行最多几个点，人再多就按比例亮。 */
const MAX_LINE = 20;

/* ---------- 每天的访客 ---------- */

/** 图上每一格：小时或天。 */
function slots({ range, summary, updates }) {
  const byHour = range === "1";
  const first = rangeStart(range);
  const counts = new Map(summary.days.map((day) => [day.slot, day]));
  const updated = new Map();
  for (const update of updates ?? []) {
    const slot = daySlot(update.at);
    updated.set(slot, (updated.get(slot) ?? 0) + 1);
  }
  return Array.from({ length: byHour ? 24 : Number(range) }, (_, index) => {
    const from = byHour ? first + index * 3_600_000 : addDays(first, index);
    const to = byHour ? from + 3_600_000 : addDays(from, 1);
    const slot = byHour ? Math.floor((from - new Date(from).getTimezoneOffset() * 60_000) / 3_600_000) : daySlot(from);
    const { visitors = 0, visits = 0 } = counts.get(slot) ?? {};
    return {
      from,
      to,
      visitors,
      visits,
      updates: byHour ? 0 : (updated.get(slot) ?? 0),
      label: byHour ? `${two(index)}:00 到 ${two(index)}:59` : dayName(from),
    };
  });
}

function tick(range, slot, index) {
  const d = new Date(slot.from);
  if (range === "1") return index % 6 === 0 ? `${index} 时` : "";
  if (range === "7") return index === 6 ? "今天" : `${d.getMonth() + 1}/${d.getDate()}`;
  const every = range === "30" ? 7 : 21;
  const back = Number(range) - 1 - index;
  return back === 0 ? "今天" : back % every === 0 ? `${d.getMonth() + 1}/${d.getDate()}` : "";
}

function daysChart(data, motion, { onSlot }) {
  const all = slots(data);
  const most = Math.max(...all.map((slot) => slot.visitors), 1);
  const dotted = most <= MAX_STACK;
  const tallest = all.findIndex((slot) => slot.visitors === most);
  const tip = h("p", { class: "tip", role: "status" });
  const show = (slot, target) => {
    tip.replaceChildren(
      h("b", {}, slot.label),
      h("span", {}, slot.visitors ? `${slot.visitors} 位访客，${slot.visits} 次访问` : "没有访客"),
      slot.updates ? h("span", {}, `网站有 ${slot.updates} 处更新`) : "",
    );
    const box = plot.getBoundingClientRect();
    const spot = target.getBoundingClientRect();
    const half = tip.offsetWidth / 2;
    tip.style.setProperty("--x", `${Math.min(box.width - half, Math.max(half, spot.left + spot.width / 2 - box.left))}px`);
    tip.dataset.on = "";
  };
  const hide = () => delete tip.dataset.on;

  const bars = all.map((slot, index) =>
    h(
      "button",
      {
        type: "button",
        class: "bar",
        "data-key": `bar-${index}`,
        tabindex: index === all.length - 1 ? "0" : "-1",
        "aria-label": `${slot.label}：${slot.visitors} 位访客，${slot.visits} 次访问${slot.updates ? `，网站有 ${slot.updates} 处更新` : ""}`,
        onPointerenter: (event) => event.pointerType === "mouse" && show(slot, event.currentTarget),
        onPointerleave: hide,
        onFocus: (event) => show(slot, event.currentTarget),
        onBlur: hide,
        onClick: () => onSlot(slot),
      },
      h("span", { class: "stack", vars: { "--n": slot.visitors, "--share": slot.visitors / most } }, index === tallest && slot.visitors > 0 && h("b", {}, String(slot.visitors))),
      h("i", { class: slot.updates ? "mark" : "" }),
      h("small", {}, tick(data.range, slot, index)),
    ),
  );
  const plot = h(
    "div",
    {
      class: `plot ${dotted ? "is-dotted" : "is-bars"}`,
      role: "group",
      "aria-label": data.range === "1" ? "今天每小时的访客" : "每天的访客",
      "data-range": data.range,
      vars: { "--most": most, "--plot": `${PLOT}px`, "--pitch": `${Math.min(14, PLOT / most)}px` },
      onKeydown: (event) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        const next = step && bars[bars.indexOf(document.activeElement) + step];
        if (!next) return;
        event.preventDefault();
        bars.forEach((bar) => bar.setAttribute("tabindex", bar === next ? "0" : "-1"));
        next.focus();
      },
    },
    bars,
    tip,
  );
  if (motion) {
    // 从左到右一列接一列长高；列再多，总共也只错开 240 毫秒
    const gap = Math.min(40, 240 / all.length);
    bars.forEach((bar, index) =>
      play(bar.firstChild, [{ clipPath: "inset(100% -20px 0 -20px)" }, { clipPath: "inset(-24px -20px 0 -20px)" }], { duration: 340, delay: 80 + index * gap }),
    );
  }
  return [
    h(
      "header",
      { class: "cell-head" },
      h("h2", {}, data.range === "1" ? "今天每小时的访客" : "每天的访客"),
      h("p", { class: "key" }, dotted && h("span", {}, h("i", { class: "key-dot" }), "一个点是一位"), all.some((slot) => slot.updates) && h("span", {}, h("i", { class: "mark" }), "有更新")),
    ),
    plot,
  ];
}

/* ---------- 浏览路径 ---------- */

function path({ summary }, motion, { onStep }) {
  const total = summary.totals.visitors;
  const rows = [
    ["", "打开网站", total],
    ["works", "看作品", summary.steps.works],
    ["cases", "看具体作品", summary.steps.cases],
    ["contact", "看联系方式", summary.steps.contact],
  ];
  const dots = Math.min(Math.max(total, 1), MAX_LINE);
  const scaled = total > MAX_LINE;
  const items = rows.map(([step, name, count]) => {
    const lit = total ? (scaled ? Math.max(count > 0 ? 1 : 0, Math.round((count / total) * dots)) : count) : 0;
    const share = total ? Math.round((count / total) * 100) : 0;
    const row = h(
      "button",
      {
        type: "button",
        class: "step",
        "data-key": `step-${step}`,
        disabled: !count,
        "aria-label": `${name}：${count} 位，占 ${share}%，只看这些访问`,
        onClick: () => onStep(step, name),
      },
      h("span", { class: "step-name" }, name),
      h("span", { class: "line", vars: { "--dots": dots } }, h("i", { vars: { "--lit": lit } })),
      h("span", { class: "num" }, `${count} 位`),
    );
    return h("li", {}, row);
  });
  if (motion) {
    items.forEach((item, index) =>
      play(item.querySelector(".line i"), [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 340, delay: 160 + index * 60 }),
    );
  }
  return [
    h("header", { class: "cell-head" }, h("h2", {}, "浏览路径"), h("p", { class: "key" }, total >= dots * 1.5 ? `一个点约 ${Math.round(total / dots)} 位` : scaled ? "按比例显示" : "看到了哪一步")),
    h("ol", { class: "steps-list" }, items),
  ];
}

/* ---------- 我的网址、最近更新（小卡） ---------- */

export function troubled(status) {
  return status?.sites.filter((site) => site.code < 200 || site.code >= 400) ?? [];
}

function miniSites({ sites, status }, motion, { onSites }) {
  const bad = new Set(troubled(status).map((site) => site.key));
  const busy = [...(sites?.sites ?? [])].filter((site) => site.key !== "cooper").sort((a, b) => b.visitors - a.visitors || b.clicks - a.clicks);
  const order = [...busy.filter((site) => bad.has(site.key)), ...busy.filter((site) => !bad.has(site.key))].slice(0, 4);
  const rows = order.map((site) =>
    h(
      "li",
      {},
      h("span", { class: "mini-name" }, bad.has(site.key) && icon("warn", "is-bad"), SITES.find((item) => item.key === site.key).name),
      h("span", { class: "num" }, bad.has(site.key) ? "打不开" : site.visits ? lasted(site.ms / site.visits) : site.visitors ? "有人点进" : "还没有人"),
    ),
  );
  if (motion) enterRows(rows, { delay: 200, lift: 6 });
  return [
    h(
      "header",
      { class: "cell-head" },
      h("h2", {}, h("button", { type: "button", class: "cell-link", "data-key": "go-sites", onClick: onSites }, "我的网址", icon("down"))),
      h("p", { class: `key${bad.size ? " is-bad" : ""}` }, !status ? "正在检查" : bad.size ? `${bad.size} 个打不开` : `${status.sites.length} 个都能打开`),
    ),
    h("ul", { class: "mini" }, sites ? rows : h("li", { class: "muted" }, "正在读取…")),
  ];
}

function miniUpdates({ updates }, motion, { onUpdates }) {
  const day = updates?.[0] && midnight(updates[0].at);
  const today = (updates ?? []).filter((update) => midnight(update.at) === day);
  const shown = [...today.filter((update) => update.kind !== "upkeep"), ...today.filter((update) => update.kind === "upkeep")].slice(0, 4);
  const rows = shown.map((update) => h("li", { title: update.title }, h("span", { class: "mini-name" }, update.title)));
  if (motion) enterRows(rows, { delay: 240, lift: 6 });
  return [
    h(
      "header",
      { class: "cell-head" },
      h("h2", {}, h("button", { type: "button", class: "cell-link", "data-key": "go-updates", onClick: () => onUpdates(day) }, "最近更新", icon("down"))),
      day && h("p", { class: "key" }, `${day === midnight(Date.now()) ? "今天" : shortDay(day)} ${today.length} 处`),
    ),
    h("ul", { class: "mini" }, updates ? (rows.length ? rows : h("li", { class: "muted" }, "还没有改动记录。")) : h("li", { class: "muted" }, "正在读取…")),
  ];
}

/* ---------- 左边：人数和小结 ---------- */

function compare({ totals, before, first }, range) {
  const past = range === "1" ? "昨天这个时候" : `前 ${range} 天`;
  // 上一段时间还没开始记录，就没有可比的
  const earlier = addDays(rangeStart(range), -Number(range)) + (range === "1" ? 3_600_000 : DAY);
  if (!first || first > earlier) {
    return first ? `从 ${shortDay(first)}开始记录` : "还没有任何记录";
  }
  const gap = totals.visitors - before;
  return before === 0 ? `${past}没有访客` : gap === 0 ? `和${past}一样` : `比${past}${gap > 0 ? "多" : "少"} ${Math.abs(gap)} 位`;
}

/* ---------- 组装 ---------- */

export function overview({ state, onRange, onPlace, onVisitor, onVisits, onSlot, onStep, onSites, onUpdates }) {
  const globe = globeView({ onPick: onPlace });
  const count = h("strong", {}, "–");
  const compared = h("p", { class: "compare" });
  const words = area(h("p", { class: "digest" }), (parts) => parts.map((part) => (Array.isArray(part) ? h("b", {}, part[0]) : part)));
  const facts = area(h("dl", { class: "facts" }), (rows) => rows.map(([name, value, live]) => h("div", {}, h("dt", {}, name), h("dd", { class: live && "is-live" }, value))));
  /** 城市列表里的一行。 */
  const placeRow = (place, live, pick) => {
    const key = placeKey(place);
    return h(
      "li",
      {},
      h(
        "button",
        {
          type: "button",
          class: "place",
          "data-key": `place-${key}`,
          "aria-label": `${placeName(place)}：${place.visitors} 位访客，只看这里的访问`,
          onClick: () => pick({ ...place, name: placeName(place) }),
        },
        h("span", { class: "place-name" }, h("i", { class: live.includes(key) ? "lamp is-live" : "lamp" }), placeName(place)),
        h("span", { class: "num" }, `${place.visitors} 位`),
      ),
    );
  };
  const openPlaces = ({ places, live }) => {
    const leave = openPanel({
      title: "访客在哪里",
      note: `${rangeName(state.range)}，${places.length} 个地方。点一行，只看那里的访问。`,
      body: h("ol", { class: "places-all" }, places.map((place) => placeRow(place, live, (picked) => (leave(), onPlace(picked))))),
    });
  };
  /** 最近来过的一位：最近那次访问的时间、地点、设备、看了什么。鼠标移到哪一行，地球就转到哪里。 */
  const personRow = (person) => {
    const key = placeKey(person);
    const often = person.nth > 1 ? `第 ${person.nth} 次来` : "第一次来";
    const at = moment(person.started_at);
    const when = person.live ? "正在浏览" : at.includes(":") ? at : `${at} ${clock(person.started_at)}`;
    const tool = `${DEVICES[person.device] ?? DEVICES.other}，${APPS[person.browser] ?? APPS.other}`;
    const what = person.seen > 1 ? `看了 ${person.seen} 个页面，最久：${pageName(person.longest)}` : person.seen ? `只看了${pageName(person.longest)}` : "打开后马上离开";
    return h(
      "li",
      {},
      h(
        "button",
        {
          type: "button",
          class: "person",
          "data-key": `person-${person.visitor}`,
          "aria-label": `${visitorCode(person.visitor)}，${often}，${when}，${placeName(person)}，${tool}，${what}，停留 ${lasted(person.ms)}。看这位访客的全部访问`,
          onClick: () => onVisitor(person.visitor),
          onPointerenter: (event) => event.pointerType === "mouse" && globe.hold(key),
          onPointerleave: () => globe.release(),
          onFocus: (event) => event.currentTarget.matches(":focus-visible") && globe.hold(key),
          onBlur: () => globe.release(),
        },
        face(person.visitor),
        h("span", { class: "person-line" }, h("span", {}, h("b", {}, visitorCode(person.visitor)), h("small", {}, often)), h("small", { class: person.live ? "is-live" : "" }, when)),
        h("span", { class: "person-line is-place" }, h("span", {}, placeName(person)), h("small", {}, tool)),
        h("span", { class: "person-line" }, h("small", {}, what), h("small", {}, lasted(person.ms))),
      ),
    );
  };
  const list = area(h("div", { class: "recent" }), (data, motion) => {
    const rows = data.recent.map(personRow);
    if (motion) enterRows(rows, { delay: 200, lift: 8 });
    return [
      h("h2", {}, "最近访问的人"),
      rows.length ? h("ol", {}, rows) : h("p", { class: "muted" }, "这段时间还没有访客。有人来过后，会列在这里。"),
      rows.length > 0 &&
        h(
          "div",
          { class: "recent-more" },
          h("button", { type: "button", class: "text-button", "data-key": "recent-all", onClick: onVisits }, "看全部访问"),
          h("button", { type: "button", class: "text-button", "data-key": "places-all", onClick: () => openPlaces(data) }, `按城市看（${data.places.length}）`),
        ),
    ];
  });

  const chart = area(h("section", { class: "cell cell-days" }), (data, motion) => daysChart(data, motion, { onSlot }));
  const steps = area(h("section", { class: "cell cell-path" }), (data, motion) => path(data, motion, { onStep }));
  const sites = area(h("section", { class: "cell cell-mini" }), (data, motion) => miniSites(data, motion, { onSites }));
  const news = area(h("section", { class: "cell cell-mini" }), (data, motion) => miniUpdates(data, motion, { onUpdates }));

  const range = choices({ label: "时间范围", options: RANGES, value: state.range, onPick: onRange, play });
  const shape = choices({
    label: "地图的样子",
    options: [
      ["globe", "地球"],
      ["flat", "平面图"],
    ],
    value: "globe",
    onPick: (id) => {
      globe.node.classList.toggle("is-flat", id === "flat");
      globe.setFlat(id === "flat");
    },
    play,
    small: true,
  });

  const node = h(
    "section",
    { class: "stage", id: "top", "aria-label": "总览" },
    h("div", { class: "stage-bar" }, range.node, shape.node),
    globe.node,
    h(
      "div",
      { class: "stage-body" },
      h("div", { class: "lead" }, h("p", { class: "count" }, count, h("span", {}, "位访客")), compared, words.node, facts.node),
      list.node,
    ),
    h("div", { class: "strip" }, chart.node, steps.node, sites.node, news.node),
  );

  let visitors = 0;
  let shown = "";
  /** `motion`：第一次打开或换了时间范围才播放动画；每 30 秒的自动刷新只更新内容。 */
  function update(motion) {
    const { summary } = state;
    if (summary) {
      const days = Number(state.range);
      rollNumber(count, summary.totals.visitors, visitors);
      visitors = summary.totals.visitors;
      compared.textContent = compare(summary, state.range);
      const changed = words.update(digest(summary, { days, started: summary.first ? summary.first >= rangeStart(state.range) : false }));
      if (motion && changed) enter(words.node, { delay: 60 });
      facts.update([
        ["访问次数", `${summary.totals.visits} 次`],
        ["平均停留", summary.totals.visits ? lasted(summary.totals.ms / summary.totals.visits) : "暂无"],
        ["点进其他网址", `${summary.totals.clicks} 次`],
        ["正在浏览", `${summary.live} 位`, summary.live > 0],
      ]);

      const live = summary.places.filter((place) => place.last_at > summary.now - summary.liveMs).map(placeKey);
      // 最后活动时间一直在变，不算内容变化
      const places = summary.places.map((place) => ({ ...place, last_at: undefined }));
      const recent = summary.recent.map(({ last_at, ...person }) => ({ ...person, live: last_at > summary.now - summary.liveMs }));
      list.update({ recent, places, live, today: midnight(Date.now()) }, motion);
      const spots = places.flatMap((place) => {
        const spot = spotOf(place);
        const key = placeKey(place);
        return spot ? [{ ...place, ...spot, key, name: placeName(place), town: townName(place), live: live.includes(key) }] : [];
      });
      const print = JSON.stringify([spots, summary.here]);
      if (motion || print !== shown) globe.show(spots, summary.here, motion);
      shown = print;

      const used = { range: state.range, today: midnight(Date.now()), updates: state.updates?.map(({ at }) => ({ at })) };
      chart.update({ ...used, summary: { days: summary.days } }, motion);
      steps.update({ summary: { totals: { visitors: summary.totals.visitors }, steps: summary.steps } }, motion);
    }
    sites.update({ sites: state.sites, status: state.status }, motion);
    news.update({ updates: state.updates?.slice(0, 80) }, motion);
  }
  return { node, update, busy: (on) => node.toggleAttribute("data-busy", on) };
}
