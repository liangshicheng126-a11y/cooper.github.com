/** 侧边面板和底部的短提示。 */
import { h, icon } from "./dom.js";
import { OUT, STILL, calm, enterRows, play } from "./motion.js";

const phone = matchMedia("(max-width: 720px)");

/** 电脑上从右边进来，手机上从底部上来；稳稳停住，不弹（动效库「弹出面板」）。 */
export function openPanel({ title, note, body }) {
  const close = h("button", { type: "button", class: "icon-button", "aria-label": "关闭" }, icon("close"));
  const dialog = h(
    "dialog",
    { class: "panel", "aria-label": title },
    h("header", { class: "panel-head" }, h("div", {}, h("h2", {}, title), note && h("p", { class: "muted" }, note)), close),
    h("div", { class: "panel-body" }, body),
  );
  const away = () => (phone.matches ? "translateY(100%)" : "translateX(100%)");
  let leaving = false;
  const leave = async () => {
    if (leaving) return;
    leaving = true;
    dialog.classList.remove("is-open");
    const move = calm() ? null : dialog.animate([{ transform: "none" }, { transform: away() }], { duration: 250, easing: OUT, fill: "both" });
    if (move) await move.finished.catch(() => {});
    dialog.close();
    dialog.remove();
  };
  close.addEventListener("click", leave);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    leave();
  });
  dialog.addEventListener("click", (event) => event.target === dialog && leave());
  document.body.append(dialog);
  dialog.showModal();
  requestAnimationFrame(() => dialog.classList.add("is-open"));
  play(dialog, [{ transform: away() }, { transform: "none" }], { duration: 400, easing: STILL });
  enterRows(dialog.querySelectorAll(".panel-body li"), { delay: 140 });
  return leave;
}

let current;
/** 短提示，可以带一个「撤销」。停留 7 秒，鼠标放上去或键盘停在上面时不消失。 */
export function toast(message, action) {
  current?.remove();
  const node = h("div", { class: "toast", role: "status" }, icon("check"), h("span", {}, message));
  current = node;
  let timer;
  const leave = () => {
    clearTimeout(timer);
    const move = play(node, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(6px)" }], { duration: 200, fill: "both" });
    if (move) move.finished.then(() => node.remove(), () => node.remove());
    else node.remove();
  };
  const wait = () => (timer = setTimeout(leave, 7000));
  if (action) {
    node.append(
      h("button", { type: "button", class: "text-button", onClick: () => (action.run(), leave()) }, action.name),
    );
  }
  node.addEventListener("pointerenter", () => clearTimeout(timer));
  node.addEventListener("pointerleave", wait);
  node.addEventListener("focusin", () => clearTimeout(timer));
  node.addEventListener("focusout", wait);
  document.body.append(node);
  play(node, [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }]);
  wait();
}
