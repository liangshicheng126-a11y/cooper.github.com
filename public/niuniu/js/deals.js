/* =========================================================
   团购：详情、确认购买、购买成功（场馆特惠里的 订场 / 课程 / 团购 都走这里）
   设计来源：Figma「团购详情」「团购支付」「团购支付成功」
   每张券的名字、价格、限购写在 js/booking.js 的 dealsOf 里
   NN.deals.open(第几家场馆, 券的 id)
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, C = NN.clock, ST = NN.store, K = NN.club, B = NN.booking, VN = NN.venue;
  function $(id) { return document.getElementById(id); }
  function y(n) { return String(Math.round(n * 100) / 100); }
  var CHEV = '<img src="assets/icons/chev-12-g6.svg" alt="">';
  var TEL = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M5.6 1.9c.5-.2 1 0 1.3.5l1.3 2.4c.2.4.1.9-.2 1.2L6.9 7.2c.8 1.6 2.1 2.9 3.8 3.8l1.2-1.2c.3-.3.8-.4 1.2-.2l2.5 1.3c.4.3.6.8.4 1.3-.5 1.8-2 2.9-3.8 2.7C7.1 14.4 3.4 10.7 2.9 5.7 2.7 3.9 3.8 2.4 5.6 1.9z" fill="#323233"/></svg>';
  var DAYS = { deal: 30, course: 60 };
  var X = null, sold = {};                                 // X 正在看的券：{ i 第几家, v 场馆, d 券, key }；sold 这次打开后卖出的张数

  function all(v) { var g = B.dealsOf(v); return g.group.concat(g.court, g.course); }
  function get(i, id) { var v = B.VENUES[i], d = v && all(v).filter(function (x) { return x.id === id; })[0]; return d ? { i: i, v: v, d: d, key: i + '-' + id } : null; }
  function left(v, d) { return Math.max(0, d.left - (sold[B.VENUES.indexOf(v) + '-' + d.id] || 0)); }
  /* 我买过几张（取消、退款的不算） */
  function owned(x) { return ST.all().filter(function (o) { return (o.kind === 'deal' || o.kind === 'course') && o.v === x.i && (o.deal === x.key || (!o.deal && o.pack === x.d.t)) && ['pay', 'use', 'review', 'done'].indexOf(o.st) >= 0; }); }
  function had(x) { return owned(x).reduce(function (n, o) { return n + (o.count || 1); }, 0); }
  function room(x) { return Math.min(x.d.limit - had(x), left(x.v, x.d)); }
  ST.onCancel(function (o) { if (o.deal && sold[o.deal]) sold[o.deal] = Math.max(0, sold[o.deal] - (o.count || 1)); });

  function until(d) { return C.at(DAYS[d.kind]); }
  /* 购买须知：详情页和确认购买页用同一份 */
  function notice(x) {
    var d = x.d, course = d.kind === 'course';
    return [
      ['有效期', '购买后 ' + DAYS[d.kind] + ' 天内有效，到 ' + C.full(until(d)) + ' 为止'],
      ['不可用日期', d.out || '无'],
      ['使用时间', d.use],
      ['怎么预约', course ? '买好后联系教练约时间，至少提前 1 天' : '到店前 1 小时打电话或在线联系场馆，留好场地'],
      ['适用人数', d.people],
      ['适用人群', d.who],
      ['规则提醒', '每人限购 ' + d.limit + ' 张；不和优惠券同时使用；' + (course ? '没上的课可以退，按节数退款' : '没用过随时可以退，过期自动退')],
      ['温馨提示', '需要发票可以在订单里申请。未满 18 岁请由家长陪同。']
    ];
  }
  function noticeHTML(x) { return '<dl class="dl-note">' + notice(x).map(function (n) { return '<dt>' + n[0] + '</dt><dd>' + n[1] + '</dd>'; }).join('') + '</dl>'; }
  function more(x) {                                       // 补充说明
    var d = x.d, sp = x.v.sports[0], ski = !!x.v.courts, one = ski ? '1 条雪道' : '1 片场地';
    var t = { first: ['只限第一次来这家场馆的用户', '1 张券可以抵 1 小时、' + one + '的费用', '到店出示券码，前台帮你安排场地'], noon: ['只能在工作日中午使用', '1 张券可以抵 2 小时、' + one + '的费用', '不能拆成两次用'], pair: ski ? ['1 张券两个人用，一起滑 2 小时', '雪板和雪鞋用完请归还前台', '雪服、手套请自备，也可以现场租'] : ['1 张券可以用 1 片场地打 2 小时', '器材用完请归还前台', '人数超过场地上限时，前台会提醒'], card: ['可以借器材，不用自己带', '教练会先教 10 分钟基本动作', '适合第一次尝试' + sp + '的人'],
      try: ['1 节课 60 分钟，从热身和握拍教起'.replace('握拍', { '篮球': '运球', '足球': '传球', '滑雪': '站姿' }[sp] || '握拍'), '器材由场馆提供，穿运动服来就好', '课后教练会给一份练习建议'], base: ['4 节课，每节 90 分钟，固定教练', '第 1 节会先看水平再分组', '请假要提前 1 天，可以补课一次'] }[d.id];
    return '<ol class="dl-ol">' + t.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>';
  }
  function kv(k, v) { return '<p class="vi-kv"><span>' + k + '</span>' + v + '</p>'; }
  function line(k, v, act) { return '<button class="dl-row" data-dl="' + act + '"><span>' + k + '</span><em>' + v + '</em>' + CHEV + '</button>'; }
  function price(d) { return '<span class="dl-pr"><i>¥</i><b>' + y(d.price) + '</b><u>' + B.discount(d) + '</u><s>¥' + y(d.orig) + '</s></span>'; }

  /* ---------- 1. 详情 ---------- */
  var openPic = false;
  function render() {
    if (!X) return;
    var d = X.d, v = X.v, q = ' data-v="' + X.i + '"', rs = VN.reviews(X.i), n = room(X), mine = owned(X)[0];
    $('dlHero').src = d.big;
    var others = all(v).filter(function (o) { return o.id !== d.id; });
    $('dlBody').innerHTML = '<section class="ev-box ev-top dl-top"><div class="ln">' + price(d) + '<small>已售 ' + d.sold + '</small></div><h1>' + d.t + '</h1><p class="save">比门市价省 ¥' + y(d.orig - d.price) + '</p>' +
        '<div class="dl-row is-text"><span>限购</span><em>每人限购 ' + d.limit + ' 张' + (had(X) ? '，你已经买了 ' + had(X) + ' 张' : '') + '</em></div>' + line('须知', (d.kind === 'course' ? '提前 1 天约课' : '提前 1 小时预约') + ' · ' + DAYS[d.kind] + ' 天内有效', 'note') + line('保障', d.kind === 'course' ? '没上的课可退' : '随时退 · 过期退', 'safe') + line('门店', v.name, 'shop') + '</section>' +
      '<div class="dl-tabs" id="dlTabs" role="tablist"><button data-dt="info" role="tab">团购详情</button><button data-dt="note" role="tab">购买须知</button><button data-dt="say" role="tab">场馆评价</button></div>' +
      '<section class="ev-box" id="dlInfo"><h3>团购详情</h3>' + kv('包含内容', (d.kind === 'course' ? d.n + ' 节课，' + d.time : d.time + (v.courts ? '雪道' : '场地')) + (d.kit ? '，' + d.kit : '')) + kv('适用项目', v.sports[0]) + kv('适用人群', d.who) + '<h4>补充说明</h4>' + more(X) + '</section>' +
      '<section class="ev-box dl-pic' + (openPic ? ' is-open' : '') + '"><h3>图文详情</h3><div class="box"><img src="' + d.big + '" alt="' + d.t + '" loading="lazy"><p>' + v.name + '，' + v.say + '。</p>' + (v.hero.length > 1 && v.hero[1] !== d.big ? '<img src="' + v.hero[1] + '" alt="' + v.name + '" loading="lazy">' : v.hero[0] !== d.big ? '<img src="' + v.hero[0] + '" alt="' + v.name + '" loading="lazy">' : '') + '</div><button class="open" data-dl="pic">展开详情' + CHEV + '</button></section>' +
      '<section class="ev-box" id="dlNote"><h3>购买须知</h3>' + noticeHTML(X) + '</section>' +
      '<section class="ev-box" id="dlShop"><h3>适用门店</h3><div class="dl-shop"><button data-vq="venue"' + q + ' aria-label="查看' + v.name + '"><img src="' + v.photo + '" alt=""><span><b>' + v.name + '</b><small>' + v.score + ' · ' + v.booked + '</small><small>' + v.area + ' · ' + v.dist + 'km</small></span></button><button class="go" data-vq="map"' + q + '><img src="assets/icons/map-18.svg" alt="">地图</button><button class="go" data-vq="call"' + q + '>' + TEL + '电话</button></div>' +
        '<h4>这家场馆的其他特惠</h4><div class="ev-row dl-more">' + others.map(function (o) { return '<button class="ev-mini" data-deal-go="' + o.id + '"><img src="' + o.img + '" alt=""><b>' + o.t + '</b><em>¥' + y(o.price) + '<u>' + B.discount(o) + '</u></em></button>'; }).join('') + '</div></section>' +
      '<section class="ev-box dl-say" id="dlSay"><h3>场馆评价<small>' + VN.count(v) + '</small></h3><p class="tg">' + VN.topTags(rs).map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</p>' + rs.slice(0, 2).map(function (r) { return VN.card(r); }).join('') + '<button class="vi-more" data-vq="reviews"' + q + '>全部评价' + CHEV + '</button></section>';
    $('dlBar').innerHTML = '<button class="od-act" data-dl="chat"><svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M3 10V8.5a6 6 0 0112 0V10M3 9.5h1.5a.8.8 0 01.8.8v2.4a.8.8 0 01-.8.8H4.2A1.2 1.2 0 013 12.3V9.5zM15 9.5h-1.5a.8.8 0 00-.8.8v2.4a.8.8 0 00.8.8h.3A1.2 1.2 0 0015 12.3V9.5zM14.5 13.5c-.6 1.5-2 2-3.9 2" stroke="#323233" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>联系商家</button><div class="ev-ops">' +
      (n > 0 ? '<button class="btn btn-primary btn-lg tap" data-dl="buy">立即抢购<small class="dl-ap">折后 ¥' + y(d.price) + '</small></button>' : mine ? '<button class="btn btn-primary btn-lg tap" data-order="' + mine.id + '">已经买过，去使用</button>' : '<button class="btn btn-lg is-dis" disabled>已经抢光</button>') + '</div>';
    spy();
  }
  /* 页签跟着滚动走：滑到哪一段，哪个页签亮 */
  var PART = { info: 'dlInfo', note: 'dlNote', say: 'dlSay' }, solid = false, lock = 0;
  function spy() {
    var top = $('dlScroll').scrollTop, on = 'info', bar = $('dlTabs');
    if (!bar) return;
    for (var k in PART) if ($(PART[k]).offsetTop + $('dlBody').offsetTop - 160 <= top) on = k;
    if (Date.now() > lock) mark(on);
  }
  function mark(on) {
    var bar = $('dlTabs');
    if (on === bar.getAttribute('data-on')) return;
    bar.setAttribute('data-on', on);
    Array.prototype.forEach.call(bar.children, function (b) { var v = b.getAttribute('data-dt') === on; b.classList.toggle('is-on', v); b.setAttribute('aria-selected', String(v)); });
  }
  function jump(id) { $('dlScroll').scrollTo({ top: $(id).offsetTop + $('dlBody').offsetTop - 144, behavior: NN.reduced() ? 'auto' : 'smooth' }); }
  $('dlScroll').addEventListener('scroll', function () {
    var s = this.scrollTop > 150;
    if (s !== solid) { solid = s; $('dlHead').classList.toggle('is-solid', s); NN.setStatusBar('deal', s ? 'dark' : 'light'); }
    spy();
  }, { passive: true });
  NN.hooks.deal = {
    enter: function () { solid = false; openPic = false; K.resetPhotoHead('deal', 'dlHead'); $('dlScroll').scrollTop = 0; render(); },
    resume: render
  };
  function card(x) { return { kind: 'deal', id: x.key, title: x.d.t + ' ¥' + y(x.d.price), sub: x.v.name, cover: x.d.img }; }
  $('page-deal').addEventListener('click', function (e) {
    var t = e.target.closest('[data-dt]'), g = e.target.closest('[data-deal-go]'), b = e.target.closest('[data-dl]');
    if (t) {
      t = t.getAttribute('data-dt');
      mark(t);
      lock = Date.now() + 700;                             // 正在滑过去的时候，页签先不跟着变
      jump(PART[t]);
      return;
    }
    if (g) { X = get(X.i, g.getAttribute('data-deal-go')); openPic = false; render(); $('dlScroll').scrollTop = 0; if ($('dlBody').animate) $('dlBody').animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 200, easing: NN.EASE_OUT }); return; }
    if (!b) return;
    b = b.getAttribute('data-dl');
    if (b === 'note') jump('dlNote');
    if (b === 'shop') jump('dlShop');
    if (b === 'pic') { openPic = true; $('page-deal').querySelector('.dl-pic').classList.add('is-open'); }
    if (b === 'safe') VN.sheet('购买保障', X.d.kind === 'course' ? [['', '没上的课可退', '开课前全额退；上了一部分，按没上的节数退。'], ['', '原路退回', '付款时用的什么，就退回到什么，1–3 个工作日到账。']] : [['', '随时退', '没有使用的券随时可以申请退款，不收手续费。'], ['', '过期退', '到期没有用掉会自动全额退款，不用自己申请。'], ['', '原路退回', '付款时用的什么，就退回到什么，1–3 个工作日到账。']]);
    if (b === 'chat') NN.msg.askHost(X.v.name, X.v.photo, card(X), '你正在和「' + X.v.name + '」的前台聊天', '你好，这里是' + X.v.name + '。想约时间、问场地都可以留言，前台 10:00–20:00 在线。');
    if (b === 'buy') { Y = { x: X, n: 1, way: 'wx' }; NN.go('dealpay'); }
  });

  /* ---------- 2. 确认购买 ---------- */
  var Y = null;
  function total() { return Math.round(Y.x.d.price * Y.n * 100) / 100; }
  function fee(k, v, cls) { return '<div class="es-fee' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span><b>' + v + '</b></div>'; }
  function renderPay() {
    if (!Y) return;
    var d = Y.x.d, max = room(Y.x), t = total(), sp = NN.payWay.split(Y.way, t, Y.x.i);
    $('dpBody').innerHTML = '<section class="ev-box dp-top"><div><b>' + d.t + '</b><span>' + Y.x.v.name + '</span>' + price(d) + '</div><img src="' + d.img + '" alt=""></section>' +
      '<section class="ev-box dp-pick"><div class="pb-step"><span>购买数量<small>每人限购 ' + d.limit + ' 张</small></span><button data-dp="-1" aria-label="少一张"' + (Y.n <= 1 ? ' disabled' : '') + '>−</button><b aria-live="polite">' + Y.n + '</b><button data-dp="1" aria-label="多一张"' + (Y.n >= max ? ' disabled' : '') + '>+</button></div>' +
        '<button class="bo-row" data-dp="way"><span>支付方式</span><em>' + NN.payWay.text(sp) + '</em>' + CHEV + '</button></section>' +
      '<section class="ev-box"><h3>费用明细</h3>' + fee('团购价', '¥' + y(d.price) + ' × ' + Y.n + ' 张') + fee('门市价', '<s>¥' + y(d.orig * Y.n) + '</s>') + fee('应付合计', '¥' + y(t), 'is-sum') + (sp.part && sp.wx ? fee(NN.payWay.name(sp.way) + '抵扣', '−¥' + y(sp.part)) + fee('微信支付', '¥' + y(sp.wx)) : '') + '</section>' +
      '<section class="ev-box"><h3>购买须知</h3>' + noticeHTML(Y.x) + '</section>';
    $('dpOk').textContent = '确认支付 ¥' + y(t);
  }
  NN.hooks.dealpay = { enter: function () { renderPay(); }, resume: renderPay };
  $('page-dealpay').addEventListener('click', function (e) {
    var b = e.target.closest('[data-dp]');
    if (!b) return;
    b = b.getAttribute('data-dp');
    if (b === 'way') { NN.payWay.open({ amount: total(), way: Y.way, v: Y.x.i, onPick: function (w) { Y.way = w; renderPay(); } }); return; }
    Y.n = Math.max(1, Math.min(room(Y.x), Y.n + +b));
    renderPay();
  });
  function make(st, paid) {
    var x = Y.x, d = x.d, v = x.v, n = Y.n, o = {
      st: st, v: x.i, sport: v.sports[0], total: total(), img: d.img, deal: x.key, count: n, until: until(d), fresh: true, payEnd: st === 'pay' ? C.now().getTime() + 9e5 : 0,
      pw: Y.way, way: paid ? paid.text : NN.payWay.name(Y.way), paid: paid || null
    };
    if (d.kind === 'deal') { o.kind = 'deal'; o.name = v.name; o.pack = d.t; } else {
      o.kind = 'course'; o.name = d.t; o.pack = d.n * n + ' 节 ' + d.people + '课'; o.place = v.name; o.addr = v.addr; o.left = d.n * n + ' 节课'; o.lessons = [d.n * n, d.n * n]; o.rule = d.time + ' · 请提前联系教练预约';
    }
    sold[x.key] = (sold[x.key] || 0) + n;
    return ST.add(o);
  }
  $('dpOk').addEventListener('click', function () {
    if (room(Y.x) < Y.n) { NN.toast('剩余数量不够了，请返回重新选'); return; }
    NN.pay({ amount: total(), title: Y.x.v.name, way: Y.way, v: Y.x.i,
      onOk: function (paid) { success(make('use', paid).id); },
      onCancel: function () { NN.payFail(make('pay').id); }
    });
  });

  /* ---------- 3. 购买成功 ---------- */
  var okId = null;
  function success(id) { okId = id; NN.go('dealok', 'replace'); }
  function renderOk() {
    var o = ST.get(okId);
    if (!o) return;
    var course = o.kind === 'course', name = course ? o.name : o.pack;
    $('dkBody').innerHTML = '<div class="ek-top"><i><svg viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M6.5 14.6l5 5 10-11" stroke="#111" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></i><h2>购买成功</h2><p>' + (course ? '联系教练约好时间，就可以来上课了' : '到店前联系场馆留好场地，出示券码就能用') + '</p></div>' +
      '<section class="ev-box dk-pay">' + fee('实付金额', '¥' + y(o.pay)) + fee('支付方式', o.way) + '</section>' +
      '<section class="dk-ticket"><p><b>' + name + '</b><span>× ' + (o.count || 1) + '</span></p><div><img src="assets/icons/qr-code.svg" alt="券码二维码"><b>' + ST.code(o) + '</b><small>有效期至 ' + C.full(o.until) + '</small></div></section>' +
      '<section class="ev-box is-lime"><h3>使用前看一下</h3><p class="ev-txt is-sec">' + (course ? '至少提前 1 天约课；没上的课可以按节数退。' : '至少提前 1 小时预约；没用过随时退，过期自动退。') + '券码也能在「我的订单」里找到。</p></section>';
    $('dkOrder').setAttribute('data-order', o.id);
  }
  NN.hooks.dealok = { enter: renderOk, resume: function () { var o = ST.get(okId); if (!o || o.st !== 'use') NN.back(); else renderOk(); } };
  $('dkCall').addEventListener('click', function () { var o = ST.get(okId); if (o) NN.map.callPlace(NN.map.find('venue-' + o.v)); });

  function open(i, id) { var x = get(i, id); if (!x) return; X = x; NN.go('deal'); }
  function fromKey(key) { var a = String(key).split('-'); return get(+a[0], a[1]); }
  NN.deals = {
    open: open, left: left, success: success,
    openKey: function (key) { var x = fromKey(key); if (x) open(x.i, x.d.id); },
    again: function (o) { var x = fromKey(o.deal) || get(o.v, 'card'); X = x; NN.go('deal', 'replace'); }
  };
})();
