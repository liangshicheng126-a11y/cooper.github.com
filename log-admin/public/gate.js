/** 登录页和第一次设置密码的页面。 */
import { newSalt, passwordKey, post } from "./api.js";
import { h } from "./dom.js";
import { enter } from "./motion.js";
import { HOME } from "./sites.js";

export const PROBLEMS = {
  offline: "连不上服务器，请检查网络后重试。",
  server: "服务器出了问题，过一会儿再刷新。",
};
const GATE_ERRORS = {
  password: "密码不对，请再试一次。",
  blocked: "输错太多次了，请 15 分钟后再试。",
  code: "这个设置链接不对，请重新打开发给你的完整链接。",
  done: "密码已经设置过了，刷新页面后直接登录。",
  offline: PROBLEMS.offline,
};

function field(id, label, props) {
  const input = h("input", { id, name: id, type: "password", required: true, ...props });
  return h("div", { class: "field" }, h("label", { for: id }, label), input);
}

function gate(app, { title, note, button, fields, submit }) {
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
    h("p", { class: "brand" }, h("i", {}), h("b", {}, "COOPER.")),
    h("h1", {}, title),
    note && h("p", { class: "muted" }, note),
    // 让浏览器的密码管理器知道这是哪个账号
    h("input", { type: "text", name: "username", autocomplete: "username", value: "cooper", hidden: true, readonly: true }),
    fields,
    message,
    fields && action,
    h("a", { class: "gate-home", href: HOME }, "回到个人网站"),
  );
  app.replaceChildren(h("main", { class: "gate-page" }, form));
  enter(form);
  form.querySelector("input[type=password]")?.focus();
}

export const showProblem = (app, code) => gate(app, { title: "网站日志", note: PROBLEMS[code] ?? PROBLEMS.server });

export function showSetup(app, start) {
  const code = new URLSearchParams(location.hash.slice(1)).get("setup");
  if (!code) return gate(app, { title: "网站日志还没有设置密码", note: "请打开发给你的设置链接，用它来设置密码。" });
  gate(app, {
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

export function showLogin(app, start, salt) {
  gate(app, {
    title: "网站日志",
    button: "进入",
    fields: field("password", "密码", { autocomplete: "current-password" }),
    submit: async (form) => {
      await post("login", { key: await passwordKey(form.password.value, salt) });
      await start();
    },
  });
}
