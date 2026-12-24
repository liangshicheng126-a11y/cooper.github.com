/**
 * 动效：时长和曲线来自「基础动效库」。
 * 系统开了「减弱动态效果」时，位移和展开都去掉，只留很短的淡入。
 */
const still = matchMedia("(prefers-reduced-motion: reduce)");
export const calm = () => still.matches;
export const onCalmChange = (listener) => still.addEventListener("change", listener);

/** 一按就动，快到位时放慢 */
export const OUT = "cubic-bezier(.33, 1, .68, 1)";
/** 大面积的面板：稳稳停住，不弹 */
export const STILL = "cubic-bezier(.32, .72, 0, 1)";

/** 播放一段动画，结束后不留下任何样式。 */
export function play(node, frames, options = {}) {
  if (!node?.animate) return null;
  if (calm()) {
    if (!frames.some((frame) => "opacity" in frame)) return null;
    return node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
  }
  return node.animate(frames, { duration: 300, easing: OUT, fill: "backwards", ...options });
}

/** 列表一行接一行出现：每行晚 40 毫秒，第 6 行以后不再累加。 */
export function enterRows(rows, { delay = 0, lift = 10 } = {}) {
  [...rows].forEach((row, index) => {
    const wait = delay + Math.min(index, 6) * 40;
    play(row, [{ opacity: 0, transform: `translateY(${lift}px)` }, { opacity: 1, transform: "none" }], { duration: 300, delay: wait });
  });
}

/** 换了内容：淡入并上移一点点。 */
export const enter = (node, options) => play(node, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], options);

/** 展开、收起一段内容。收起比展开快。 */
export function unfold(node) {
  const height = node.offsetHeight;
  node.style.overflow = "hidden";
  const done = () => (node.style.overflow = "");
  const move = play(node, [{ height: "0px" }, { height: `${height}px` }], { duration: 320 });
  if (move) move.finished.then(done, done);
  else done();
}
export async function fold(node) {
  node.style.overflow = "hidden";
  const move = play(node, [{ height: `${node.offsetHeight}px`, opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 220, fill: "both" });
  if (move && !calm()) await move.finished.catch(() => {});
}

/** 数字滚动：每一位从旧数字滚到新数字，个位先到。只在数字真的变了时播放。 */
export function rollNumber(node, value, from) {
  const text = String(value);
  node.setAttribute("aria-label", text);
  if (from === value || from === undefined || calm()) {
    node.replaceChildren(text);
    return;
  }
  const old = String(from).padStart(text.length, "0").slice(-text.length);
  const cells = [...text].map((digit, index) => {
    const cell = document.createElement("span");
    cell.className = "digit";
    cell.setAttribute("aria-hidden", "true");
    if (!/\d/.test(digit) || digit === old[index]) {
      cell.textContent = digit;
      return cell;
    }
    const size = document.createElement("span");
    size.className = "digit-size";
    size.textContent = digit;
    const strip = document.createElement("span");
    strip.className = "digit-strip";
    const [start, end] = [Number(old[index]), Number(digit)];
    const run = [start];
    for (let n = start; n !== end; ) run.push((n = (n + (value > from ? 1 : 9)) % 10));
    run.forEach((n) => strip.append(Object.assign(document.createElement("span"), { textContent: n })));
    cell.append(size, strip);
    strip.animate([{ transform: "none" }, { transform: `translateY(${(-100 * (run.length - 1)) / run.length}%)` }], {
      duration: 400,
      delay: (text.length - 1 - index) * 40,
      easing: OUT,
      fill: "both",
    });
    return cell;
  });
  node.replaceChildren(...cells);
  clearTimeout(node.rollTimer);
  node.rollTimer = setTimeout(() => node.replaceChildren(text), 420 + text.length * 40);
}
