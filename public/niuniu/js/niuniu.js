/* =========================================================
   牛牛页（社牛、聚牛合成一页）：发现 / 活动 / 俱乐部 三栏切换
   - 发现：笔记（js/notes.js）；活动：组局、活动、赛事（js/juniu.js）；俱乐部：俱乐部广场（js/club.js）。
     最右边的 New友 不是一栏，点了进 New友 页
   - 切换动效和「浏览记录」切分类、底部导航同一套：下划线弹簧滑过去（app.js 的 NN.tabLine），
     新的一栏顺着方向移入 28px、360 毫秒，旧的 120 毫秒淡出；减少动态效果时只淡入
   - 三栏各自记住滑到哪里，切回来还在原处；从别的页面点「去牛牛看看」进来，从头看起
   别的脚本这样用：NN.go('niuniu:act', 'tab') 打开牛牛页的某一栏；NN.niuniu.show('club') 只切栏、不跳页；
   NN.niuniu.onShow('act', fn) 某一栏每次显示出来时运行 fn
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var ORDER = ['feed', 'act', 'club'];
  var SHIFT = 28, DUR = 360, DUR_OUT = 120;
  var page = NN.pages.niuniu, body = document.getElementById('niuBody'), tabBox = document.getElementById('niuTabs');
  var head = page.querySelector('.fixed-top');
  var panes = {}, tabs = {}, tops = {}, jobs = {};
  ORDER.forEach(function (key) {
    panes[key] = body.querySelector('[data-pane="' + key + '"]');
    tabs[key] = tabBox.querySelector('[data-niu="' + key + '"]');
    tops[key] = 0;
    jobs[key] = [];
  });
  var cur = 'feed';

  function fire(key) { jobs[key].forEach(function (fn) { fn(); }); }
  function mark() {
    ORDER.forEach(function (key) {
      panes[key].classList.toggle('is-on', key === cur);
      tabs[key].setAttribute('aria-selected', String(key === cur));
    });
  }

  /* ---------- 切换 ---------- */
  var anims = [], leaving = null;
  function px(v) { return 'translate3d(' + v.toFixed(2) + 'px,0,0)'; }
  function stop() {                       // 上一次还没走完就又切了：先收拾干净
    anims.forEach(function (a) { a.onfinish = null; a.cancel(); });
    anims = [];
    if (!leaving) return;
    leaving.classList.remove('is-leaving');
    leaving.style.top = '';
    leaving = null;
    body.classList.remove('is-switching');
  }
  function show(key, o) {
    if (!panes[key]) return;
    var live = NN.current() === 'niuniu', toTop = !!(o && o.top);
    if (key === cur) { if (toTop) NN.pageTop('niuniu', 0); return; }
    var from = cur, y0 = NN.pageTop('niuniu'), move = live && typeof body.animate === 'function', slide = move && !NN.reduced();
    // 正在动的时候又点了别的：从当时的位置和透明度接着走，不跳
    var now = slide ? getComputedStyle(panes[from]) : null;
    var o0 = now ? parseFloat(now.opacity) : 1, x0 = now && now.transform !== 'none' ? new DOMMatrixReadOnly(now.transform).m41 : 0;
    stop();
    tops[from] = y0;
    cur = key;
    mark();
    if (slide) {
      leaving = panes[from];
      leaving.classList.add('is-leaving');
      body.classList.add('is-switching');
    }
    if (live) fire(key);
    NN.pageTop('niuniu', toTop ? 0 : tops[key]);
    if (!move) return;
    var y1 = NN.pageTop('niuniu');
    head.classList.toggle('is-scrolled', y1 > 1);
    if (!slide) {
      anims = [panes[key].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: NN.EASE_OUT })];
      return;
    }
    leaving.style.top = (y1 - y0) + 'px';   // 两栏滑动的位置不一样：旧的那一栏原地淡出，不跟着跳
    var dir = ORDER.indexOf(key) > ORDER.indexOf(from) ? 1 : -1;
    var out = leaving.animate([{ opacity: o0 }, { opacity: 0 }], { duration: DUR_OUT, easing: NN.EASE_OUT, fill: 'forwards' });
    anims = [
      panes[key].animate([{ opacity: 0, transform: px(dir * SHIFT) }, { opacity: 1, transform: px(0) }], { duration: DUR, easing: NN.EASE_OUT }),
      leaving.animate([{ transform: px(x0) }, { transform: px(-dir * SHIFT / 2) }], { duration: DUR, easing: NN.EASE_OUT }),
      out
    ];
    out.onfinish = function () {
      if (!leaving) return;
      anims.splice(1).forEach(function (a) { a.onfinish = null; a.cancel(); });
      leaving.classList.remove('is-leaving');
      leaving.style.top = '';
      leaving = null;
      body.classList.remove('is-switching');
    };
    NN.playAfterPaint(anims, [panes[key]]);   // 先排好版、解码好看得见的图片再动，iPhone 上不闪
  }

  tabBox.addEventListener('click', function (e) {
    var t = e.target.closest('[data-niu]');
    if (t) show(t.getAttribute('data-niu'));   // 已经在「活动」时再点它是下拉菜单，见 js/juniu.js
  });

  NN.hooks.niuniu = { show: function () { fire(cur); } };
  NN.niuniu = {
    tab: function () { return cur; },
    show: show,
    onShow: function (key, fn) { jobs[key].push(fn); }
  };
})();
