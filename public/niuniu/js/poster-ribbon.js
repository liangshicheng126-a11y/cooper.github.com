/* =========================================================
   首页顶部海报：弯曲流动带
   - 一条横贯屏幕的海报带，匀速从右往左流动，首尾相接；中间最平，越靠两边越高，像一条弧形丝带朝人弯过来
   - 手指按住就停，松开继续；可以左右拖，松手后带一点惯性再回到匀速；上下滑动页面不受影响
   - 每帧只写 transform 和 opacity，不触发重新排版
   坐标都是 375 宽的设计稿单位（整页另外按屏幕宽度缩放），所以旋转屏幕、换机型时不用重新量尺寸
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 可以调的数值 ---------- */
  var SECONDS_PER_POSTER = 5;   // 几秒推进一张：越大越慢
  var CARD_W = 184;             // 海报宽（和 style.css 里 .ribbon-item 一致）
  var CARD_H = 144;             // 海报高
  var GAP = 12;                 // 海报间距
  var RADIUS = 16;              // 海报圆角（和 style.css 里 .banner 一致）
  var BOX_H = 180;              // 整个海报区的高（和 style.css 里 .poster-ribbon 一致）
  var BEND = 0.22;              // 弯曲幅度：高度 = 1 + BEND × t²，t 是离屏幕中心的距离（-1 左边缘，1 右边缘）
  var FADE_FROM = -1.12;        // 海报中心越过这里开始整张变淡
  var FADE_TO = -1.5;           // 到这里完全看不见
  var RELEASE_TAU = 0.4;        // 松手后，从手速回到匀速用的时间（秒）
  var FLING_MAX = 1400;         // 惯性最快多少（每秒走的距离）
  var HOLD_MS = 350;            // 按住超过这么久算「按住暂停」，松开时不当成点击

  var root = document.getElementById('posterRibbon');
  if (!root) return;
  var NN = window.NN;
  var items = Array.prototype.slice.call(root.querySelectorAll('.ribbon-item'));
  var page = root.closest('.page');
  var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  var N = items.length, PITCH = CARD_W + GAP, LOOP = N * PITCH;
  var MID = 375 / 2, HALF = CARD_W / 2;
  var AUTO = PITCH / SECONDS_PER_POSTER;                    // 匀速：每秒走的距离
  // 正中间那张海报的四角刚好落在弧线上时，它就是原尺寸、不变形；弧线在正中的高度由此倒推出来
  var ARC_H = CARD_H / (1 + BEND * (HALF / MID) * (HALF / MID));
  function arc(x) { var t = (x - MID) / MID; return ARC_H * (1 + BEND * t * t); }   // 横坐标 x 处，丝带有多高

  var pos = 0;                  // 已经流过的距离，对一整圈取余
  var vel = 0;                  // 当前速度
  var raf = 0, last = 0;
  var onScreen = true;

  /* ---------- 画一帧 ----------
     海报左右两条边各自取弧线在那里的高度，于是每张都是一块梯形，相邻两张的上下边正好接成一条弧线。
     梯形用 matrix3d 的透视算出来，效果等同「纵向缩放 + 朝外侧转一点角度」，文字和图片一起变形 */
  function render() {
    for (var i = 0; i < N; i++) {
      var d = (i * PITCH - pos) % LOOP;                     // 离屏幕中心多远；绕圈，首尾无缝
      if (d < -LOOP / 2) d += LOOP; else if (d >= LOOP / 2) d -= LOOP;
      var cx = MID + d, xl = cx - HALF, xr = cx + HALF;
      var el = items[i];
      var show = xr > -4 && xl < 379;
      if (el._show !== show) { el._show = show; el.style.visibility = show ? 'visible' : 'hidden'; }
      if (!show) continue;
      var hl = arc(xl), hr = arc(xr);
      var k = (hr - hl) / (hr + hl);                        // 透视强度：左右两边高度差得越多越斜
      var a = (xr * (1 - k) - xl * (1 + k)) / 2 / HALF;
      var b = (xr * (1 - k) + xl * (1 + k)) / 2;
      var s = 2 * hl * hr / (hl + hr) / CARD_H;
      el.style.transform = 'matrix3d(' + a.toFixed(5) + ',0,0,' + (-k / HALF).toFixed(8) + ',0,' + s.toFixed(5) + ',0,0,0,0,1,0,' + b.toFixed(3) + ',0,0,1)';
      var t = d / MID;
      var o = t > FADE_FROM ? 1 : Math.max(0, (t - FADE_TO) / (FADE_FROM - FADE_TO));
      if (el._o !== o) { el._o = o; el.style.opacity = o === 1 ? '1' : o.toFixed(3); }
    }
  }

  /* 弧边：梯形的上下边是直线，比弧线多出中间几像素，用上下两片和背景同色的绿把它修成真正的弧。
     弧边从圆角结束的地方接上（往外让 lift），圆角才不会被切出小尖角；只有薄薄一条，不会盖到上面的搜索栏 */
  function drawEdge() {
    var c = BOX_H / 2, band = 6;
    var lift = ARC_H / 2 * BEND * RADIUS * (CARD_W - RADIUS) / (MID * MID);
    var e = arc(0) / 2 + lift, m = 2 * (ARC_H / 2 + lift) - e;   // 抛物线正好是一段二次曲线：两端 e、控制点 m
    function strip(sign) {
      var y0 = c - sign * e, y1 = c - sign * m, o = -sign * band;
      return 'M0 ' + y0 + 'Q' + MID + ' ' + y1 + ' 375 ' + y0 + 'V' + (y0 + o) + 'Q' + MID + ' ' + (y1 + o) + ' 0 ' + (y0 + o) + 'Z';
    }
    root.querySelector('.ribbon-edge path').setAttribute('d', strip(1) + strip(-1));
  }

  /* ---------- 流动 ---------- */
  function canRun() { return onScreen && !document.hidden && (!page || page.classList.contains('is-visible')) && !reduceMQ.matches && !down; }
  function frame(now) {
    raf = 0;
    if (!canRun()) return;
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;   // 卡一下或刚切回来时不会突然跳一大截
    vel = AUTO + (vel - AUTO) * Math.exp(-dt / RELEASE_TAU);
    pos = (pos + vel * dt) % LOOP;
    render();
    raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (raf || !canRun()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function rest() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function sync() { if (canRun()) wake(); else rest(); }

  /* ---------- 手指 ---------- */
  var down = false, decided = false, pid = null;
  var startX = 0, startY = 0, startPos = 0, downAt = 0, trail = [];
  function scale() { return NN && NN.scale ? NN.scale() : 1; }

  root.addEventListener('pointerdown', function (e) {
    if (down || (e.pointerType === 'mouse' && e.button !== 0)) return;
    down = true; decided = false; pid = e.pointerId;
    startX = e.clientX; startY = e.clientY; startPos = pos; downAt = performance.now();
    trail = [{ x: e.clientX, t: downAt }];
    vel = 0;
    rest();
  });
  window.addEventListener('pointermove', function (e) {
    if (!down || e.pointerId !== pid) return;
    var dx = (e.clientX - startX) / scale(), dy = (e.clientY - startY) / scale();
    if (!decided) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) >= Math.abs(dx)) { release(); return; }        // 上下滑：交还给页面，海报继续流
      decided = true;
      startX = e.clientX; dx = 0;                                     // 从认定横拖的这一刻起跟手，不会先跳 6px
      try { root.setPointerCapture(pid); } catch (err) { /* 忽略 */ }
      root.classList.add('is-dragging');
    }
    var now = performance.now();
    trail.push({ x: e.clientX, t: now });
    while (trail.length > 2 && now - trail[0].t > 90) trail.shift();
    pos = (startPos - dx) % LOOP;
    render();
  });
  function release() {
    down = false; pid = null;
    root.classList.remove('is-dragging');
    if (reduceMQ.matches) settle();
    sync();
  }
  function end(e) {
    if (!down || e.pointerId !== pid) return;
    var now = performance.now();
    if (decided) {
      var a = trail[0], b = trail[trail.length - 1];
      if (now - b.t < 60 && b.t > a.t) vel = Math.max(-FLING_MAX, Math.min(FLING_MAX, -(b.x - a.x) / scale() / (b.t - a.t) * 1000));
      if (NN && NN.suppressNextClick) NN.suppressNextClick();         // 拖完不误触跳转
    } else if (e.type === 'pointerup' && now - downAt > HOLD_MS) {
      if (NN && NN.suppressNextClick) NN.suppressNextClick();         // 按住只是想停下来看，不算点击
    }
    release();
  }
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  /* 系统开了「减少动态效果」：不流动，停在一张居中的海报上；仍然可以自己拖，松手停到最近的一张 */
  function settle() { pos = Math.round(pos / PITCH) * PITCH % LOOP; render(); }

  /* ---------- 什么时候停下来省电：切到后台、换到别的页面、海报滚出屏幕 ---------- */
  document.addEventListener('visibilitychange', sync);
  if (page && window.MutationObserver) new MutationObserver(sync).observe(page, { attributes: true, attributeFilter: ['class'] });
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { onScreen = es[es.length - 1].isIntersecting; sync(); }).observe(root);
  function onReduce() { if (reduceMQ.matches) { rest(); vel = 0; settle(); } sync(); }
  if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', onReduce); else if (reduceMQ.addListener) reduceMQ.addListener(onReduce);
  window.addEventListener('resize', render);

  drawEdge();
  render();
  sync();

  if (NN) NN.posterRibbon = {
    at: function (v) { if (v !== undefined) { pos = v; render(); } return pos; },
    running: function () { return !!raf; }
  };
})();
