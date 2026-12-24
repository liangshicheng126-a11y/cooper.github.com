/** 建一个元素。文字一律按纯文本放入，访客带来的内容不会被当成代码执行。 */
const SVG = new Set(["svg", "path", "circle"]);

export function h(tag, props, ...children) {
  const node = SVG.has(tag) ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
  for (const [name, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith("on")) node.addEventListener(name.slice(2).toLowerCase(), value);
    else if (name === "vars") Object.entries(value).forEach(([key, v]) => node.style.setProperty(key, v));
    else node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false && child !== ""));
  return node;
}

const ICONS = {
  chevron: "M6 9l6 6 6-6",
  down: "M12 5v14M6 13l6 6 6-6",
  left: "M15 6l-6 6 6 6",
  right: "M9 6l6 6-6 6",
  out: "M7 17L17 7M9 7h8v8",
  close: "M6 6l12 12M18 6L6 18",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.500 16.500L21 21",
  check: "M5 12.500l4.500 4.500L19 7.500",
  warn: "M12 8v5M12 16.500v.01M10.300 4.300L2.800 17.500A2 2 0 0 0 4.500 20.500h15a2 2 0 0 0 1.700-3L13.700 4.300a2 2 0 0 0-3.400 0z",
  leave: "M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M15 8l4 4-4 4M19 12H10",
};
export const icon = (name, className = "") =>
  h("svg", { viewBox: "0 0 24 24", class: `icon ${className}`.trim(), "aria-hidden": "true" }, h("path", { d: ICONS[name] }));

/**
 * 一块会自己更新的内容：数据没变就不动，免得自动刷新时画面跳动或重复播放动画。
 * 换内容前后，键盘停在哪个按钮上（data-key 相同）就还停在哪里。
 */
export function area(node, build) {
  let last;
  return {
    node,
    update(data, ...rest) {
      const print = JSON.stringify(data);
      if (print === last) return false;
      const first = last === undefined;
      last = print;
      const focused = node.contains(document.activeElement) ? document.activeElement.dataset.key : undefined;
      node.replaceChildren(...[build(data, ...rest)].flat(Infinity).filter(Boolean));
      if (focused) node.querySelector(`[data-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
      return first ? "first" : "changed";
    },
    forget: () => (last = undefined),
  };
}

/**
 * 几选一的按钮。选中的白底会滑过去，中途拉长（动效库「开关」）。
 * 上层是同样的字、反过来的颜色，用裁切露出选中的那一格，字色在边缘正好变。
 */
export function choices({ label, options, value, onPick, play, small }) {
  let current = value;
  const buttons = options.map(([id, name]) =>
    h("button", { type: "button", "aria-pressed": String(id === current), onClick: () => pick(id) }, name),
  );
  const top = h("div", { class: "choices-top", "aria-hidden": "true" }, options.map(([, name]) => h("span", {}, name)));
  const node = h("div", { class: `choices${small ? " is-small" : ""}`, role: "group", "aria-label": label }, buttons, top);

  const hole = (id) => {
    const button = buttons[options.findIndex(([key]) => key === id)];
    const left = button.offsetLeft;
    return { left, right: node.clientWidth - left - button.offsetWidth };
  };
  const clip = ({ left, right }) => `inset(0 ${right}px 0 ${left}px round 10px)`;
  const rest = () => node.clientWidth && (top.style.clipPath = clip(hole(current)));
  new ResizeObserver(rest).observe(node);

  function set(id) {
    if (id === current) return;
    const [from, to] = [hole(current), hole(id)];
    current = id;
    buttons.forEach((button, index) => button.setAttribute("aria-pressed", String(options[index][0] === id)));
    rest();
    const wide = to.left > from.left ? { left: from.left + (to.left - from.left) * 0.35, right: to.right } : { left: to.left, right: from.right + (to.right - from.right) * 0.35 };
    play(top, [{ clipPath: clip(from) }, { clipPath: clip(wide), offset: 0.45 }, { clipPath: clip(to) }], { duration: 320 });
  }
  function pick(id) {
    if (id === current) return;
    set(id);
    onPick(id);
  }
  return { node, set };
}
