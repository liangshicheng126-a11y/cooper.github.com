/* =========================================================
   通用滚轮弹层：选日期时间、数量、价格都用它（样子和订场「选择时间」一样）
   NN.wheels({ title, sub, cols: [{ items: ['一','二'], i: 0, w: 160 }], onChange(下标数组, 设第几列(列,下标)), onOk(下标数组) })
   NN.pickTime({ title, value: '2026-12-25 19:00', from: '2026-12-22 10:00', days: 30, onOk(新值) })
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, C = NN.clock;
  function $(id) { return document.getElementById(id); }
  var ROW = 44, cfg = null, cols = [];

  function paint(el) {
    var c = Math.round(el.scrollTop / ROW), list = el.querySelectorAll('.it'), i;
    for (i = 0; i < list.length; i++) { list[i].classList.toggle('d0', i === c); list[i].classList.toggle('d1', Math.abs(i - c) === 1); }
    return Math.max(0, Math.min(list.length - 1, c));
  }
  function to(el, i, smooth) {
    if (smooth && !NN.reduced() && el.scrollTo) el.scrollTo({ top: i * ROW, behavior: 'smooth' }); else el.scrollTop = i * ROW;
    paint(el);
  }
  function fill(k, items, i) {
    var el = cols[k].el;
    cols[k].i = Math.max(0, Math.min(items.length - 1, i));
    el.innerHTML = '<div class="pad"></div>' + items.map(function (t) { return '<div class="it">' + t + '</div>'; }).join('') + '<div class="pad"></div>';
    to(el, cols[k].i, false);
  }
  function values() { return cols.map(function (c) { return c.i; }); }
  function changed() { if (cfg && cfg.onChange) cfg.onChange(values(), { set: function (k, i) { cols[k].i = i; to(cols[k].el, i, true); }, items: fill, sub: function (t) { $('pkSub').textContent = t; } }); }
  function watch(k) {
    var el = cols[k].el, timer = 0, raf = 0, drag = null;
    function settle() { var i = paint(el); if (i !== cols[k].i) { cols[k].i = i; changed(); } }
    el.addEventListener('scroll', function () {
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; paint(el); });
      clearTimeout(timer);
      if (!drag) timer = setTimeout(settle, 120);
    }, { passive: true });
    el.addEventListener('pointerdown', function (e) {           // 电脑上用鼠标拖
      if (e.pointerType !== 'mouse' || e.button) return;
      drag = { y: e.clientY, top: el.scrollTop, moved: false };
      el.style.scrollSnapType = 'none';
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    });
    el.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dy = (e.clientY - drag.y) / NN.scale();
      if (Math.abs(dy) > 3) drag.moved = true;
      el.scrollTop = drag.top - dy;
    });
    function up() {
      if (!drag) return;
      var m = drag.moved; drag = null;
      el.style.scrollSnapType = '';
      if (m) { to(el, Math.round(el.scrollTop / ROW), true); NN.suppressNextClick(); }
      clearTimeout(timer); timer = setTimeout(settle, 240);
    }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', function (e) {
      var it = e.target.closest('.it');
      if (it) { cols[k].i = Array.prototype.indexOf.call(el.querySelectorAll('.it'), it); to(el, cols[k].i, true); changed(); }
    });
  }
  NN.wheels = function (o) {
    cfg = o;
    $('pkTitle2').textContent = o.title;
    $('pkSub').textContent = o.sub || '';
    var box = $('pkCols'), n = o.cols.length, gap = 8, x = 16;
    var free = 343 - gap * (n - 1) - o.cols.reduce(function (s, c) { return s + (c.w || 0); }, 0), auto = o.cols.filter(function (c) { return !c.w; }).length;
    box.innerHTML = '';
    cols = o.cols.map(function (c) {
      var el = document.createElement('div'), w = c.w || Math.floor(free / auto);
      el.className = 'wheel'; el.style.left = x + 'px'; el.style.width = w + 'px';
      el.setAttribute('aria-label', c.label || o.title);
      box.appendChild(el);
      x += w + gap;
      return { el: el, i: c.i || 0 };
    });
    NN.openSheet('wheels');
    o.cols.forEach(function (c, k) { fill(k, c.items, c.i || 0); watch(k); });
    changed();
  };
  $('pkOk2').addEventListener('click', function () {
    var c = cfg, v = cols.map(function (x) { return paint(x.el); });   // 还在滚就按：以停在中间的那一行为准
    if (!c) return;
    if (c.check) { var bad = c.check(v); if (bad) { NN.toast(bad); return; } }
    NN.closeSheet(true);
    cfg = null;
    c.onOk(v);
  });
  NN.hooks['sheet-wheels'] = { leave: function () { cfg = null; } };

  /* 日期 + 时 + 分。值的写法：'2026-12-25 19:00' */
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  NN.pickTime = function (o) {
    var days = [], i, n = o.days || 30, v = o.value || o.from || C.today + ' 19:00', hs = [], ms = ['00', '15', '30', '45'];
    for (i = 0; i < n; i++) days.push(C.at(i));
    for (i = 6; i < 24; i++) hs.push(p2(i));
    var di = Math.max(0, days.indexOf(v.slice(0, 10))), hi = Math.max(0, hs.indexOf(v.slice(11, 13))), mi = Math.max(0, ms.indexOf(v.slice(14, 16)));
    function val(x) { return days[x[0]] + ' ' + hs[x[1]] + ':' + ms[x[2]]; }
    NN.wheels({
      title: o.title, sub: o.sub,
      cols: [{ items: days.map(function (d) { return (C.rel(d) ? C.rel(d) + ' ' : '') + C.day(d); }), i: di, w: 167, label: '日期' }, { items: hs.map(function (h) { return h + ' 时'; }), i: hi, label: '小时' }, { items: ms.map(function (m) { return m + ' 分'; }), i: mi, label: '分钟' }],
      check: function (x) { return o.check ? o.check(val(x)) : ''; },
      onOk: function (x) { o.onOk(val(x)); }
    });
  };
})();
