/* =========================================================
   会员中心 ·「权益卡」栏：Apple Wallet 式大卡堆叠（2026-12-21）
   由 vip.js 在切到「权益卡」时调用 NN.vipWallet.show()，切走时 NN.vipWallet.hide()。
   「会员卡」栏余额下面那叠卡仍由 vip-fan.js 负责，样子和手感都不变。

   · 卡片：宽 343（屏宽 - 两边各 16），真实银行卡比例 1.586:1（高 216），圆角 12；
     卡面数据、卡面写法直接用 vip-fan.js 里现有的那一份（NN.vipFan.kit），不另造数据。
   · 堆叠：每张卡只露出顶部 58px（logo、卡名、有效期、权益角标都在这一条里），露头高度固定；
     往上滑时，滑过顶部的卡停在顶部、下一张卡从下面滑上来盖住它（被盖住的卡稍微缩小、变暗，
     上沿露出一点边，像一叠插在钱包里的卡）。松手后按速度预判，弹性对齐到最近一张。
   · 露头颜色：顶部那一条垫这张卡自己的主题色（按 c1 加深到白字对比度 ≥ 5:1，再按插画亮度
     决定垫多厚），过期卡垫灰色。
   · 点开：这张卡升到顶部完整显示，其余卡下沉到屏幕底部收成一小叠（露 3 条边），
     卡片下方出现原来的「权益明细」面板（含「完整权益」入口），跟着展开动画一起上来；
     再点这张卡、往下拉、点底部那一小叠、点左上角 ×、按 Esc 都会收回堆叠。
   · 动效：全部用同一个弹簧（时长约 0.3 秒、回弹 0.15，k = (2π/0.3)² ≈ 439，c = 2·0.85·√k ≈ 35.6），
     手势可以随时打断；系统开了「减弱动态效果」时不移动，只做淡入淡出。
   · 性能：只渲染屏幕上看得见的卡（顶部被盖住的最多留 2 张），卡多时也不会一次画出全部卡面；
     卡面 DOM 第一次需要时才创建，离开屏幕就从页面上拿下来，回来时直接复用。
   · 预览开关（只读网址，不改数据）：#vip?tab=benefit 直接打开权益卡栏；
     再加 &cards=0 / &cards=1 / &cards=3 可以只看前 N 张，用来看空状态、单张卡。
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var page = document.getElementById('page-vip');
  if (!NN || !page || !NN.vipFan || !NN.vipFan.kit) return;
  var kit = NN.vipFan.kit;
  var ALL = kit.cards;
  var CARDS = ALL, N = ALL.length;

  /* ---------- 尺寸 ---------- */
  var T = 147;          // 第一张卡的顶边（标签栏下沿 136 + 11），和原来的权益卡列表一样
  var CLIP = 136;       // 叠卡区上沿：标签栏下面
  var PEEK = 58;        // 露头高度
  var SIDE = 16, RATIO = 1.586;
  var PILE_N = 3, PILE_GAP = 8, PILE_FRONT = 24; // 展开时底部那一小叠：露 3 条边，最前面一张露 24px
  var SHEET_GAP = 12;   // 展开卡片和下方操作区的间距
  var SPRING = { k: 439, c: 35.6 };
  var W = 375, H = 812;
  function cardW() { return W - SIDE * 2; }
  function cardH() { return Math.round(cardW() / RATIO); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function clamp01(v) { return clamp(v, 0, 1); }
  var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(reduceMQ && reduceMQ.matches); }

  /* ---------- 状态 ---------- */
  var st = {
    s: 0, sv: 0, sTarget: 0, sAnim: false,   // 叠卡滚动位置（px）、速度、是否正在吸附
    selected: null, last: 0, pull: 0,        // 展开的是第几张、下拉距离
    p: 0, pv: 0,                             // 操作区出现进度（0 收起 → 1 展开）
    ps: 0, psv: 0                            // 屏幕上显示的下拉距离：拖动时跟手，松手后弹回
  };
  var recs = [];        // 每张卡一份：{ el, dim, y, v, sc, so, sov, trans, live, z }
  function rec(i) {
    if (!recs[i]) recs[i] = { el: null, dim: null, y: H + 40, v: 0, so: 0, sov: 0, trans: false, live: false, z: -1, shown: null };
    return recs[i];
  }

  /* ---------- 位置计算 ---------- */
  function maxS() { // 往上最多滑多少：刚好让最后一张卡完整露出（下面留出提示文字），按露头高度取整，方便吸附
    if (N <= 1) return 0;
    var need = T + (N - 1) * PEEK + cardH() + 56 - H;
    return need > 0 ? Math.ceil(need / PEEK) * PEEK : 0;
  }
  function rubber(h, lim) { lim = lim || 140; return lim * (1 - 1 / (Math.abs(h) / lim * 0.55 + 1)) * (h < 0 ? -1 : 1); }
  function rubberRange(raw) { var mx = maxS(); return raw < 0 ? rubber(raw) : raw > mx ? mx + rubber(raw - mx) : raw; }
  // 吸附感：滑到正好对齐一张卡的位置附近时稍微「慢」一点，像有一个个卡槽
  function detent(s) {
    var mx = maxS();
    if (s <= 0 || s >= mx) return s;
    return s - PEEK * 0.06 / Math.PI * Math.sin(2 * Math.PI * s / PEEK);
  }
  function collapsedPose(i) {
    var s = detent(st.s), over = s < 0 ? -s : 0;
    var y = T + i * PEEK - s + over * 0.16 * i;   // 顶部往下拉过头时，露头弹性拉开一点
    if (y >= T) return { y: y, sc: 1, dim: 0, z: i + 1, hide: y > H + 2 };
    var d = (T - y) / PEEK, dd = Math.min(d, 2);  // 滑过顶部：停在顶部，越往下压越小、越暗
    return { y: T - 4 * dd, sc: 1 - 0.035 * dd, dim: 0.12 * dd, z: i + 1, hide: d > 2.6 };
  }
  function pileList() { // 底部那一小叠：先放展开卡下面的卡，不够再从上面补
    var out = [], s = st.selected;
    for (var k = 1; k < N && out.length < PILE_N; k++) out.push((s + k) % N);
    return out;
  }
  var pileCache = null;
  function openPose(i) {
    var s = st.selected;
    if (i === s) return { y: T + Math.max(0, st.ps) * 0.6 + Math.min(0, st.ps) * 0.15, sc: 1, dim: 0, z: 900 };
    var list = pileCache || pileList(), j = list.indexOf(i), cnt = list.length;
    if (j >= 0) {
      var back = cnt - 1 - j;
      return { y: H - PILE_FRONT - back * PILE_GAP + Math.max(0, st.ps) * 0.15, sc: 1 - back * 0.03, dim: 0, z: 300 + j };
    }
    return { y: H + 40, sc: 0.94, dim: 0, z: 100, hide: true };
  }
  function pose(i) { return st.selected === null ? collapsedPose(i) : openPose(i); }
  function sheetTop() { return T + cardH() + SHEET_GAP; }

  /* ---------- DOM ---------- */
  function $(id) { return document.getElementById(id); }
  var stage = document.createElement('div');
  stage.className = 'vw-stage'; stage.id = 'vwStage'; stage.hidden = true;
  stage.setAttribute('role', 'tabpanel'); stage.setAttribute('aria-label', '权益卡');
  stage.innerHTML =
    '<div class="vf-sheet vw-sheet" id="vwSheet" aria-hidden="true"><div class="vf-sheet-head"><div class="vf-sheet-handle"></div>' +
      '<h2 id="vwSheetTitle">权益明细</h2><p id="vwSheetSub"></p>' +
      '<button type="button" class="vf-sheet-more" id="vwMore" hidden>完整权益<img src="assets/icons/chev-12-dark.svg" alt=""></button></div>' +
      '<div class="vf-sheet-body vw-sheet-body" id="vwSheetBody"></div></div>' +
    '<div class="vw-stack" id="vwStack"></div>' +
    '<p class="vw-hint" id="vwHint" aria-hidden="true"></p>' +
    '<div class="vw-empty" id="vwEmpty" hidden><div class="my-empty"><img src="assets/notes/draft.svg" alt="">' +
      '<p>还没有权益卡<br>开通后可在这里查看和使用</p>' +
      '<button type="button" class="my-outline" data-vw-go="vipbenefit">去开通权益卡</button></div></div>';
  var closeBar = document.createElement('div');
  closeBar.className = 'vf-closebar vw-closebar'; closeBar.id = 'vwCloseBar'; closeBar.hidden = true; closeBar.setAttribute('aria-hidden', 'true');
  closeBar.innerHTML = '<button type="button" class="vf-close" id="vwClose" aria-label="收起，回到全部权益卡"><svg viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12"/></svg></button><p class="vf-close-title" id="vwCloseTitle"></p>';
  page.appendChild(stage); page.appendChild(closeBar);
  var stackEl = $('vwStack'), sheetEl = $('vwSheet'), sheetBody = $('vwSheetBody'), hintEl = $('vwHint');
  var emptyEl = $('vwEmpty'), moreBtn = $('vwMore'), closeTitle = $('vwCloseTitle');
  var tabsEl = page.querySelector('.vip-tabs'), scrollEl = $('vipScroll');

  /* ---------- 露头垫色：这张卡自己的主题色 ---------- */
  function hexRGB(hex) { var n = parseInt(String(hex).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function lum(c) {
    function f(x) { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  }
  function contrastOn(bg, textA) { // 白字（不透明度 textA）压在 bg 上的对比度
    var t = bg.map(function (x) { return x * (1 - textA) + 255 * textA; });
    return (lum(t) + 0.05) / (lum(bg) + 0.05);
  }
  var tintCache = {};
  function themeTint(c) { // 主题色 c1 往深里调，直到 92% 白字的对比度 ≥ 5:1（留余量）
    if (c.expired) return [52, 55, 60];
    var key = c.c1 || '#5C7010';
    if (tintCache[key]) return tintCache[key];
    var base = hexRGB(key), t = base;
    for (var f = 1; f > 0.2; f -= 0.02) {
      t = base.map(function (x) { return Math.round(x * f); });
      if (contrastOn(t, 0.92) >= 5) break;
    }
    return (tintCache[key] = t);
  }
  function mix(px, t, a) { return [px[0] * (1 - a) + t[0] * a, px[1] * (1 - a) + t[1] * a, px[2] * (1 - a) + t[2] * a]; }
  function alphaFor(px, t, from, to) { // 垫色最少要多厚，插画最亮处的白字也能到 4.5:1
    for (var a = from; a < to; a += 0.02) if (contrastOn(mix(px, t, a), 0.92) >= 4.8) return a;
    return to;
  }
  function setShade(face, name, rgb, a) {
    var s = rgb.map(Math.round).join(',');
    face.style.setProperty('--' + name, 'rgba(' + s + ',' + a.toFixed(2) + ')');
    face.style.setProperty('--' + name + '-0', 'rgba(' + s + ',0)');
  }
  var shadeCache = {};
  function applyShade(i, face) {
    var c = CARDS[i], t = themeTint(c);
    setShade(face, 'shade', t, 0.92); // 先给一个够深的默认值，量完插画亮度再微调
    if (!c.img) return;
    var key = c.img + (c.expired ? '#x' : '');
    if (shadeCache[key]) { var v = shadeCache[key]; setShade(face, 'shade', t, v.a); setShade(face, 'shade-b', v.bt, v.ba); return; }
    var img = new Image();
    img.onload = function () {
      try {
        var w = 172, h = 108, cv = document.createElement('canvas'); cv.width = w; cv.height = h; // 卡片一半大小（343×216）
        var ctx = cv.getContext('2d'), s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        var d = ctx.getImageData(0, 0, w, h).data;
        var sample = function (y0, y1, boxes) { // 区域里最亮 10% 像素的平均色 + 整片平均色
          var list = [], sr = 0, sg = 0, sb = 0;
          for (var y = y0; y < y1; y++) boxes.forEach(function (bx) {
            for (var x = bx[0]; x < bx[1]; x++) {
              var k = (y * w + x) * 4, r = d[k], g = d[k + 1], b = d[k + 2];
              if (c.expired) { r = g = b = (0.299 * r + 0.587 * g + 0.114 * b) * 0.92; }
              list.push([lum([r, g, b]), r, g, b]); sr += r; sg += g; sb += b;
            }
          });
          list.sort(function (p, q) { return q[0] - p[0]; });
          var top = list.slice(0, Math.max(1, Math.round(list.length / 10))), hr = 0, hg = 0, hb = 0;
          top.forEach(function (p) { hr += p[1]; hg += p[2]; hb += p[3]; });
          return { hi: [hr / top.length, hg / top.length, hb / top.length], avg: [sr / list.length, sg / list.length, sb / list.length] };
        };
        var topS = sample(4, 25, [[8, 96], [146, 166]]);     // 卡上 8~50px：logo、卡名、有效期、角标
        var botS = sample(94, 103, [[8, 112], [126, 166]]);  // 卡底一行：卡号、规则/明细
        var bt = c.expired ? [0, 0, 0] : botS.avg.map(function (x) { return x * 0.28; });
        var v = { a: alphaFor(topS.hi, t, 0.84, 0.98), bt: bt, ba: alphaFor(botS.hi, bt, 0.2, 0.8) };
        shadeCache[key] = v;
        setShade(face, 'shade', t, v.a); setShade(face, 'shade-b', v.bt, v.ba);
      } catch (e) { /* 读不到像素（比如双击打开本地文件）时用默认的深色垫底 */ }
    };
    img.src = c.img;
  }

  /* ---------- 卡片：需要时才创建，离开屏幕就拿下来 ---------- */
  function build(i) { // 只创建卡面（还不放进页面）；图片会提前开始下载
    var r = rec(i);
    if (!r.el) {
      var c = CARDS[i], b = document.createElement('button');
      b.type = 'button';
      b.className = 'vw-card' + (c.expired ? ' is-expired' : '');
      b.setAttribute('data-vw-card', i);
      b.setAttribute('aria-expanded', 'false');
      b.setAttribute('aria-label', c.name + '，' + kit.untilText(c) + '，第 ' + (i + 1) + ' 张，共 ' + N + ' 张');
      b.innerHTML = kit.faceHTML(c) + '<span class="vw-dim"></span>';
      b.style.width = cardW() + 'px'; b.style.height = cardH() + 'px';
      var im = b.querySelector('.vf-face-img'); if (im) im.decoding = 'async';
      r.el = b; r.dim = b.lastChild;
      applyShade(i, b.firstChild);
    }
    return r;
  }
  function mount(i, y) {
    var r = build(i);
    if (r.live) return r;
    r.y = y; r.v = 0; r.so = 0; r.sov = 0; r.z = -1; r.shown = null; r.dimV = null;
    r.live = true;
    stackEl.appendChild(r.el);
    syncCardA11y(i);
    return r;
  }
  function unmount(i) {
    var r = recs[i];
    if (!r || !r.live) return;
    if (r.el.contains(document.activeElement)) return; // 键盘焦点还在上面时先不拿下
    r.live = false; r.trans = false;
    stackEl.removeChild(r.el);
  }
  function resetCards() {
    recs.forEach(function (r) { if (r && r.live) stackEl.removeChild(r.el); });
    recs = [];
  }
  // 这一帧哪些卡要在页面上：看得见的 + 还在动画里的（必须现在放上去）；
  // 屏幕上下各多留约 2 张作缓冲：空闲时提前放上去、滑走后晚一点再拿下，来回滑时不反复创建
  function inBuffer(i) {
    if (st.selected !== null || animating) return false;
    var yn = T + i * PEEK - st.s;
    return yn > T - 4.5 * PEEK && yn < H + 2.5 * PEEK;
  }
  function updateMounts() {
    for (var i = 0; i < N; i++) {
      var ps = pose(i), r = recs[i];
      var need = !ps.hide || (r && r.live && r.trans && r.y < H + 2);
      if (need && !(r && r.live)) {
        var startY = ps.y;
        if (animating) startY = Math.max(ps.y, H + 40); // 展开 / 收回途中新出现的卡从屏幕底部上来
        r = mount(i, startY);
        r.trans = animating && !reduced();
        if (!r.trans) r.y = ps.y;
      } else if (!need && r && r.live && !inBuffer(i)) unmount(i);
    }
    prewarm();
  }
  // 空闲时把缓冲区里的卡先放上去（每次最多 2 张）
  var warmTimer = 0;
  function prewarm() {
    if (warmTimer || st.selected !== null) return;
    var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 80); };
    warmTimer = idle(function () {
      warmTimer = 0;
      if (!shown || st.selected !== null) return;
      var done = 0;
      for (var i = 0; i < N && done < 2; i++) {
        var r = recs[i];
        if ((r && r.live) || !inBuffer(i)) continue;
        mount(i, pose(i).y); done++;
      }
      if (done) { render(); prewarm(); }
    });
  }
  var animating = false; // 展开 / 收回的过渡期间

  /* ---------- 物理：同一个弹簧，240Hz 子步积分 ---------- */
  function springStep(x, v, target, k, c, dt) {
    var a = -k * (x - target) - c * v;
    v += a * dt;
    return [x + v * dt, v];
  }
  var lastT = null;
  function step(now) {
    if (lastT === null) { lastT = now; return; }
    var rawDt = Math.max(0, Math.min(0.064, now - lastT));
    lastT = now;
    var red = reduced();
    var sub = Math.max(1, Math.ceil(rawDt / (1 / 240))), dt = rawDt / sub;

    // 叠卡吸附
    if (st.sAnim && !dragging) {
      if (red) { st.s = st.sTarget; st.sv = 0; }
      else for (var q = 0; q < sub; q++) { var o = springStep(st.s, st.sv, st.sTarget, SPRING.k, SPRING.c, dt); st.s = o[0]; st.sv = o[1]; }
      if (Math.abs(st.s - st.sTarget) < 0.05 && Math.abs(st.sv) < 2) { st.s = st.sTarget; st.sv = 0; st.sAnim = false; }
    }
    // 操作区
    var pt = st.selected !== null ? 1 : 0;
    if (red) { st.p = pt; st.pv = 0; }
    else for (var q2 = 0; q2 < sub; q2++) { var o2 = springStep(st.p, st.pv, pt, SPRING.k, SPRING.c, dt); st.p = o2[0]; st.pv = o2[1]; }
    if (Math.abs(st.p - pt) < 0.0005 && Math.abs(st.pv) < 0.002) { st.p = pt; st.pv = 0; }
    // 下拉距离：拖动时跟手，松手后用同一个弹簧回到 0
    if (dragging || red) { st.ps = dragging ? st.pull : 0; st.psv = 0; }
    else if (st.ps || st.psv) {
      for (var q3 = 0; q3 < sub; q3++) { var o5 = springStep(st.ps, st.psv, 0, SPRING.k, SPRING.c, dt); st.ps = o5[0]; st.psv = o5[1]; }
      if (Math.abs(st.ps) < 0.05 && Math.abs(st.psv) < 2) { st.ps = 0; st.psv = 0; }
    }

    // 卡片
    updateMounts();
    var stillMoving = false;
    for (var i = 0; i < N; i++) {
      var r = recs[i];
      if (!r || !r.live) continue;
      var ps = pose(i);
      if (r.trans && !red) {
        // 下沉 / 回位时略微错开：离展开卡越远越「懒」一点
        var lag = st.selected === null ? 0 : Math.min(Math.abs(i - st.selected), 4);
        var k = SPRING.k - lag * 30;
        for (var s2 = 0; s2 < sub; s2++) { var o3 = springStep(r.y, r.v, ps.y, k, SPRING.c, dt); r.y = o3[0]; r.v = o3[1]; }
        if (Math.abs(r.y - ps.y) < 0.3 && Math.abs(r.v) < 3) { r.y = ps.y; r.v = 0; r.trans = false; }
        else stillMoving = true;
      } else { r.y = ps.y; r.v = 0; r.trans = false; }
      // 点卡时的一下「按压」回弹
      if (red) { r.so = 0; r.sov = 0; }
      else if (r.so || r.sov) {
        for (var s3 = 0; s3 < sub; s3++) { var o4 = springStep(r.so, r.sov, 0, 320, 20, dt); r.so = o4[0]; r.sov = o4[1]; }
        if (Math.abs(r.so) < 0.0005 && Math.abs(r.sov) < 0.002) { r.so = 0; r.sov = 0; }
      }
    }
    if (animating && !stillMoving) { animating = false; updateMounts(); }
  }

  function settled() {
    if (dragging || st.sAnim || animating) return false;
    var pt = st.selected !== null ? 1 : 0;
    if (st.p !== pt || st.ps || st.psv) return false;
    for (var i = 0; i < N; i++) { var r = recs[i]; if (r && r.live && (r.trans || r.so || r.sov)) return false; }
    return true;
  }

  /* ---------- 画到屏幕上 ---------- */
  var lastHead = -1, lastHint = '';
  function render() {
    var ch = cardH();
    for (var i = 0; i < N; i++) {
      var r = recs[i];
      if (!r || !r.live) continue;
      var ps = pose(i);
      var key = r.y.toFixed(2) + '|' + (ps.sc + r.so).toFixed(4);
      if (key !== r.shown) {
        r.shown = key;
        r.el.style.transform = 'translate3d(' + SIDE + 'px,' + r.y.toFixed(2) + 'px,0) scale(' + (ps.sc + r.so).toFixed(4) + ')';
      }
      if (r.z !== ps.z) { r.z = ps.z; r.el.style.zIndex = ps.z; }
      var dim = ps.dim.toFixed(3);
      if (r.dimV !== dim) { r.dimV = dim; r.dim.style.opacity = dim; }
    }
    var p = st.p, pc = clamp01(p);
    // 提示文字跟着最后一张卡
    if (N > 0) {
      var ly = (recs[N - 1] && recs[N - 1].live ? recs[N - 1].y : collapsedPose(N - 1).y) + ch + 14;
      var hk = ly > H - 20 ? 'off' : ly.toFixed(1) + '|' + (1 - pc).toFixed(3);
      if (hk !== lastHint) {
        lastHint = hk;
        if (hk === 'off') hintEl.style.opacity = '0';
        else { hintEl.style.transform = 'translate3d(0,' + ly.toFixed(1) + 'px,0)'; hintEl.style.opacity = (1 - pc).toFixed(3); }
      }
    }
    // 下面这些只在展开 / 收回的过程中会变，滑动叠卡时不重复写样式
    var drop = Math.max(0, st.ps) * 0.6; // 往下拖时操作区和卡片一起往下走，间距不变
    var headKey = pc.toFixed(4) + '|' + p.toFixed(4) + '|' + drop.toFixed(2) + '|' + H + (reduced() ? 'r' : '') + (st.selected !== null ? 'o' : '');
    if (headKey === lastHead) return;
    lastHead = headKey;
    // 操作区：在展开卡片下方，跟着展开一起上来
    var top = sheetTop();
    sheetEl.style.height = (H - top + 40) + 'px';
    if (reduced()) {
      sheetEl.style.transform = 'translate3d(0,' + top + 'px,0)';
      sheetEl.style.opacity = st.selected !== null ? '1' : '0';
    } else {
      sheetEl.style.opacity = '';
      sheetEl.style.transform = 'translate3d(0,' + (top + drop + (1 - p) * (H - top + 40)).toFixed(2) + 'px,0)';
    }
    rowEls.forEach(function (row, k) {
      var ra = clamp01(pc * 1.9 - k * 0.12);
      row.style.opacity = ra.toFixed(3);
      row.style.transform = 'translate3d(0,' + ((1 - ra) * 18).toFixed(2) + 'px,0)';
    });
    // 顶部：标签栏 ↔ 收起栏交叉淡化（和原来的权益卡一样）
    {
      tabsEl.style.opacity = clamp01(1 - pc * 1.6).toFixed(3);
      tabsEl.style.transform = 'translate3d(0,' + (-10 * pc).toFixed(2) + 'px,0)';
      tabsEl.style.pointerEvents = pc < 0.5 ? 'auto' : 'none';
      closeBar.style.opacity = clamp01(pc * 1.6 - 0.6).toFixed(3);
      closeBar.style.transform = 'scale(' + (0.8 + 0.2 * pc).toFixed(4) + ')';
      closeBar.style.pointerEvents = pc >= 0.5 ? 'auto' : 'none';
    }
  }

  /* ---------- 帧循环：动起来才跑，停稳就歇 ---------- */
  var raf = 0;
  function frame(ts) {
    raf = 0;
    if (!shown || !page.classList.contains('is-visible')) { lastT = null; return; }
    step(ts / 1000);
    render();
    if (settled() && lastT !== null) { lastT = null; return; }
    raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  /* ---------- 展开 / 收回 ---------- */
  var rowEls = [], sheetFor = -1;
  function renderSheet(i) {
    if (sheetFor === i) return;
    sheetFor = i;
    var c = CARDS[i], esc = kit.esc;
    sheetEl.style.setProperty('--tint', kit.TINT);
    sheetEl.style.setProperty('--tint-soft', kit.TINT_SOFT);
    closeTitle.textContent = c.name;
    var rows = c.rows.map(function (r) {
      return '<li class="vf-row" data-vw-row>' +
        '<span class="vf-row-icon"><svg viewBox="0 0 24 24" aria-hidden="true">' + kit.ICON[r[0]] + '</svg></span>' +
        '<span class="vf-row-text"><strong>' + esc(r[1]) + '</strong><small>' + esc(r[2]) + '</small></span>' +
        '<span class="vf-row-val">' + esc(r[3]) + '</span></li>';
    }).join('');
    var notes = '<li class="vf-notes" data-vw-row><h3>领取与使用须知</h3><ol>' +
      c.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ol></li>';
    $('vwSheetSub').textContent = c.slogan + ' · ' + kit.untilText(c);
    sheetBody.innerHTML = '<ul class="vf-rows">' + rows + notes + '</ul>';
    moreBtn.hidden = !c.detail;
    sheetBody.scrollTop = 0;
    rowEls = Array.prototype.slice.call(sheetBody.querySelectorAll('[data-vw-row]'));
  }
  function startTransition() {
    animating = !reduced();
    for (var i = 0; i < N; i++) { var r = recs[i]; if (r && r.live) r.trans = animating; }
  }
  function select(i) {
    if (st.selected !== null || i === null || i < 0 || i >= N) return;
    if (st.sAnim) { st.s = st.sTarget; st.sv = 0; st.sAnim = false; } // 正在吸附时先落到位
    st.selected = i; st.last = i; st.pull = 0;
    pileCache = pileList();
    startTransition();
    var r = rec(i); if (r.live) r.sov -= 1.6;
    renderSheet(i);
    syncA11y();
    kick();
  }
  function deselect() {
    if (st.selected === null) return;
    var was = st.selected, r = recs[was];
    if (r && r.live) r.sov -= 0.9;
    st.selected = null; st.pull = 0;
    startTransition();
    syncA11y();
    kick();
    return was;
  }

  /* ---------- 吸附 ---------- */
  function snap(v) {
    var mx = maxS(), cur = clamp(Math.round(st.s / PEEK), 0, mx / PEEK);
    var proj = st.s + clamp(v, -2600, 2600) * 0.2;       // 按松手速度预判会停在哪
    var idx = clamp(Math.round(proj / PEEK), cur - 4, cur + 4);
    st.sTarget = clamp(idx * PEEK, 0, mx);
    st.sv = clamp(v, -2600, 2600);
    st.sAnim = true;
    kick();
  }
  function jumpTo(i) { // 键盘：不做动画，直接把第 i 张翻到看得见的位置
    var mx = maxS(), y = T + i * PEEK - st.s;
    if (y < T) st.s = clamp(i * PEEK, 0, mx);
    else if (y + PEEK > H - 40) st.s = clamp(Math.ceil((T + i * PEEK + PEEK - (H - 40)) / PEEK) * PEEK, 0, mx);
    st.sTarget = st.s; st.sv = 0; st.sAnim = false;
    updateMounts(); render(); kick();
  }

  /* ---------- 手势 ---------- */
  var dragging = false, captured = false, pid = null, start = null, s0 = 0, stopOnly = false;
  var startOnSel = false, samples = [], moved = { x: 0, y: 0 };
  function local(e) {
    var r = page.getBoundingClientRect(), s = r.width / (page.offsetWidth || 375);
    return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }
  function hit(p) {
    if (p.x < SIDE || p.x > W - SIDE) return null;
    var best = null, bz = -1, ch = cardH();
    for (var i = 0; i < N; i++) {
      var r = recs[i];
      if (!r || !r.live || r.z <= bz) continue;
      if (p.y >= Math.max(r.y, CLIP) && p.y <= r.y + ch) { best = i; bz = r.z; }
    }
    return best;
  }
  stage.addEventListener('pointerdown', function (e) {
    if (!shown || dragging || N === 0) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('.vw-sheet-body, .vf-sheet-more, .vw-empty')) return; // 明细列表自己滚动
    var p = local(e);
    var onHead = st.selected !== null && !!e.target.closest('.vw-sheet .vf-sheet-head'); // 灰色把手和「权益明细」标题那一块
    if (st.selected !== null && p.y > sheetTop() && hit(p) === null && !onHead) return;   // 点在明细列表上
    dragging = true; captured = false; pid = e.pointerId; start = p; moved = { x: 0, y: 0 };
    stopOnly = st.sAnim && Math.abs(st.sv) > 80;
    if (st.sAnim) { st.sAnim = false; st.sv = 0; } // 按住就停下，可以随时接住
    s0 = st.s;
    startOnSel = st.selected !== null && (onHead || hit(p) === st.selected); // 拖展开的卡或把手都能往下拉收回
    samples = [{ t: e.timeStamp, s: st.s, y: p.y }];
    kick();
  });
  stage.addEventListener('pointermove', function (e) {
    if (!dragging || e.pointerId !== pid) return;
    var p = local(e);
    moved = { x: p.x - start.x, y: p.y - start.y };
    if (!captured && Math.hypot(moved.x, moved.y) > 9) {
      captured = true;
      try { stage.setPointerCapture(pid); } catch (err) { /* 忽略 */ }
    }
    if (!captured) return;
    if (st.selected === null) st.s = rubberRange(s0 - moved.y);
    else if (startOnSel) st.pull = rubber(moved.y, 260);
    samples.push({ t: e.timeStamp, s: st.s, y: p.y });
    while (samples.length > 2 && e.timeStamp - samples[0].t > 100) samples.shift();
    kick();
  });
  function velocity(e, key) {
    var a = samples[0], b = samples[samples.length - 1];
    if (!a || !b || b.t - a.t < 10 || e.timeStamp - b.t > 80) return 0;
    return (b[key] - a[key]) / ((b.t - a.t) / 1000);
  }
  function endDrag(e, cancel) {
    if (!dragging || e.pointerId !== pid) return;
    dragging = false;
    var dist = Math.hypot(moved.x, moved.y);
    if (cancel) { st.pull = 0; if (st.selected === null) snap(0); kick(); return; }
    if (dist < 9) { // 轻点
      if (stopOnly) { snap(0); return; }
      var i = hit(start);
      if (st.selected === null) { if (i !== null) select(i); else snap(0); }
      else if (i !== null) deselect(); // 点展开的卡或底部那一小叠 → 收回
      return;
    }
    if (st.selected === null) { snap(velocity(e, 's')); return; }
    var vy = velocity(e, 'y');
    // 手指往下拖超过 90px，或者快速往下一划（超过 24px），就收回堆叠
    if (startOnSel && (moved.y > 90 || (vy > 500 && moved.y > 24))) { deselect(); return; }
    st.pull = 0; // 没拉够：弹回原位
    startTransition();
    kick();
  }
  stage.addEventListener('pointerup', function (e) { endDrag(e, false); });
  stage.addEventListener('pointercancel', function (e) { endDrag(e, true); });

  // 电脑上用滚轮翻卡：停下 0.12 秒后吸附
  var wheelTimer = 0;
  stage.addEventListener('wheel', function (e) {
    if (!shown || st.selected !== null || N === 0) return;
    e.preventDefault();
    st.sAnim = false; st.sv = 0;
    st.s = clamp(st.s + e.deltaY, 0, maxS());
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(function () { snap(0); }, 120);
    kick();
  }, { passive: false });

  // 键盘：回车 / 空格打开或收起；↑ ↓ 换卡；Esc 收起（手指、鼠标的点击已由手势处理）
  stackEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-vw-card]');
    if (!b || e.detail !== 0) return;
    var i = +b.getAttribute('data-vw-card');
    if (st.selected === i) { deselect(); } else if (st.selected === null) select(i);
  });
  stackEl.addEventListener('keydown', function (e) {
    var b = e.target.closest('[data-vw-card]');
    if (!b || st.selected !== null) return;
    var i = +b.getAttribute('data-vw-card'), to = null;
    if (e.key === 'ArrowDown') to = Math.min(N - 1, i + 1);
    else if (e.key === 'ArrowUp') to = Math.max(0, i - 1);
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = N - 1;
    if (to === null || to === i) return;
    e.preventDefault();
    jumpTo(to);
    var r = recs[to]; if (r && r.live) r.el.focus({ preventScroll: true });
  });
  stackEl.addEventListener('focusin', function (e) {
    var b = e.target.closest('[data-vw-card]');
    if (!b || st.selected !== null) return;
    var i = +b.getAttribute('data-vw-card'), y = T + i * PEEK - st.s;
    if (y < T || y + PEEK > H - 40) jumpTo(i);
    stackEl.scrollTop = 0;
  });
  page.addEventListener('keydown', function (e) {
    if (!shown || e.key !== 'Escape' || st.selected === null) return;
    var was = deselect(); var r = recs[was]; if (r && r.live) r.el.focus({ preventScroll: true });
  });
  $('vwClose').addEventListener('click', function () {
    var was = deselect(); var r = recs[was]; if (r && r.live) r.el.focus({ preventScroll: true });
  });
  moreBtn.addEventListener('click', function () { var c = CARDS[st.last]; if (c && c.detail) NN.go(c.detail); });
  emptyEl.addEventListener('click', function (e) { var b = e.target.closest('[data-vw-go]'); if (b) NN.go(b.getAttribute('data-vw-go')); });

  /* ---------- 无障碍 ---------- */
  function syncCardA11y(i) {
    var r = recs[i]; if (!r || !r.el) return;
    var sel = st.selected === i, hidden = st.selected !== null && !sel;
    r.el.setAttribute('aria-expanded', String(sel));
    r.el.classList.toggle('is-open', sel); // 展开的卡只显示原图：渐变垫色和卡面文字淡出
    r.el.tabIndex = hidden ? -1 : 0;
    if (hidden) r.el.setAttribute('aria-hidden', 'true'); else r.el.removeAttribute('aria-hidden');
  }
  function syncA11y() {
    for (var i = 0; i < N; i++) syncCardA11y(i);
    sheetEl.setAttribute('aria-hidden', String(st.selected === null));
    closeBar.setAttribute('aria-hidden', String(st.selected === null));
    if (st.selected !== null) tabsEl.setAttribute('aria-hidden', 'true'); else tabsEl.removeAttribute('aria-hidden');
    page.classList.toggle('vw-open', st.selected !== null);
  }

  /* ---------- 给 vip.js 调用 ---------- */
  var shown = false;
  function readCount() { // 预览开关：#vip?tab=benefit&cards=1
    var m = /[?&]cards=(\d+)/.exec(location.hash);
    return m ? Math.min(ALL.length, +m[1]) : ALL.length;
  }
  function layout() {
    W = page.offsetWidth || 375;
    H = page.offsetHeight || 812;
  }
  function closedNow() {
    st.selected = null; st.pull = 0; st.ps = 0; st.psv = 0; st.s = 0; st.sv = 0; st.sTarget = 0; st.sAnim = false;
    st.p = 0; st.pv = 0; animating = false; dragging = false; pileCache = null;
    lastHead = -1; lastHint = '';
  }
  function show(animate) {
    var n = readCount();
    if (!shown || n !== N) {
      if (n !== N || CARDS !== ALL) { resetCards(); CARDS = ALL.slice(0, n); N = n; sheetFor = -1; }
      closedNow();
    }
    shown = true;
    layout();
    stage.hidden = false; closeBar.hidden = false;
    if (scrollEl) scrollEl.hidden = true;
    emptyEl.hidden = N > 0;
    hintEl.hidden = N === 0;
    hintEl.textContent = maxS() > 0 ? '轻点卡片查看权益明细 · 上下滑动翻卡' : '轻点卡片查看权益明细';
    stage.classList.remove('vip-pane-in');
    if (animate) { void stage.offsetWidth; stage.classList.add('vip-pane-in'); }
    syncA11y();
    updateMounts();
    render();
    kick();
  }
  function hide() {
    if (!shown) return;
    shown = false;
    closedNow();
    resetCards();
    stage.hidden = true; closeBar.hidden = true;
    if (scrollEl) scrollEl.hidden = false;
    tabsEl.style.opacity = ''; tabsEl.style.transform = ''; tabsEl.style.pointerEvents = '';
    tabsEl.removeAttribute('aria-hidden');
    page.classList.remove('vw-open');
  }
  window.addEventListener('resize', function () {
    if (!shown || !page.classList.contains('is-visible')) return;
    layout();
    recs.forEach(function (r) { if (r && r.el) { r.el.style.width = cardW() + 'px'; r.el.style.height = cardH() + 'px'; } });
    updateMounts(); kick();
  });
  if (reduceMQ && reduceMQ.addEventListener) reduceMQ.addEventListener('change', kick);

  NN.vipWallet = {
    show: show, hide: hide,
    select: function (i) { select(i); }, close: function () { deselect(); },
    state: st, mounted: function () { return recs.filter(function (r) { return r && r.live; }).length; }
  };
})();
