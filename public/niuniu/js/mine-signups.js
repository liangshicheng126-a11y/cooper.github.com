/* =========================================================
   我的 → 我的报名：日程式
   · 左边放大日期，右边是当天的活动；按 本周 / 下周 / 更晚 / 已结束 / 已取消 分组
   · 只放已经报上名的（付过款、免费、候补中）；没付款的在「全部订单 → 待付款」里
   · 分组和「还有几天」都跟着 js/clock.js 的今天算
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, M = NN.mine, U = M.ui, $ = U.$, esc = U.esc, C = NN.clock;
  var filter = 'all', shown = '';
  var GROUPS = [['week', '本周'], ['next', '下周'], ['later', '更晚'], ['ended', '已结束'], ['cancelled', '已取消']];
  var EMPTY = { all: '还没有报名记录', up: '没有待参加的活动', ended: '还没有结束的活动', cancelled: '没有取消的报名' };

  /* ---------- 1. 时间：第几周、还有多久 ---------- */
  function monday(day) { return C.add(day, -((C.wd(day) + 6) % 7)); }          // 一周从周一算起
  function weekOf(day) {
    var n = Math.round((C.when(monday(day), '12:00') - C.when(monday(C.today), '12:00')) / 6048e5);
    return n <= 0 ? 'week' : n === 1 ? 'next' : 'later';
  }
  function monthOf(day) { return (day.slice(0, 4) === C.today.slice(0, 4) ? '' : day.slice(0, 4) + '年') + +day.slice(5, 7) + '月'; }
  /* 开始前的小标签：今天用醒目的绿底，其他用浅绿底 */
  function leftTag(day, s) {
    var d = C.diff(day), m = Math.ceil((C.when(day, s) - C.now()) / 6e4);
    if (d <= 0) return ['还有 ' + (m < 60 ? m + ' 分钟' : Math.floor(m / 60) + ' 小时'), 'now'];
    return [d === 1 ? '明天开始' : '还有 ' + d + ' 天', 'soon'];
  }

  /* ---------- 2. 两种来源整理成同一种卡片 ---------- */
  /* 我报名的 */
  function fromSignup(a) {
    var live = a.status === 'up' && C.past(a.date, a.s), tags;
    if (a.status === 'up') tags = (a.wait ? [['候补中', 'wait']] : []).concat([live && !a.wait ? ['进行中', 'live'] : live ? null : leftTag(a.date, a.s)]);
    else if (a.status === 'ended') tags = [a.st === 'review' ? ['待评价', 'review'] : [a.reviewed ? '已评价' : '已结束', 'mute']];
    else tags = [[{ refund: '退款中', refunded: '已退款', refundfail: '退款失败' }[a.st] || '已取消', 'mute']];
    return {
      attr: 'data-my-action="signup" data-my-id="' + esc(a.id) + '"', group: a.status === 'up' ? weekOf(a.date) : a.status,
      date: a.date, s: a.s, e: a.e, title: a.title, place: a.place, tags: tags.filter(Boolean),
      meta: [a.sport, a.group === a.sport ? '' : a.group, a.people + ' 人'].filter(Boolean).join(' · '),
      note: a.status === 'up' && a.wait ? (a.pos ? '候补第 ' + a.pos + ' 位，' : '') + '有名额会通知你' : ''
    };
  }
  /* 我发起的：自己发布的组局、活动、赛事 */
  function fromMade(it) {
    var ph = NN.juniu.phase(it), tags = ph === 'over' ? [['已结束', 'mute']] : ph === 'live' ? [['进行中', 'live']]
      : [ph === 'closed' ? ['报名截止', 'mute'] : ['报名中', 'open'], leftTag(it.date, it.s)];
    return {
      attr: 'data-ev="' + esc(it.id) + '"', group: ph === 'over' ? 'ended' : weekOf(it.date),
      date: it.date, s: it.s, e: it.e, title: it.title, place: it.place, tags: tags,
      meta: [it.sport, NN.juniu.typeLabel(it.type), '已报 ' + it.n + '/' + it.cap + ' 人'].filter(Boolean).join(' · '), note: ''
    };
  }
  function rows(q) {
    if (filter !== 'made') return M.signupList(filter, q).map(fromSignup);
    return NN.juniu.items.filter(function (it) { return it.mine && (!q || (it.title + ' ' + it.sport + ' ' + it.place).toLowerCase().indexOf(q.toLowerCase()) >= 0); }).map(fromMade);
  }

  /* ---------- 3. 画出来 ---------- */
  function card(r) {
    var say = r.title + '，' + C.long(r.date) + ' ' + r.s + '到' + r.e + '，' + r.place + '，' + r.tags.map(function (t) { return t[0]; }).join('，');
    return '<button class="my-plan-card" ' + r.attr + ' aria-label="' + esc(say) + '">' +
      '<span class="my-plan-top"><time>' + r.s + '–' + r.e + '</time><span class="my-plan-tags">' + r.tags.map(function (t) { return '<i class="tag is-' + t[1] + '">' + t[0] + '</i>'; }).join('') + '</span></span>' +
      '<strong>' + esc(r.title) + '</strong>' +
      '<span class="my-plan-place">' + U.image('assets/icons/mappin-16.svg') + '<span>' + esc(r.place) + '</span></span>' +
      '<span class="my-plan-meta">' + esc(r.meta) + U.image('assets/mine/chevron16.svg') + '</span>' +
      (r.note ? '<span class="my-plan-note">' + esc(r.note) + '</span>' : '') + '</button>';
  }
  /* 同一天的几场共用左边一个日期 */
  function days(list) {
    var html = '', day = '';
    list.forEach(function (r) {
      if (r.date !== day) {
        html += (day ? '</div></div>' : '') + '<div class="my-plan-day' + (C.diff(r.date) === 0 ? ' is-today' : '') + '"><div class="my-plan-date"><span>' + (C.diff(r.date) === 0 ? '今天' : C.week(r.date)) + '</span><b>' + +r.date.slice(8) + '</b><span>' + +r.date.slice(5, 7) + '月</span></div><div class="my-plan-cards">';
        day = r.date;
      }
      html += card(r);
    });
    return html + (day ? '</div></div>' : '');
  }
  function section(key, title, list) {
    var past = key === 'ended' || key === 'cancelled';
    list.sort(function (a, b) { return (a.date + a.s < b.date + b.s ? -1 : 1) * (past ? -1 : 1); });   // 没开始的先看最近一场，过去的先看最新一场
    return '<section class="my-plan-group' + (past ? ' is-past' : '') + '"><h2>' + title + '<small>' + list.length + ' 场</small></h2>' + days(list) + '</section>';
  }
  function html(q) {
    var list = rows(q);
    if (!list.length) {
      if (q) return '<div class="my-empty">' + U.image('assets/notes/draft.svg') + '<p>没有找到「' + esc(q) + '」相关的报名</p><button class="my-outline" data-my-action="signup-clear">清空搜索</button></div>';
      return filter === 'made' ? U.empty('还没有发起过组局或活动', 'niuniu:act', '去牛牛发布') : U.empty(EMPTY[filter], 'niuniu:act', '发现活动');
    }
    if (filter === 'ended' || filter === 'cancelled') {                       // 上面的分类已经写了状态，这里改成按月份分
      var months = [];
      list.forEach(function (r) { var m = r.date.slice(0, 7); if (months.indexOf(m) < 0) months.push(m); });
      return months.sort().reverse().map(function (m) { return section(filter, monthOf(m + '-01'), list.filter(function (r) { return r.date.slice(0, 7) === m; })); }).join('');
    }
    return GROUPS.map(function (g) { var part = list.filter(function (r) { return r.group === g[0]; }); return part.length ? section(g[0], g[1], part) : ''; }).join('');
  }
  function render() {
    var next = html($('mySignupSearch').value.trim());
    if (next === shown) return;                                               // 内容没变就不重画，iPhone 上从详情返回不会闪
    shown = next;
    $('mySignupList').innerHTML = next;
  }

  U.hook('mysignups', render);
  M.filters.signups = function (key) { filter = key; render(); };
  $('mySignupSearch').addEventListener('input', render);
  M.actions.signup = function (button) { NN.orders.open(button.getAttribute('data-my-id')); };   // 报名也是订单，点开看订单详情
  M.actions['signup-clear'] = function () { $('mySignupSearch').value = ''; render(); };
})();
