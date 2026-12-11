/* =========================================================
   会员中心 ·「权益卡」栏：卡包彩虹叠卡弹性展开（Wallet Stacked Cards Fan）
   由 vip.js 在切到「权益卡」时调用 NN.vipFan.show()，切走时 NN.vipFan.hide()
   动效移植自参考实现 wallet-stacked-cards-fan.swift（SwiftUI）：
   · 弹簧（刚度 k、阻尼 c）、逐张错开的刚度、240Hz 子步积分、
     下拉阻尼曲线、选中时的缩放冲量、面板与列表的错峰出现 —— 数值全部原样保留；
   · 去掉了参考里「无人操作时自动演示」的部分（自动下拉/点卡、假手指圆点、
     停手 3.2 秒自动收起、4.1 秒后重播），只响应真实操作。
   · 唯一按 niuniu 版面调整的是尺寸：卡片高度按权益卡图片比例（345:138），
     叠卡起点对齐 Figma（第一张卡 y=147）。
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var page = document.getElementById('page-vip');
  if (!NN || !page) return;

  /* ---------- 数据 ---------- */
  var ICON = {
    coach: '<circle cx="12" cy="7" r="3.2"/><path d="M5 21v-1a7 7 0 0 1 14 0v1"/>',
    gear: '<path d="M8 3l4 2 4-2 4 4-3 3v11H7V10L4 7z"/>',
    house: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M12 8v13M5 13v8h14v-8M12 8C10 4 7 4 7 6s3 2 5 2zm0 0c2-4 5-4 5-2s-3 2-5 2z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    meal: '<path d="M5 3v8a3 3 0 0 0 6 0V3M8 3v18M17 3c-2 2-2 6 0 8v10"/>',
    court: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M12 6v12M3 12h4M17 12h4"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M8 21h8M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/>',
    drink: '<path d="M7 3h10l-1.5 18h-7zM7.5 8h9"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
  };
  var NOTES_GENERIC = [
    '权益卡仅限本人使用，不可转赠、不可兑换现金。',
    '场地、课程等需提前在「牛牛运动」小程序预约，高峰时段名额有限，先约先得。',
    '权益仅限有效期内使用，逾期自动失效；最终解释权归牛牛运动所有。'
  ];
  var CARDS = [
    { name: '牛牛雪怪权益卡', detail: 'vipbenefit', img: 'assets/vip/benefit-snow.jpg', until: '2026-12-01',
      tint: '#2F6FD6', glow: '#7EC8FF', slogan: '雪季畅玩 · 一卡尽享',
      rows: [
        ['coach', '专业教练', '10 年以上教龄教练指导', '9.1折'],
        ['gear', '雪具租赁', '雪板、雪服、头盔等 12 件套', '6.1折'],
        ['house', '住滑套餐', '住宿 + 滑雪一站式', '9.5折'],
        ['gift', '文创周边', '限定滑雪主题周边', '赠'],
        ['shield', '安全保障', '含滑雪相关保险', '已含'],
        ['meal', '酒店早餐', '热食、饮品、点心齐全', '已含']
      ],
      notes: [
        '权益卡仅限本人使用，不可转赠、不可兑换现金；可用雪场及权益细则以小程序页面公示为准。',
        '雪票、住宿等需提前在「牛牛运动」小程序预约，高峰时段名额有限，先约先得。',
        '雪具租赁、餐饮折扣等权益仅限雪季有效期内使用，逾期自动失效。',
        '如遇极端天气、雪场临时关闭等不可抗力，可按平台规则申请延期或赔付。',
        '本次活动为限时活动，结束时间以实际告知为准；权益最终解释权归牛牛运动所有。'
      ] },
    { name: '篮球权益卡', img: 'assets/vip/benefit-basketball.jpg', until: '2027-11-16',
      tint: '#B84E1C', glow: '#FFB061', slogan: '约球不愁 · 场场有份',
      rows: [
        ['court', '场地预订', '合作篮球馆全时段', '9折'],
        ['coach', '专业陪练', '教练一对一陪练', '8.5折'],
        ['ball', '装备租借', '篮球、护具免费借用', '免费'],
        ['trophy', '赛事报名', '牛牛赛事优先报名', '优先'],
        ['shield', '运动保险', '单次活动意外险', '已含'],
        ['drink', '饮品补给', '运动饮料每次 1 瓶', '赠']
      ],
      notes: NOTES_GENERIC },
    { name: '羽毛球权益卡', img: 'assets/vip/benefit-badminton.jpg', until: '2027-11-16',
      tint: '#237556', glow: '#7FE0B0', slogan: '挥拍自由 · 越打越省',
      rows: [
        ['court', '场地预订', '合作羽毛球馆全时段', '9折'],
        ['coach', '教练课程', '基础到进阶团课', '8.8折'],
        ['ball', '比赛用球', '每月赠送 1 筒用球', '赠'],
        ['clock', '黄金时段', '晚间高峰时段优先约', '优先'],
        ['shield', '运动保险', '单次活动意外险', '已含'],
        ['drink', '饮品补给', '运动饮料每次 1 瓶', '赠']
      ],
      notes: NOTES_GENERIC }
  ];
  var N = CARDS.length;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function clamp01(v) { return clamp(v, 0, 1); }

  /* ---------- 物理模型（与参考 Spring1D 完全一致：半隐式欧拉） ---------- */
  function Spring(x) { this.x = x || 0; this.v = 0; }
  Spring.prototype.step = function (target, k, c, dt) {
    var a = -k * (this.x - target) - c * this.v;
    this.v += a * dt;
    this.x += this.v * dt;
  };

  var m = {
    ys: [], scales: [], sheet: new Spring(0),
    W: 375, H: 812, top: 91,
    selected: null, lastSelected: 0, pull: 0,
    inited: false
  };
  for (var i = 0; i < N; i++) { m.ys.push(new Spring(0)); m.scales.push(new Spring(1)); }

  function cardW() { return m.W - 32; }
  function cardH() { return Math.round(cardW() * 138 / 345); } // 参考为 cardW*0.62（信用卡比例），这里按权益卡图片比例
  var PEEK = 58;
  function stackTop() { return m.top + 56; }
  function selY() { return m.top + 54; }
  function sheetTop() { return selY() + cardH() + 22; }
  function baseY(i) { return stackTop() + i * PEEK; }

  function target(i) {
    var s = m.selected;
    if (s !== null) {
      if (i === s) return selY() + Math.max(0, m.pull) * 0.6;
      var j = i < s ? i : i - 1;
      return m.H + 30 + j * 26;
    }
    var f = m.pull >= 0 ? (0.25 + 0.2 * i) : (0.12 + 0.06 * i);
    return baseY(i) + m.pull * f;
  }

  function layout() {
    m.W = page.offsetWidth || 375;
    m.H = page.offsetHeight || 812;
    if (!m.inited) {
      m.inited = true;
      for (var i = 0; i < N; i++) { m.ys[i].x = target(i); m.ys[i].v = 0; }
    }
  }

  function select(i) {
    m.selected = i; m.lastSelected = i; m.pull = 0;
    m.scales[i].v -= 1.6;
    renderSheet();
    syncA11y();
  }
  function deselect() {
    if (m.selected !== null) m.scales[m.selected].v -= 0.9;
    m.selected = null; m.pull = 0;
    syncA11y();
  }

  function hitCard(p) {
    if (!(p.x > 16 && p.x < m.W - 16)) return null;
    var h = cardH();
    for (var i = N - 1; i >= 0; i--) {
      if (p.y >= m.ys[i].x && p.y <= m.ys[i].x + h) return i;
    }
    return null;
  }

  function userDrag(t) {
    var h = t.y, lim = 260;
    m.pull = (h >= 0 ? 1 : -1) * lim * (1 - 1 / (Math.abs(h) / lim * 0.9 + 1));
  }
  function userEnd(start, t) {
    var moved = Math.hypot(t.x, t.y);
    if (moved < 9) {
      if (m.selected !== null) {
        if (hitCard(start) === m.selected) deselect();
      } else {
        var i = hitCard(start);
        if (i !== null) select(i);
      }
    } else if (m.selected !== null && t.y > 70) {
      deselect();
    }
    m.pull = 0;
  }

  var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(reduceMQ && reduceMQ.matches); }

  /* ---------- 积分步进 ---------- */
  var lastT = null;
  function step(now) {
    if (lastT === null) { lastT = now; return; }
    var rawDt = Math.max(0, Math.min(0.1, now - lastT));
    lastT = now;

    if (reduced()) { // 系统开了「减弱动态效果」：不弹，直接到位（面板用淡入淡出）
      for (var r = 0; r < N; r++) { m.ys[r].x = target(r); m.ys[r].v = 0; m.scales[r].x = 1; m.scales[r].v = 0; }
      m.sheet.x = m.selected !== null ? 1 : 0; m.sheet.v = 0;
      return;
    }

    var sub = Math.max(1, Math.ceil(rawDt / (1 / 240)));
    var dt = rawDt / sub;
    for (var s = 0; s < sub; s++) {
      for (var i = 0; i < N; i++) {
        var isSel = m.selected === i;
        // 逐张错开的刚度：越往下的卡越「懒」→ 弹性扇形展开
        var k = isSel ? 210 : (m.selected !== null ? 150 - i * 8 : 230 - i * 16);
        var c = isSel ? 21 : (m.selected !== null ? 21 : 23 - i * 0.8);
        m.ys[i].step(target(i), k, c, dt);
        m.scales[i].step(1, 320, 20, dt);
      }
      m.sheet.step(m.selected !== null ? 1 : 0, 190, 23, dt);
    }
  }

  function settled() {
    if (dragging) return false;
    for (var i = 0; i < N; i++) {
      if (Math.abs(m.ys[i].v) > 0.5 || Math.abs(m.ys[i].x - target(i)) > 0.05) return false;
      if (Math.abs(m.scales[i].v) > 0.002 || Math.abs(m.scales[i].x - 1) > 0.0005) return false;
    }
    var st = m.selected !== null ? 1 : 0;
    return Math.abs(m.sheet.v) < 0.002 && Math.abs(m.sheet.x - st) < 0.0005;
  }

  /* ---------- DOM（在会员中心页里补上舞台、收起栏、明细面板） ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var stage = document.createElement('div');
  stage.className = 'vf-stage'; stage.id = 'vfStage'; stage.hidden = true;
  stage.setAttribute('role', 'tabpanel'); stage.setAttribute('aria-label', '权益卡');
  stage.innerHTML = '<div class="vf-glow" id="vfGlow"></div>' +
    '<div class="vf-sheet" id="vfSheet" aria-hidden="true"><div class="vf-sheet-head"><div class="vf-sheet-handle"></div>' +
    '<h2 id="vfSheetTitle">权益明细</h2><p id="vfSheetSub"></p><button type="button" class="vf-sheet-more" id="vfMore" hidden>完整权益<img src="assets/icons/chev-12-dark.svg" alt=""></button></div>' +
    '<div class="vf-sheet-body" id="vfSheetBody"></div></div>' +
    '<div class="vf-stack" id="vfStack"></div>' +
    '<p class="vf-hint" id="vfHint">轻点卡片查看权益明细 · 向下拉可展开</p>';
  var closeBar = document.createElement('div');
  closeBar.className = 'vf-closebar'; closeBar.id = 'vfCloseBar'; closeBar.hidden = true; closeBar.setAttribute('aria-hidden', 'true');
  closeBar.innerHTML = '<button type="button" class="vf-close" id="vfClose" aria-label="收起权益卡"><svg viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12"/></svg></button><p class="vf-close-title" id="vfCloseTitle"></p>';
  page.appendChild(stage); page.appendChild(closeBar);
  var stackEl = $('vfStack'), sheetEl = $('vfSheet'), sheetBody = $('vfSheetBody');
  var glowEl = $('vfGlow'), hintEl = $('vfHint'), tabsEl = page.querySelector('.vip-tabs'), headEl = tabsEl;
  var closeTitle = $('vfCloseTitle'), moreBtn = $('vfMore'), scrollEl = $('vipScroll');
  var cardEls = [], sheenEls = [];

  function buildCards() {
    stackEl.innerHTML = CARDS.map(function (c, i) {
      return '<button type="button" class="vf-card" data-vf-card="' + i + '" aria-expanded="false" aria-label="' + esc(c.name) + '，有效期至 ' + c.until + '，查看权益明细">' +
        '<img src="' + c.img + '" alt="" draggable="false"><span class="vf-sheen"></span></button>';
    }).join('');
    cardEls = Array.prototype.slice.call(stackEl.querySelectorAll('.vf-card'));
    sheenEls = cardEls.map(function (el) { return el.querySelector('.vf-sheen'); });
    var g = CARDS.map(function (c, i) {
      return 'radial-gradient(circle at ' + (20 + 30 * i) + '% 86%, ' + hexA(c.glow, 0.22) + ' 0, ' + hexA(c.glow, 0) + ' var(--vf-glow-r))';
    });
    glowEl.style.backgroundImage = g.join(',');
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  var sheetFor = -1;
  function renderSheet() {
    var idx = m.lastSelected;
    if (sheetFor === idx) return;
    sheetFor = idx;
    var c = CARDS[idx];
    sheetEl.style.setProperty('--tint', c.tint);
    sheetEl.style.setProperty('--tint-soft', hexA(c.tint, 0.14));
    closeTitle.textContent = c.name;
    var rows = c.rows.map(function (r) {
      return '<li class="vf-row" data-vf-row>' +
        '<span class="vf-row-icon"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[r[0]] + '</svg></span>' +
        '<span class="vf-row-text"><strong>' + esc(r[1]) + '</strong><small>' + esc(r[2]) + '</small></span>' +
        '<span class="vf-row-val">' + esc(r[3]) + '</span></li>';
    }).join('');
    var notes = '<li class="vf-notes" data-vf-row><h3>领取与使用须知</h3><ol>' +
      c.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ol></li>';
    $('vfSheetTitle').textContent = '权益明细';
    $('vfSheetSub').textContent = c.slogan + ' · 有效期至 ' + c.until;
    sheetBody.innerHTML = '<ul class="vf-rows">' + rows + notes + '</ul>';
    moreBtn.hidden = !c.detail;
    sheetBody.scrollTop = 0;
    rowEls = Array.prototype.slice.call(sheetBody.querySelectorAll('[data-vf-row]'));
  }
  var rowEls = [];

  function syncA11y() {
    cardEls.forEach(function (el, i) {
      var sel = m.selected === i, hidden = m.selected !== null && !sel;
      el.setAttribute('aria-expanded', String(sel));
      el.tabIndex = hidden ? -1 : 0;
      el.setAttribute('aria-hidden', String(hidden));
    });
    sheetEl.setAttribute('aria-hidden', String(m.selected === null));
    closeBar.setAttribute('aria-hidden', String(m.selected === null));
    tabsEl.setAttribute('aria-hidden', String(m.selected !== null));
    page.classList.toggle('vf-open', m.selected !== null);
  }

  function render() {
    var p = m.sheet.x, pc = clamp01(p);
    var cw = cardW(), ch = cardH();
    var persp = Math.max(cw, ch) / 0.55; // SwiftUI rotation3DEffect perspective 0.55
    for (var i = 0; i < N; i++) {
      var y = m.ys[i].x;
      var tilt = clamp(-m.ys[i].v * 0.011, -16, 16);
      var el = cardEls[i];
      el.style.width = cw + 'px'; el.style.height = ch + 'px';
      el.style.transform = 'translate3d(16px,' + y.toFixed(2) + 'px,0) perspective(' + persp.toFixed(0) + 'px) rotateX(' + tilt.toFixed(3) + 'deg) scale(' + m.scales[i].x.toFixed(4) + ')';
      var a = (0.1 - tilt / 28) * 100, b = (0.7 - tilt / 28) * 100;
      sheenEls[i].style.backgroundImage = 'linear-gradient(180deg, rgba(255,255,255,0) ' + a.toFixed(1) + '%, rgba(255,255,255,.22) ' + ((a + b) / 2).toFixed(1) + '%, rgba(255,255,255,0) ' + b.toFixed(1) + '%)';
      sheenEls[i].style.opacity = (Math.abs(tilt) / 16 * 0.9 + 0.08).toFixed(3);
    }
    // 底部彩虹光晕
    glowEl.style.opacity = (1 - pc).toFixed(3);
    // 提示文字跟着最后一张卡走
    hintEl.style.transform = 'translate3d(0,' + (m.ys[N - 1].x + ch + 20).toFixed(1) + 'px,0)';
    hintEl.style.opacity = (1 - pc).toFixed(3);
    // 权益明细面板（在卡片下面）
    var st = sheetTop();
    sheetEl.style.height = Math.max(100, m.H - st + 60) + 'px';
    if (reduced()) {
      sheetEl.style.transform = 'translate3d(0,' + st + 'px,0)';
      sheetEl.style.opacity = m.selected !== null ? '1' : '0';
    } else {
      sheetEl.style.opacity = '';
      sheetEl.style.transform = 'translate3d(0,' + (st + (1 - p) * (m.H - st + 40)).toFixed(2) + 'px,0)';
    }
    sheetBody.style.paddingBottom = (60 + 30 + 16) + 'px';
    rowEls.forEach(function (r, k) {
      var ra = clamp01(pc * 1.9 - k * 0.12);
      r.style.opacity = ra.toFixed(3);
      r.style.transform = 'translate3d(0,' + ((1 - ra) * 18).toFixed(2) + 'px,0)';
    });
    // 顶部：标签栏 ↔ 收起栏交叉淡化；下拉时整体跟一点
    var headY = clamp(m.pull, -20, 400) * 0.12 * (1 - pc);
    tabsEl.style.opacity = clamp01(1 - pc * 1.6).toFixed(3);
    tabsEl.style.transform = 'translate3d(0,' + (headY - 10 * pc).toFixed(2) + 'px,0)';
    closeBar.style.top = (94 + headY).toFixed(2) + 'px';
    closeBar.style.opacity = clamp01(pc * 1.6 - 0.6).toFixed(3);
    closeBar.style.transform = 'scale(' + (0.8 + 0.2 * pc).toFixed(4) + ')';
    tabsEl.style.pointerEvents = pc < 0.5 ? 'auto' : 'none';
    closeBar.style.pointerEvents = pc >= 0.5 ? 'auto' : 'none';
  }

  /* ---------- 帧循环：动起来才跑，停稳就歇 ---------- */
  var raf = 0;
  function frame(ts) {
    raf = 0;
    if (!page.classList.contains('is-visible') || !shown) { lastT = null; return; }
    step(ts / 1000);
    render();
    if (settled() && lastT !== null) { lastT = null; return; }
    raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  /* ---------- 手势（对应参考 DragGesture(minimumDistance: 0)） ---------- */
  var dragging = false, start = null, pid = null, lastTrans = { x: 0, y: 0 };
  function local(e) {
    var r = page.getBoundingClientRect();
    var s = r.width / (page.offsetWidth || 375);
    return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }
  stage.addEventListener('pointerdown', function (e) {
    if (!shown || dragging) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('.vf-sheet-body, .vf-sheet-more')) return; // 明细列表自己滚动
    dragging = true; pid = e.pointerId; start = local(e); lastTrans = { x: 0, y: 0 };
    try { stage.setPointerCapture(pid); } catch (err) { /* 忽略 */ }
    kick();
  });
  stage.addEventListener('pointermove', function (e) {
    if (!dragging || e.pointerId !== pid) return;
    var p = local(e);
    lastTrans = { x: p.x - start.x, y: p.y - start.y };
    if (Math.hypot(lastTrans.x, lastTrans.y) > 9) userDrag(lastTrans);
    kick();
  });
  function endDrag(e, cancel) {
    if (!dragging || e.pointerId !== pid) return;
    dragging = false;
    if (cancel) m.pull = 0; else userEnd(start, lastTrans);
    kick();
  }
  stage.addEventListener('pointerup', function (e) { endDrag(e, false); });
  stage.addEventListener('pointercancel', function (e) { endDrag(e, true); });
  // 卡片本身是按钮：键盘回车/空格也能打开（鼠标/手指点击已由手势处理）
  stackEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-vf-card]');
    if (!b || e.detail !== 0) return;
    var i = +b.getAttribute('data-vf-card');
    if (m.selected === i) deselect(); else if (m.selected === null) select(i);
    kick();
  });
  $('vfClose').addEventListener('click', function () {
    var was = m.selected;
    deselect(); kick();
    if (was !== null) cardEls[was].focus({ preventScroll: true });
  });
  page.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && m.selected !== null) { deselect(); kick(); }
  });

  moreBtn.addEventListener('click', function () {
    var c = CARDS[m.lastSelected];
    if (c.detail) NN.go(c.detail);
  });

  function snapClosed() {
    m.selected = null; m.pull = 0; dragging = false;
    m.inited = false; layout();
    for (var i = 0; i < N; i++) { m.scales[i].x = 1; m.scales[i].v = 0; }
    m.sheet.x = 0; m.sheet.v = 0;
    syncA11y(); render();
  }

  /* ---------- 给 vip.js 调用 ---------- */
  var shown = false;
  function show() {
    if (scrollEl) scrollEl.hidden = true;
    stage.hidden = false; closeBar.hidden = false;
    if (!shown) { shown = true; snapClosed(); }
    layout(); render(); kick();
  }
  function hide() {
    if (!shown) return;
    shown = false;
    snapClosed();
    stage.hidden = true; closeBar.hidden = true;
    if (scrollEl) scrollEl.hidden = false;
    tabsEl.style.opacity = ''; tabsEl.style.transform = ''; tabsEl.style.pointerEvents = '';
    tabsEl.removeAttribute('aria-hidden');
  }

  buildCards();
  renderSheet();
  syncA11y();
  window.addEventListener('resize', function () { if (shown && page.classList.contains('is-visible')) { layout(); kick(); } });
  if (reduceMQ && reduceMQ.addEventListener) reduceMQ.addEventListener('change', kick);

  NN.vipFan = { show: show, hide: hide, select: function (i) { select(i); kick(); }, close: function () { deselect(); kick(); }, model: m };
})();
