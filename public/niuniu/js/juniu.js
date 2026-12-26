/* =========================================================
   牛牛页「活动」栏 · 活动广场（原来的聚牛页）
   1. 示例内容（组局 / 活动 / 赛事）  2. 条件判断  3. 列表
   4. 类型下拉菜单（滑出、跟手亮条、松开换勾、原路缩回）
   5. 筛选弹层  6. 日期条和日历弹层
   三种条件一起生效：下拉菜单选类型、日期条选哪天、筛选弹层选其他条件
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var CLUB = NN.clubData;
  function $(id) { return document.getElementById(id); }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  var app = $('app');
  var page = NN.pages.niuniu;

  /* ---------- 0. 日期：「今天」是手机上的真实日期（见 clock.js），能看今天起 30 天 ---------- */
  var CK = NN.clock;
  var TODAY = CK.today, LAST = CK.at(29);
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + p2(m) + '-' + p2(d); }
  function parts(s) { var a = s.split('-'); return { y: +a[0], m: +a[1], d: +a[2] }; }
  var week = CK.week, addDay = CK.add, md = CK.md;                              // 周二 / 加几天 / 12.10
  function longDay(s) { var a = parts(s); return a.m + '月' + a.d + '日 ' + week(s); }
  function relDay(s) { return s === TODAY ? '今天' : s === addDay(TODAY, 1) ? '明天' : ''; }

  /* ---------- 1. 示例内容 ---------- */
  var TYPES = [{ key: 'all', label: '全部' }, { key: 'game', label: '组局' }, { key: 'act', label: '活动' }, { key: 'match', label: '赛事' }];
  function typeLabel(k) { return TYPES.filter(function (t) { return t.key === k; })[0].label; }
  var I = 'assets/img/', C = 'assets/club/';
  /* 日期写法：D(2) = 今天起第 2 天；周末的场次一定落在周六、周日。前三天每天都有组局、活动、赛事 */
  var D = CK.at, SAT = CK.next(6, 1), SUN = CK.next(0, 1), E3 = CLUB.dates.e3, NEWYEAR = (+TODAY.slice(0, 4) + 1) + '-01-01';
  // 类型, 标题, 运动, 日期, 开始, 结束, 地点, 距离 km, 发起人, 已报, 名额, 价格, 水平, 玩过人数, 封面, 封面取景
  var ROWS = [
    ['match', '3V3 篮球街头赛', '篮球', D(0), '18:30', '21:30', '星跃篮球馆', 2.1, '牛牛运动', 36, 48, 60, '高手', '2100+', I + 'venue-xingyue.jpg', '30% 50%'],
    ['game', '羽毛球双打差一人', '羽毛球', D(0), '19:30', '21:30', '妞妞羽毛球馆', 4.3, '阿凯', 3, 4, 35, '进阶', '9999+', I + 'vd-hero.jpg'],
    ['act', week(D(0)) + '羽毛球畅打', '羽毛球', D(0), '20:00', '22:00', '国展体育公园', 2.6, '阿伟', 18, 24, 45, '新手', '9999+', I + 'act-badminton-cover.jpg'],

    ['match', '羽毛球新秀单打赛', '羽毛球', D(1), '18:30', '21:30', '妞妞羽毛球馆', 4.3, '妞妞羽毛球馆', 14, 32, 50, '新手', '9999+', I + 'banner-badminton.jpg', '66% 50%'],
    ['game', (CK.wd(D(1)) % 6 ? '下班' : '周末') + '篮球 3V3', '篮球', D(1), '19:00', '21:00', '星跃篮球馆', 2.1, '大伟', 5, 6, 0, '新手', '2100+', I + 'note-hoop.jpg'],
    ['act', week(D(1)) + '滨江慢跑', '跑步', D(1), '19:30', '20:30', '西岸滨江 · 龙腾大道', 3.4, '小乔', 22, 30, 0, '新手', '1200+', C + 'photo-nightrun.jpg', '72% 50%'],

    ref('act', 'badminton', 'b1', '羽毛球', 'MoFish', '新手', '9999+', I + 'act-badminton-cover.jpg'),
    ref('act', 'night', 'a1', '跑步', '', '新手', '1200+', I + 'act-run-cover.jpg'),
    ['game', '网球对拉找搭子', '网球', D(2), '18:00', '20:00', '徐汇网球中心 · 1 号场', 4.2, '小鹿', 1, 2, 60, '进阶', '860+', I + 'note-tennis.jpg'],
    ['game', '匹克球四人局', '匹克球', D(2), '19:00', '20:30', '闵行体育公园', 9.6, '豆豆', 4, 4, 40, '新手', '640+', C + 'cover-pickle.jpg'],
    ['match', '羽毛球双打争霸赛', '羽毛球', D(2), '18:30', '22:00', '妞妞羽毛球馆', 4.3, '妞妞羽毛球馆', 28, 32, 80, '高手', '9999+', I + 'vd-hero.jpg'],

    ref('act', 'morning', 'r1', '跑步', '', '新手', '1200+', C + 'photo-sunrise.jpg', '60% 50%'),
    ref('act', 'track', 'k2', '跑步', '', '进阶', '1200+', C + 'photo-track.jpg', '42% 50%'),
    ['game', week(D(3)) + '羽毛球双打局', '羽毛球', D(3), '20:00', '22:00', '国展体育公园', 2.6, 'Luna', 2, 4, 30, '新手', '9999+', I + 'act-badminton-cover.jpg'],

    ref('act', 'tennis', 't1', '网球', '', '新手', '860+', I + 'act-tennis.jpg'),
    ref('game', 'hoop', 'h1', '篮球', '老周', '进阶', '2100+', I + 'vd-photo-3.jpg'),
    ref('game', 'soccer', 's1', '足球', '小满', '新手', '1800+', I + 'banner-football.jpg', '72% 50%'),
    ['match', '业余足球五人赛', '足球', SUN, '13:00', '17:00', '源深体育中心', 4.5, '牛牛运动', 40, 40, 100, '进阶', '1800+', I + 'note-stadium.jpg'],
    ref('act', 'pickle', 'k1', '匹克球', '', '新手', '640+', C + 'cover-pickle.jpg'),

    ref('match', 'night', 'e3', '跑步', '', '进阶', '1200+', C + 'photo-shoe.jpg'),
    ['match', '匹克球混双公开赛', '匹克球', addDay(SAT, 7), '10:00', '17:00', '闵行体育公园', 9.6, '牛牛运动', 22, 32, 88, '进阶', '640+', C + 'cover-pickle.jpg'],
    ['match', '新秀网球挑战赛', '网球', addDay(SUN, 7), '09:00', '17:00', '徐汇网球中心', 4.2, '徐汇网球中心', 11, 16, 120, '新手', '860+', I + 'act-tennis.jpg'],
    mineRow('act', 'badminton', '新手', '3600+'),
    mineRow('act', 'hold', '新手', '3600+'),
    mineRow('game', 'easy', '新手', '9999+'),
    mineRow('match', 'relay', '进阶', '9999+'),
    mineRow('act', 'run', '新手', '1200+'),
    ['act', '周末羽毛球友谊局', '羽毛球', addDay(SAT, 7), '19:00', '21:00', '唐镇体育公园', 4.8, '阿凯', 7, 8, 0, '新手', '3600+', I + 'venue-niuniu.jpg'],
    ['act', '元旦日出晨跑', '跑步', NEWYEAR, '06:30', '08:00', '徐汇滨江 · 龙美术馆', 3.8, '晨晨', 41, 100, 0, '新手', '1200+', C + 'photo-sunrise.jpg', '60% 50%']
  ];
  /* 俱乐部里已经有的活动、赛事：时间、地点、价格、人数直接读俱乐部那一份，两边报名后人数一起变 */
  function ref(type, club, id, sport, org, level, played, cover, pos) {
    var c = CLUB.byId[club], src = (id.charAt(0) === 'e' ? c.events : c.acts).filter(function (x) { return x.id === id; })[0], t = src.time.split('–');
    var row = [type, src.title, sport, src.iso, t[0], t[1], src.place, src.km || c.km, org || c.name, 0, 0, src.price, level, played, cover, pos];
    row.src = src; row.club = club; row.act = id;
    return row;
  }
  /* 我已经报名的几场（订单中心里有记录）：活动栏里也能看到，取消后人数跟着变 */
  function mineRow(type, key, level, played) {
    var o = NN.store.byKey(key), row = [type, o.name, o.sport, o.date, o.s, o.e, o.place, o.km, o.org, o.n, o.cap, o.total, level, played, o.img];
    row.order = o;
    return row;
  }
  /* 报名分组：收费的活动分早鸟票、正常票；免费活动分新手组、进阶组；组局、赛事只有一组 */
  function makeGroups(it, n, cap) {
    var c, e;
    if (it.type === 'act' && it.price) {
      c = Math.max(3, Math.round(cap / 3)); e = n >= cap ? c : Math.min(c - 1, n);
      return [{ name: '早鸟票', n: e, cap: c, price: Math.round(it.price * 0.8) }, { name: '正常票', n: n - e, cap: cap - c, price: it.price }];
    }
    if (it.type === 'act' && cap >= 12) {
      c = Math.round(cap / 3); e = n >= cap ? c : Math.min(c, Math.round(n / 3));
      return [{ name: '新手组', n: n - e, cap: cap - c, price: 0 }, { name: '进阶组', n: e, cap: c, price: 0 }];
    }
    return [{ name: it.type === 'match' ? '公开组' : it.type === 'game' ? '一起上车' : '全部水平', n: n, cap: cap, price: it.price }];
  }
  function sum(list, k) { return list.reduce(function (s, g) { return s + g[k]; }, 0); }
  /* 普通场次（不是俱乐部的）：人数由各组加起来 */
  function ready(it, groups) {
    it.groups = groups;
    Object.defineProperty(it, 'n', { enumerable: true, configurable: true, get: function () { return sum(it.groups, 'n'); } });
    Object.defineProperty(it, 'cap', { enumerable: true, configurable: true, get: function () { return sum(it.groups, 'cap'); } });
    return it;
  }
  var ITEMS = ROWS.map(function (a, i) {
    var it = { id: 'j' + i, type: a[0], title: a[1], sport: a[2], date: a[3], s: a[4], e: a[5], place: a[6], km: a[7], org: a[8], price: a[11], level: a[12], played: a[13], cover: a[14], pos: a[15] || '' };
    if (a.src) {
      it.src = a.src; it.club = a.club; it.act = a.act;
      Object.defineProperty(it, 'n', { enumerable: true, get: function () { return a.src.groups ? sum(a.src.groups, 'signed') : a.src.signed; } });
      Object.defineProperty(it, 'cap', { enumerable: true, get: function () { return a.src.groups ? sum(a.src.groups, 'cap') : a.src.cap; } });
    } else if (a.order) {
      it.order = a.order.id; it.joined = 0; a.order.ref = { ev: it.id };
      ready(it, [{ name: a.order.group, n: a[9], cap: a[10], price: a[11] }]);
    } else ready(it, makeGroups(it, a[9], a[10]));
    return it;
  }).filter(function (it) { return it.date <= LAST; });
  function sortItems() { ITEMS.sort(function (a, b) { return a.date === b.date ? 0 : a.date < b.date ? -1 : 1; }); }   // 同一天按上面的先后（第三天保持设计稿的卡片顺序）
  sortItems();
  function get(id) { return ITEMS.filter(function (it) { return it.id === id; })[0]; }
  /* 报名截止：赛事是前一天中午（后天以后的场次），活动提前 2 小时，组局提前半小时 */
  function deadline(it) {
    if (it.until) return CK.when(it.until.slice(0, 10), it.until.slice(11));
    if (it.type === 'match' && CK.diff(it.date) >= 2) return CK.when(addDay(it.date, -1), '12:00');
    return new Date(CK.when(it.date, it.s).getTime() - (it.type === 'game' ? 18e5 : 72e5));
  }
  /* 场次进行到哪了：before 报名中 / closed 报名截止、还没开始 / live 进行中 / over 已结束 */
  function phase(it) { return CK.past(it.date, it.e) ? 'over' : CK.past(it.date, it.s) ? 'live' : !it.src && CK.now() > deadline(it) ? 'closed' : 'before'; }
  /* 我和这一场的关系：mine 我发起的 / pay 待付款 / wait 候补中 / in 已报名 / 空 没报名 */
  function orderOf(it) { var id = it.src ? it.src.order : it.order; return id ? NN.store.get(id) : null; }
  function stateOf(it) {
    if (it.mine) return 'mine';
    var o = orderOf(it);
    return !o || (o.st !== 'use' && o.st !== 'pay') ? '' : o.st === 'pay' ? 'pay' : o.wait ? 'wait' : 'in';
  }
  function priceText(it) {
    if (it.fee === 'aa') return '预计 ¥' + it.price + '–' + it.most;
    if (it.src) return it.price ? '¥' + it.price : '免费';
    var open = it.groups.filter(function (g) { return g.n < g.cap; }), p = (open.length ? open : it.groups).map(function (g) { return g.price; });
    var lo = Math.min.apply(null, p);
    return lo ? '¥' + lo + (lo < Math.max.apply(null, p) ? ' 起' : '') : '免费';
  }
  /* 取消报名、超时没付款：名额还回去 */
  NN.store.onCancel(function (o) {
    var it = o.ref && o.ref.ev && get(o.ref.ev);
    if (!it || it.order !== o.id) return;
    if (!o.wait) it.groups[it.joined].n -= 1;
    it.order = null; it.joined = null;
  });

  /* ---------- 2. 条件 ---------- */
  function emptyF() { return { sport: [], time: [], dist: 0, fee: '', level: '', open: false }; }
  function cloneF(f) { return { sport: f.sport.slice(), time: f.time.slice(), dist: f.dist, fee: f.fee, level: f.level, open: f.open }; }
  var S = { type: 'all', date: D(2), F: emptyF() };              // 默认停在后天，和设计稿一样是第三个日期
  var FEE = { free: '免费', 50: '50 元内', 100: '100 元内' };
  var LEVEL = { '新手': '新手友好', '进阶': '进阶', '高手': '高手' };

  function slot(it) { var h = parseInt(it.s, 10); return h < 12 ? '上午' : h < 18 ? '下午' : '晚上'; }
  function match(it, type, date, F) {
    if (type !== 'all' && it.type !== type) return false;
    if (date && it.date !== date) return false;
    if (F.sport.length && F.sport.indexOf(it.sport) < 0) return false;
    if (F.time.length && F.time.indexOf(slot(it)) < 0) return false;
    if (F.dist && it.km > F.dist) return false;
    if (F.fee && it.price > (F.fee === 'free' ? 0 : +F.fee)) return false;
    if (F.level && it.level && it.level !== F.level) return false;          // 不限水平的场次，选哪个水平都能看到
    if (F.open && (it.n >= it.cap || phase(it) !== 'before')) return false;
    return true;
  }
  function find(type, date, F) {
    var rows = ITEMS.filter(function (it) { return match(it, type, date, F); });
    return rows.filter(function (it) { return phase(it) !== 'over'; }).concat(rows.filter(function (it) { return phase(it) === 'over'; }));   // 已结束的排最后
  }
  function chipsOf(F) {
    var r = [];
    F.sport.forEach(function (v) { r.push({ k: 'sport', v: v, t: v }); });
    F.time.forEach(function (v) { r.push({ k: 'time', v: v, t: v }); });
    if (F.dist) r.push({ k: 'dist', t: F.dist + ' km 内' });
    if (F.fee) r.push({ k: 'fee', t: FEE[F.fee] });
    if (F.level) r.push({ k: 'level', t: F.level });
    if (F.open) r.push({ k: 'open', t: '有空位' });
    return r;
  }
  function dropChip(F, k, v) {
    if (k === 'sport' || k === 'time') F[k].splice(F[k].indexOf(v), 1);
    else F[k] = emptyF()[k];
  }

  /* ---------- 3. 列表 ---------- */
  var listEl = $('jnList'), chipsEl = $('jnChips'), countEl = $('jnCount'), filterBtn = $('jnFilter');
  var scroller = page.querySelector('.scroll'), feedEl = $('jnFeed');
  var X_SVG = '<svg viewBox="0 0 8 8" fill="none" aria-hidden="true"><path d="M1 1l6 6M7 1L1 7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';

  /* 右下角按钮：组局满员就是满员，没有候补；活动、赛事满员后可以候补；已经报名的直接去看订单 */
  function joinBtn(it, full, ph) {
    var st = stateOf(it), done = it.type === 'match' ? '已报名' : '已上车', oid = (orderOf(it) || {}).id;
    function off(t) { return '<span class="btn btn-on is-off">' + t + '</span>'; }
    function go(cls, t, attr) { return '<a class="btn btn-on tap ' + cls + '" role="button" ' + attr + '>' + t + '</a>'; }
    if (ph === 'over' || ph === 'live') return off(ph === 'over' ? '已结束' : '进行中');
    if (st === 'mine') return go('btn-outline', '我发起的', 'data-ev="' + it.id + '"');
    if (st === 'pay') return go('btn-primary', '去支付', 'data-order="' + oid + '"');
    if (st) return go('btn-outline', st === 'wait' ? '候补中' : done, 'data-order="' + oid + '"');
    if (ph === 'closed') return off('已截止');
    if (full && it.type === 'game') return off('已满员');
    return go(full ? 'btn-outline' : 'btn-primary', full ? '候补' : it.type === 'match' ? '报名' : '上车', 'data-ev-join="' + it.id + '"');
  }
  function card(it, i) {
    var full = it.n >= it.cap, isMatch = it.type === 'match', ph = phase(it);
    var club = CLUB.clubs.filter(function (c) { return c.name === it.org; })[0];
    var lazy = i > 1 ? ' loading="lazy"' : '';
    var over = { over: '已结束', live: '进行中', closed: '已截止' }[ph];
    return '<article class="act tap" data-ev="' + it.id + '" role="button" tabindex="0" aria-label="' + esc(it.title) + '，' + longDay(it.date) + ' ' + it.s + '">' +
      '<div class="cover"><img decoding="async"' + lazy + ' src="' + it.cover + '"' + (it.pos ? ' style="object-position:' + it.pos + '"' : '') + ' alt=""><p class="jn-type">' + typeLabel(it.type) + '</p></div>' +
      '<div class="info">' +
        '<div class="jn-g4">' +
          '<div class="t-row"><p class="fs16 w7">' + esc(it.title) + '</p>' +
            (over ? '<span class="status-pill is-over"><p>' + over + '</p></span>' : full ? '<span class="status-pill is-full"><p>已满员</p></span>'
              : '<span class="status-pill"><img src="assets/icons/status-dot.svg" style="width:3px;height:3px" alt=""><p>报名中</p></span>') + '</div>' +
          '<div class="line" style="gap:6px"><p class="w5 c-sec">#' + it.sport + '</p><p class="c-sec">' + (it.played ? it.played + ' 人玩过' : '刚刚发布') + '</p></div>' +
        '</div>' +
        '<div class="jn-g4">' +
          '<div class="line"><img src="assets/icons/calendar-14.svg" style="width:14px;height:14px" alt=""><p class="c-primary">' + md(it.date) + ' ' + week(it.date) + '&nbsp;&nbsp;' + it.s + '–' + it.e + '</p></div>' +
          '<div class="line"><img src="assets/icons/mappin-14b.svg" style="width:14px;height:14px" alt=""><p class="c-sec jn-place">' + esc(it.place) + '</p><p class="c-sec jn-km">' + it.km + ' km</p></div>' +
        '</div>' +
        '<div class="jn-g8">' +
          '<div class="org' + (club ? ' tap cl-org-link" data-cl="open-club" data-id="' + club.id + '" role="button" aria-label="查看' + esc(it.org) + '"' : '"') + '><span class="logo"><img src="assets/img/org-logo.png" alt=""></span><p class="who w5">' + esc(it.org) + '</p><p class="fs12 c-sec">发起</p></div>' +
          '<div class="act-row"><div><p><span class="fs14 w7">' + it.n + '/' + it.cap + '</span><span class="fs12 c-sec"> 人已' + (isMatch ? '报名' : '上车') + '</span></p>' +
            '<p class="fs12 c-sec">' + priceText(it) + ' · ' + (LEVEL[it.level] || '不限水平') + '</p></div>' +
            joinBtn(it, full, ph) + '</div>' +
        '</div>' +
      '</div></article>';
  }

  /* 没有结果：告诉用户卡在哪个条件，并给出放宽后一定有内容的按钮 */
  function emptyHTML() {
    var what = S.type === 'all' ? '场次' : typeLabel(S.type), hasF = chipsOf(S.F).length > 0, b = [];
    function add(act, text, n) { if (n && b.length < 2) b.push('<button class="btn ' + (b.length ? 'btn-outline' : 'btn-primary') + ' tap" data-jn="' + act + '">' + text + '（' + n + ' 场）</button>'); }
    if (S.date) add('all-date', '看全部日期', find(S.type, '', S.F).length);
    if (hasF) add('clear', '清除筛选', find(S.type, S.date, emptyF()).length);
    if (S.type !== 'all') add('all-type', '看全部类型', find('all', S.date, S.F).length);
    if (!b.length) b.push('<button class="btn btn-primary tap" data-jn="reset">清除所有条件</button>');
    var where = S.date ? (relDay(S.date) || longDay(S.date)) : '';
    return '<div class="jn-empty"><i><img src="assets/map/empty.svg" alt=""></i>' +
      '<p class="fs16 w7">' + where + '没有' + (hasF ? '符合条件的' : '') + what + '</p>' +
      '<p class="fs12 c-sec">放宽一个条件，看看其他场次</p><div class="ops">' + b.join('') + '</div></div>';
  }

  function render(animate) {
    var rows = find(S.type, S.date, S.F), chips = chipsOf(S.F);
    countEl.textContent = '共 ' + rows.length + ' 场' + (S.type === 'all' ? '' : typeLabel(S.type));
    filterBtn.classList.toggle('is-on', chips.length > 0);
    $('jnFilterText').textContent = chips.length ? '筛选 ' + chips.length : '筛选';
    filterBtn.setAttribute('aria-label', chips.length ? '筛选，已选 ' + chips.length + ' 项' : '筛选');
    chipsEl.hidden = !chips.length;
    chipsEl.innerHTML = chips.map(function (c) {
      return '<button data-k="' + c.k + '" data-v="' + (c.v || '') + '" aria-label="去掉「' + c.t + '」">' + c.t + X_SVG + '</button>';
    }).join('');
    listEl.innerHTML = rows.length
      ? rows.map(card).join('')
      : emptyHTML();
    paintDates(animate);
    if (animate) {
      NN.pageScrollTop(scroller, 0);
      if (!NN.reduced() && feedEl.animate) listEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: NN.EASE_OUT });
    }
  }

  chipsEl.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    dropChip(S.F, b.getAttribute('data-k'), b.getAttribute('data-v'));
    render(true);
  });
  listEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-jn]');
    if (!b) return;
    var a = b.getAttribute('data-jn');
    if (a === 'all-date' || a === 'reset') S.date = '';
    if (a === 'clear' || a === 'reset') S.F = emptyF();
    if (a === 'all-type' || a === 'reset') { S.type = 'all'; setLabel(); }
    render(true);
  });

  /* ---------- 4. 类型下拉菜单：全部 / 组局 / 活动 / 赛事 ----------
     页签平时写「活动」，选了组局、赛事就换成对应的名字。先点一下切到这一栏，已经在这一栏时再点才展开菜单。
     按下按钮就滑出（按住不放可以直接滑到选项上，松开即选中）；
     面板大小由弹簧驱动，和底部导航同一组参数，到位时轻轻弹一下；
     点一下某个选项：绿色选中块用和底部导航完全相同的弹簧滑过去（跑快时略拉长、到站轻轻回弹），
     块到站时文字和勾才换过去，弹完再收起菜单、换列表；
     关闭时用同一条路径缩回按钮，不回弹；中途再点会从当前位置接着走。 */
  var btn = page.querySelector('.niu-act-tab'), labelEl = $('jnTypeLabel');
  var menu = $('jnMenu'), panel = $('jnMenuPanel'), bar = $('jnMenuBar'), back = $('jnMenuBack');
  var ROW = 44, PAD = 6, W = 148, H = PAD * 2 + ROW * TYPES.length;
  var W0 = 56, H0 = 20, RISE = 22;               // 收起时的大小，以及藏进按钮里的高度
  var K_OPEN = 420, Z_OPEN = 0.72, K_CLOSE = 560, Z_CLOSE = 1;
  var K_BAR = 420, Z_BAR = 0.72;                  // 绿色选中块：和底部导航同一组弹簧（硬度、阻尼）
  var CLOSE_AFTER = 340;                          // 点选后等选中块滑到、弹完再缩回
  var TAP_SLOP = 6;                               // 手指挪动超过这么多才算「拖」，否则算「点」

  $('jnMenuList').innerHTML = TYPES.map(function (t, i) {
    return '<div class="it" role="menuitemradio" tabindex="-1" data-i="' + i + '" style="--i:' + i + '"><span>' + t.label + '</span>' +
      '<svg class="ck" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.2 8.4l3.2 3.2 6.4-7" stroke="#111" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';
  }).join('');
  var rows = $('jnMenuList').children;

  var M = { open: false, p: 0, v: 0, to: 0, raf: 0, last: 0, busy: false, timer: 0 };
  var B = { y: 0, v: 0, to: 0, off: 0, mode: 'rest', tau: 0.045 };      // 亮条：y 是顶边位置；follow 跟手 / spring 弹到位 / rest 不动
  function curIndex() { for (var i = 0; i < TYPES.length; i++) if (TYPES[i].key === S.type) return i; return 0; }

  function paintPanel() {
    var p = Math.max(0, M.p), q = Math.min(1, p);
    panel.style.width = (W0 + (W - W0) * q).toFixed(2) + 'px';
    panel.style.height = (H0 + (H - H0) * p).toFixed(2) + 'px';
    panel.style.transform = 'translate3d(-50%,' + (-(1 - q) * RISE).toFixed(2) + 'px,0)';
    panel.style.opacity = Math.min(1, p / 0.22).toFixed(3);
  }
  var BAR_MAX = (TYPES.length - 1) * ROW;
  function paintBar() {
    // 同底部导航：跑得快时沿滑动方向略拉长、另一边略变扁；到两头不出界，改成轻轻压扁
    var y = B.y, v = B.mode === 'spring' ? B.v : 0;
    var sy = 1 + Math.min(0.28, Math.abs(v) * 0.00013), sx = 1 - (sy - 1) * 0.35;
    if (y < 0 || y > BAR_MAX) {
      var over = y < 0 ? -y : y - BAR_MAX;
      y = y < 0 ? 0 : BAR_MAX;
      sy = Math.max(0.9, 1 - over / 60); sx = 1 + over / 120;
    }
    bar.style.transform = 'translate3d(0,' + y.toFixed(2) + 'px,0) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')';
  }
  function step(o, to, k, z, dt) { o.v += (-k * (o.x - to) - 2 * z * Math.sqrt(k) * o.v) * dt; o.x += o.v * dt; }
  function tick(now) {
    var dt = Math.min(0.032, (now - M.last) / 1000) || 0.016, n = Math.max(1, Math.round(dt * 240)), h = dt / n, i, o;
    M.last = now;
    var closing = M.to === 0;
    o = { x: M.p, v: M.v };
    for (i = 0; i < n; i++) step(o, M.to, closing ? K_CLOSE : K_OPEN, closing ? Z_CLOSE : Z_OPEN, h);
    M.p = o.x; M.v = o.v;
    var restP = Math.abs(M.p - M.to) < 0.002 && Math.abs(M.v) < 0.02;
    if (restP) { M.p = M.to; M.v = 0; }
    paintPanel();
    if (B.mode === 'follow') { B.off *= Math.exp(-dt / B.tau); B.y = B.to + B.off; paintBar(); }
    else if (B.mode === 'spring') {
      o = { x: B.y, v: B.v };
      for (i = 0; i < n; i++) step(o, B.to, K_BAR, Z_BAR, h);
      B.y = o.x; B.v = o.v;
      if (B.arrive && Math.abs(B.y - B.from) >= Math.abs(B.to - B.from) * 0.7) { var f = B.arrive; B.arrive = null; f(); }
      if (Math.abs(B.y - B.to) < 0.15 && Math.abs(B.v) < 4) { B.y = B.to; B.v = 0; B.mode = 'rest'; }
      paintBar();
    }
    if (restP && closing) { M.raf = 0; finishClose(); return; }
    if (restP && (B.mode === 'rest' || (B.mode === 'follow' && Math.abs(B.off) < 0.1))) { M.raf = 0; return; }
    M.raf = requestAnimationFrame(tick);
  }
  function wake() { if (!M.raf) { M.last = performance.now(); M.raf = requestAnimationFrame(tick); } }

  function markRows() {
    var c = curIndex();
    each(rows, function (r, i) { r.classList.toggle('is-checked', i === c); r.setAttribute('aria-checked', String(i === c)); });
  }
  function hot(i) { each(rows, function (r, k) { r.classList.toggle('is-hot', k === i); }); }
  function place() {
    // 用按钮在屏幕上的实际位置来定位（手机全屏时整页会上移、缩放）
    var a = menu.getBoundingClientRect(), b = btn.getBoundingClientRect(), s = NN.scale();
    panel.style.left = ((b.left + b.width / 2 - a.left) / s).toFixed(2) + 'px';
    panel.style.top = ((b.bottom - a.top) / s + 2).toFixed(2) + 'px';
  }
  function setOpen(on) {
    M.open = on;
    btn.classList.toggle('is-open', on);
    btn.setAttribute('aria-expanded', String(on));
    menu.classList.toggle('is-open', on);
    M.to = on ? 1 : 0;
    if (NN.reduced()) {                      // 减少动态效果：不滑动，只淡入淡出（样式里处理）
      M.p = 1; M.v = 0; paintPanel();
      if (on) menu.classList.add('is-shown'); else setTimeout(function () { if (!M.open) finishClose(); }, 180);
      return;
    }
    menu.classList.add('is-shown');
    wake();
  }
  function openMenu() {
    G = null;                                     // 上一次手势万一没收到松手，这里清掉，避免菜单点不动
    if (M.open) return;
    M.openedAt = Date.now();
    clearTimeout(M.timer);
    M.busy = false;
    if (!menu.classList.contains('is-shown')) {   // 从完全收起开始；正在缩回时再按，就接着当前大小张开
      place();
      M.p = 0; M.v = 0;
      paintPanel();
      void menu.offsetWidth;
    }
    markRows();
    hot(curIndex());
    B.mode = 'rest'; B.y = B.to = curIndex() * ROW; B.v = 0; paintBar();
    setOpen(true);
  }
  function closeMenu() { if (M.open) setOpen(false); }
  function finishClose() { menu.classList.remove('is-shown'); M.busy = false; }
  function closeNow() {
    clearTimeout(M.timer);
    if (M.raf) { cancelAnimationFrame(M.raf); M.raf = 0; }
    if (!menu.classList.contains('is-shown')) return;
    M.open = false; M.p = M.v = M.to = 0;
    btn.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false');
    menu.classList.remove('is-open'); setLabel();
    finishClose();
  }

  /* 手指在第几行；超出面板一点点仍算边上那一行，离远了算「不选」（返回 -1） */
  function rowAt(e) {
    var r = $('jnMenuList').getBoundingClientRect(), s = NN.scale();
    var x = (e.clientX - r.left) / s, y = (e.clientY - r.top) / s, HT = ROW * TYPES.length;
    if (x < -28 || x > r.width / s + 28 || y < -PAD || y > HT + 24) return { i: -1, y: y };
    return { i: Math.max(0, Math.min(TYPES.length - 1, Math.floor(y / ROW))), y: y };
  }
  /* 亮条跟着手指走，经过每一行中间时稍微「慢」一点；手指停住时，亮条靠到最近的一行，不会卡在两行中间 */
  function follow(e, first) {
    var at = rowAt(e), c = curIndex(), to;
    if (at.i < 0) to = c * ROW;
    else {
      var u = Math.max(-0.5, Math.min(0.5, at.y / ROW - at.i - 0.5));
      to = (at.i + (u < 0 ? -1 : 1) * 0.5 * Math.pow(Math.abs(2 * u), 2.2)) * ROW;
      to = Math.max(0, Math.min((TYPES.length - 1) * ROW, to));
    }
    var jump = first || B.mode !== 'follow' || B.docked || (at.i < 0) !== B.out;
    B.out = at.i < 0; B.docked = false; B.tau = 0.045;
    clearTimeout(B.timer);
    if (at.i >= 0) B.timer = setTimeout(function () { dock(at.i); }, 90);
    if (jump) B.off = B.y - to;                // 从当前位置平滑追上手指，不瞬移
    B.to = to; B.mode = 'follow';
    if (NN.reduced()) { B.off = 0; B.y = to; B.mode = 'rest'; paintBar(); } else wake();
    hot(at.i < 0 ? c : at.i);
    return at.i;
  }
  function dock(i) {                            // 手指停住了
    if (!G || B.mode !== 'follow') return;
    B.off = B.y - i * ROW; B.to = i * ROW; B.tau = 0.06; B.docked = true;
    wake();
  }
  /* 选中块弹到第 i 行；onArrive：块走过七成路程（看上去「到站」）时再执行，和底部导航文字变色的节奏一致 */
  function settle(i, onArrive) {
    clearTimeout(B.timer);
    if (B.mode !== 'spring') B.v = 0;           // 正在弹的话保留速度，从当前位置接着走
    B.from = B.y; B.to = i * ROW; B.mode = 'spring';
    if (B.arrive) { var prev = B.arrive; B.arrive = null; prev(); }
    if (NN.reduced() || Math.abs(B.to - B.from) < 0.5) {
      if (NN.reduced()) { B.y = B.to; B.v = 0; B.mode = 'rest'; paintBar(); } else wake();
      hot(i); if (onArrive) onArrive();
      return;
    }
    if (onArrive) B.arrive = function () { hot(i); onArrive(); }; else hot(i);
    wake();
  }
  function pick(i) {
    if (M.busy) return;
    M.busy = true;
    var changed = TYPES[i].key !== S.type;
    S.type = TYPES[i].key;
    settle(i, markRows);                        // 块到站时才换勾
    M.timer = setTimeout(function () {
      closeMenu();
      if (changed) { swapLabel(); render(true); }
    }, NN.reduced() ? 200 : CLOSE_AFTER);
  }
  function tabText() { return S.type === 'all' ? '活动' : typeLabel(S.type); }
  function setLabel() { labelEl.textContent = tabText(); nameTab(); }
  function nameTab() { btn.setAttribute('aria-label', S.type === 'all' ? '活动' : '活动，只看' + typeLabel(S.type)); }
  function swapLabel() {
    var t = tabText();
    nameTab();
    if (labelEl.textContent === t) return;
    if (NN.reduced() || !labelEl.animate) { labelEl.textContent = t; return; }
    // 面板快缩回按钮时，按钮上的字换成新选的
    labelEl.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(6px)' }], { duration: 110, easing: NN.EASE_OUT, fill: 'forwards' }).onfinish = function () {
      this.cancel();
      labelEl.textContent = t;
      labelEl.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: NN.EASE_OUT });
    };
  }

  /* 手势：在按钮上按下，或在菜单里按下 */
  var G = null, lastDown = 0;
  function down(e, src) {
    if (G && G.id !== e.pointerId) G = null;    // 上一根手指早就抬起了（松手没收到），不让它卡住
    if (e.button || G || M.busy) return;
    G = { id: e.pointerId, src: src, over: -1, drag: false, x: e.clientX, y: e.clientY };
    try { src.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    if (src === panel) { lastDown = Date.now(); G.over = rowAt(e).i; }
  }
  function move(e) {
    if (!G || e.pointerId !== G.id) return;
    if (!G.drag) {
      if (G.src === panel) {                    // 在菜单里按下：挪动超过一点点才算拖，亮条开始跟手
        var s = NN.scale();
        if (Math.abs(e.clientX - G.x) / s < TAP_SLOP && Math.abs(e.clientY - G.y) / s < TAP_SLOP) return;
      } else if (rowAt(e).i < 0) return;        // 从按钮一路滑下来，进到菜单里才开始跟手
      G.drag = true;
      G.over = follow(e, true);
      return;
    }
    G.over = follow(e);
  }
  function up(e) {
    if (!G || e.pointerId !== G.id) return;
    var g = G; G = null;
    if (!g.drag) {
      // 在菜单里点了一下：选中块用底部导航的弹簧滑过去；只是点了一下按钮：菜单留着
      if (g.src === panel && e.type === 'pointerup' && M.open) {
        var at = rowAt(e).i;
        if (at >= 0) pick(at);
      }
      return;
    }
    if (e.type === 'pointerup' && g.over >= 0) pick(g.over);
    else settle(curIndex());                    // 滑到外面松开：退回原来那一项，菜单不关
  }
  // 松手事件万一没送到按钮或菜单上（手机浏览器偶尔会这样），在整页上兜底收一下
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  btn.addEventListener('pointerdown', function (e) {
    if (e.button || btn.getAttribute('aria-selected') !== 'true') return;   // 正在看别的栏时，点它只是切过来
    openMenu();
    down(e, btn);
  });
  panel.addEventListener('pointerdown', function (e) { if (M.open && !echoOfTouch(e)) down(e, panel); });
  window.addEventListener('pointermove', move);   // 跟手、松手都在整页上听：手指滑到挡板上也不会丢
  /* 点外面取消。iPhone 上点一下「活动」，手指抬起后 Safari 还会在同一位置补发一次「鼠标」按下和抬起；
     这时菜单的挡板已经盖住了按钮，那次补发就落在挡板上，被当成「点外面」，菜单刚弹出就缩回去。
     所以只认：在挡板上按下、又在挡板上抬起的同一次点击，并且不是触摸后补发的那一次、也不是刚打开的一瞬间。 */
  var lastTouch = 0, backDown = null;
  window.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch' || e.pointerType === 'pen') lastTouch = Date.now(); }, true);
  window.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch' || e.pointerType === 'pen') lastTouch = Date.now(); }, true);
  function echoOfTouch(e) { return e.pointerType === 'mouse' && Date.now() - lastTouch < 800; }
  back.addEventListener('pointerdown', function (e) {
    backDown = (echoOfTouch(e) || Date.now() - (M.openedAt || 0) < 250) ? null : e.pointerId;
  });
  // 等这次点击结束再撤掉挡板，避免点到下面的卡片
  back.addEventListener('pointerup', function (e) {
    var ok = backDown !== null && e.pointerId === backDown && !echoOfTouch(e);
    backDown = null;
    if (ok && !M.busy) setTimeout(closeMenu, 30);
  });
  // 键盘和读屏：回车 / 空格打开，上下键移动，回车选中，Esc 取消
  btn.addEventListener('click', function (e) {
    if (e.detail === 0 && btn.getAttribute('aria-selected') === 'true') { if (M.open) closeMenu(); else openMenu(); }
  }, true);
  btn.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    if (btn.getAttribute('aria-selected') !== 'true') { btn.click(); return; }
    openMenu();
    rows[curIndex()].focus({ preventScroll: true });
  });
  menu.addEventListener('keydown', function (e) {
    var i = Array.prototype.indexOf.call(rows, document.activeElement);
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeMenu(); btn.focus({ preventScroll: true }); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      i = Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
      rows[i].focus({ preventScroll: true }); settle(i);
    } else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) { e.preventDefault(); pick(i); btn.focus({ preventScroll: true }); }
  });
  $('jnMenuList').addEventListener('click', function (e) {     // 读屏软件的「双击」没有手势，只有 click
    var it = e.target.closest('.it');
    // 读屏的双击；或者这次点击没有收到按下事件（个别手机浏览器），也照样选中
    if (it && M.open && (e.detail === 0 || (Date.now() - lastDown > 700 && Date.now() - lastTouch > 800))) pick(+it.getAttribute('data-i'));
  });

  /* ---------- 5. 筛选弹层 ---------- */
  var draft = emptyF(), okMode = '';
  var body = $('jfBody'), ok = $('jfOk'), openSw = $('jfOpen');
  /* 类型（活动 / 组局 / 赛事）也能在这里选，和顶部「活动」菜单是同一个条件：草稿里记在 draft.type，点「查看」才生效 */
  function dType() { return draft.type || 'all'; }
  function scopeText() { return S.date ? (relDay(S.date) ? relDay(S.date) + ' · ' + longDay(S.date) : longDay(S.date)) : '全部日期'; }
  function paintFilter() {
    $('jfTitle').textContent = dType() === 'all' ? '筛选活动广场' : '筛选' + typeLabel(dType());
    each(body.querySelectorAll('.nf-grid'), function (g) {
      var key = g.getAttribute('data-key'), multi = g.hasAttribute('data-multi');
      each(g.children, function (b) {
        var v = b.getAttribute('data-v'), on = multi ? (v ? draft[key].indexOf(v) >= 0 : !draft[key].length) : v === String(draft[key] || '');
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    });
    openSw.classList.toggle('is-on', draft.open);
    $('jfOpenRow').setAttribute('aria-checked', String(draft.open));
    // 按钮实时告诉用户有几场；当天没有但别的日期有，就直接带过去，不走进死胡同
    var n = find(dType(), S.date, draft).length, m = n || !S.date ? 0 : find(dType(), '', draft).length;
    okMode = n ? 'go' : m ? 'all-date' : '';
    ok.textContent = n ? '查看 ' + n + ' 场' : m ? '当天没有，看其他日期 ' + m + ' 场' : '没有符合的场次';
    ok.classList.toggle('is-none', !okMode);
    ok.setAttribute('aria-disabled', String(!okMode));
    $('jfReset').classList.toggle('is-none', !chipsOf(draft).length && dType() === 'all');
  }
  body.addEventListener('click', function (e) {
    if (e.target.closest('.jf-open')) { draft.open = !draft.open; paintFilter(); return; }
    var b = e.target.closest('.nf-grid button');
    if (!b) return;
    var g = b.parentNode, key = g.getAttribute('data-key'), v = b.getAttribute('data-v');
    if (g.hasAttribute('data-multi')) {
      var i = draft[key].indexOf(v);
      if (!v) draft[key] = []; else if (i >= 0) draft[key].splice(i, 1); else draft[key].push(v);
    } else draft[key] = key === 'dist' ? +v : v;
    paintFilter();
  });
  $('jfReset').addEventListener('click', function () { draft = emptyF(); paintFilter(); });
  ok.addEventListener('click', function () {
    if (!okMode) { NN.toast('换个条件试试'); return; }
    var typeChanged = dType() !== S.type;
    S.F = cloneF(draft);
    S.type = dType();
    if (okMode === 'all-date') S.date = '';
    NN.closeSheet(true);
    if (typeChanged) swapLabel();
    render(true);
  });
  NN.hooks['sheet-jnfilter'] = {
    enter: function () {
      draft = cloneF(S.F);
      draft.type = S.type === 'all' ? '' : S.type;
      $('jfScope').textContent = scopeText();
      paintFilter();
      body.scrollTop = 0;
    }
  };

  /* ---------- 6. 日期条 + 日历 ---------- */
  var dateRow = $('jnDates');
  var QUICK = [TODAY, addDay(TODAY, 1), addDay(TODAY, 2)];
  dateRow.innerHTML = QUICK.map(function (d) {
    var r = relDay(d);
    return '<button class="date-chip" data-d="' + d + '"><p class="d1">' + (r || md(d)) + '</p><p class="d2">' + (r ? md(d) : week(d)) + '</p></button>';
  }).join('') + '<button class="date-chip cal" id="jnCal" data-sheet="jndate"><img src="assets/icons/calendar-16.svg" style="width:16px;height:16px" alt=""><p class="d2" id="jnCalText">日历</p></button>';
  /* 选中底色：单独一块绿色，和底部导航的选中块同一组弹簧（滑动、跑快时略微拉长、到站轻轻回弹，
     中途再点会从当前位置接着滑）。去「日历」按钮时宽度从 88 跟着变到 55。
     取消选中时原地淡出；从「没选」到「选中」时直接在新位置淡入，不从旧位置滑过来。 */
  var pill = document.createElement('i');
  pill.className = 'date-pill';
  pill.setAttribute('aria-hidden', 'true');
  dateRow.insertBefore(pill, dateRow.firstChild);
  dateRow.classList.add('has-pill');
  var movePillTo = NN.lineMover(pill, {
    k: 0.00013, max: 0.28, squash: 0.35,           // 和底部导航、俱乐部切换栏一样的拉长幅度
    bounds: function () {
      var bs = dateRow.querySelectorAll('.date-chip');
      var a = bs[0], z = bs[bs.length - 1];
      return [a.offsetLeft + a.offsetWidth / 2, z.offsetLeft + z.offsetWidth / 2];
    }
  });
  var pillOn = false;
  function movePill(chip, animate) {
    if (!chip || !chip.offsetWidth) { pillOn = false; pill.classList.remove('is-on'); return; }
    movePillTo(chip.offsetLeft + chip.offsetWidth / 2, chip.offsetWidth, animate && pillOn);
    pillOn = true;
    pill.classList.add('is-on');
  }
  function paintDates(animate) {
    each(dateRow.querySelectorAll('[data-d]'), function (b) {
      var on = b.getAttribute('data-d') === S.date;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    var other = !!S.date && QUICK.indexOf(S.date) < 0;
    $('jnCal').classList.toggle('is-on', other);
    $('jnCal').setAttribute('aria-label', other ? '日历，已选 ' + longDay(S.date) : '日历');
    $('jnCalText').textContent = other ? md(S.date) : '日历';
    movePill(dateRow.querySelector('.date-chip.is-on'), animate);
  }
  dateRow.addEventListener('click', function (e) {
    var b = e.target.closest('[data-d]');
    if (!b) return;
    var d = b.getAttribute('data-d');
    S.date = S.date === d ? '' : d;               // 再点一次取消，看全部日期
    render(true);
  });

  var cal = { y: parts(TODAY).y, m: parts(TODAY).m, pick: '' };
  function countOn(d) { return find(S.type, d, S.F).length; }
  function shiftM(y, m, d) { m += d; if (m < 1) { y--; m = 12; } else if (m > 12) { y++; m = 1; } return { y: y, m: m }; }
  function canGo(d) {                              // 只能看今天起 30 天所在的月份
    var a = parts(TODAY), z = parts(LAST), t = shiftM(cal.y, cal.m, d), k = t.y * 12 + t.m;
    return k >= a.y * 12 + a.m && k <= z.y * 12 + z.m;
  }
  function gridHTML(y, m) {
    var first = iso(y, m, 1), h = '';
    var lead = (new Date(y, m - 1, 1).getDay() + 6) % 7, days = new Date(y, m, 0).getDate();
    for (var k = 0; k < lead; k++) h += '<span></span>';
    for (var d = 1; d <= days; d++) {
      var dt = first.slice(0, 8) + p2(d), n = dt >= TODAY && dt <= LAST ? countOn(dt) : 0, on = dt === cal.pick;
      h += '<button class="cal-cell' + (n || on ? ' has' : ' past') + (on ? ' is-on' : '') + '"' + (n || on ? ' data-d="' + dt + '" aria-pressed="' + on + '"' : ' disabled') +
        '><span class="d">' + (relDay(dt) || d) + '</span>' + (n || on ? '<span class="s">' + n + ' 场</span>' : '') + '</button>';
    }
    return h;
  }
  function renderCal() {
    var pv = shiftM(cal.y, cal.m, -1), nx = shiftM(cal.y, cal.m, 1);
    $('jcTitle').textContent = cal.y + '年' + cal.m + '月';
    $('jcGrid').innerHTML = gridHTML(cal.y, cal.m);
    $('jcGridPrev').innerHTML = canGo(-1) ? gridHTML(pv.y, pv.m) : '';   // 左右两屏只给滑动时看，不能点
    $('jcGridNext').innerHTML = canGo(1) ? gridHTML(nx.y, nx.m) : '';
    var isFirst = !canGo(-1), isLast = !canGo(1);
    $('jcPrev').disabled = isFirst; $('jcNext').disabled = isLast;
    $('jcPrev').firstElementChild.src = 'assets/icons/' + (isFirst ? 'cal-prev-off' : 'cal-prev') + '.svg';
    $('jcNext').firstElementChild.src = 'assets/icons/' + (isLast ? 'cal-next-off' : 'cal-next') + '.svg';
    var n2 = cal.pick ? countOn(cal.pick) : find(S.type, '', S.F).length;
    $('jcPicked').textContent = cal.pick ? '已选 ' + longDay(cal.pick) + (relDay(cal.pick) ? '（' + relDay(cal.pick) + '）' : '') : '没有选日期，显示全部日期';
    $('jcOk').textContent = '查看 ' + n2 + ' 场';
  }
  $('jcGrid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-d]');
    if (!b) return;
    var d = b.getAttribute('data-d');
    cal.pick = cal.pick === d ? '' : d;
    renderCal();
  });

  /* 月历左右滑动：手指跟着走，松手按距离 / 速度决定翻不翻页；到头了有阻尼、回弹 */
  var CW = 343, view = $('jcView'), track = $('jcTrack'), off = 0, drag = null;
  function setOff(x, anim) {
    off = x;
    track.classList.toggle('is-anim', !!anim);
    track.style.transform = 'translate3d(' + (x - CW) + 'px,0,0)';
  }
  function liveOff() {                             // 动画中途按住：从当前位置接着拖
    var t = getComputedStyle(track).transform;
    if (!t || t === 'none') return off;
    return new DOMMatrixReadOnly(t).m41 + CW;
  }
  function fadeIn() {
    var g = $('jcGrid');
    g.classList.remove('is-fade'); void g.offsetWidth; g.classList.add('is-fade');
  }
  function go(d, from) {                           // d = 1 下个月，-1 上个月；from = 松手时轨道的位置
    if (!canGo(d)) { setOff(0, !NN.reduced()); return; }
    var t = shiftM(cal.y, cal.m, d);
    cal.y = t.y; cal.m = t.m;
    renderCal();
    if (NN.reduced()) { setOff(0, false); fadeIn(); return; }   // 减弱动态效果：不滑，直接淡入
    setOff(from + d * CW, false);                  // 换月后把轨道挪回原样，画面不跳
    void track.offsetWidth;
    setOff(0, true);
  }
  $('jcPrev').addEventListener('click', function () { go(-1, liveOff()); });
  $('jcNext').addEventListener('click', function () { go(1, liveOff()); });
  view.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var x = liveOff();
    setOff(x, false);
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, base: x, decided: false, lx: e.clientX, lt: performance.now(), v: 0 };
  });
  view.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var s = NN.scale(), dx = (e.clientX - drag.sx) / s, dy = (e.clientY - drag.sy) / s;
    if (!drag.decided) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;   // 小于 6px 算轻点，交给选日期
      drag.decided = true;
      if (Math.abs(dx) <= Math.abs(dy)) { drag = null; setOff(0, !NN.reduced()); return; }   // 竖着拖不管
      try { view.setPointerCapture(drag.id); } catch (err) { /* 忽略 */ }
      view.classList.add('is-dragging');
    }
    var now = performance.now();
    drag.v = drag.v * 0.2 + ((e.clientX - drag.lx) / s / Math.max(1, now - drag.lt)) * 0.8;
    drag.lx = e.clientX; drag.lt = now;
    var x = drag.base + dx;
    if ((x > 0 && !canGo(-1)) || (x < 0 && !canGo(1))) x *= 0.35;   // 没有上 / 下个月：拉不动，松手回弹
    setOff(Math.max(-CW, Math.min(CW, x)), false);
  });
  function dragEnd(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var st = drag;
    drag = null;
    view.classList.remove('is-dragging');
    if (!st.decided) { if (off) setOff(0, !NN.reduced()); return; }   // 只是点了一下：把没走完的动画走完
    NN.suppressNextClick();
    var v = performance.now() - st.lt > 100 ? 0 : st.v;              // 停住再松手不算甩
    var d = off < -CW * 0.25 ? 1 : off > CW * 0.25 ? -1 : 0;
    if (v < -0.35) d = off <= 0 ? 1 : 0;
    else if (v > 0.35) d = off >= 0 ? -1 : 0;
    if (d && canGo(d)) go(d, off); else setOff(0, !NN.reduced());
  }
  view.addEventListener('pointerup', dragEnd);
  view.addEventListener('pointercancel', dragEnd);
  function applyDate(d) { S.date = d; NN.closeSheet(); render(true); }
  $('jcOk').addEventListener('click', function () { applyDate(cal.pick); });
  $('jcAll').addEventListener('click', function () { applyDate(''); });
  NN.hooks['sheet-jndate'] = {
    enter: function () {
      var a = parts(S.date || TODAY);
      cal.y = a.y; cal.m = a.m; cal.pick = S.date;
      drag = null; view.classList.remove('is-dragging'); setOff(0, false);
      $('jcSub').textContent = CK.cn(TODAY) + ' – ' + CK.cn(LAST) + '，' + (S.type !== 'all' || chipsOf(S.F).length ? '场次按当前条件计算' : '点有场次的日期查看');
      renderCal();
    }
  };

  /* ---------- 7. 离开牛牛页时，菜单直接收起；切到这一栏时，日期条的绿色选中块摆好 ---------- */
  window.addEventListener('hashchange', closeNow);
  NN.niuniu.onShow('act', function () { paintDates(false); });   // 这一栏藏着时量不到按钮位置，显示出来再摆
  // 只在宽度变了（转屏、换窗口）时收起；iPhone 上地址栏伸缩只改高度，不该把刚打开的菜单关掉
  var lastW = window.innerWidth;
  window.addEventListener('resize', function () { if (window.innerWidth !== lastW) { lastW = window.innerWidth; closeNow(); } });

  /* 发布的新场次加进来：回到活动栏时直接停在那一天 */
  function add(it, groups) {
    it.id = 'm' + (ITEMS.length + 1) + Date.now().toString(36).slice(-4);
    it.mine = true;
    ITEMS.unshift(ready(it, groups));
    sortItems();
    S.type = 'all'; setLabel(); S.F = emptyF(); S.date = it.date;
    render(false);
    return it;
  }
  function remove(id) { for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === id) { ITEMS.splice(i, 1); break; } render(false); }
  NN.juniu = { items: ITEMS, card: card, phase: phase, render: function () { render(false); }, state: S, get: get, add: add, remove: remove,
    stateOf: stateOf, orderOf: orderOf, deadline: deadline, priceText: priceText, typeLabel: typeLabel, LEVEL: LEVEL };
  render(false);
  NN.store.on(function () { render(false); });                 // 报名、取消后人数跟着变
})();
