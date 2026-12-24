/** 网站日志：读数据、定时刷新，把各个板块装到一页里。 */
import { get, post } from "./api.js";
import { h, icon } from "./dom.js";
import { DAY, clock, face, midnight, moment, visitorCode } from "./format.js";
import { PROBLEMS, showLogin, showProblem, showSetup } from "./gate.js";
import { OUT, calm, play } from "./motion.js";
import { APPS, DEVICES, placeKey, placeName } from "./names.js";
import { overview, rangeStart } from "./overview.js";
import { openPanel, toast } from "./panel.js";
import { HOME } from "./sites.js";
import { sitesView } from "./sites-view.js";
import { loadUpdates, syncUpdates } from "./updates.js";
import { updatesView } from "./updates-view.js";
import { visitsView } from "./visits-view.js";

const REFRESH_MS = 30_000;
const app = document.getElementById("app");

const CHAPTERS = [
  ["top", "总览"],
  ["sites", "我的网址"],
  ["visits", "访问记录"],
  ["updates", "更新记录"],
];

const fresh = () => ({
  range: "7",
  /** 列表里要不要连可能是机器的访问一起显示 */
  bots: false,
  /** 只看某一类访问：{ type, value, label } */
  filter: null,
  /** 只看图上的某一天或某一小时：{ from, to, label } */
  slot: null,
  summary: null,
  visits: null,
  more: false,
  now: Date.now(),
  liveMs: 0,
  sites: null,
  status: null,
  updates: null,
  updateDays: new Map(),
  sync: "",
  syncFailed: false,
});
const state = fresh();
/** 画好的各个板块；没登录时是空的。 */
let views = null;

/* ---------- 读数据 ---------- */

const summaryParams = () => ({
  from: rangeStart(state.range),
  span: Number(state.range) * DAY,
  tz: -new Date().getTimezoneOffset(),
  unit: state.range === "1" ? "hour" : "day",
});

function visitParams(before) {
  const params = { from: rangeStart(state.range), ...(state.bots && { bots: 1 }) };
  if (state.slot) Object.assign(params, { from: state.slot.from, to: state.slot.to });
  if (state.filter) params[state.filter.type] = state.filter.value;
  if (before) params.before = before;
  return params;
}

/** 登录过期就回到登录页；其他问题显示在页面顶部，已有内容保留。 */
function handle(error) {
  if (error?.status === 401) return start();
  console.error(error);
  views?.problem(PROBLEMS[error?.code] ?? PROBLEMS.server);
}

/** 每次读取都有编号，只认最后一次：连续换范围时，慢回来的旧数据不会盖掉新的。 */
const turns = { all: 0, list: 0, sites: 0 };

/** 自动刷新时，保留已经往下翻出来的更早的访问。 */
function keepOlder(list) {
  const known = new Set(list.visits.map((visit) => visit.id));
  const oldest = list.visits.at(-1)?.started_at ?? 0;
  const older = (state.visits ?? []).filter((visit) => !known.has(visit.id) && visit.started_at < oldest);
  return { visits: [...list.visits, ...older], more: older.length ? state.more : list.more };
}

async function loadAll({ quiet = false } = {}) {
  const [turn, listTurn, sitesTurn] = [++turns.all, ++turns.list, ++turns.sites];
  if (!quiet) views.busy(true);
  try {
    const [summary, list, sites] = await Promise.all([get("summary", summaryParams()), get("visits", visitParams()), get("sites", { from: rangeStart(state.range) })]);
    if (turn !== turns.all || !views) return;
    state.summary = summary;
    if (listTurn === turns.list) Object.assign(state, quiet ? keepOlder(list) : { visits: list.visits, more: list.more }, { now: list.now, liveMs: list.liveMs });
    if (sitesTurn === turns.sites) state.sites = sites;
    views.problem("");
    views.update(!quiet);
  } catch (error) {
    if (turn === turns.all) handle(error);
  } finally {
    if (turn === turns.all) views?.busy(false);
  }
}

/** 只换列表：筛选、显示机器、看更早的。 */
async function loadList({ before } = {}) {
  const turn = ++turns.list;
  views.visits.busy(true);
  try {
    const list = await get("visits", visitParams(before));
    if (turn !== turns.list || !views) return;
    Object.assign(state, { visits: before ? [...state.visits, ...list.visits] : list.visits, more: list.more, now: list.now, liveMs: list.liveMs });
    views.visits.update(!before);
  } catch (error) {
    if (turn === turns.list) handle(error);
  } finally {
    if (turn === turns.list) views?.visits.busy(false);
  }
}

async function loadStatus(force) {
  try {
    if (force) {
      state.status = null;
      views.update(false);
    }
    state.status = await get("status", force ? { fresh: 1 } : undefined);
  } catch (error) {
    if (error?.status === 401) return start();
    console.error(error);
  }
  views?.update(false);
}

async function refreshUpdates(motion) {
  const data = await loadUpdates();
  state.updates = data.updates;
  state.updateDays = new Map(data.days.map((day) => [day.slot, day.visitors]));
  views?.update(false);
  views?.updates.update(motion);
}

async function loadAllUpdates() {
  try {
    await refreshUpdates(true);
  } catch (error) {
    return handle(error);
  }
  Object.assign(state, { sync: "正在读取最新的改动…", syncFailed: false });
  views?.updates.update();
  try {
    await syncUpdates(state.updates[0]?.at);
    await refreshUpdates();
    state.sync = `已更新到 ${clock(Date.now())}`;
  } catch (error) {
    console.error(error);
    Object.assign(state, { sync: "暂时读不到 GitHub，下面是上次保存的记录。", syncFailed: true });
  }
  views?.updates.update();
}

/* ---------- 操作 ---------- */

const goTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });

function setRange(range) {
  Object.assign(state, { range, slot: null, filter: null });
  loadAll();
}

function setFilter(type, value, label) {
  state.filter = { type, value, label };
  if (type === "visitor") state.slot = null;
  loadList();
  goTo("visits");
}

function clearFilter() {
  Object.assign(state, { filter: null, slot: null });
  loadList();
}

async function markOwn(visitor) {
  try {
    await post("own", { visitor, own: true });
    if (state.filter?.type === "visitor") state.filter = null;
    loadAll({ quiet: false });
    toast("以后不再记录，也不显示这个浏览器", {
      name: "撤销",
      run: async () => {
        await post("own", { visitor, own: false }).catch(handle);
        loadAll();
      },
    });
  } catch (error) {
    handle(error);
  }
}

async function markBot(visits, bot) {
  try {
    await Promise.all(visits.map((visit) => post("bot", { visit: visit.id, bot })));
    loadAll();
    toast("已算作真人", {
      name: "撤销",
      run: async () => {
        await Promise.all(visits.map((visit) => post("bot", { visit: visit.id, bot: !bot }))).catch(handle);
        loadAll();
      },
    });
  } catch (error) {
    handle(error);
  }
}

async function showOwn() {
  try {
    const { own } = await get("own");
    const leave = openPanel({
      title: "不记录的浏览器",
      note: "登录过网站日志的浏览器，会自动算作你自己。",
      body: h(
        "ul",
        { class: "guests" },
        own.map((item) =>
          h(
            "li",
            { class: "guest" },
            face(item.visitor),
            h("div", { class: "guest-who" }, h("b", {}, visitorCode(item.visitor)), h("span", {}, placeName(item)), h("small", {}, `${DEVICES[item.device] ?? DEVICES.other}，${APPS[item.browser] ?? APPS.other}`)),
            h("div", { class: "guest-long" }, h("span", {}, item.how === "button" ? "你标记的" : "登录过后台"), h("small", {}, moment(item.at))),
            item.how === "button" &&
              h(
                "button",
                {
                  type: "button",
                  class: "text-button",
                  onClick: async () => {
                    await post("own", { visitor: item.visitor, own: false }).catch(handle);
                    leave();
                    loadAll();
                  },
                },
                "恢复记录",
              ),
          ),
        ),
      ),
    });
  } catch (error) {
    handle(error);
  }
}

/* ---------- 页面 ---------- */

function build() {
  /* 顶栏：跟着滚动位置亮起，下划线滑过去 */
  const line = h("i", { class: "nav-line" });
  const tabs = CHAPTERS.map(([id, name]) =>
    h("a", { href: `#${id}`, "data-tab": id, onClick: (event) => (event.preventDefault(), goTo(id)) }, name),
  );
  const nav = h("nav", { "aria-label": "网站日志" }, tabs, line);
  let current = "";
  const underline = (tab, slide) => {
    const [from, to] = [line.style.transform, `translateX(${tab.offsetLeft + 16}px) scaleX(${(tab.offsetWidth - 32) / 100})`];
    line.style.transform = to;
    if (slide && from) play(line, [{ transform: from }, { transform: to }], { duration: 300, easing: OUT });
  };
  const spot = (id) => {
    if (id === current) return;
    const slide = current !== "";
    current = id;
    tabs.forEach((tab) => (tab.dataset.tab === id ? tab.setAttribute("aria-current", "true") : tab.removeAttribute("aria-current")));
    underline(tabs.find((tab) => tab.dataset.tab === id), slide);
    history.replaceState(null, "", id === "top" ? location.pathname : `#${id}`);
  };

  const header = h(
    "header",
    { class: "top" },
    h(
      "div",
      { class: "top-row" },
      h("a", { class: "brand", href: "#top", "aria-label": "网站日志，回到最上面", onClick: (event) => (event.preventDefault(), goTo("top")) }, h("i", {}), h("b", {}, "COOPER."), h("span", {}, "网站日志")),
      h("a", { class: "home-link", href: HOME, target: "_blank", rel: "noopener" }, "个人网站", icon("out")),
      h(
        "button",
        {
          type: "button",
          class: "leave",
          "aria-label": "退出登录",
          onClick: async () => {
            await post("logout").catch(() => {});
            start();
          },
        },
        h("span", {}, "退出登录"),
        icon("leave"),
      ),
    ),
    nav,
  );

  const trouble = h("p", { class: "problem", role: "alert", hidden: true });
  const stage = overview({
    state,
    onRange: setRange,
    onPlace: (place) => setFilter("places", JSON.stringify([placeKey(place)]), place.name),
    onVisitor: (visitor) => setFilter("visitor", visitor, `${visitorCode(visitor)}的全部访问`),
    onVisits: () => (clearFilter(), goTo("visits")),
    onSlot: (slot) => {
      state.slot = { from: slot.from, to: slot.to, label: slot.label };
      state.filter = null;
      loadList();
      goTo("visits");
    },
    onStep: (step, name) => (step ? setFilter("step", step, name) : (clearFilter(), goTo("visits"))),
    onSites: () => goTo("sites"),
    onUpdates: (day) => {
      if (day) updates.pick(day);
      goTo("updates");
    },
  });
  const sites = sitesView({
    onVisitor: (visitor) => setFilter("visitor", visitor, `${visitorCode(visitor)}的全部访问`),
    onOwn: markOwn,
    onCheck: () => loadStatus(true),
  });
  const visits = visitsView({
    state,
    onFilter: setFilter,
    onClear: clearFilter,
    onBots: (on) => {
      state.bots = on;
      loadList();
    },
    onMore: () => loadList({ before: state.visits.at(-1).started_at }),
    onOwn: markOwn,
    onBot: markBot,
    onShowOwn: showOwn,
  });
  const updates = updatesView({ state, onRetry: loadAllUpdates });

  const chapters = [stage.node, sites.node, visits.node, updates.node];
  app.replaceChildren(
    header,
    h("main", {}, h("h1", { class: "sr" }, "网站日志"), trouble, chapters),
    h("footer", { class: "foot" }, h("p", { class: "muted" }, "只记录匿名编号，不保存 IP、姓名等个人信息。"), h("a", { href: HOME, target: "_blank", rel: "noopener" }, "cooperliang.top", icon("out"))),
  );

  const visible = new Map();
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => visible.set(entry.target.id, entry.isIntersecting));
      const id = CHAPTERS.map(([key]) => key).filter((key) => visible.get(key)).at(-1);
      if (id) spot(id);
    },
    { rootMargin: "-38% 0px -58%" },
  );
  chapters.forEach((chapter) => spy.observe(chapter));
  new ResizeObserver(() => current && underline(tabs.find((tab) => tab.dataset.tab === current))).observe(nav);

  return {
    visits,
    updates,
    update(motion) {
      stage.update(motion);
      sites.update(state, motion);
      visits.update(motion);
    },
    busy(on) {
      stage.busy(on);
      visits.busy(on);
    },
    problem(text) {
      trouble.textContent = text;
      trouble.hidden = !text;
    },
  };
}

let timer;
async function start() {
  clearInterval(timer);
  views = null;
  let session;
  try {
    session = await get("session");
  } catch (error) {
    return showProblem(app, error.code);
  }
  if (session.state === "setup") return showSetup(app, start);
  if (session.state === "login") return showLogin(app, start, session.salt);

  const wanted = location.hash.slice(1);
  Object.assign(state, fresh());
  views = build();
  views.update(false);
  const first = loadAll();
  loadStatus();
  const news = loadAllUpdates();
  if (CHAPTERS.some(([id]) => id === wanted) && wanted !== "top") {
    // 从 #updates 这样的链接进来：等内容有了高度再跳过去
    Promise.race([Promise.all([first, news]), new Promise((done) => setTimeout(done, 1500))]).then(() => document.getElementById(wanted)?.scrollIntoView());
  }
  timer = setInterval(() => {
    if (document.visibilityState === "visible" && state.summary) loadAll({ quiet: true });
  }, REFRESH_MS);
}

start();
