import { get, newSalt, passwordKey, post } from "./api.js";
import { APPS, DEVICES, linkAddress, linkName, pageName, placeName, sourceName } from "./names.js";
import { loadUpdates, syncUpdates } from "./updates.js";

const SITE = "https://cooperliang.top/";
const DAY = 86_400_000;
const REFRESH_MS = 30_000;

/* ---------- 小工具 ---------- */

const app = document.getElementById("app");

/** 建一个元素。文字一律按纯文本放入，访客带来的内容不会被当成代码执行。 */
function h(tag, props = {}, ...children) {
  const svg = ["svg", "path"].includes(tag);
  const node = svg ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
  for (const [name, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith("on")) node.addEventListener(name.slice(2).toLowerCase(), value);
    else if (name === "vars") Object.entries(value).forEach(([key, v]) => node.style.setProperty(key, v));
    else node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

const ICONS = {
  chevron: "M6 9l6 6 6-6",
  out: "M7 17L17 7M9 7h8v8",
  close: "M6 6l12 12M18 6L6 18",
  back: "M19 12H5M11 6l-6 6 6 6",
};
const icon = (name) =>
  h("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" }, h("path", { d: ICONS[name] }));

const two = (n) => String(n).padStart(2, "0");
const clock = (ms, seconds) => {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}${seconds ? `:${two(d.getSeconds())}` : ""}`;
};
const midnight = (ms) => new Date(ms).setHours(0, 0, 0, 0);
const addDays = (ms, days) => {
  const d = new Date(ms);
  d.setDate(d.getDate() + days);
  return d.getTime();
};
const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
function dayName(ms) {
  const d = new Date(ms);
  const away = Math.round((midnight(Date.now()) - midnight(ms)) / DAY);
  const near = ["今天", "昨天"][away];
  return `${near ? `${near}，` : ""}${d.getMonth() + 1}月${d.getDate()}日 ${WEEK[d.getDay()]}`;
}
/** 和服务器分天用的是同一套编号。 */
const daySlot = (ms) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60_000) / DAY);

function lasted(ms) {
  if (ms < 1000) return "不到 1 秒";
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return seconds % 60 ? `${minutes} 分 ${seconds % 60} 秒` : `${minutes} 分`;
  return `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分`;
}

const visitorName = (visit) => (visit.owner ? "我自己" : `访客 ${visit.visitor.slice(0, 4).toUpperCase()}`);

/* ---------- 状态 ---------- */

const RANGES = [
  ["1", "今天"],
  ["7", "近 7 天"],
  ["30", "近 30 天"],
  ["90", "近 90 天"],
];
const PROJECTS = { site: "个人网站", niuniu: "牛牛运动", xinggui: "星轨" };
const KINDS = { feat: "新增", fix: "修复", style: "样式", perf: "提速", change: "调整", revert: "撤回" };
const KIND_ORDER = Object.keys(KINDS);

const state = {
  tab: location.hash === "#updates" ? "updates" : "visits",
  range: "7",
  mine: false,
  /** 只看某一类访问：{ type, value, label } */
  filter: null,
  /** 只看图上的某一天或某一小时：{ from, to, label } */
  slot: null,
  summary: null,
  visits: null,
  more: false,
  now: Date.now(),
  liveMs: 0,
  open: new Set(),
  updates: null,
  updateDays: new Map(),
  project: "all",
  expandedDays: new Set(),
  sync: "",
  problem: "",
};

function rangeStart() {
  return addDays(midnight(Date.now()), 1 - Number(state.range));
}

function summaryParams() {
  return {
    from: rangeStart(),
    span: Number(state.range) * DAY,
    tz: -new Date().getTimezoneOffset(),
    unit: state.range === "1" ? "hour" : "day",
    mine: state.mine ? 1 : 0,
  };
}

function visitParams(before) {
  const params = { from: rangeStart(), mine: state.mine ? 1 : 0 };
  if (state.slot) Object.assign(params, { from: state.slot.from, to: state.slot.to });
  if (state.filter) params[state.filter.type] = state.filter.value;
  if (before) params.before = before;
  return params;
}

const PROBLEMS = {
  offline: "连不上服务器，请检查网络后重试。",
  server: "服务器出了问题，过一会儿再刷新。",
};

/** 登录过期就回到登录页；其他问题显示在页面顶部，已有内容保留。 */
function handle(error) {
  if (error?.status === 401) return start();
  console.error(error);
  state.problem = PROBLEMS[error?.code] ?? PROBLEMS.server;
  draw();
}

let request = 0;
async function loadVisits({ quiet = false } = {}) {
  const mine = ++request;
  if (!quiet) app.querySelector("[data-visits]")?.setAttribute("aria-busy", "true");
  try {
    const [summary, list] = await Promise.all([get("summary", summaryParams()), get("visits", visitParams())]);
    if (mine !== request) return;
    const fresh = new Set(list.visits.map((visit) => visit.id));
    const oldest = list.visits.at(-1)?.started_at ?? 0;
    const older = quiet && state.visits ? state.visits.filter((visit) => !fresh.has(visit.id) && visit.started_at < oldest) : [];
    Object.assign(state, {
      summary,
      visits: [...list.visits, ...older],
      more: older.length ? state.more : list.more,
      now: list.now,
      liveMs: list.liveMs,
      problem: "",
    });
    draw();
  } catch (error) {
    if (mine === request) handle(error);
  }
}

async function loadMore(event) {
  event.currentTarget.disabled = true;
  try {
    const list = await get("visits", visitParams(state.visits.at(-1).started_at));
    state.visits.push(...list.visits);
    state.more = list.more;
    draw();
  } catch (error) {
    handle(error);
  }
}

async function refreshUpdates() {
  const data = await loadUpdates();
  state.updates = data.updates;
  state.updateDays = new Map(data.days.map((day) => [day.slot, day.visitors]));
  draw();
}

async function loadAllUpdates() {
  try {
    await refreshUpdates();
  } catch (error) {
    return handle(error);
  }
  state.sync = "正在读取最新的改动…";
  if (state.tab === "updates") draw();
  try {
    await syncUpdates(state.updates[0]?.at);
    await refreshUpdates();
    state.sync = `已更新到 ${clock(Date.now())}`;
  } catch (error) {
    console.error(error);
    state.sync = "暂时读不到 GitHub，下面是上次保存的记录";
  }
  draw();
}

/* ---------- 登录 ---------- */

function field(id, label, props) {
  const input = h("input", { id, name: id, type: "password", required: true, ...props });
  return h("div", { class: "field" }, h("label", { for: id }, label), input);
}

function gate({ title, note, button, fields, submit }) {
  const message = h("p", { class: "form-error", role: "alert" });
  const action = h("button", { class: "button", type: "submit" }, button);
  const form = h(
    "form",
    {
      class: "gate",
      onSubmit: async (event) => {
        event.preventDefault();
        message.textContent = "";
        action.disabled = true;
        action.textContent = "正在验证…";
        try {
          message.textContent = (await submit(form)) ?? "";
        } catch (error) {
          message.textContent = GATE_ERRORS[error.code] ?? PROBLEMS.server;
        }
        action.disabled = false;
        action.textContent = button;
      },
    },
    h("p", { class: "wordmark" }, "COOPER."),
    h("h1", {}, title),
    note && h("p", { class: "muted" }, note),
    // 让浏览器的密码管理器知道这是哪个账号
    h("input", { type: "text", name: "username", autocomplete: "username", value: "cooper", hidden: true, readonly: true }),
    fields,
    message,
    fields && action,
  );
  app.replaceChildren(h("main", { class: "gate-page" }, form));
  form.querySelector("input[type=password]")?.focus();
}

const GATE_ERRORS = {
  password: "密码不对，请再试一次。",
  blocked: "输错太多次了，请 15 分钟后再试。",
  code: "这个设置链接不对，请重新打开发给你的完整链接。",
  done: "密码已经设置过了，刷新页面后直接登录。",
  offline: PROBLEMS.offline,
};

function showSetup() {
  const code = new URLSearchParams(location.hash.slice(1)).get("setup");
  if (!code) {
    return gate({ title: "网站日志还没有设置密码", note: "请打开发给你的设置链接，用它来设置密码。" });
  }
  gate({
    title: "设置后台密码",
    note: "以后用这个密码打开网站日志，请记好。",
    button: "保存密码",
    fields: [
      field("password", "新密码（至少 10 位）", { autocomplete: "new-password", minlength: 10 }),
      field("again", "再输入一次", { autocomplete: "new-password", minlength: 10 }),
    ],
    submit: async (form) => {
      if (form.password.value !== form.again.value) return "两次输入的密码不一样，请重新输入。";
      const salt = newSalt();
      await post("setup", { code, salt, key: await passwordKey(form.password.value, salt) });
      history.replaceState(null, "", location.pathname);
      await start();
    },
  });
}

function showLogin(salt) {
  gate({
    title: "网站日志",
    button: "进入",
    fields: field("password", "密码", { autocomplete: "current-password" }),
    submit: async (form) => {
      await post("login", { key: await passwordKey(form.password.value, salt) });
      await start();
    },
  });
}

/* ---------- 公用部件 ---------- */

function choices(label, options, current, pick) {
  return h(
    "div",
    { class: "choices", role: "group", "aria-label": label },
    options.map(([value, name]) =>
      h("button", { type: "button", "aria-pressed": String(value === current), onClick: () => pick(value) }, name),
    ),
  );
}

function setFilter(type, value, label) {
  state.filter = { type, value, label };
  state.visits = null;
  loadVisits();
  app.querySelector("[data-list-title]")?.scrollIntoView({ block: "nearest" });
}

/* ---------- 访问记录 ---------- */

function headline() {
  const { totals, before, live } = state.summary;
  const gap = totals.visitors - before;
  const past = state.range === "1" ? "昨天这个时候" : `前 ${state.range} 天`;
  const compare =
    before === 0 ? `${past}没有访客` : gap === 0 ? `和${past}一样` : `比${past}${gap > 0 ? "多" : "少"} ${Math.abs(gap)} 位`;
  const facts = [
    ["访问次数", `${totals.visits} 次`],
    ["平均停留", totals.visits ? lasted(totals.ms / totals.visits) : "暂无"],
    ["点进其他网址", `${totals.clicks} 次`],
    ["正在浏览", `${live} 位`],
  ];
  return h(
    "div",
    { class: "headline" },
    h("p", { class: "count" }, h("strong", {}, String(totals.visitors)), h("span", {}, "位访客"), h("small", {}, compare)),
    h(
      "dl",
      { class: "facts" },
      facts.map(([name, value]) => h("div", {}, h("dt", {}, name), h("dd", {}, value))),
    ),
  );
}

/** 图上每一格：小时或天。 */
function slots() {
  const byHour = state.range === "1";
  const first = rangeStart();
  const counts = new Map(state.summary.days.map((day) => [day.slot, day]));
  const updated = new Map();
  for (const update of state.updates ?? []) {
    const slot = daySlot(update.at);
    updated.set(slot, (updated.get(slot) ?? 0) + 1);
  }
  return Array.from({ length: byHour ? 24 : Number(state.range) }, (_, index) => {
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

function tick(slot, index) {
  const d = new Date(slot.from);
  if (state.range === "1") return index % 6 === 0 ? `${index} 时` : "";
  if (state.range === "7") return index === 6 ? "今天" : `${d.getMonth() + 1}/${d.getDate()}`;
  const every = state.range === "30" ? 7 : 21;
  return (Number(state.range) - 1 - index) % every === 0 ? `${d.getMonth() + 1}/${d.getDate()}` : "";
}

function chart() {
  const all = slots();
  const most = Math.max(...all.map((slot) => slot.visitors), 1);
  const tallest = all.findIndex((slot) => slot.visitors === most);
  const tip = h("p", { class: "tip", role: "status" });
  const show = (slot, target) => {
    tip.replaceChildren(
      h("b", {}, slot.label),
      h("span", {}, `${slot.visitors} 位访客，${slot.visits} 次访问`),
      slot.updates ? h("span", {}, `网站有 ${slot.updates} 处更新`) : "",
    );
    const box = plot.getBoundingClientRect();
    const spot = target.getBoundingClientRect();
    const half = tip.offsetWidth / 2;
    const center = spot.left + spot.width / 2 - box.left;
    tip.style.setProperty("--x", `${Math.min(box.width - half, Math.max(half, center))}px`);
    tip.dataset.on = "";
  };
  const hide = () => delete tip.dataset.on;

  const bars = all.map((slot, index) => {
    const picked = state.slot?.from === slot.from;
    return h(
      "button",
      {
        type: "button",
        class: "bar",
        tabindex: index === all.length - 1 ? "0" : "-1",
        "aria-pressed": String(picked),
        "aria-label": `${slot.label}：${slot.visitors} 位访客，${slot.visits} 次访问${slot.updates ? `，网站有 ${slot.updates} 处更新` : ""}`,
        vars: { "--share": slot.visitors / most },
        onPointerenter: (event) => show(slot, event.currentTarget),
        onPointerleave: hide,
        onFocus: (event) => show(slot, event.currentTarget),
        onBlur: hide,
        onClick: () => {
          state.slot = picked ? null : { from: slot.from, to: slot.to, label: slot.label };
          state.visits = null;
          loadVisits();
        },
      },
      h("span", { class: "fill" }, index === tallest && slot.visitors > 0 && h("b", {}, String(slot.visitors))),
      h("i", { class: slot.updates ? "dot" : "" }),
      h("small", {}, tick(slot, index)),
    );
  });
  const plot = h(
    "div",
    {
      class: "plot",
      role: "group",
      "aria-label": state.range === "1" ? "今天每小时的访客" : "每天的访客",
      "data-range": state.range,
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
  return h(
    "section",
    { class: "chart" },
    h(
      "h2",
      {},
      state.range === "1" ? "今天每小时的访客" : "每天的访客",
      all.some((slot) => slot.updates) && h("span", { class: "key" }, h("i", { class: "dot" }), "当天网站有更新"),
    ),
    plot,
  );
}

/** 一次访问里每个页面加起来看了多久，按先后顺序。 */
function pageTimes(visit) {
  const times = new Map();
  visit.views.forEach((view) => times.set(view.page, (times.get(view.page) ?? 0) + view.ms));
  return [...times];
}

/** 停留条：每段是一个页面，长度是停留时间，最亮的一段看得最久。 */
function strip(times, longest) {
  return h(
    "span",
    { class: "strip", "aria-hidden": "true" },
    times.map(([page, ms]) =>
      h("i", { title: `${pageName(page)}：${lasted(ms)}`, class: page === longest ? "is-longest" : "", vars: { "--ms": Math.max(ms, 1) } }),
    ),
  );
}

function steps(visit) {
  const items = [
    ...visit.views.map((view) => ({ ...view, type: "view" })),
    ...visit.clicks.map((click) => ({ ...click, type: "click" })),
  ].sort((a, b) => a.at - b.at || (a.type === "view" ? -1 : 1));
  return h(
    "div",
    { class: "steps" },
    h(
      "ol",
      {},
      items.map((item) =>
        item.type === "view"
          ? h("li", {}, h("time", {}, clock(item.at, true)), h("span", {}, pageName(item.page)), h("span", { class: "num" }, lasted(item.ms)))
          : h(
              "li",
              { class: "is-click" },
              h("time", {}, clock(item.at, true)),
              h("span", {}, icon("out"), `点进：${linkName(item.url)}`, h("small", {}, linkAddress(item.url))),
              h("span", { class: "num" }, "离开网站"),
            ),
      ),
    ),
    h(
      "p",
      { class: "steps-foot" },
      h("span", { class: "muted" }, `从哪里来：${sourceName(visit.source)}`),
      state.filter?.type !== "visitor" &&
        !visit.owner &&
        h(
          "button",
          { type: "button", class: "text-button", onClick: () => setFilter("visitor", visit.visitor, `${visitorName(visit)}的全部访问`) },
          "看这位访客的全部访问",
        ),
    ),
  );
}

function visitRow(visit) {
  const times = pageTimes(visit);
  const longest = [...times].sort((a, b) => b[1] - a[1])[0]?.[0];
  const live = visit.last_at > state.now - state.liveMs;
  const open = state.open.has(visit.id);
  const id = `visit-${visit.id}`;
  const clicked = [...new Set(visit.clicks.map((click) => linkName(click.url)))];
  const nth = visit.nth > 1 ? `第 ${visit.nth} 次来` : "第一次来";
  return h(
    "li",
    { class: "visit" },
    h(
      "button",
      {
        type: "button",
        class: "visit-row",
        "aria-expanded": String(open),
        "aria-controls": id,
        onClick: () => {
          if (open) state.open.delete(visit.id);
          else state.open.add(visit.id);
          draw(id);
        },
      },
      h("time", { class: "when" }, clock(visit.started_at)),
      h("span", { class: "who" }, h("b", {}, visitorName(visit)), h("small", {}, nth)),
      h(
        "span",
        { class: "where" },
        h("span", {}, placeName(visit)),
        h("small", {}, `${DEVICES[visit.device] ?? DEVICES.other}，${APPS[visit.browser] ?? APPS.other}`),
      ),
      h(
        "span",
        { class: "what" },
        strip(times, longest),
        h("small", {}, times.length > 1 ? `看了 ${times.length} 个页面，最久：${pageName(longest)}` : longest ? `只看了${pageName(longest)}` : "打开后马上离开"),
        clicked.length > 0 && h("small", { class: "clicked" }, icon("out"), `点进：${clicked.join("、")}`),
      ),
      h("span", { class: "long" }, h("b", {}, lasted(visit.ms)), live && h("small", { class: "live" }, "正在浏览")),
      icon("chevron"),
    ),
    open && h("div", { id }, steps(visit)),
  );
}

function visitList() {
  const chips = [state.slot?.label, state.filter?.label].filter(Boolean);
  const head = h(
    "div",
    { class: "list-head", "data-list-title": true },
    h("h2", {}, "访问记录"),
    chips.length > 0 &&
      h(
        "button",
        {
          type: "button",
          class: "chip",
          onClick: () => {
            state.filter = null;
            state.slot = null;
            state.visits = null;
            loadVisits();
          },
        },
        `只看：${chips.join("，")}`,
        icon("close"),
        h("span", { class: "sr" }, "取消筛选"),
      ),
  );
  if (!state.visits) return [head, h("p", { class: "empty" }, "正在读取…")];
  if (!state.visits.length) {
    const nothing = chips.length ? "这个范围里没有访问。" : "这段时间还没有人访问。";
    const hint = state.mine || chips.length ? "" : "你自己的访问默认不算在内，打开“包含我自己”就能看到。";
    return [head, h("p", { class: "empty" }, nothing, hint && h("small", {}, hint))];
  }
  const groups = [];
  for (const visit of state.visits) {
    const day = midnight(visit.started_at);
    if (groups.at(-1)?.day !== day) groups.push({ day, visits: [] });
    groups.at(-1).visits.push(visit);
  }
  return [
    head,
    groups.map(({ day, visits }) => [h("h3", {}, dayName(day)), h("ul", { class: "visits" }, visits.map(visitRow))]),
    state.more && h("button", { type: "button", class: "button is-quiet", onClick: loadMore }, "看更早的访问"),
  ];
}

function ranking(title, rows, { name, note, amount, share, pick, empty }) {
  const most = Math.max(...rows.map(share), 1);
  return h(
    "section",
    { class: "ranking" },
    h("h2", {}, title),
    rows.length === 0
      ? h("p", { class: "empty" }, empty)
      : h(
          "ol",
          {},
          rows.slice(0, 6).map((row) =>
            h(
              "li",
              {},
              h(
                "button",
                { type: "button", title: "只看这类访问", vars: { "--share": share(row) / most }, onClick: () => pick(row) },
                h("span", { class: "name" }, name(row), note?.(row) && h("small", {}, note(row))),
                h("span", { class: "num" }, amount(row)),
              ),
            ),
          ),
        ),
  );
}

function rankings() {
  const { pages, places, sources, clicks } = state.summary;
  return h(
    "aside",
    { class: "side" },
    ranking("停留最久的页面", pages, {
      name: (row) => pageName(row.key),
      amount: (row) => lasted(row.ms),
      share: (row) => row.ms,
      pick: (row) => setFilter("page", row.key, `看过${pageName(row.key)}`),
      empty: "还没有数据。",
    }),
    ranking("点进的其他网址", clicks, {
      name: (row) => linkName(row.key),
      note: (row) => linkAddress(row.key),
      amount: (row) => `${row.times} 次`,
      share: (row) => row.times,
      pick: (row) => setFilter("click", row.key, `点进过${linkName(row.key)}`),
      empty: "还没有人点进其他网址。",
    }),
    ranking("访客在哪里", places, {
      name: placeName,
      amount: (row) => `${row.visitors} 位`,
      share: (row) => row.visitors,
      pick: (row) => setFilter("place", [row.country, row.region, row.city].join("|"), placeName(row)),
      empty: "还没有数据。",
    }),
    ranking("从哪里来", sources, {
      name: (row) => sourceName(row.key),
      amount: (row) => `${row.visits} 次`,
      share: (row) => row.visits,
      pick: (row) => setFilter("source", row.key, sourceName(row.key)),
      empty: "还没有数据。",
    }),
  );
}

function visitsPage() {
  const controls = h(
    "div",
    { class: "controls" },
    choices("时间范围", RANGES, state.range, (range) => {
      Object.assign(state, { range, slot: null, visits: null });
      loadVisits();
      draw();
    }),
    h(
      "label",
      { class: "switch", title: "登录过后台的浏览器打开网站，会自动算作你自己" },
      h("input", {
        type: "checkbox",
        role: "switch",
        checked: state.mine,
        onChange: (event) => {
          state.mine = event.currentTarget.checked;
          state.visits = null;
          loadVisits();
        },
      }),
      h("i", {}),
      "包含我自己",
    ),
  );
  if (!state.summary) return [controls, h("p", { class: "empty" }, "正在读取…")];
  return [
    controls,
    headline(),
    chart(),
    h("div", { class: "columns", "data-visits": true }, h("section", { class: "list" }, visitList()), rankings()),
  ];
}

/* ---------- 更新记录 ---------- */

const SHOWN = 5;

function updateItem(update) {
  const tag = h("span", { class: "kind" }, KINDS[update.kind]);
  if (!update.detail) return h("li", {}, tag, h("span", {}, update.title));
  return h("li", {}, tag, h("details", {}, h("summary", {}, update.title, icon("chevron")), h("p", {}, update.detail)));
}

function dayCard({ day, updates }) {
  const visitors = state.updateDays.get(daySlot(day)) ?? 0;
  return h(
    "li",
    { class: "day" },
    h(
      "div",
      { class: "day-head" },
      h("h2", {}, dayName(day)),
      h("p", { class: "muted" }, `${updates.length} 处改动`),
      visitors > 0 && h("p", { class: "muted" }, `当天 ${visitors} 位访客`),
    ),
    h(
      "div",
      { class: "day-body" },
      Object.entries(PROJECTS).map(([project, name]) => {
        const all = updates.filter((update) => update.project === project);
        if (!all.length) return null;
        const main = all
          .filter((update) => update.kind !== "upkeep")
          .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || b.at - a.at);
        const upkeep = all.length - main.length;
        const key = `${day}-${project}`;
        const open = state.expandedDays.has(key) || main.length <= SHOWN + 1;
        return h(
          "section",
          {},
          h("h3", {}, name),
          h("ul", { class: "changes" }, (open ? main : main.slice(0, SHOWN)).map(updateItem)),
          !open &&
            h(
              "button",
              {
                type: "button",
                class: "text-button",
                onClick: () => {
                  state.expandedDays.add(key);
                  draw();
                },
              },
              `展开其余 ${main.length - SHOWN} 处`,
            ),
          upkeep > 0 && h("p", { class: "muted upkeep" }, `${main.length ? "另有 " : ""}${upkeep} 处内部维护，页面看不出变化`),
        );
      }),
    ),
  );
}

function updatesPage() {
  const controls = h(
    "div",
    { class: "controls" },
    choices("项目", [["all", "全部"], ...Object.entries(PROJECTS)], state.project, (project) => {
      state.project = project;
      draw();
    }),
    h("p", { class: "muted", role: "status" }, state.sync),
  );
  if (!state.updates) return [controls, h("p", { class: "empty" }, "正在读取…")];
  const days = [];
  for (const update of state.updates) {
    if (state.project !== "all" && update.project !== state.project) continue;
    const day = midnight(update.at);
    if (days.at(-1)?.day !== day) days.push({ day, updates: [] });
    days.at(-1).updates.push(update);
  }
  if (!days.length) return [controls, h("p", { class: "empty" }, "还没有改动记录。", h("small", {}, "网站每次上线后，这里会自动按天整理。"))];
  return [controls, h("ol", { class: "days" }, days.map(dayCard))];
}

/* ---------- 页面 ---------- */

function openTab(tab) {
  state.tab = tab;
  history.replaceState(null, "", tab === "updates" ? "#updates" : location.pathname);
  draw();
  scrollTo(0, 0);
}

function draw(focusId) {
  const tab = (id, name) =>
    h("button", { type: "button", "aria-current": state.tab === id && "page", "data-tab": id, onClick: () => openTab(id) }, name);
  const focused = document.activeElement;
  const keep =
    focused && app.contains(focused)
      ? [...app.querySelectorAll("button, input, summary")].indexOf(focused)
      : -1;
  const openDetails = [...app.querySelectorAll("details")].map((node) => node.open);

  app.replaceChildren(
    h(
      "header",
      { class: "top" },
      h("a", { class: "wordmark", href: SITE, target: "_blank", rel: "noopener", title: "打开我的网站" }, "COOPER."),
      h("nav", { "aria-label": "网站日志" }, tab("visits", "访问记录"), tab("updates", "更新记录")),
      h(
        "button",
        {
          type: "button",
          class: "text-button",
          onClick: async () => {
            await post("logout").catch(() => {});
            start();
          },
        },
        "退出登录",
      ),
    ),
    h(
      "main",
      {},
      h("h1", { class: "sr" }, state.tab === "visits" ? "访问记录" : "更新记录"),
      state.problem && h("p", { class: "problem", role: "alert" }, state.problem),
      state.tab === "visits" ? visitsPage() : updatesPage(),
    ),
  );

  if (state.tab === "updates") {
    const nodes = app.querySelectorAll("details");
    if (nodes.length === openDetails.length) nodes.forEach((node, index) => (node.open = openDetails[index]));
  }
  if (focusId) app.querySelector(`[aria-controls="${focusId}"]`)?.focus({ preventScroll: true });
  else if (keep >= 0) app.querySelectorAll("button, input, summary")[keep]?.focus({ preventScroll: true });
}

let timer;
async function start() {
  clearInterval(timer);
  let session;
  try {
    session = await get("session");
  } catch (error) {
    return gate({ title: "网站日志", note: PROBLEMS[error.code] ?? PROBLEMS.server });
  }
  if (session.state === "setup") return showSetup();
  if (session.state === "login") return showLogin(session.salt);
  draw();
  loadVisits();
  loadAllUpdates();
  timer = setInterval(() => {
    if (document.visibilityState === "visible" && state.tab === "visits" && state.visits) loadVisits({ quiet: true });
  }, REFRESH_MS);
}

start();
