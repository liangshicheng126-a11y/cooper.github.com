/* =========================================================
   首页顶部海报：弯曲流动带
   - 一条横贯屏幕的海报带，匀速从右往左流动，首尾相接；中间平整，左右两边朝人弯过来，像一条弧形丝带
   - 手指按住就停，松开继续；可以左右拖，松手后带一点惯性再回到匀速；上下滑动页面不受影响
   - 海报保持原来的 284×144：屏幕中间一段平整不变形，只在靠近左右边缘时弯起来
   - 每帧只写 transform 和 opacity，不触发重新排版
   坐标都是 375 宽的设计稿单位（整页另外按屏幕宽度缩放），所以旋转屏幕、换机型时不用重新量尺寸
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 可以调的数值 ---------- */
  var SECONDS_PER_POSTER = 7;   // 几秒推进一张：越大越慢
  var CARD_W = 284;             // 海报宽、高：和原来的轮播一样，不改（同 style.css 里 .banner）
  var CARD_H = 144;
  var GAP = 12;                 // 海报间距
  var FLAT = 0.67;              // 屏幕中间这一段完全不变形（0 是正中，1 是屏幕边缘）：居中的海报和标题保持横平竖直
  var BEND = 0.11;              // 屏幕边缘处高出多少：过了 FLAT 才平滑地弯起来，到边缘时高 11%
  var SLICES = 16;              // 每张海报竖着分成几片来弯：越多越圆滑，16 片时和真弧线差不到 0.2px
  var FADE_FROM = -1.6;         // 海报中心越过这里开始整张变淡
  var FADE_TO = -1.78;          // 到这里完全看不见（此时整张刚好滑出左边）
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
  var MID = 375 / 2, HALF = CARD_W / 2, PAD = 3;            // PAD：海报外多留的一圈透明边，让斜边平滑没有锯齿
  var AUTO = PITCH / SECONDS_PER_POSTER;                    // 匀速：每秒走的距离
  // 横坐标 x 处放大多少：中间一段是 1（原尺寸），越过 FLAT 后按二次曲线抬高，接头处没有折角
  function arc(x) {
    var e = Math.min(1.3, (Math.abs(x - MID) / MID - FLAT) / (1 - FLAT));   // 1.3：出了屏幕就不再继续变高
    return e > 0 ? 1 + BEND * e * e : 1;
  }

  function scale() { return NN && NN.scale ? NN.scale() : 1; }   // 整页按屏幕宽度放大了多少

  var pos = 0;                  // 已经流过的距离，对一整圈取余
  var vel = 0;                  // 当前速度
  var raf = 0, last = 0;
  var onScreen = true;

  /* ---------- 把每张海报分成几片 ----------
     整张海报只能变成直边的梯形，弯不出弧；分成几片，每片各自变形，连起来就是一条真正的弧，图片也不用裁。
     每片里是同一张完整海报的复制，只露出自己那一段，右边多露一点垫在下一片底下 */
  var slices = items.map(function (item) {
    var card = item.querySelector('.banner'), list = [];
    var words = Array.prototype.map.call(card.querySelectorAll('p'), function (p) { return p.textContent.replace(/\s+/g, ' '); });
    item.setAttribute('role', 'img');
    item.setAttribute('aria-label', words.join('，'));       // 读屏只读一遍，不会把每一片都念出来
    for (var j = 0; j < SLICES; j++) {
      var el = document.createElement('div');
      el.className = 'ribbon-slice';
      el.setAttribute('aria-hidden', 'true');
      el.appendChild(card.cloneNode(true));
      list.push({ el: el, at: 0, half: 0 });
    }
    item.removeChild(card);
    list.forEach(function (s) { item.appendChild(s.el); });
    return list;
  });

  /* 每一片的左右边都落在屏幕的整数像素上：落在半个像素上时，相邻两片里的图和字会错开一丝，看起来像一条很细的竖线。
     屏幕宽度变了（旋转、换窗口大小）就重新对一次 */
  var grid = 0;
  function cut() {
    var g = scale() * (window.devicePixelRatio || 1);       // 1 个设计稿单位是多少个屏幕像素
    if (Math.abs(g - grid) < 0.0001) return;
    grid = g;
    function snap(v) { return Math.round(v * g) / g; }
    var pad = Math.ceil(PAD * g) / g;
    slices.forEach(function (list) {
      list.forEach(function (s, j) {
        var u0 = j ? snap(j * CARD_W / SLICES) : 0, u1 = j < SLICES - 1 ? snap((j + 1) * CARD_W / SLICES) : CARD_W;
        var from = j ? u0 : -pad, to = u1 + pad, st = s.el.style;
        s.half = (u1 - u0) / 2;
        s.at = u0 + s.half - HALF;
        st.left = (from - u0 - s.half) + 'px';
        st.width = (to - from) + 'px';
        st.transformOrigin = (u0 + s.half - from) + 'px 50%';
        s.el.firstChild.style.left = -from + 'px';
      });
    });
  }
  root.classList.add('is-ready');

  /* ---------- 画一帧 ----------
     每片左右两条边各自取弧线在那里的高度，用 matrix3d 变成一小块梯形，相邻两片、相邻两张的上下边都接得上 */
  function render() {
    for (var i = 0; i < N; i++) {
      var d = (i * PITCH - pos) % LOOP;                     // 离屏幕中心多远；绕圈，首尾无缝
      if (d < -LOOP / 2) d += LOOP; else if (d >= LOOP / 2) d -= LOOP;
      var item = items[i], show = Math.abs(d) < MID + HALF + PAD;
      if (item._show !== show) { item._show = show; item.style.visibility = show ? 'visible' : 'hidden'; }
      if (!show) continue;
      for (var j = 0; j < SLICES; j++) {
        var s = slices[i][j], h = s.half, xl = MID + d + s.at - h, xr = xl + 2 * h;
        var hl = arc(xl), hr = arc(xr);
        var k = (hr - hl) / (hr + hl);                      // 左右两边高度差得越多越斜
        var a = (xr * (1 - k) - xl * (1 + k)) / 2 / h;
        var b = (xr * (1 - k) + xl * (1 + k)) / 2;
        s.el.style.transform = 'matrix3d(' + a.toFixed(5) + ',0,0,' + (-k / h).toFixed(8) + ',0,' + (2 * hl * hr / (hl + hr)).toFixed(5) + ',0,0,0,0,1,0,' + b.toFixed(3) + ',0,0,1)';
      }
      var t = d / MID;
      var o = t > FADE_FROM ? 1 : Math.max(0, (t - FADE_TO) / (FADE_FROM - FADE_TO));
      if (item._o !== o) { item._o = o; item.style.opacity = o === 1 ? '' : o.toFixed(3); }
    }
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
  window.addEventListener('resize', function () { cut(); render(); });

  cut();
  render();
  sync();

  if (NN) NN.posterRibbon = {
    at: function (v) { if (v !== undefined) { pos = v; render(); } return pos; },
    running: function () { return !!raf; }
  };
})();
