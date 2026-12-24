/**
 * 访客地球：移植自 cobe-globe 组件（拖动、惯性、自转、标签转到背面时模糊淡出），
 * 数据换成访客所在的城市，并加上「展开成平面图」。
 */
import createGlobe from "./cobe.js";
import { h } from "./dom.js";
import { calm, onCalmChange } from "./motion.js";

const { PI, sin, cos, asin, atan2, hypot, max, min, abs, exp, round } = Math;
const TURN = 2 * PI;
const TILT = 0.36;
/** 转一圈约 70 秒。 */
const SPEED = TURN / 70_000;
const MAX_TILT_DRAG = 0.4;
const MAX_PINS = 10;
const MAX_ARCS = 14;
const FLAT_MS = 480;
const FOCUS_MS = 420;
/** 第一次出现：从侧面转到人最多的城市 */
const ARRIVE_MS = 1100;
const ARC_MS = 700;

const LOOK = {
  dark: 1,
  diffuse: 1.15,
  mapSamples: 26_000,
  mapBrightness: 1.5,
  baseColor: [0.4, 0.41, 0.5],
  markerColor: [0.6, 0.64, 1],
  glowColor: [0.15, 0.15, 0.28],
  arcColor: [0.31, 0.34, 0.64],
  arcWidth: 0.24,
  arcHeight: 0.26,
  markerElevation: 0.012,
  opacity: 0.82,
};
const WHITE = [0.957, 0.957, 0.961];
/** 摊平以后点又小又密，要亮一点才看得清大陆；再亮就会盖过访客的光点。 */
const FLAT_BRIGHTNESS = 2;

const easeOut = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const wrap = (angle) => ((((angle + PI) % TURN) + TURN) % TURN) - PI;
const facing = (lng) => 1.5 * PI - (lng * PI) / 180;

/** 两地之间的角度（弧度），太近就不画连线。 */
function apart(a, b) {
  const [f1, f2] = [(a.lat * PI) / 180, (b.lat * PI) / 180];
  const d = sin(f1) * sin(f2) + cos(f1) * cos(f2) * cos(((a.lng - b.lng) * PI) / 180);
  return Math.acos(max(-1, min(1, d)));
}

export function globeView({ onPick }) {
  const canvas = h("canvas", { "aria-hidden": "true" });
  // 标签只是给鼠标和手指的捷径；键盘和读屏软件用「按城市看」里的列表，内容一样而且更全。
  const pins = h("div", { class: "pins", "aria-hidden": "true" });
  const node = h("div", { class: "globe" }, canvas, pins);

  let globe = null;
  let size = { width: 0, height: 0, left: 0, right: 0 };
  let places = [];
  let here = null;
  let arcs = [];
  /** 每个标签：{ place, node, width, shown } */
  let labels = [];

  // 角度：自转、拖动、惯性，和原组件的做法一样。
  let phi = facing(118);
  let theta = 0;
  let drag = null;
  let speed = { phi: 0, theta: 0 };
  let turn = null;
  let held = "";
  let resumeAt = 0;
  let arrived = false;

  let flat = 0;
  let flatGoal = 0;
  let flatFrom = 0;
  let flatAt = -Infinity;
  let arcsAt = -Infinity;

  let frame = 0;
  let last = 0;
  let onScreen = true;
  let dirty = true;

  /* ---------- 画面位置 ---------- */

  /** 地球：居中露出上面大半个；平面图：缩到中间那一栏能放下。 */
  function camera() {
    const { width, height, left, right } = size;
    const middle = left + (width - left - right) / 2;
    const room = width - left - right;
    const radius = min(height * (left ? 0.66 : 0.6), room / 2 - (left ? 8 : -6), 430);
    const globeScale = radius / (0.4 * height);
    const flatScale = (room * (left ? 1 : 0.98)) / (0.8 * min(width, 2 * height));
    const scale = globeScale + (flatScale - globeScale) * flat;
    const y = (radius + (left ? 24 : 12) - height / 2) * (1 - flat) + (left ? 6 : 0) * flat;
    // cobe 摊平时会自己再缩一次，位置要一起算进去
    const r = max(1 - flat, 0.01);
    const aspect = width / height;
    const zoom = (scale * min(aspect / (sin(min(r * PI, PI / 2)) / r), 1 / (sin((r * PI) / 2) / r))) / min(aspect, 1);
    return { scale, zoom, x: middle - width / 2, y };
  }

  /** 和 cobe 内部同一套算法：经纬度 → 画面上的位置，以及是不是在正面。 */
  function project({ lat, lng }, view) {
    const { width, height } = size;
    const f = (lat * PI) / 180;
    const l = (lng * PI) / 180 - PI;
    const lift = 0.8 + LOOK.markerElevation;
    const point = [-cos(f) * cos(l) * lift, sin(f) * lift, cos(f) * sin(l) * lift];
    const [c, s] = [cos(phi), sin(phi)];
    const [px, py, pz] = [c * point[0] + s * point[2], point[1], c * point[2] - s * point[0]];
    const r = max(1 - flat, 0.01);
    const big = 0.8 / r;
    const tilt = (TILT + theta) * r;
    const [ct, st] = [cos(tilt), sin(tilt)];
    const length = hypot(px, py, pz);
    const u = r * asin(py / length);
    const v = r * atan2(px, pz);
    const d = big + length - 0.8;
    const x = cos(u) * sin(v) * d;
    const up = sin(u) * d;
    const deep = cos(u) * cos(v) * d;
    const y = ct * up - st * (deep + 0.8 - big);
    return {
      x: (width + x * view.zoom * height) / 2 + view.x,
      y: (height - y * view.zoom * height) / 2 + view.y,
      // 0 在边缘，1 在正中，负数在背面
      front: r < 0.5 ? 1 : st * up + ct * deep,
    };
  }

  /* ---------- 标签 ---------- */

  function placePins(view) {
    const taken = [];
    for (const label of labels) {
      const spot = project(label.place, view);
      const inside = spot.x > 8 && spot.x < size.width - 8 && spot.y > 30 && spot.y < size.height - 6;
      const half = label.width / 2;
      const x = min(size.width - half - 4, max(half + 4, spot.x));
      const box = [x - half - 3, spot.y - 38, x + half + 3, spot.y - 8];
      const free = !taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
      const chosen = held === label.key;
      const shown = inside && spot.front > 0.12 && (free || chosen);
      if (shown) taken.push(box);
      label.node.style.transform = `translate3d(${round(x * 10) / 10}px, ${round(spot.y * 10) / 10}px, 0) translate(-50%, -100%)`;
      if (shown !== label.shown) {
        label.shown = shown;
        label.node.classList.toggle("is-on", shown);
      }
    }
  }

  function makePins() {
    const make = (place, content, pick) => {
      const tag = h(
        pick ? "button" : "span",
        { class: `pin${pick ? "" : " is-here"}`, type: pick && "button", tabindex: "-1", onClick: pick && (() => onPick(place)) },
        content,
      );
      if (pick) {
        tag.addEventListener("pointerenter", (event) => event.pointerType === "mouse" && hold(place.key, false));
        tag.addEventListener("pointerleave", () => release());
      }
      return { key: place.key, place, node: tag, shown: false, width: 0 };
    };
    labels = places.slice(0, MAX_PINS).map((place) => make(place, [h("b", {}, place.town), h("span", {}, `${place.visitors}`)], true));
    if (here && places.every((place) => apart(place, here) > 0.06)) labels.push(make({ ...here, key: "here" }, "你在这里", false));
    pins.replaceChildren(...labels.map((label) => label.node));
    labels.forEach((label) => (label.width = label.node.offsetWidth));
  }

  /* ---------- 每一帧 ---------- */

  function markers() {
    const most = max(...places.map((place) => place.visitors), 1);
    return [
      ...places.map((place) => ({
        location: [place.lat, place.lng],
        size: (0.02 + 0.026 * Math.sqrt(place.visitors / most)) * (held === place.key ? 1.35 : 1) * (1 + flat * 0.7),
        ...(place.live && { color: WHITE }),
      })),
      ...(here ? [{ location: [here.lat, here.lng], size: 0.014 * (1 + flat * 0.7), color: WHITE }] : []),
    ];
  }

  function drawnArcs(now) {
    return arcs.map(({ place, order }) => {
      const t = calm() ? 1 : max(0, min(1, (now - arcsAt - order * 60) / ARC_MS));
      return { from: [place.lat, place.lng], to: [here.lat, here.lng], progress: easeOut(t) };
    });
  }

  function step(now) {
    frame = 0;
    const dt = last ? min(now - last, 64) : 16;
    last = now;
    const beats = dt / 16.7;

    if (turn) {
      const t = max(0, min(1, (now - turn.at) / turn.ms));
      phi = turn.phi + turn.byPhi * turn.ease(t);
      theta = turn.theta + turn.byTheta * turn.ease(t);
      if (t >= 1) turn = null;
    } else if (!drag) {
      if (abs(speed.phi) > 0.0001 || abs(speed.theta) > 0.0001) {
        phi += speed.phi * beats;
        theta += speed.theta * beats;
        speed.phi *= 0.95 ** beats;
        speed.theta *= 0.95 ** beats;
      } else if (!held && !calm() && flatGoal === 0 && now > resumeAt) {
        phi += SPEED * dt;
      }
      // 上下拖过头会慢慢弹回来
      const goal = max(-MAX_TILT_DRAG, min(MAX_TILT_DRAG, theta));
      theta += (goal - theta) * (1 - exp(-0.1 * beats));
    }
    const opening = min(1, (now - flatAt) / (calm() ? 1 : FLAT_MS));
    flat = flatFrom + (flatGoal - flatFrom) * easeInOut(max(0, opening));

    const view = camera();
    const seen = { phi, theta: TILT + theta };
    globe.update({
      ...seen,
      flatten: flat,
      mapBrightness: LOOK.mapBrightness + (FLAT_BRIGHTNESS - LOOK.mapBrightness) * flat,
      scale: view.scale,
      offset: [(view.x * 2) / view.zoom, (view.y * 2) / view.zoom],
      markers: markers(),
      arcs: here ? drawnArcs(now) : [],
    });
    placePins(view);

    const settled = calm() && !turn && !drag && opening >= 1 && abs(speed.phi) <= 0.0001 && abs(speed.theta) <= 0.0001 && now > arcsAt + 80;
    dirty = !settled;
    if (dirty) run();
  }

  function run() {
    if (!frame && globe && onScreen && document.visibilityState === "visible") frame = requestAnimationFrame(step);
  }
  function wake() {
    if (!frame) last = 0;
    run();
  }

  /* ---------- 开始、尺寸 ---------- */

  function measure() {
    const style = getComputedStyle(node);
    const next = {
      width: node.clientWidth,
      height: node.clientHeight,
      left: parseFloat(style.getPropertyValue("--room-left")) || 0,
      right: parseFloat(style.getPropertyValue("--room-right")) || 0,
    };
    if (!next.width || !next.height) return;
    const resized = next.width !== size.width || next.height !== size.height;
    size = next;
    if (!globe) begin();
    else if (resized) globe.update({ width: size.width, height: size.height });
    labels.forEach((label) => (label.width = label.node.offsetWidth));
    wake();
  }

  function begin() {
    // 没有 3D 能力的浏览器：地球不显示，旁边的城市列表照常能用。
    const probe = document.createElement("canvas");
    if (!(probe.getContext("webgl2") ?? probe.getContext("webgl"))) {
      node.classList.add("is-off");
      return;
    }
    globe = createGlobe(canvas, {
      ...LOOK,
      devicePixelRatio: min(window.devicePixelRatio || 1, size.width > 700 ? 1.5 : 2),
      width: size.width,
      height: size.height,
      phi,
      theta: TILT,
      markers: [],
      arcs: [],
    });
    // 加载过程中显卡被系统收回时，宁可不显示，也不要留一块坏掉的画面。
    canvas.addEventListener("webglcontextlost", () => node.classList.add("is-off"));
    requestAnimationFrame(() => node.classList.add("is-ready"));
  }

  new ResizeObserver(measure).observe(node);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) wake();
  }).observe(node);
  document.addEventListener("visibilitychange", wake);
  onCalmChange(wake);

  /* ---------- 拖动 ---------- */

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button > 0) return;
    drag = { x: event.clientX, y: event.clientY, phi, theta, moved: false, lastX: event.clientX, lastY: event.clientY, at: performance.now() };
    speed = { phi: 0, theta: 0 };
    turn = null;
    if (event.pointerType === "mouse") canvas.setPointerCapture(event.pointerId);
    node.classList.add("is-dragging");
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const now = performance.now();
    const dt = max(now - drag.at, 1);
    phi = drag.phi + (event.clientX - drag.x) / 300;
    if (flatGoal === 0) theta = drag.theta + (event.clientY - drag.y) / 1000;
    speed = {
      phi: max(-0.15, min(0.15, ((event.clientX - drag.lastX) / dt) * 0.06)),
      theta: flatGoal === 0 ? max(-0.15, min(0.15, ((event.clientY - drag.lastY) / dt) * 0.016)) : 0,
    };
    Object.assign(drag, { lastX: event.clientX, lastY: event.clientY, at: now });
    wake();
  });
  const drop = () => {
    if (!drag) return;
    if (performance.now() - drag.at > 80) speed = { phi: 0, theta: 0 };
    drag = null;
    resumeAt = performance.now() + 2500;
    node.classList.remove("is-dragging");
    wake();
  };
  canvas.addEventListener("pointerup", drop);
  canvas.addEventListener("pointercancel", drop);

  /* ---------- 给外面用的 ---------- */

  function turnTo(place, { ms = FOCUS_MS, ease = easeInOut } = {}) {
    const byPhi = wrap(facing(place.lng) - phi);
    // 南半球或很靠北的城市，稍微上下转一点，让它离边缘远些
    const byTheta = max(-0.3, min(0.22, ((place.lat * PI) / 180 - 0.62) * 0.4)) - theta;
    speed = { phi: 0, theta: 0 };
    if (calm()) {
      phi += byPhi;
      theta += byTheta;
      turn = null;
    } else {
      turn = { at: performance.now(), ms, ease, phi, theta, byPhi, byTheta };
    }
  }

  function hold(key, move = true) {
    held = key;
    const place = places.find((item) => item.key === key);
    if (place && move && flatGoal === 0) turnTo(place);
    labels.forEach((label) => label.node.classList.toggle("is-held", label.key === key));
    wake();
  }
  function release() {
    if (!held) return;
    held = "";
    resumeAt = performance.now() + 1200;
    labels.forEach((label) => label.node.classList.remove("is-held"));
    wake();
  }

  /** `fresh`：换了时间范围或第一次显示，要转到人最多的城市并重新画连线。 */
  function show(next, home, fresh) {
    places = next;
    here = home;
    arcs = here
      ? places.filter((place) => apart(place, here) > 0.05).slice(0, MAX_ARCS).map((place, order) => ({ place, order }))
      : [];
    if (fresh) {
      const target = places[0] ?? here;
      if (target && flatGoal === 0) {
        if (!arrived) phi = facing(target.lng) - 1.1;
        turnTo(target, arrived ? undefined : { ms: ARRIVE_MS, ease: easeOut });
        arrived = true;
      }
      arcsAt = performance.now() + 300;
    }
    makePins();
    wake();
  }

  function setFlat(on) {
    flatFrom = flat;
    flatGoal = on ? 1 : 0;
    flatAt = performance.now();
    speed = { phi: 0, theta: 0 };
    // 平面图以太平洋为中心，中国、韩国在中间偏左，欧洲和美洲在两边。
    if (on) {
      theta = 0;
      turn = { at: performance.now(), ms: FLAT_MS, ease: easeInOut, phi, theta: 0, byPhi: wrap(facing(150) - phi), byTheta: 0 };
    }
    wake();
  }

  return { node, show, hold, release, setFlat, measure };
}
