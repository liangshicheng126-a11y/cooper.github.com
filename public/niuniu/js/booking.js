/* =========================================================
   订场下单流程：订场首页 → 场馆详情 → 选日期时间（底部弹层）
   → 提交订单 → 微信支付 → 预订成功
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var $ = function (id) { return document.getElementById(id); };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };

  /* ---------- 1. 演示数据 ---------- */
  var CK = NN.clock, ST = NN.store;
  function parse(s) { var a = s.split('-'); return { y: +a[0], m: +a[1], d: +a[2] }; }
  function iso(dt) { return dt.y + '-' + pad(dt.m) + '-' + pad(dt.d); }
  var TODAY = parse(CK.today);                   // 今天 = 手机上的真实日期（见 clock.js）
  var LAST = parse(CK.at(29));                   // 可预约 30 天
  var WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  function weekday(dt) { return new Date(dt.y, dt.m - 1, dt.d).getDay(); }
  function cmp(a, b) { return (a.y - b.y) * 10000 + (a.m - b.m) * 100 + (a.d - b.d); }
  function same(a, b) { return cmp(a, b) === 0; }
  function addDays(dt, n) { var t = new Date(dt.y, dt.m - 1, dt.d + n); return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() }; }
  function relName(dt) { if (same(dt, TODAY)) return '今天'; if (same(dt, addDays(TODAY, 1))) return '明天'; return ''; }
  function weekName(dt) { return '周' + WEEK[weekday(dt)]; }
  function chipName(dt) { return relName(dt) || weekName(dt); }
  function md(dt) { return dt.m + '月' + dt.d + '日'; }
  function longName(dt) { var r = relName(dt); return md(dt) + ' ' + weekName(dt) + (r ? '（' + r + '）' : ''); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // 半小时一格：0 = 10:00 … 23 = 21:30，结束时间最多到 24 = 22:00
  var BASE = [3, 3, 2, 2, 2, 2, 4, 4, 2, 2, 3, 3, 2, 2, 0, 0, 0, 0, 2, 2, 4, 4, 4, 4];
  var FREE = BASE.slice();                       // 当前这一天每格还剩几片；今天已经过去的时间算 0
  var BUSY = { 4: [], 3: [2], 2: [2, 3], 0: [1, 2, 3, 4] };
  function rate() { return +S.v.price; }         // 每小时价格：和场馆列表、场馆详情写的是同一个数
  function yuan(n) { return String(Math.round(n * 100) / 100); }
  function hm(i) { var m = 600 + i * 30; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function range(s, e, dash) { return hm(s) + (dash || '–') + hm(e); }
  function hours(s, e) { return (e - s) / 2; }
  function courtFree(c, s, e) { for (var i = s; i < e; i++) if (BUSY[FREE[i]].indexOf(c) >= 0) return false; return true; }
  function freeCourts(s, e) { var r = []; for (var c = 1; c <= 4; c++) if (courtFree(c, s, e)) r.push(c); return r; }
  function rangeOk(s, e) { if (s < 0 || e > 24 || e - s < 2) return false; for (var i = s; i < e; i++) if (!FREE[i]) return false; return true; }
  function courtsText(list) { return list.join('、') + '号场'; }

  // 日历里的状态：按「今天起第几天」排，每家场馆不一样；妞妞羽毛球馆在下一个周一保养，不营业
  function passed(i) { return CK.past(CK.today, hm(i)); }                       // 今天的这一格是不是已经过了
  function useDay(dt) { for (var i = 0; i < 24; i++) FREE[i] = same(dt, TODAY) && passed(i) ? 0 : BASE[i]; }
  var REST = CK.next(1, 2);
  var PLAN = [
    { few: [0, 3, 10, 11, 23], full: [4, 18], rest: REST },
    { few: [2, 6, 13], full: [4, 9] },
    { few: [0, 3, 12], full: [6, 20] },
    { few: [2, 8, 15], full: [4, 19] }
  ];
  var STATUS_TEXT = { few: '余少', full: '已满', mine: '已约', closed: '不营业', over: '已结束' };
  var STATUS_TIP = { full: '当天已订满，换一天试试', closed: '当天不营业，换一天试试', over: '今天可订的时间已经过了，换一天试试' };
  function status(dt) {
    var vi = VENUES.indexOf(S.v), p = PLAN[vi], day = iso(dt), n = CK.diff(day);
    if (n === 0 && passed(22)) return 'over';
    if (ST.booked(vi, day)) return 'mine';
    if (day === p.rest) return 'closed';
    if (p.full.indexOf(n) >= 0) return 'full';
    return p.few.indexOf(n) >= 0 ? 'few' : '';
  }
  function blocked(dt) { return !!STATUS_TIP[status(dt)]; }                      // 订不了的日子
  function firstOpen(from) { var dt = from; while (blocked(dt) && inRange(dt)) dt = addDays(dt, 1); return dt; }
  function inRange(dt) { return cmp(dt, TODAY) >= 0 && cmp(dt, LAST) <= 0; }

  var VENUES = [
    { name: '妞妞羽毛球馆', sports: ['羽毛球', '乒乓球'], photo: 'assets/img/venue-niuniu.jpg',
      hero: ['assets/img/vd-hero.jpg', 'assets/img/vd-photo-2.jpg', 'assets/img/vd-photo-3.jpg'],
      score: '4.8分', booked: '1.4万人预订过', price: '50', orig: '¥60', addr: '浦东新区王桥路299号',
      hours: '09:00 – 22:00', dist: 4.3, badge: true, fac: ['停车', '淋浴'], area: '浦东新区', road: '王桥路299号', walk: '距离学林路站步行1.5公里',
      phone: '176 **** 5763', rate: 4.8, word: '超棒', reviews: 3121, say: '木地板不滑，灯光不刺眼，好打', last: '3小时前有人预订' },
    { name: '星跃篮球馆', sports: ['篮球'], photo: 'assets/img/venue-xingyue.jpg', hero: ['assets/img/venue-xingyue.jpg'],
      score: '4.8分', booked: '8600人预订过', price: '80', orig: '¥88', addr: '浦东新区三林路1500号',
      hours: '10:00 – 22:00', dist: 2.1, fac: ['停车'], area: '浦东新区', road: '三林路1500号', walk: '距离三林路站步行800米',
      phone: '176 **** 5721', rate: 4.8, word: '超棒', reviews: 1860, say: '篮筐弹性好，地胶新换不累脚', last: '1小时前有人预订' },
    { name: '浦发银行东方体育中心', sports: ['羽毛球', '网球'], photo: 'assets/img/trip-1.jpg', hero: ['assets/img/trip-1.jpg'],
      score: '4.9分', booked: '2.3万人预订过', price: '58', orig: '¥68', addr: '浦东新区泳耀路300号',
      hours: '08:00 – 22:00', dist: 1.2, fac: ['停车', '淋浴'], area: '浦东新区', road: '泳耀路300号', walk: '距离东方体育中心站步行600米',
      phone: '176 **** 5788', rate: 4.9, word: '超赞', reviews: 5204, say: '场地大、通风好，出地铁就到', last: '20分钟前有人预订' },
    { name: '源深体育中心', sports: ['足球', '网球'], photo: 'assets/img/banner-football.jpg', hero: ['assets/img/banner-football.jpg'],
      score: '4.7分', booked: '1.1万人预订过', price: '45', orig: '¥60', addr: '浦东新区源深路655号',
      hours: '07:00 – 22:00', dist: 4.5, fac: ['淋浴'], area: '浦东新区', road: '源深路655号', walk: '距离世纪大道站步行1.1公里',
      phone: '176 **** 5706', rate: 4.7, word: '很棒', reviews: 2436, say: '草皮养护不错，晚上灯光够亮', last: '2小时前有人预订' }
  ];
  var SPORT_ICON = {
    '羽毛球': ['assets/icons/s31-badminton.svg', 30.83, 30.71],
    '乒乓球': ['assets/icons/s36-pingpong.svg', 29, 28],
    '篮球': ['assets/icons/s36-basketball.svg', 32, 32],
    '网球': ['assets/icons/s36-tennis.svg', 32, 32],
    '足球': ['assets/icons/s36-football.svg', 28, 28.8]
  };

  // 当前订单
  var S = { v: VENUES[0], sport: '羽毛球', date: addDays(TODAY, 1), s: 18, e: 22, courts: [1] };
  function amount() { return Math.round(rate() * hours(S.s, S.e) * S.courts.length * 100) / 100; }
  function voucher() { return amount() >= 100 ? 10 : 0; }                        // 平台代金券：满 ¥100 减 ¥10

  /* ---------- 2. 订场首页 ---------- */
  var list = $('bkList');
  var tabKey = 'reco';
  function card(v) {
    var i = VENUES.indexOf(v);
    return '<div class="vcard" data-venue="' + i + '" role="button" tabindex="0" aria-label="' + v.name + '">' +
      '<img class="ph" src="' + v.photo + '" alt="">' +
      (v.badge ? '<div class="badge"><span style="position:relative;width:24px;height:24px;transform:rotate(-12.09deg)"><img class="abs" src="assets/icons/venue-badge-flat.svg" style="left:-4px;top:-1px;width:32px;height:33px" alt=""></span></div>' : '') +
      '<p class="nm">' + v.name + '</p>' +
      '<div class="tags"><span class="tag tag-gray">' + v.score + '</span><span class="tag tag-soft">' + v.booked + '</span></div>' +
      '<div class="price"><span class="tag tag-brand">会员价</span><span class="y">¥</span><span class="n">' + v.price + '</span><span class="q">起</span><span class="o">' + v.orig + '</span></div>' +
      '<div class="info"><p class="addr">' + v.addr + '</p>' +
      '<div class="meta"><img src="assets/icons/clock-14.svg" alt=""><span class="k">营业</span><span>' + v.hours + '</span><i class="gap"></i><img src="assets/icons/mappin-14.svg" alt=""><span>距离' + v.dist + 'km</span></div>' +
      '<a class="vact tap" style="left:231px" data-toast="导航演示版暂未开放"><img src="assets/icons/nav-28.svg" alt=""><span>导航</span></a>' +
      '<a class="vact tap" style="left:275px" data-toast="拨打电话演示版暂未开放"><img src="assets/icons/phone-28.svg" alt=""><span>电话</span></a>' +
      '</div>' +
      '<button class="fav' + (v.fav ? ' is-on' : '') + '" data-fav data-fav-venue="' + i + '" aria-label="收藏" aria-pressed="' + (v.fav ? 'true' : 'false') + '"><span class="fav-icon"><img class="off" src="assets/icons/star-44.svg" alt=""><img class="on" src="assets/icons/star-44-on.svg" alt=""></span></button>' +
      '</div>';
  }
  function renderList() {
    var items = VENUES.slice();
    if (tabKey === 'near') items.sort(function (a, b) { return a.dist - b.dist; });
    if (tabKey === 'fav') items = items.filter(function (v) { return v.fav; });
    list.innerHTML = items.length ? items.map(card).join('') :
      '<p class="bk-empty">还没有收藏的场馆<br>点场馆卡片右上角的星标，就能收藏到这里</p>';
    $('bkContent').style.height = Math.max(812, 420 + list.offsetHeight + 24) + 'px';
  }
  renderList();
  NN.initTabs($('bkTabs'), function (key) {
    tabKey = key;
    list.classList.add('is-fading');
    setTimeout(function () { renderList(); list.classList.remove('is-fading'); }, 180);
  });
  // 任何页面上的场馆卡片（订场列表、搜索结果、为你推荐）点了都进场馆详情
  document.getElementById('app').addEventListener('click', function (e) {
    if (e.target.closest('[data-fav],[data-toast]')) return;
    var c = e.target.closest('.vcard[data-venue]');
    if (!c) return;
    S.v = VENUES[+c.getAttribute('data-venue')];
    S.sport = S.v.sports[0];
    NN.go('venue');
  });

  // 收藏状态记在场馆数据里（列表切换、详情页都能看到）
  document.getElementById('app').addEventListener('click', function (e) {
    var f = e.target.closest('[data-fav-venue]');
    if (f) { VENUES[+f.getAttribute('data-fav-venue')].fav = f.classList.contains('is-on'); return; }
    if (e.target.closest('#page-venue [data-fav]')) S.v.fav = e.target.closest('[data-fav]').classList.contains('is-on');
  }, true);

  function syncListFavorites() {
    if (tabKey === 'fav') renderList();
    else each(list.querySelectorAll('[data-fav-venue]'), function (b) { var on = !!VENUES[+b.getAttribute('data-fav-venue')].fav; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  }
  NN.hooks.book = { enter: syncListFavorites, resume: syncListFavorites };

  /* ---------- 3. 场馆详情 ---------- */
  var vdHero = $('vdHero');
  var vdTrack = $('vdTrack');
  var vdHead = $('vdHead');
  var vdScroll = $('vdScroll');
  var hero = null;
  var vdTabs = NN.initTabs($('vdTabs'), function (key) { S.sport = S.v.sports[+key] || S.v.sports[0]; });
  /* 场馆特惠：订场 / 课程 / 团购 三个页签，价格跟着这家场馆的小时价算 */
  var dealKey = 'court';
  function dealsOf(v) {
    var p = +v.price, sp = v.sports[0], im = 'assets/img/';
    return {
      court: [
        { id: 'first', t: '新人特惠订场 1 小时', price: 9.9, orig: p, left: 23, img: v.photo },
        { id: 'noon', t: '工作日午场 2 小时', price: Math.round(p * 1.4), orig: p * 2, left: 41, img: v.hero[1] || v.photo }
      ],
      course: [
        { id: 'try', t: sp + '新人体验课', price: 19.9, orig: 128, left: 16, img: im + 'deal.jpg' },
        { id: 'base', t: sp + '基础小班课 4 节', price: 399, orig: 560, left: 12, img: im + 'deal.jpg' }
      ],
      group: [
        { id: 'pair', t: '双人畅打 2 小时', price: Math.round(p * 1.76), orig: p * 2, left: 35, img: v.hero[2] || v.photo },
        { id: 'card', t: '新人体验卡', price: 39.6, orig: 99, left: 56, img: im + 'deal.jpg' }
      ]
    };
  }
  function discount(d) { return Math.max(0.1, Math.round(d.price / d.orig * 100) / 10) + '折'; }
  function renderDeals() {
    $('vdDealList').innerHTML = dealsOf(S.v)[dealKey].map(function (d, i) {
      return '<div class="deal" style="top:' + (103 + 94 * i) + 'px">' +
        '<img loading="lazy" decoding="async" class="im" src="' + d.img + '" alt="">' +
        '<p class="t">' + d.t + '</p>' +
        '<div class="tg"><span class="tag-line">随时退</span><span class="tag-line">过期退</span></div>' +
        '<div class="pr"><span class="y">¥</span><span class="n">' + yuan(d.price) + '</span><span class="tag-mini">' + discount(d) + '</span><span class="o">¥' + yuan(d.orig) + '</span></div>' +
        '<p class="left">剩' + d.left + '张</p>' +
        '<a class="btn btn-primary buy tap" data-toast="特惠抢购演示版暂未开放">抢购</a></div>';
    }).join('');
  }
  var vdMenu = NN.initTabs($('vdMenu'), function (key) {
    dealKey = key;
    renderDeals();
    if ($('vdDealList').animate) $('vdDealList').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: NN.EASE_OUT });
  });

  function renderVenue() {
    var v = S.v;
    vdTrack.innerHTML = v.hero.map(function (src) { return '<img class="slide" src="' + src + '" alt="">'; }).join('');
    $('vdCount').textContent = '1/' + v.hero.length;
    $('vdName').textContent = v.name;
    $('vdHeadTitle').textContent = v.name;
    $('vdArea').innerHTML = v.area + ' <span style="color:var(--text-tertiary)">丨</span> ' + v.road;
    $('vdDist').textContent = v.walk;
    $('vdOpen').textContent = (CK.past(CK.today, v.hours.slice(-5)) ? '今日已打烊' : '今日开放') + '｜需预约入场｜' + v.hours.replace(/ /g, '');
    $('vdScore').textContent = v.rate.toFixed(1);
    $('vdWord').textContent = v.word;
    $('vdCountR').textContent = v.reviews + '条';
    $('vdSay').textContent = v.say;
    $('vdPhone').textContent = v.phone;
    $('vdLast').textContent = v.last;
    var fav = document.querySelector('#page-venue [data-fav]');
    fav.classList.toggle('is-on', !!v.fav);
    fav.setAttribute('aria-pressed', String(!!v.fav));
    var btns = $('vdTabs').querySelectorAll('[data-tab-key]');
    each(btns, function (b, i) { b.textContent = v.sports[i] || ''; b.style.display = v.sports[i] ? '' : 'none'; });
    vdTabs.select('0');
    S.sport = v.sports[0];
    var days = '';
    for (var i = 0; i < 7; i++) {
      var dt = addDays(TODAY, i);
      var st = status(dt), off = blocked(dt);
      days += '<button class="vd-day' + (off ? ' is-off' : '') + '" style="left:' + (14 + 50.4 * i).toFixed(1) + 'px" data-day="' + i + '"' + (off ? ' aria-disabled="true"' : '') + '>' +
        '<span class="w">' + chipName(dt) + '</span><span class="d">' + dt.m + '.' + dt.d + '</span><span class="b">' + (off ? STATUS_TEXT[st] : '预约') + '</span></button>';
    }
    $('vdDays').innerHTML = days;
    dealKey = 'court';
    vdMenu.select('court');
    renderDeals();
    if (hero) hero.goTo(0);
  }
  renderVenue();
  hero = new NN.Carousel(vdHero);
  hero.onChange = function (i) { $('vdCount').textContent = (i + 1) + '/' + S.v.hero.length; };

  $('vdDays').addEventListener('click', function (e) {
    var b = e.target.closest('[data-day]');
    if (!b) return;
    var dt = addDays(TODAY, +b.getAttribute('data-day'));
    if (blocked(dt)) { NN.toast(STATUS_TIP[status(dt)]); return; }
    S.date = dt;
    NN.go('booking');
  });

  // 往上滑过大图后，顶部出现白色标题栏，状态栏换回黑色
  var solid = false;
  function setSolid(on) {
    if (on === solid) return;
    solid = on;
    vdHead.classList.toggle('is-solid', on);
    NN.setStatusBar('venue', on ? 'dark' : 'light');
  }
  vdScroll.addEventListener('scroll', function () { setSolid(vdScroll.scrollTop > 196); }, { passive: true });
  NN.hooks.venue = {
    enter: function () { setSolid(false); renderVenue(); }
  };

  /* ---------- 4. 选择日期时间 · 订场页 ---------- */
  var bkDates = $('bkDates');
  var BAR_H = { 0: 4, 2: 14, 3: 19, 4: 24 };

  function buildBars(el) {
    var h = '';
    for (var i = 0; i < 24; i++) h += '<i style="left:' + (i * 13) + 'px;height:' + BAR_H[FREE[i]] + 'px"' + (FREE[i] ? '' : ' class="z"') + '></i>';
    el.innerHTML = h + '<b class="win"></b>';
  }
  function paintBars(el, s, e) {
    each(el.querySelectorAll('i'), function (b, i) { b.classList.toggle('on', i >= s && i < e && FREE[i] > 0); });
    var w = el.querySelector('.win');
    w.style.width = (13 * (e - s) + 2) + 'px';
    w.style.transform = 'translate3d(' + (13 * s - 2) + 'px,0,0)';
  }
  // 点或拖动时间条：改开始时间，时长不变
  function nearestStart(target, dur) {
    for (var k = 0; k < 24; k++) {
      var a = target + k, b = target - k;
      if (rangeOk(a, a + dur)) return a;
      if (rangeOk(b, b + dur)) return b;
    }
    return -1;
  }
  function barsDrag(el, get, set) {
    var down = false;
    function pick(e, final) {
      var r = el.getBoundingClientRect();
      var x = (e.clientX - r.left) / NN.scale();
      var i = Math.max(0, Math.min(23, Math.floor(x / 13)));
      var cur = get();
      var dur = cur.e - cur.s;
      var s = Math.min(i, 24 - dur);
      var ok = rangeOk(s, s + dur);
      if (!ok) s = nearestStart(s, dur);
      if (s >= 0) set(s, s + dur);
      if (final && !ok && !FREE[i]) NN.toast('该时段已订满，已帮你挪到最近的空闲时段');
    }
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down = true;
      el.classList.add('is-drag');
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      pick(e, false);
    });
    el.addEventListener('pointermove', function (e) { if (down) pick(e, false); });
    function up(e) {
      if (!down) return;
      down = false;
      el.classList.remove('is-drag');
      pick(e, true);
    }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', function () { down = false; el.classList.remove('is-drag'); });
  }

  function chipList() {
    var arr = [];
    for (var i = 0; i < 7; i++) arr.push(addDays(TODAY, i));
    if (!arr.some(function (d) { return same(d, S.date); })) arr.push(S.date);
    return arr;
  }
  // 日期：订不了的那天在下面写原因（已满 / 不营业）
  function renderDates(smooth) {
    bkDates.innerHTML = chipList().map(function (dt) {
      var st = status(dt), off = blocked(dt);
      return '<button class="dchip' + (same(dt, S.date) ? ' is-on' : '') + (off ? ' is-full' : '') + '" data-date="' + dt.y + '-' + dt.m + '-' + dt.d + '"' +
        ' aria-label="' + chipName(dt) + ' ' + dt.d + '日' + (off ? '，' + STATUS_TEXT[st] : '') + '">' +
        '<span class="w">' + chipName(dt) + '</span><span class="d">' + dt.d + '</span>' +
        (off ? '<span class="s">' + STATUS_TEXT[st] + '</span>' : '') + '</button>';
    }).join('');
    var on = bkDates.querySelector('.is-on');
    if (on) {
      var left = Math.max(0, on.offsetLeft - 16 - (375 - 58 - 32) / 2);
      if (smooth) bkDates.scrollTo({ left: left, behavior: 'smooth' }); else bkDates.scrollLeft = left;
    }
  }

  // 场馆信息条
  function renderVenueBar() {
    var v = S.v;
    $('bkAddr').textContent = v.addr;
    $('bkDist').textContent = v.dist + 'km';
    $('bkFac').innerHTML = (v.fac || []).map(function (f) { return '<span class="tag">' + f + '</span>'; }).join('');
  }

  // 选择时间：按小时一格（10:00–21:00 共 12 格），每格写还剩几片场
  function hourFree(h) { return Math.min(FREE[2 * h], FREE[2 * h + 1]); }
  var hoursEl = $('bkHours');
  function buildHours() {
    var h = '', today = same(S.date, TODAY);
    useDay(S.date);
    for (var k = 0; k < 12; k++) {
      var n = hourFree(k), t = hm(2 * k), gone = today && passed(2 * k);
      h += '<button class="hcell' + (n ? '' : ' is-full') + '" data-h="' + k + '" aria-label="' + t + (n ? ' 开始，剩 ' + n + ' 片场' : gone ? '，已过' : '，已满') + '"' + (n ? '' : ' aria-disabled="true"') + '>' +
        '<span class="t">' + t + '</span><span class="n">' + (n ? '剩 ' + n + ' 片' : gone ? '已过' : '满') + '</span></button>';
    }
    hoursEl.innerHTML = h + '<i class="hsel" aria-hidden="true"></i><i class="hsel" aria-hidden="true"></i>';
    hsel = hoursEl.querySelectorAll('.hsel');
  }
  // 选中的时段整段填绿：一行一块绿色（时段跨两行时就是上下两块）。
  // 换时段时绿块用底部导航同一组弹簧滑过去：同一行左右滑，换到另一行就上下滑；从半点开始或结束时只盖半格
  var hsel = [];
  var HB = [{ on: false }, { on: false }];   // 两块绿块现在停在哪：{ on, row, x, y, w, h }
  function cellBox(k) { var c = hoursEl.children[k]; return { x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }; }
  function segments() {                      // 选中时段按行切成 1～2 段，换算成要盖住的位置
    var out = [];
    for (var r = 0; r < 2; r++) {
      var a = Math.max(S.s, 12 * r), b = Math.min(S.e, 12 * r + 12);
      if (b <= a) continue;
      var L = cellBox(a >> 1), R = cellBox((b - 1) >> 1);
      var x = L.x + (a % 2 ? L.w / 2 : 0), right = R.x + ((b - 1) % 2 ? R.w : R.w / 2);
      out.push({ row: r, x: x, y: L.y, w: right - x, h: L.h });
    }
    return out;
  }
  function liveBox(i) {                       // 正在动的绿块此刻在哪（动画中途再点也从当前画面接着走）
    var el = hsel[i], st = HB[i];
    if (!el._a) return { x: st.x, y: st.y, w: st.w };
    var m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    return { x: m.m41, y: m.m42, w: parseFloat(getComputedStyle(el).width) || st.w };
  }
  function placeSel(i, to, from, show, animate) {
    var el = hsel[i];
    var cur = from || to;
    if (el._a) { el._a.cancel(); el._a = null; }
    el.style.height = to.h + 'px';
    el.style.width = to.w + 'px';
    el.style.transform = 'translate3d(' + to.x + 'px,' + to.y + 'px,0)';
    el.style.opacity = show ? '1' : '0';
    if (animate && from && NN.springFrames && el.animate && (from.x !== to.x || from.y !== to.y || from.w !== to.w)) {
      var fx = NN.springFrames(cur.x, 0, to.x), fy = NN.springFrames(cur.y, 0, to.y), fw = NN.springFrames(cur.w, 0, to.w);
      var n = Math.max(fx.length, fy.length, fw.length);
      var pick = function (f, k) { return f[Math.min(k, f.length - 1)].x; };
      var keys = [];
      for (var k = 0; k < n; k++) keys.push({ transform: 'translate3d(' + pick(fx, k).toFixed(2) + 'px,' + pick(fy, k).toFixed(2) + 'px,0)', width: Math.max(0, pick(fw, k)).toFixed(2) + 'px' });
      el._a = el.animate(keys, { duration: (n - 1) * 1000 / 60, easing: 'linear' });
      el._a.onfinish = function () { el._a = null; };
    }
    HB[i] = { on: show, row: to.row, x: to.x, y: to.y, w: to.w, h: to.h };
  }
  function paintHours(animate) {
    each(hoursEl.querySelectorAll('.hcell'), function (c, k) {
      var on = Math.min(S.e, 2 * k + 2) > Math.max(S.s, 2 * k);
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-pressed', String(on && S.s === 2 * k));
    });
    if (!hsel.length || !hoursEl.offsetWidth) return;         // 页面还没显示时量不到位置，显示后再画
    var segs = segments();
    var move = animate && !NN.reduced();
    var old = HB.map(function (st, i) { return st.on ? liveBox(i) : null; });
    var used = [false, false], given = [null, null];
    // 先让同一行的绿块接着横着走；剩下的从另一行的绿块那里上下滑过来
    segs.forEach(function (sg, j) {
      for (var i = 0; i < 2; i++) if (!used[i] && HB[i].on && HB[i].row === sg.row) { used[i] = true; given[j] = i; return; }
    });
    segs.forEach(function (sg, j) {
      if (given[j] !== null) return;
      for (var i = 0; i < 2; i++) if (!used[i]) { used[i] = true; given[j] = i; return; }
    });
    var anyOld = old[0] || old[1];
    segs.forEach(function (sg, j) {
      var i = given[j];
      var from = old[i] || anyOld;                // 新冒出来的一块：从原来那块的位置分出来
      placeSel(i, sg, move ? from : null, true, move);
    });
    for (var i = 0; i < 2; i++) {
      if (used[i]) continue;
      if (!HB[i].on) { hsel[i].style.opacity = '0'; continue; }
      var target = segs[0];                       // 多出来的一块：并到留下的那块上再淡出
      placeSel(i, { row: target.row, x: target.x, y: target.y, w: target.w, h: target.h }, move ? old[i] : null, false, move);
    }
  }
  function hoursText(d) { return (d / 2) + ' 小时'; }
  function maxDur(s) { for (var d = 4; d >= 2; d--) if (rangeOk(s, s + d)) return d; return 0; }

  // 时长：1 / 1.5 / 2 小时；放不下的时长变灰
  var durEl = $('bkDur');
  var durInd = durEl.querySelector('.dur-ind');
  var indX = null;
  function paintDur(animate) {
    var d = S.e - S.s, on = null;
    each(durEl.querySelectorAll('[data-dur]'), function (b) {
      var v = +b.getAttribute('data-dur'), ok = rangeOk(S.s, S.s + v);
      b.classList.toggle('is-on', v === d);
      b.classList.toggle('is-off', !ok);
      b.setAttribute('aria-pressed', String(v === d));
      if (ok) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true');
      if (v === d) on = b;
    });
    if (!on) { durInd.style.opacity = '0'; return; }   // 在时间弹层里选了别的时长（如 2.5 小时），三个都不亮
    var x = on.offsetLeft;
    durInd.style.width = on.offsetWidth + 'px';
    durInd.style.opacity = '1';
    if (durInd._a) { durInd._a.cancel(); durInd._a = null; }
    var from = indX;
    durInd.style.transform = 'translate3d(' + x + 'px,0,0)';
    if (animate && from !== null && from !== x && NN.springFrames && !NN.reduced() && durInd.animate) {
      var frames = NN.springFrames(from, 0, x);
      durInd._a = durInd.animate(frames.map(function (f) { return { transform: 'translate3d(' + f.x.toFixed(2) + 'px,0,0)' }; }),
        { duration: (frames.length - 1) * 1000 / 60, easing: 'linear' });
    }
    indX = x;
  }

  // 换了日期：原来的时段如果订不了，自动挪到最近能订的时段；放不下就缩短
  function fitDay() {
    buildHours();
    HB = [{ on: false }, { on: false }];
    if (rangeOk(S.s, S.e)) { fixCourts(); return; }
    for (var d = Math.max(2, Math.min(4, S.e - S.s)); d >= 2; d--) {
      var s = nearestStart(18, d);
      if (s >= 0) { S.s = s; S.e = s + d; break; }
    }
    fixCourts();
  }
  function fixCourts() {
    var free = freeCourts(S.s, S.e);
    S.courts = S.courts.filter(function (c) { return free.indexOf(c) >= 0; });
    if (!S.courts.length && free.length) S.courts = [free[0]];
  }
  // 场地：能订的排前面；这个时段被占的收到最后，缩成小标签
  function renderCourts() {
    var free = freeCourts(S.s, S.e);
    var h = '', off = [];
    for (var c = 1; c <= 4; c++) {
      if (free.indexOf(c) < 0) { off.push(c); continue; }
      var on = S.courts.indexOf(c) >= 0;
      h += '<button class="court' + (on ? ' is-on' : '') + '" data-court="' + c + '" aria-pressed="' + on + '">' +
        '<span class="n">' + c + ' 号场</span><i class="ck"><img src="assets/icons/check-16-white.svg" alt=""></i>' +
        '<span class="s">室内 · 木地板</span></button>';
    }
    var box = $('bkCourts');
    box.innerHTML = h;
    var rows = Math.ceil(free.length / 2);
    var top = 52 + rows * 66 + Math.max(0, rows - 1) * 16;
    var offEl = $('bkCourtsOff');
    if (off.length) {
      offEl.innerHTML = '<span class="lab">该时段已占用</span>' + off.map(function (c) { return '<span class="pill">' + c + ' 号场</span>'; }).join('');
      offEl.style.top = (top + 16) + 'px';
      offEl.style.display = '';
      top += 16 + 28;
    } else {
      offEl.innerHTML = '';
      offEl.style.display = 'none';
    }
    var card = $('bkCourtCard');
    card.style.height = (top + 16) + 'px';
    $('bkSelContent').style.height = Math.max(812, card.offsetTop + top + 16 + 16 + 98) + 'px';
    $('bkFree').textContent = free.length + ' 片场整段空闲';
  }
  function priceText() {
    var n = S.courts.length;
    return hoursText(S.e - S.s) + ' × ¥' + yuan(rate()) + (n > 1 ? ' × ' + n + ' 片' : '');
  }
  function renderSummary(animate) {
    $('bkMonth').textContent = S.date.y + '年' + S.date.m + '月';
    $('bkRange').textContent = range(S.s, S.e);
    $('bkAmt').textContent = '¥' + yuan(amount());
    $('bkDesc').textContent = priceText();
    paintHours(animate);
    paintDur(animate);
  }
  function renderBooking() {
    $('bkTitle').textContent = S.v.name;
    renderVenueBar();
    renderDates(false);
    renderCourts();
    renderSummary(false);
  }
  buildHours();
  function setRange(s, e) {
    S.s = s; S.e = e;
    fixCourts();
    renderCourts();
    renderSummary(true);
  }

  // 先点开始时间：时长不变；放不下就自动缩短，并说清楚
  hoursEl.addEventListener('click', function (e) {
    var c = e.target.closest('.hcell');
    if (!c) return;
    var k = +c.getAttribute('data-h'), s = 2 * k;
    if (c.classList.contains('is-full')) { NN.toast(same(S.date, TODAY) && passed(s) ? hm(s) + ' 已经过了，换个时间试试' : hm(s) + ' 已订满，换个时间试试'); return; }
    var d = S.e - S.s;
    if (d < 2 || d > 4) d = 4;
    if (rangeOk(s, s + d)) { setRange(s, s + d); return; }
    var m = maxDur(s);
    setRange(s, s + m);
    NN.toast(hm(s) + ' 起只能订 ' + hoursText(m) + '，已帮你改好');
  });
  // 再选时长
  durEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-dur]');
    if (!b) return;
    var d = +b.getAttribute('data-dur');
    if (b.classList.contains('is-off')) {
      var m = maxDur(S.s);
      NN.toast(hm(S.s) + ' 起只能订 ' + hoursText(m) + (S.s + d > 24 ? '，22:00 闭馆' : '，后面已订满'));
      return;
    }
    if (d === S.e - S.s) return;
    setRange(S.s, S.s + d);
  });

  bkDates.addEventListener('click', function (e) {
    var b = e.target.closest('.dchip');
    if (!b) return;
    var p = b.getAttribute('data-date').split('-');
    var dt = { y: +p[0], m: +p[1], d: +p[2] };
    if (b.classList.contains('is-full')) {
      NN.toast(STATUS_TIP[status(dt)]);
      return;
    }
    S.date = dt;
    each(bkDates.children, function (c) { c.classList.toggle('is-on', c === b); });
    fitDay();
    renderCourts();
    renderSummary(false);
  });
  $('bkCourts').addEventListener('click', function (e) {
    var b = e.target.closest('.court');
    if (!b) return;
    var c = +b.getAttribute('data-court');
    var i = S.courts.indexOf(c);
    if (i >= 0) {
      if (S.courts.length === 1) { NN.toast('至少选择 1 片场地'); return; }
      S.courts.splice(i, 1);
    } else {
      S.courts.push(c);
      S.courts.sort();
    }
    renderCourts();
    renderSummary(false);
  });
  $('bkSubmit').addEventListener('click', function () { NN.go('order'); });

  NN.hooks.booking = {
    enter: function () {
      S.s = 18; S.e = 22; S.courts = [1];
      if (!S.date || !inRange(S.date) || blocked(S.date)) S.date = firstOpen(addDays(TODAY, 1));
      indX = null;
      fitDay();
      renderBooking();
    },
    show: function () { indX = null; HB = [{ on: false }, { on: false }]; paintHours(false); paintDur(false); }
  };
  renderBooking();

  /* ---------- 5. 选择日期弹层（日历） ---------- */
  var cal = { y: TODAY.y, m: TODAY.m, pick: null };
  function renderCal() {
    $('calTitle').textContent = cal.y + '年' + cal.m + '月';
    var first = new Date(cal.y, cal.m - 1, 1).getDay();
    var lead = (first + 6) % 7;                    // 周一开头
    var days = new Date(cal.y, cal.m, 0).getDate();
    var h = '';
    for (var k = 0; k < lead; k++) h += '<span></span>';
    for (var d = 1; d <= days; d++) {
      var dt = { y: cal.y, m: cal.m, d: d };
      var st = status(dt);
      var ok = inRange(dt) && !blocked(dt);
      var on = same(dt, cal.pick);
      var cls = 'cal-cell' + (!inRange(dt) ? ' past' : blocked(dt) ? ' full' : st ? ' ' + st : '') + (on ? ' is-on' : '');
      var name = relName(dt) || d;
      var sub = on ? '¥' + yuan(rate()) + '起' : (inRange(dt) && st ? STATUS_TEXT[st] : '');
      h += '<button class="' + cls + '"' + (ok ? ' data-d="' + d + '"' : ' disabled') + '><span class="d">' + name + '</span>' +
        (sub ? '<span class="s">' + sub + '</span>' : '') + '</button>';
    }
    $('calGrid').innerHTML = h;
    var isFirst = cal.y === TODAY.y && cal.m === TODAY.m;
    var isLast = cal.y === LAST.y && cal.m === LAST.m;
    $('calPrev').disabled = isFirst;
    $('calNext').disabled = isLast;
    $('calPrev').querySelector('img').src = 'assets/icons/' + (isFirst ? 'cal-prev-off' : 'cal-prev') + '.svg';
    $('calNext').querySelector('img').src = 'assets/icons/' + (isLast ? 'cal-next-off' : 'cal-next') + '.svg';
    $('calPicked').textContent = '已选 ' + longName(cal.pick);
    $('calRange').textContent = '可预约 ' + md(TODAY) + ' – ' + md(LAST);
  }
  $('calGrid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-d]');
    if (!b) return;
    cal.pick = { y: cal.y, m: cal.m, d: +b.getAttribute('data-d') };
    renderCal();
  });
  $('calPrev').addEventListener('click', function () { if (cal.m === 1) { cal.y--; cal.m = 12; } else cal.m--; renderCal(); });
  $('calNext').addEventListener('click', function () { if (cal.m === 12) { cal.y++; cal.m = 1; } else cal.m++; renderCal(); });
  $('calOk').addEventListener('click', function () {
    S.date = cal.pick;
    NN.closeSheet();
    renderDates(true);
    fitDay();
    renderCourts();
    renderSummary();
  });
  NN.hooks['sheet-date'] = {
    enter: function () { cal.y = S.date.y; cal.m = S.date.m; cal.pick = S.date; renderCal(); }
  };

  /* ---------- 6. 选择时间弹层（开始 + 结束滚轮） ---------- */
  var T = { s: 18, e: 22 };
  var ROW = 44;
  var wStart = $('wStart');
  var wEnd = $('wEnd');
  var START_MIN = 0, END_MIN = 2;           // 开始 10:00–21:00，结束 11:00–22:00

  function buildWheel(el, from, to) {
    var h = '<div class="pad"></div>';
    for (var i = from; i <= to; i++) h += '<div class="it" data-v="' + i + '">' + hm(i) + '</div>';
    el.innerHTML = h + '<div class="pad"></div>';
  }
  buildWheel(wStart, 0, 22);
  buildWheel(wEnd, 2, 24);

  function markBad() {
    each(wStart.querySelectorAll('.it'), function (it) { var v = +it.getAttribute('data-v'); it.classList.toggle('bad', !FREE[v]); });
    each(wEnd.querySelectorAll('.it'), function (it) { var v = +it.getAttribute('data-v'); it.classList.toggle('bad', !rangeOk(T.s, v)); });
  }
  function paintWheel(el) {
    var c = Math.round(el.scrollTop / ROW);
    each(el.querySelectorAll('.it'), function (it, k) {
      var d = Math.abs(k - c);
      it.classList.toggle('d0', d === 0);
      it.classList.toggle('d1', d === 1);
    });
    return c;
  }
  function wheelTo(el, idx, smooth) {
    var top = idx * ROW;
    if (smooth && !NN.reduced()) el.scrollTo({ top: top, behavior: 'smooth' });
    else el.scrollTop = top;
    paintWheel(el);
  }
  function tsSummary() {
    var free = freeCourts(T.s, T.e);
    var keep = S.courts.filter(function (c) { return free.indexOf(c) >= 0; });
    var n = Math.max(1, keep.length);
    var h = hours(T.s, T.e);
    $('tsAmt').textContent = '¥' + yuan(rate() * h * n);
    $('tsDesc').textContent = '¥' + yuan(rate()) + ' × ' + h + ' 小时' + (n > 1 ? ' × ' + n + ' 片' : '') + ' · ' + free.length + ' 片场可订';
    paintBars($('tsBars'), T.s, T.e);
  }
  function settleStart() {
    var s = Math.round(wStart.scrollTop / ROW) + START_MIN;
    var dur = Math.max(2, T.e - T.s);
    if (!FREE[s] || !rangeOk(s, s + 2)) {
      var best = -1;
      for (var k = 1; k < 24 && best < 0; k++) {
        if (s + k <= 22 && rangeOk(s + k, s + k + 2)) best = s + k;
        else if (s - k >= 0 && rangeOk(s - k, s - k + 2)) best = s - k;
      }
      s = best;
      wheelTo(wStart, s - START_MIN, true);
    }
    T.s = s;
    var e = Math.min(24, s + dur);
    if (!rangeOk(s, e)) {
      e = -1;
      for (var x = Math.min(24, s + dur); x >= s + 2; x--) if (rangeOk(s, x)) { e = x; break; }
      if (e < 0) for (var y = s + dur + 1; y <= 24; y++) if (rangeOk(s, y)) { e = y; break; }
    }
    T.e = e;
    markBad();
    wheelTo(wEnd, e - END_MIN, true);
    tsSummary();
  }
  function settleEnd() {
    var e = Math.round(wEnd.scrollTop / ROW) + END_MIN;
    if (!rangeOk(T.s, e)) {
      var best = -1;
      for (var k = 1; k < 24 && best < 0; k++) {
        if (rangeOk(T.s, e - k)) best = e - k;
        else if (rangeOk(T.s, e + k)) best = e + k;
      }
      e = best;
      wheelTo(wEnd, e - END_MIN, true);
    }
    T.e = e;
    tsSummary();
  }

  // 滚动停下来以后再校正（跳过已满时段、保证至少 1 小时）
  function watchWheel(el, settle) {
    var timer = 0, raf = 0, dragging = false;
    function onScroll() {
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; paintWheel(el); });
      clearTimeout(timer);
      if (!dragging) timer = setTimeout(settle, 140);
    }
    el.addEventListener('scroll', onScroll, { passive: true });
    // 电脑上用鼠标拖动滚轮
    var sy = 0, st = 0, moved = false;
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      dragging = true; moved = false; sy = e.clientY; st = el.scrollTop;
      el.style.scrollSnapType = 'none';
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    });
    el.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dy = (e.clientY - sy) / NN.scale();
      if (Math.abs(dy) > 3) moved = true;
      el.scrollTop = st - dy;
    });
    function up() {
      if (!dragging) return;
      dragging = false;
      el.style.scrollSnapType = '';
      if (moved) { wheelTo(el, Math.round(el.scrollTop / ROW), true); NN.suppressNextClick(); }
      clearTimeout(timer);
      timer = setTimeout(settle, 260);
    }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    // 点某一行：滚到中间
    el.addEventListener('click', function (e) {
      var it = e.target.closest('.it');
      if (!it) return;
      var idx = Array.prototype.indexOf.call(el.querySelectorAll('.it'), it);
      wheelTo(el, idx, true);
    });
  }
  watchWheel(wStart, settleStart);
  watchWheel(wEnd, settleEnd);

  buildBars($('tsBars'));
  barsDrag($('tsBars'), function () { return T; }, function (s, e) {
    T.s = s; T.e = e;
    markBad();
    wheelTo(wStart, s - START_MIN, true);
    wheelTo(wEnd, e - END_MIN, true);
    tsSummary();
  });

  $('tsOk').addEventListener('click', function () {
    S.s = T.s; S.e = T.e;
    fixCourts();
    NN.closeSheet();
    renderCourts();
    renderSummary();
  });
  NN.hooks['sheet-time'] = {
    enter: function () {
      T.s = S.s; T.e = S.e;
      $('tsSub').textContent = longName(S.date) + ' 1 小时起订';
      buildBars($('tsBars'));
      markBad();
      wheelTo(wStart, T.s - START_MIN, false);
      wheelTo(wEnd, T.e - END_MIN, false);
      tsSummary();
    }
  };

  /* ---------- 7. 场地平面图弹层 ---------- */
  var C = [1];
  function renderPlan() {
    var free = freeCourts(S.s, S.e);
    each(document.querySelectorAll('#sheet-court .pcourt'), function (b) {
      var c = +b.getAttribute('data-court');
      var off = free.indexOf(c) < 0, on = C.indexOf(c) >= 0;
      b.className = 'pcourt' + (off ? ' is-off' : on ? ' is-on' : '');
      b.querySelector('.s').textContent = off ? '已占用' : on ? '已选' : '可订';
    });
    $('cmSub').textContent = md(S.date) + ' ' + range(S.s, S.e) + ' · ' + free.length + ' 片场整段空闲';
  }
  document.querySelector('#sheet-court .plan').addEventListener('click', function (e) {
    var b = e.target.closest('.pcourt');
    if (!b || b.classList.contains('is-off')) return;
    var c = +b.getAttribute('data-court');
    var i = C.indexOf(c);
    if (i >= 0) {
      if (C.length === 1) { NN.toast('至少选择 1 片场地'); return; }
      C.splice(i, 1);
    } else { C.push(c); C.sort(); }
    renderPlan();
  });
  $('cmOk').addEventListener('click', function () {
    S.courts = C.slice();
    NN.closeSheet();
    renderCourts();
    renderSummary();
  });
  NN.hooks['sheet-court'] = { enter: function () { C = S.courts.slice(); renderPlan(); } };

  /* ---------- 8. 价格明细弹层 ---------- */
  NN.hooks['sheet-price'] = {
    enter: function (trigger) {
      var fromOrder = trigger && trigger.getAttribute && trigger.getAttribute('data-from') === 'order';
      var per = yuan(rate() * hours(S.s, S.e));
      var h = S.courts.map(function (c) {
        return '<div class="prow"><span>' + c + ' 号场</span><span class="t">' + hoursText(S.e - S.s) + ' × ¥' + yuan(rate()) + '</span><span class="v">¥' + per + '</span></div>';
      }).join('');
      if (fromOrder) {
        if (voucher()) h += '<div class="prow"><span>代金券减免</span><span class="v">−¥' + voucher() + '</span></div>';
        h += '<div class="prow total"><span>应付</span><span class="v">¥' + yuan(amount() - voucher()) + '</span></div>';
      } else {
        h += '<div class="prow total"><span>合计</span><span class="v">¥' + yuan(amount()) + '</span></div>';
      }
      $('psRows').innerHTML = h;
    }
  };

  /* ---------- 9. 提交订单 · 微信支付 ---------- */
  function ymd(dt, sep) { return dt.y + sep + pad(dt.m) + sep + pad(dt.d); }
  NN.hooks.order = {
    enter: function () {
      var total = amount();
      var off = voucher(), pay = Math.max(0, total - off);
      $('oVenue').textContent = S.v.name;
      $('oCourt').textContent = S.sport + courtsText(S.courts);
      $('oTime').textContent = ymd(S.date, '-') + ' ' + weekName(S.date) + ' ' + range(S.s, S.e);
      $('oPay').textContent = yuan(pay);
      $('oSub').textContent = off ? '原价 ¥' + yuan(total) + ' · 已优惠 ¥' + off : '满 ¥100 可用代金券';
      $('oOff').textContent = off ? '平台代金券 −¥' + off : '满 ¥100 减 ¥10';
      $('oTemp').textContent = CK.long(iso(S.date));
    }
  };

  // 立即支付：付好 → 预订成功；关掉支付弹层 → 订单先留着，15 分钟内能在「我的订单」里继续付
  var lastOrder = null;
  function makeOrder(st) {
    return ST.add({ kind: 'book', st: st, name: S.v.name, v: VENUES.indexOf(S.v), sport: S.sport, court: courtsText(S.courts), date: iso(S.date), s: hm(S.s), e: hm(S.e),
      km: S.v.dist, total: amount(), off: voucher(), img: S.v.photo, fresh: true, payEnd: st === 'pay' ? CK.now().getTime() + 9e5 : 0 });
  }
  $('oGo').addEventListener('click', function () {
    NN.pay({
      amount: amount() - voucher(), title: S.v.name,
      onOk: function () { lastOrder = makeOrder('use'); NN.go('success', 'replace'); },
      onCancel: function () {
        lastOrder = makeOrder('pay');
        NN.toast('还没付款，场地先留 15 分钟');
        NN.orders.open(lastOrder.id, 'replace');
      }
    });
  });
  $('okOrder').addEventListener('click', function () { if (lastOrder) NN.orders.open(lastOrder.id); else NN.orders.list('all'); });

  /* ---------- 10. 预订成功（惊喜动效：插画弹出、标题上浮、卡片依次出现） ---------- */
  NN.hooks.success = {
    enter: function () {
      var ic = SPORT_ICON[S.sport] || SPORT_ICON['羽毛球'];
      var img = $('okIcon');
      img.src = ic[0]; img.style.width = ic[1] + 'px'; img.style.height = ic[2] + 'px';
      $('okSport').textContent = S.sport;
      $('okVenue').textContent = S.v.name;
      $('okItem').textContent = S.sport;
      $('okDate').textContent = ymd(S.date, '.');
      $('okSlot').textContent = courtsText(S.courts) + '｜' + range(S.s, S.e, '-');
    },
    show: function () {
      var reduce = NN.reduced();
      function play(el, from, dur, delay, ease) {
        if (!el.animate) return;
        el.animate([from, { opacity: 1, transform: 'none' }], { duration: dur, delay: delay, easing: ease || NN.EASE_OUT, fill: 'backwards' });
      }
      if (reduce) {
        [$('okArt'), $('okTitle'), $('okCard'), $('okBtns')].forEach(function (el, i) { play(el, { opacity: 0 }, 300, 120 + i * 60); });
        return;
      }
      play($('okArt'), { opacity: 0, transform: 'scale(0.6)' }, 520, 250, 'cubic-bezier(0.34, 1.56, 0.64, 1)');
      play($('okTitle'), { opacity: 0, transform: 'translateY(8px)' }, 400, 340);
      play($('okCard'), { opacity: 0, transform: 'translateY(16px)' }, 440, 400);
      play($('okBtns'), { opacity: 0, transform: 'translateY(8px)' }, 360, 480);
    }
  };

  NN.booking = { S: S, VENUES: VENUES, cardHTML: card };
})();
