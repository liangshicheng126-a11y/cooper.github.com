/** 我的网址：每个网站能不能打开、被谁点开、在里面停留了多久。 */
import { area, h, icon } from "./dom.js";
import { clock, face, lasted, moment, shortDay, visitorCode } from "./format.js";
import { enterRows } from "./motion.js";
import { APPS, DEVICES, linkName, placeName, sourceName, townName } from "./names.js";
import { rangeName, troubled } from "./overview.js";
import { openPanel } from "./panel.js";
import { SITES, markedUrl } from "./sites.js";

const SHOWN = 3;

/** 从这里点开自己的网站，那台设备以后就不再记录。个人网站靠登录状态认出你，不用带。 */
const doorTo = (site) => (site.key === "cooper" ? site.url : markedUrl(site, "off"));

function stayed(person, key) {
  if (person.ms === null) return "没有停留记录";
  return key === "cooper" && person.visits > 1 ? `${lasted(person.ms)}，${person.visits} 次` : lasted(person.ms);
}

function openPeople(site, data, range, { onVisitor, onOwn }) {
  const rows = data.people.map((person) =>
    h(
      "li",
      { class: "guest" },
      face(person.visitor),
      h(
        "div",
        { class: "guest-who" },
        h("b", {}, visitorCode(person.visitor)),
        h("span", {}, placeName(person)),
        h("small", {}, `${DEVICES[person.device] ?? DEVICES.other}，${APPS[person.browser] ?? APPS.other}`),
      ),
      h(
        "div",
        { class: "guest-long" },
        h("b", {}, person.ms === null ? "没有停留记录" : lasted(person.ms)),
        h("span", {}, person.visits > 1 ? `来了 ${person.visits} 次，最近${moment(person.at)}` : moment(person.at)),
        h("small", {}, sourceName(person.source)),
      ),
      h(
        "div",
        { class: "guest-actions" },
        person.known > 0 && h("button", { type: "button", class: "text-button", onClick: () => (leave(), onVisitor(person.visitor)) }, "看在个人网站的访问"),
        h("button", { type: "button", class: "text-button", onClick: () => (leave(), onOwn(person.visitor)) }, "这是我自己"),
      ),
    ),
  );
  const leave = openPanel({
    title: `谁来过${site.name}`,
    note: `${rangeName(range)}，${data.visitors} 位访客${data.visits ? `，平均停留 ${lasted(data.ms / data.visits)}` : ""}`,
    body: h("ul", { class: "guests" }, rows),
  });
}

function card(site, data, { status, range, actions }) {
  const state = status?.sites.find((item) => item.key === site.key);
  const bad = state && (state.code < 200 || state.code >= 400);
  const people = data.people.slice(0, SHOWN);
  const facts = [
    ["访客", `${data.visitors} 位`],
    ["平均停留", data.visits ? lasted(data.ms / data.visits) : "暂无"],
    site.key === "cooper" ? ["访问次数", `${data.visits} 次`] : ["从个人网站点进", `${data.clicks} 次`],
  ];
  return h(
    "li",
    { class: "site" },
    h(
      "a",
      { class: "cover", href: doorTo(site), target: "_blank", rel: "noopener", "data-key": `open-${site.key}`, "aria-label": `打开${site.name}` },
      h("img", { src: `covers/${site.key}.webp`, alt: "", width: "640", height: "400", loading: "lazy", decoding: "async" }),
      h("span", { class: "cover-open" }, "打开", icon("out")),
    ),
    h(
      "div",
      { class: "site-body" },
      h(
        "div",
        { class: "site-head" },
        h("h3", {}, site.name),
        h("p", { class: `site-state${bad ? " is-bad" : ""}` }, bad && icon("warn"), !state ? "正在检查" : bad ? (state.code ? `打不开（${state.code}）` : "打不开") : "能打开"),
      ),
      h("p", { class: "site-address" }, site.url.replace(/^https:\/\/|\/$/g, "")),
      h("dl", { class: "site-facts" }, facts.map(([name, value]) => h("div", {}, h("dt", {}, name), h("dd", {}, value)))),
      people.length
        ? h(
            "ul",
            { class: "visitors", "aria-label": "谁来过" },
            people.map((person) =>
              h(
                "li",
                {},
                face(person.visitor),
                h("span", {}, visitorCode(person.visitor), h("small", {}, townName(person))),
                h("span", { class: "num" }, stayed(person, site.key)),
              ),
            ),
          )
        : h("p", { class: "nobody muted" }, "还没有人来过"),
      data.people.length > 0 &&
        h(
          "button",
          { type: "button", class: "text-button", "data-key": `people-${site.key}`, onClick: () => openPeople(site, data, range, actions) },
          data.people.length > SHOWN ? `看全部 ${data.people.length} 位` : "看详细记录",
        ),
    ),
  );
}

export function sitesView({ onVisitor, onOwn, onCheck }) {
  const actions = { onVisitor, onOwn };
  const head = area(h("header", { class: "section-head" }), ({ status, range, first }) => {
    const bad = troubled(status);
    return [
      h("h2", {}, "我的网址"),
      h("p", { class: "muted" }, `${rangeName(range)}。停留时间${first ? `从 ${shortDay(first)}开始统计` : "从现在开始统计"}，你从这里点开不会被记录。`),
      h(
        "p",
        { class: `check${bad.length ? " is-bad" : ""}` },
        status &&
          h("span", {}, bad.length ? `${bad.map((site) => SITES.find((item) => item.key === site.key).name).join("、")}打不开` : `${status.sites.length} 个都能打开`, h("small", {}, `${clock(status.at)} 检查`)),
        h("button", { type: "button", class: "text-button", "data-key": "check", onClick: onCheck }, status ? "再检查一次" : "正在检查…"),
      ),
    ];
  });
  const grid = area(h("ul", { class: "sites" }), ({ sites, status, range }, motion) => {
    if (!sites) return h("li", { class: "empty" }, "正在读取…");
    const cards = SITES.map((site) => card(site, sites.sites.find((item) => item.key === site.key), { status, range, actions }));
    if (motion) enterRows(cards, { lift: 12 });
    return cards;
  });
  const others = area(h("p", { class: "others muted" }), (rows) => (rows.length ? ["还点过：", rows.map((row) => `${linkName(row.url)} ${row.times} 次`).join("，")] : []));
  const node = h("section", { class: "chapter", id: "sites", "aria-label": "我的网址" }, head.node, grid.node, others.node);

  return {
    node,
    update({ sites, status, range }, motion) {
      head.update({ status, range, first: sites?.first });
      grid.update({ sites, status, range }, motion);
      others.update(sites?.others ?? []);
      others.node.hidden = !sites?.others.length;
    },
  };
}
