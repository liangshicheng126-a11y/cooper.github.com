/** 访问记录：同一天里同一位访客合成一行，点开看每次看了什么。 */
import { area, h, icon } from "./dom.js";
import { clock, dayName, face, lasted, midnight, visitorCode } from "./format.js";
import { enterRows, fold, unfold } from "./motion.js";
import { APPS, DEVICES, SCREENS, linkAddress, linkName, pageName, placeName, sourceName } from "./names.js";

/** 每个页面加起来看了多久，按先后顺序。 */
function pageTimes(visits) {
  const times = new Map();
  for (const visit of [...visits].reverse()) visit.views.forEach((view) => times.set(view.page, (times.get(view.page) ?? 0) + view.ms));
  return [...times];
}

function byDayAndVisitor(visits) {
  const days = [];
  for (const visit of visits) {
    const day = midnight(visit.started_at);
    if (days.at(-1)?.day !== day) days.push({ day, people: new Map() });
    const people = days.at(-1).people;
    if (!people.has(visit.visitor)) people.set(visit.visitor, []);
    people.get(visit.visitor).push(visit);
  }
  return days.map(({ day, people }) => ({ day, people: [...people.values()] }));
}

/**
 * 停留条：整条的长度是停留时间，和这一页里最长的一条相比；
 * 每一段是一个页面，最亮的一段看得最久。
 */
function strip(times, longest, share) {
  return h(
    "span",
    { class: "times", "aria-hidden": "true", vars: { "--share": share } },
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
  if (!items.length) return h("p", { class: "muted" }, "打开后马上离开，没有看到任何内容。");
  return h(
    "ol",
    { class: "steps" },
    items.map((item) =>
      item.type === "view"
        ? h("li", {}, h("time", {}, clock(item.at, true)), h("span", {}, pageName(item.page)), h("span", { class: "num" }, lasted(item.ms)))
        : h(
            "li",
            { class: "is-click" },
            h("time", {}, clock(item.at, true)),
            h("span", {}, icon("out"), `点进：${linkName(item.url)}`, h("small", {}, linkAddress(item.url))),
            h("span", { class: "num" }, item.stayed === null ? "离开网站" : `在里面停留 ${lasted(item.stayed)}`),
          ),
    ),
  );
}

export function visitsView({ state, onFilter, onClear, onBots, onMore, onOwn, onBot, onShowOwn }) {
  const open = new Set();

  function detail(visits) {
    const [latest] = visits;
    const alone = state.filter?.type === "visitor";
    return h(
      "div",
      { class: "detail" },
      visits.map((visit) =>
        h(
          "section",
          { class: "trip" },
          visits.length > 1 && h("h4", {}, clock(visit.started_at), h("span", {}, `停留 ${lasted(visit.ms)}`)),
          steps(visit),
        ),
      ),
      h(
        "footer",
        { class: "detail-foot" },
        h("p", { class: "muted" }, `怎么来的：${sourceName(latest.source)}`),
        h(
          "div",
          {},
          !alone &&
            h("button", { type: "button", class: "text-button", onClick: () => onFilter("visitor", latest.visitor, `${visitorCode(latest.visitor)}的全部访问`) }, "看这位访客的全部访问"),
          visits.some((visit) => visit.bot) && h("button", { type: "button", class: "text-button", onClick: () => onBot(visits, false) }, "这是真人"),
          h("button", { type: "button", class: "text-button", onClick: () => onOwn(latest.visitor) }, "这是我自己"),
        ),
      ),
    );
  }

  function row(visits, most) {
    const [latest] = visits;
    const key = `${latest.visitor}-${midnight(latest.started_at)}`;
    const id = `visit-${key}`;
    const ms = visits.reduce((sum, visit) => sum + visit.ms, 0);
    const times = pageTimes(visits);
    const longest = [...times].sort((a, b) => b[1] - a[1])[0]?.[0];
    const live = visits.some((visit) => visit.last_at > state.now - state.liveMs);
    const bot = visits.every((visit) => visit.bot);
    const clicks = new Map();
    visits.forEach((visit) =>
      visit.clicks.forEach((click) => {
        const name = linkName(click.url);
        clicks.set(name, (clicks.get(name) ?? 0) + (click.stayed ?? 0));
      }),
    );
    const often = visits.length > 1 ? `当天来了 ${visits.length} 次` : latest.nth > 1 ? `第 ${latest.nth} 次来` : "第一次来";
    const what = times.length > 1 ? `看了 ${times.length} 个页面，最久：${pageName(longest)}` : longest ? `只看了${pageName(longest)}` : "打开后马上离开";

    const button = h(
      "button",
      { type: "button", class: "visit-row", "data-key": id, "aria-expanded": String(open.has(key)), "aria-controls": id },
      h("time", { class: "when" }, clock(latest.started_at)),
      face(latest.visitor),
      h("span", { class: "who" }, h("b", {}, visitorCode(latest.visitor)), h("small", {}, bot ? "可能是机器" : often)),
      h("span", { class: "where" }, h("span", {}, placeName(latest)), h("small", {}, `${DEVICES[latest.device] ?? DEVICES.other}，${APPS[latest.browser] ?? APPS.other}`)),
      h(
        "span",
        { class: "what" },
        strip(times, longest, ms / most),
        h("small", {}, what),
        clicks.size > 0 &&
          h("small", { class: "clicked" }, icon("out"), h("span", {}, `点进：${[...clicks].map(([name, spent]) => (spent ? `${name}（${lasted(spent)}）` : name)).join("、")}`)),
      ),
      h("span", { class: "long" }, h("b", {}, lasted(ms)), live && h("small", { class: "live" }, "正在浏览")),
      icon("chevron"),
    );
    const item = h("li", { class: `visit${bot ? " is-bot" : ""}` }, button);
    if (open.has(key)) item.append(h("div", { id }, detail(visits)));
    button.addEventListener("click", async () => {
      if (open.delete(key)) {
        button.setAttribute("aria-expanded", "false");
        const inner = item.lastElementChild;
        await fold(inner);
        inner.remove();
        return;
      }
      open.add(key);
      button.setAttribute("aria-expanded", "true");
      const inner = h("div", { id }, detail(visits));
      item.append(inner);
      unfold(inner);
      enterRows(inner.querySelectorAll(".steps li"), { delay: 60, lift: 8 });
    });
    return item;
  }

  const head = area(h("header", { class: "section-head" }), ({ label, bots, showBots }) => [
    h("h2", {}, "访问记录"),
    label
      ? h("button", { type: "button", class: "chip", "data-key": "chip", onClick: onClear }, `只看：${label}`, icon("close"), h("span", { class: "sr" }, "取消筛选"))
      : h("p", { class: "muted" }, "点开一行，可以看到每次看了什么。"),
    (bots > 0 || showBots) &&
      h(
        "label",
        { class: "switch", title: "从来没有动过鼠标或屏幕，而且用的是服务器常用的系统或网络" },
        h("input", { type: "checkbox", role: "switch", checked: showBots, "data-key": "bots", onChange: (event) => onBots(event.currentTarget.checked) }),
        h("i", {}),
        `显示可能是机器的访问（${bots}）`,
      ),
  ]);

  const list = area(h("div", { class: "list" }), ({ visits, more, filtered, showBots, bots }, motion) => {
    if (!visits) return h("p", { class: "empty" }, "正在读取…");
    if (!visits.length) {
      return h(
        "p",
        { class: "empty" },
        filtered ? "这个范围里没有访问。" : "这段时间还没有人访问。",
        !filtered && bots > 0 && !showBots && h("small", {}, `有 ${bots} 次可能是机器的访问没有算进来，打开上面的开关可以看到。`),
      );
    }
    const days = byDayAndVisitor(visits);
    const most = Math.max(...days.flatMap(({ people }) => people.map((group) => group.reduce((sum, visit) => sum + visit.ms, 0))), 1);
    const parts = days.map(({ day, people }) => [h("h3", {}, dayName(day)), h("ul", { class: "visits" }, people.map((group) => row(group, most)))]);
    if (motion) enterRows(parts.flatMap(([, rows]) => [...rows.children]));
    return [parts, more && h("button", { type: "button", class: "button is-quiet", "data-key": "more", onClick: onMore }, "看更早的访问")];
  });

  function ranking(title, rows, { name, amount, share, pick, note }) {
    const most = Math.max(...rows.map(share), 1);
    return h(
      "section",
      { class: "ranking" },
      h("h3", {}, title),
      rows.length === 0
        ? h("p", { class: "muted" }, "还没有数据。")
        : h(
            "ol",
            {},
            rows.slice(0, 6).map((item) =>
              h(
                "li",
                {},
                h(
                  "button",
                  { type: "button", "data-key": `${title}-${name(item)}`, "aria-label": `${name(item)}：${amount(item)}，${note}`, vars: { "--share": share(item) / most }, onClick: () => pick(item) },
                  h("span", { class: "name" }, name(item)),
                  h("span", { class: "num" }, amount(item)),
                ),
              ),
            ),
          ),
    );
  }

  const side = area(h("aside", { class: "side", "aria-label": "排行" }), ({ pages, sources, devices }) => {
    const screens = SCREENS.map((screen) => ({
      ...screen,
      visitors: devices.filter((row) => screen.devices.includes(row.key)).reduce((sum, row) => sum + row.visitors, 0),
    })).filter((screen) => screen.visitors > 0);
    return [
      ranking("停留最久的页面", pages, {
        name: (item) => pageName(item.key),
        amount: (item) => lasted(item.ms),
        share: (item) => item.ms,
        pick: (item) => onFilter("page", item.key, `看过${pageName(item.key)}`),
        note: "只看看过这一页的访问",
      }),
      ranking("从哪里来", sources, {
        name: (item) => sourceName(item.key),
        amount: (item) => `${item.visits} 次`,
        share: (item) => item.visits,
        pick: (item) => onFilter("source", item.key, sourceName(item.key)),
        note: "只看这样来的访问",
      }),
      ranking("用什么看", screens.sort((a, b) => b.visitors - a.visitors), {
        name: (item) => item.name,
        amount: (item) => `${item.visitors} 位`,
        share: (item) => item.visitors,
        pick: (item) => onFilter("devices", JSON.stringify(item.devices), `用${item.name}看的`),
        note: "只看这种设备的访问",
      }),
    ];
  });

  const own = area(h("p", { class: "own muted" }), (count) =>
    count > 0 ? [`你自己的 ${count} 个浏览器不记录，也不显示。`, h("button", { type: "button", class: "text-button", "data-key": "own", onClick: onShowOwn }, "管理")] : [],
  );

  const body = h("div", { class: "columns" }, h("div", { class: "main-column" }, list.node, own.node), side.node);
  const node = h("section", { class: "chapter", id: "visits", "aria-label": "访问记录" }, head.node, body);

  return {
    node,
    update(motion) {
      const { summary, visits, more, filter, slot, bots } = state;
      const label = [slot?.label, filter?.label].filter(Boolean).join("，");
      head.update({ label, bots: summary?.bots ?? 0, showBots: bots });
      const live = visits?.filter((visit) => visit.last_at > state.now - state.liveMs).map((visit) => visit.id);
      list.update({ visits, more, live, today: midnight(Date.now()), filtered: Boolean(label), showBots: bots, bots: summary?.bots ?? 0 }, motion);
      if (summary) side.update({ pages: summary.pages, sources: summary.sources, devices: summary.devices });
      own.update(summary?.own ?? 0);
      own.node.hidden = !summary?.own;
    },
    busy: (on) => body.toggleAttribute("data-busy", on),
  };
}
