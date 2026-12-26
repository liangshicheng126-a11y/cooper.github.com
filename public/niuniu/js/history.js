/* =========================================================
   浏览记录（社交主页「足迹」、「我的 › 浏览记录」是同一页）
   1. 列表：按日期分组，按类型和关键词筛选  2. 切换分类的动效（照底部导航栏）  3. 看过俱乐部的活动、赛事也记下来
   数据和本地存储在 mine-data.js，设计稿：Figma「08 / 我的 › 浏览记录」（组局、赛事两类是后加的）
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, M = NN.mine, U = M.ui, esc = U.esc, K = NN.club;
  var $ = U.$, list = $('myHistoryList'), search = $('myHistorySearch');
  var page = NN.pages.myhistory, scroller = page.querySelector('.my-scroll'), searchBox = page.querySelector('.my-search'), bar = page.querySelector('.my-hist-bar');
  var filter = 'all';
  var tabs = Array.prototype.slice.call(bar.querySelectorAll('[data-my-filter]'));

  /* ---------- 1. 列表 ----------
     每条记录的元素按编号留着反复用：看完一条返回时它要挪到最上面，只搬动元素、改一下时间，
     不重建图片（重建的话 iPhone 上会先空白一下再出图） */
  var rows = {}, drawn = '';
  var CLEAR = '<button type="button" class="my-clear-btn" data-my-action="clear-history" aria-label="清空全部浏览记录"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>清空</button>';
  /* 每一类没有记录时：说一句 + 去哪里看 */
  var EMPTY = {
    all: ['还没有浏览记录，看过的内容会出现在这里', 'home', '去首页看看'],
    note: ['还没看过笔记', 'niuniu:feed', '去牛牛看看'],
    venue: ['还没看过场馆', 'book', '去订场看看'],
    game: ['还没看过组局', 'niuniu:act', '去牛牛看看'],
    activity: ['还没看过活动', 'niuniu:act', '去牛牛看看'],
    match: ['还没看过赛事', 'niuniu:act', '去牛牛看看']
  };
  function el(html) { var box = document.createElement('div'); box.innerHTML = html; return box.firstElementChild; }
  function rowOf(r) {
    var look = r.title + '|' + r.cover, old = rows[r.id], sub = M.kindLabel[r.kind] + ' · ' + r.clock;
    if (old && old._look === look) {
      var small = old.querySelector('small');
      if (small.textContent !== sub) small.textContent = sub;
      return old;
    }
    var thumb = r.kind === 'venue' ? '<img src="assets/mine/history-location.svg" alt="" decoding="sync">'
      : r.cover ? '<img class="cover" src="' + esc(r.cover) + '" alt="" decoding="sync"' + (r.pos ? ' style="object-position:' + esc(r.pos) + '"' : '') + '>'
      : '<img src="assets/notes/draft.svg" alt="" decoding="sync">';
    var b = el('<button class="my-content-row" data-my-action="entry" data-my-type="' + r.type + '" data-my-id="' + esc(r.target) + '"><span class="my-content-thumb">' + thumb + '</span><span class="my-content-text"><strong>' + esc(r.title) + '</strong><small>' + esc(sub) + '</small></span><img class="my-content-arrow" src="assets/mine/chevron16.svg" alt="" decoding="sync"></button>');
    b._look = look;
    return (rows[r.id] = b);
  }
  function emptyBox(q) {
    if (q) return el('<div class="my-empty"><img src="assets/notes/draft.svg" alt=""><p class="my-hist-none"><b>没有找到相关浏览记录</b>换个关键词，或调整内容类型</p><button type="button" class="my-outline" data-my-action="history-reset">清除搜索和筛选</button></div>');
    var e = EMPTY[filter];
    return el(U.empty(e[0], e[1], e[2]));
  }
  function render() {
    var q = search.value.trim(), found = M.history(filter, q);
    var sign = filter + '|' + q + '|' + found.map(function (r) { return r.id + r.day + r.clock + r.title + r.cover; }).join();
    if (sign === drawn) return;                       // 和现在显示的一样：不动
    drawn = sign;
    var out = document.createDocumentFragment(), day = '', card = null;
    found.forEach(function (r) {
      if (r.day !== day) {
        out.appendChild(el(day ? '<h2>' + esc(r.day) + '</h2>' : '<div class="my-history-head"><h2>' + esc(r.day) + '</h2>' + CLEAR + '</div>'));
        card = el('<div class="my-card my-content-list"></div>');
        out.appendChild(card);
        day = r.day;
      }
      card.appendChild(rowOf(r));
    });
    if (!found.length) out.appendChild(emptyBox(q));
    list.textContent = '';
    list.appendChild(out);
  }

  /* ---------- 2. 切换分类：和底部导航栏同一套动效 ----------
     - 绿色选中块用同一组弹簧滑过去：跑得快时拉长一点，到站轻轻回弹，撞到两头改成压扁；没停稳又点别的，从当前位置接着滑
     - 列表顺着方向走：往右点，新的一批从右边 28px 处淡入（360ms），旧的往左退一点淡出
     - 减少动态效果：选中块在新位置淡入，列表只淡入 */
  var GAP = 8, SHIFT = 28, thumb = bar.querySelector('.my-pill-thumb');
  var moveThumb = NN.lineMover(thumb, { k: 0.00013, max: 0.28, squash: 0.35, bounds: function () { return [centerOf(0), centerOf(tabs.length - 1)]; } });
  function pillWidth() { return ((bar.offsetWidth || 345) - GAP * (tabs.length - 1)) / tabs.length; }
  function centerOf(i) { return i * (pillWidth() + GAP) + pillWidth() / 2; }
  function indexOf(key) { return tabs.findIndex(function (t) { return t.getAttribute('data-my-filter') === key; }); }
  function mark(key, animate) {
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-my-filter') === key;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', String(on));
    });
    moveThumb(centerOf(indexOf(key)), pillWidth(), animate);
  }
  mark('all', false);

  var anims = [], ghost = null;
  function stop() {
    anims.forEach(function (a) { a.onfinish = null; a.cancel(); });
    anims = [];
    if (ghost) { ghost.remove(); ghost = null; }
  }
  function play(node, frames, ms) {
    var a = node.animate(frames, { duration: ms, easing: NN.EASE_OUT, fill: 'backwards' });
    anims.push(a);
    return a;
  }
  function px(v) { return 'translate3d(' + v.toFixed(2) + 'px,0,0)'; }
  function show(key) {
    var dir = indexOf(key) > indexOf(filter) ? 1 : -1, reduce = NN.reduced(), can = !!list.animate;
    var y = scroller.scrollTop;
    // 旧列表留一份影子做退场；上一次还没走完就又点了，从当时的位置和透明度接着走
    var now = getComputedStyle(list), fromO = parseFloat(now.opacity), fromX = now.transform === 'none' ? 0 : new DOMMatrixReadOnly(now.transform).m41;
    var top = list.offsetTop, old = can && !reduce ? list.cloneNode(true) : null;
    stop();
    filter = key;
    mark(key, true);
    // rest = 分类栏刚好停到顶部时滚了多少（12 是它和搜索框的距离，4 是 mine.css 里 sticky 的 top）
    // 往下滑过以后切换：分类栏原地不动，新列表从分类栏下面开始（内容再少也撑得住这个位置，不会跳）
    var rest = searchBox.offsetTop + searchBox.offsetHeight + 12 - 4, y1 = Math.min(y, rest);
    list.style.minHeight = y1 ? (y1 + scroller.clientHeight - top - 60) + 'px' : '';
    render();
    if (y !== y1) scroller.scrollTop = y1;
    if (!can) return;
    if (reduce) { play(list, [{ opacity: 0 }, { opacity: 1 }], 180); return; }
    old.removeAttribute('id');
    old.style.minHeight = '';
    ghost = document.createElement('div');
    ghost.className = 'my-hist-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    ghost.style.top = y1 + 'px';
    ghost.style.height = scroller.clientHeight + 'px';
    old.style.top = (top - y) + 'px';
    ghost.appendChild(old);
    scroller.appendChild(ghost);
    play(old, [{ opacity: fromO }, { opacity: 0 }], 120).onfinish = function () { if (ghost) { ghost.remove(); ghost = null; } };
    play(old, [{ transform: px(fromX) }, { transform: px(-dir * SHIFT / 2) }], 360);
    play(list, [{ opacity: 0, transform: px(dir * SHIFT) }, { opacity: 1, transform: 'none' }], 360);
  }
  M.filterMotion.history = show;

  search.addEventListener('input', render);
  M.actions['history-reset'] = function () {
    search.value = '';
    if (filter === 'all') render(); else show('all');
  };
  M.actions['clear-history'] = function () {
    U.dialog({ title: '清空浏览记录？', text: '所有分类的浏览记录都会删掉，删除后找不回来。之后看过的内容会重新记录。', confirm: '清空记录', submit: function () { M.clearHistory(); NN.toast('浏览记录已清空'); return true; } });
  };
  M.renderers.myhistory = render;
  NN.hooks.myhistory = {
    enter: function () { stop(); search.value = ''; filter = 'all'; mark('all', false); list.style.minHeight = ''; render(); },   // 每次从别处进来都从「全部」开始
    resume: render                                                                                                               // 看完一条返回：分类、位置都不变
  };
  // 正在看其中一条时，被盖在下面的列表就先排好（这一条挪到最上面），返回时直接露出来
  var later = 0;
  M.subscribe(function () {
    if (NN.current() === 'myhistory' || NN.stackNow().indexOf('myhistory') < 0) return;
    clearTimeout(later);
    later = setTimeout(render, 500);
  });

  /* ---------- 3. 俱乐部的活动页、赛事页也记进来（笔记、场馆在 mine.js 里记，「活动」栏的场次在 event.js 里记） ---------- */
  function watch(name, target) {
    var h = NN.hooks[name], shown = h.show;
    h.show = function () {
      if (shown) shown.apply(this, arguments);
      M.record('activity', target());
    };
  }
  watch('clact', function () { return 'club:' + K.C().id + ':act:' + K.act().id; });
  watch('clevent', function () { return 'club:' + K.C().id + ':ev:' + K.ev().id; });

  M.pruneHistory();
})();
