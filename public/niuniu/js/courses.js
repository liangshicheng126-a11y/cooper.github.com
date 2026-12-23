/* =========================================================
   我的课包：一个课包一张票
   左边运动图片 / 中间课包名、场馆、到期日和状态 / 虚线右边是票根（还剩几节 + 用课进度）
   1. 一张票  2. 列表  3. 切换分类的动效（照底部导航栏，同浏览记录）
   课包都是订单，数据在 store.js，整理成课包在 mine-data.js（M.state.courses），点开是订单详情
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, C = NN.clock, M = NN.mine, U = M.ui, esc = U.esc, $ = U.$;
  var list = $('myCourseList'), search = $('myCourseSearch');
  var page = NN.pages.mycourses, scroller = page.querySelector('.my-scroll'), bar = page.querySelector('.my-pills');
  var tabs = Array.prototype.slice.call(bar.querySelectorAll('[data-my-filter]')), filter = 'available';
  var SOON = 14;                                          // 剩这么多天以内，标签换成「N 天后到期」

  /* ---------- 1. 一张票 ----------
     图片按运动选（订单自己的封面有的是通用宣传图，看不出是什么运动）：[图, 画面重点的位置] */
  var PHOTO = {
    '羽毛球': [['assets/img/banner-badminton.jpg', '62% 50%'], ['assets/order/badminton.webp', '24% 50%']],
    '网球': [['assets/img/act-tennis.jpg', '60% 50%']],
    '篮球': [['assets/img/banner-basketball.jpg', '63% 50%']],
    '足球': [['assets/img/banner-football.jpg', '72% 50%']],
    '匹克球': [['assets/order/pickle.webp', '24% 50%']],
    '滑雪': [['assets/venue/xuejing.webp', '50% 50%']]
  };
  var OK = '<svg class="ok" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M6.5 14.6l5 5 10-11" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function photoOf(c) {                                   // 同一种运动有两张图时轮着用；从最早买的数起，以后再买新的，旧票的图不会变
    var set = PHOTO[c.sport], same = M.state.courses.filter(function (x) { return x.sport === c.sport; }).reverse();
    return set ? set[same.findIndex(function (x) { return x.id === c.id; }) % set.length] : [c.cover, '50% 50%'];
  }
  function tagOf(c) {                                     // 颜色和「我的订单」的状态标签是同一套
    if (c.status === 'completed') return ['done', '已用完'];
    if (c.status === 'expired') return ['expired', '已过期'];
    var d = C.diff(c.end);
    return d > SOON ? ['use', '可使用'] : ['use is-wait', d > 0 ? d + ' 天后到期' : '今天到期'];
  }
  function noteOf(c) {
    if (c.status === 'completed') return c.rated ? '已评价教练' : '可以去评价教练';
    if (c.status === 'expired') return '没上的已退 ¥' + c.back;
    return c.minutes ? '每节 ' + c.minutes + ' 分钟' : '';
  }
  function ticket(c) {
    var p = photoOf(c), tag = tagOf(c), note = noteOf(c), used = c.total - c.remaining, over = c.status === 'expired';
    var till = over ? c.until + ' 已到期' : '有效期至 ' + c.until;
    var stub = c.status === 'completed' ? '已上完' : '剩 ' + c.remaining + ' 节';
    return '<button class="my-ticket is-' + c.status + '" data-my-action="course" data-my-id="' + c.id + '" aria-label="' + esc([c.title, tag[1], c.venue, till, stub, '已上 ' + used + ' 节，共 ' + c.total + ' 节', note].filter(Boolean).join('，')) + '">' +
      '<span class="paper" aria-hidden="true"><i></i></span>' +
      '<img class="pic" src="' + esc(p[0]) + '" alt="" decoding="sync" style="object-position:' + p[1] + '">' +
      '<span class="info"><span class="or-tag is-' + tag[0] + '">' + tag[1] + '</span><strong>' + esc(c.title) + '</strong><small>' + esc(c.venue) + '</small><small class="till">' + till + '</small>' + (note ? '<small>' + esc(note) + '</small>' : '') + '</span>' +
      '<span class="stub">' + (c.status === 'completed' ? OK : '<span class="left">剩<b' + (c.remaining > 99 ? ' class="is-long"' : '') + '>' + c.remaining + '</b>节</span>') +
        '<span class="bar"><i style="width:' + Math.round(used / c.total * 100) + '%"></i></span><small>已上 ' + used + '/' + c.total + '</small></span></button>';
  }

  /* ---------- 2. 列表 ----------
     看完详情返回时，内容没变就不动；变了也只换变了的那张，不整列重建（iPhone 上重建图片会闪一下） */
  var made = {}, drawn = '';
  var EMPTY = { available: ['现在没有可以用的课包', 'book', '去场馆看看课程'], completed: ['还没有用完的课包'], expired: ['没有过期的课包'] };
  function el(html) { var box = document.createElement('div'); box.innerHTML = html; return box.firstElementChild; }
  function node(key, html) { var old = made[key]; if (old && old.html === html) return old.el; made[key] = { html: html, el: el(html) }; return made[key].el; }
  function render() {
    var q = search.value.trim().toLowerCase();
    var rows = M.state.courses.filter(function (c) { return c.status === filter && (!q || [c.title, c.venue, c.pack, c.sport].join(' ').toLowerCase().indexOf(q) >= 0); });
    var parts = rows.map(function (c) { return [c.id, ticket(c)]; });
    if (!rows.length) {
      var e = EMPTY[filter];
      parts = [['empty', q ? '<div class="my-empty"><img src="assets/notes/draft.svg" alt=""><p class="my-tk-none"><b>没有找到相关课包</b>换个关键词，或看看其他分类</p><button type="button" class="my-outline" data-my-action="course-reset">清除搜索</button></div>' : U.empty(e[0], e[1], e[2])]];
    } else if (filter === 'available') {
      parts.unshift(['sum', '<p class="my-tk-sum"><b>' + rows.length + '</b> 个可用课包，共剩 <b>' + rows.reduce(function (n, c) { return n + c.remaining; }, 0) + '</b> 课时</p>']);
      parts.push(['tip', '<p class="my-tk-tip">上课前请提前联系教练预约</p>']);
    }
    var sign = JSON.stringify(parts);
    if (sign === drawn) return;
    drawn = sign;
    var out = document.createDocumentFragment();
    parts.forEach(function (p) { out.appendChild(node(p[0], p[1])); });
    list.textContent = '';
    list.appendChild(out);
  }

  /* ---------- 3. 切换分类 ----------
     绿色选中块用底部导航那组弹簧滑过去；新的一批票顺着方向移入 28px、360ms，旧的 120ms 淡掉。减少动态效果时只淡入 */
  var GAP = 8, SHIFT = 28, anims = [], ghost = null;
  var moveThumb = NN.lineMover(bar.querySelector('.my-pill-thumb'), { k: 0.00013, max: 0.28, squash: 0.35, bounds: function () { return [centerOf(0), centerOf(tabs.length - 1)]; } });
  function pillWidth() { return ((bar.offsetWidth || 345) - GAP * (tabs.length - 1)) / tabs.length; }
  function centerOf(i) { return i * (pillWidth() + GAP) + pillWidth() / 2; }
  function indexOf(key) { return tabs.findIndex(function (t) { return t.getAttribute('data-my-filter') === key; }); }
  function mark(key, animate) {
    tabs.forEach(function (t, i) { var on = i === indexOf(key); t.classList.toggle('is-on', on); t.setAttribute('aria-selected', String(on)); });
    moveThumb(centerOf(indexOf(key)), pillWidth(), animate);
  }
  function stop() {
    anims.forEach(function (a) { a.onfinish = null; a.cancel(); });
    anims = [];
    if (ghost) { ghost.remove(); ghost = null; }
  }
  function play(target, frames, ms) { var a = target.animate(frames, { duration: ms, easing: NN.EASE_OUT, fill: 'backwards' }); anims.push(a); return a; }
  function px(v) { return 'translate3d(' + v.toFixed(2) + 'px,0,0)'; }
  function show(key) {
    var dir = indexOf(key) > indexOf(filter) ? 1 : -1, reduce = NN.reduced(), can = !!list.animate, y = scroller.scrollTop, top = list.offsetTop;
    var now = getComputedStyle(list), fromO = parseFloat(now.opacity), fromX = now.transform === 'none' ? 0 : new DOMMatrixReadOnly(now.transform).m41;   // 上一次还没走完又点了，从当时的样子接着走
    var old = can && !reduce ? list.cloneNode(true) : null;
    stop();
    filter = key;
    mark(key, true);
    render();
    if (!can) return;
    if (reduce) { play(list, [{ opacity: 0 }, { opacity: 1 }], 180); return; }
    old.removeAttribute('id');
    old.style.top = (top - y) + 'px';
    ghost = document.createElement('div');
    ghost.className = 'my-tk-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    ghost.style.top = scroller.scrollTop + 'px';           // 新列表短一些时，滚动位置会自己收回来，影子跟着它放
    ghost.style.height = scroller.clientHeight + 'px';
    ghost.appendChild(old);
    scroller.appendChild(ghost);
    play(old, [{ opacity: fromO }, { opacity: 0 }], 120).onfinish = function () { if (ghost) { ghost.remove(); ghost = null; } };
    play(old, [{ transform: px(fromX) }, { transform: px(-dir * SHIFT / 2) }], 360);
    play(list, [{ opacity: 0, transform: px(dir * SHIFT) }, { opacity: 1, transform: 'none' }], 360);
  }
  M.filterMotion.courses = show;
  mark(filter, false);

  search.addEventListener('input', render);
  M.actions['course-reset'] = function () { search.value = ''; render(); };
  M.actions.course = function (button) { NN.orders.open(button.getAttribute('data-my-id')); };   // 课包是订单，点开看订单详情
  M.renderers.mycourses = render;
  NN.hooks.mycourses = {
    enter: function () { stop(); search.value = ''; filter = 'available'; mark(filter, false); render(); },   // 每次从别处进来都从「可使用」开始，刚买的课包一眼能看到
    resume: render                                                                                            // 看完详情返回：分类、位置都不变
  };
})();
