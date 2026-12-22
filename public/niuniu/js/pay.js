/* =========================================================
   收银台：优惠券、支付方式（微信 / 会员卡余额 / 商家卡，余额不够可以组合付款）、付款、付款结果
   订场、报名、团购、订单里「继续支付」都走这里：
   NN.pay({ amount: 90, title: '牛牛运动', way: 'wx' | 'card' | 'shop', v: 第几家场馆, onOk: 付好以后（会带上这次怎么付的）, onCancel: 关掉支付弹层以后 })
   设计来源：Figma「订场优惠券」「支付订单 · 选择支付方式 / 组合付款」「支付中 / 结果确认中 / 支付未完成 / 支付超时」
   纯前端演示：不会真的扣款，不会唤起微信
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, ST = NN.store, C = NN.clock;
  var $ = function (id) { return document.getElementById(id); };
  var app = document.getElementById('app');
  function y(n) { return String(Math.round(n * 100) / 100); }
  function M() { return NN.mine; }

  /* ---------- 1. 优惠券：钱包里的券，用掉就少一张，订单取消或退款再还回来 ---------- */
  function coupons() { return M().state.coupons; }
  function why(c, total) { return c.expired ? '已失效' : c.used ? '已使用' : total < c.min ? '还差 ¥' + y(c.min - total) : ''; }
  function usable(total) { return coupons().filter(function (c) { return !why(c, total); }); }
  NN.coupons = {
    usable: usable,
    get: function (id, total) { return usable(total).filter(function (c) { return c.id === id; })[0] || null; },
    best: function (total) {                               // 钱包里点过「立即使用」的那张优先，其次面额大的
      var list = usable(total), want = M().state.selectedCoupon;
      return list.filter(function (c) { return c.id === want; })[0] || list.sort(function (a, b) { return b.value - a.value; })[0] || null;
    },
    hint: function (total) {                               // 一张都用不了时写原因
      var left = coupons().filter(function (c) { return !c.expired && !c.used; });
      return left.length ? '满 ¥' + left[0].min + ' 可用，' + why(left[0], total) : '没有可用的优惠券';
    },
    use: function (id, order) { coupons().forEach(function (c) { if (c.id === id) c.used = order; }); if (M().state.selectedCoupon === id) M().state.selectedCoupon = null; M().notify(); },
    open: function (cfg) { cp = cfg; cpSel = cfg.value; renderCoupons(); NN.openSheet('coupon'); }
  };
  var cp = null, cpSel = null;
  function renderCoupons() {
    var list = coupons().filter(function (c) { return !c.expired && !c.used; });
    $('cpBody').innerHTML = (list.map(function (c) {
      var no = why(c, cp.total), on = cpSel === c.id;
      return '<button class="cp-it' + (on ? ' is-on' : '') + (no ? ' is-no' : '') + '" data-cp="' + c.id + '" role="radio" aria-checked="' + on + '"' + (no ? ' aria-disabled="true"' : '') + '>' +
        '<span class="l"><b><i>¥</i>' + c.value + '</b><small>满 ¥' + c.min + ' 可用</small></span><span class="r"><b>' + c.title + '<em>满减券</em></b><small>' + c.expires + '</small></span>' +
        '<span class="f"><small>*仅限场馆预订使用</small><u>' + (no || (on ? '已选用' : '使用')) + '</u></span></button>';
    }).join('') || '<p class="cp-none">没有可用的优惠券</p>') +
      (list.length ? '<button class="cp-no' + (cpSel ? '' : ' is-on') + '" data-cp="" role="radio" aria-checked="' + !cpSel + '"><i></i>不使用优惠券</button>' : '');
  }
  $('cpBody').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cp]');
    if (!b) return;
    var id = b.getAttribute('data-cp'), c = coupons().filter(function (x) { return x.id === id; })[0];
    if (c && why(c, cp.total)) { NN.toast('满 ¥' + c.min + ' 可用，' + why(c, cp.total)); return; }
    cpSel = id || null;
    renderCoupons();
  });
  $('cpOk').addEventListener('click', function () { var f = cp.onPick, id = cpSel; NN.closeSheet(true); f(id); });

  /* ---------- 2. 支付方式 ---------- */
  var NAME = { wx: '微信支付', card: '会员卡余额', shop: '商家卡' }, SHORT = { wx: '微信支付', card: '会员卡', shop: '商家卡' };
  function balance(way, v) { var s = M().state; return way === 'card' ? s.wallet.available / 100 : way === 'shop' ? (s.shopCards[v] || 0) / 100 : 0; }
  /* 余额先抵，不够的用微信补：part 余额抵多少，wx 还要微信付多少 */
  function split(way, amount, v) {
    var part = Math.min(amount, balance(way, v));
    return { way: part ? way : 'wx', part: part, wx: Math.round((amount - part) * 100) / 100 };
  }
  function text(s) { return !s.part ? NAME.wx : s.wx ? NAME[s.way] + ' ¥' + y(s.part) + ' + 微信 ¥' + y(s.wx) : NAME[s.way]; }
  NN.payWay = { name: function (w) { return NAME[w] || NAME.wx; }, split: split, text: text, balance: balance, open: function (cfg) { pm = cfg; pmSel = cfg.way || 'wx'; pmMix = false; renderWay(); NN.openSheet('paymethod'); } };
  var pm = null, pmSel = 'wx', pmMix = false;
  function due(way) { return way === 'shop' ? pm.full || pm.amount : pm.amount; }          // 商家卡不能和优惠券同享，按原价算
  var ICO = {
    wx: '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2.6c-5 0-9 3.3-9 7.4 0 2.3 1.3 4.4 3.3 5.7l-.7 2.7 3.1-1.6c1 .3 2.1.5 3.3.5 5 0 9-3.3 9-7.3s-4-7.4-9-7.4z" fill="#09b83e"/><path d="M6.8 10.3l2.7 2.3 6.6-5" stroke="#fff" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    card: '<svg viewBox="0 0 22 22" fill="none" stroke="#111" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4.8" width="17" height="12.6" rx="2"/><path d="M2.5 9h17M6 13.6h4" stroke-linecap="round"/></svg>',
    shop: '<svg viewBox="0 0 22 22" fill="none" stroke="#111" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M2.6 7.6V5h16.8v2.6a2.2 2.2 0 000 6.8V17H2.6v-2.6a2.2 2.2 0 000-6.8z"/><path d="M13.6 8v1.6M13.6 12.4V14" stroke-linecap="round"/></svg>'
  };
  function wayRow(way) {
    var on = pmSel === way, b = balance(way, pm.v), low = way !== 'wx' && b < due(way), sub = way === 'wx' ? '' : '余额 ¥' + b.toFixed(2) + (way === 'shop' ? ' · 不与优惠券同享' : low ? ' · 余额不足' : '');
    return '<div class="pm-it' + (on ? ' is-on' : '') + '"><button class="pm-main" data-pm="' + way + '" role="radio" aria-checked="' + on + '">' + ICO[way] + '<span><b>' + SHORT[way] + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span><i></i></button>' +
      (low && b > 0 ? '<button class="pm-mix" data-pm-mix="' + way + '">可组合付款<img src="assets/icons/chev-12-g6.svg" alt=""></button>' : '') + '</div>';
  }
  function renderWay() {
    var s = split(pmSel, due(pmSel), pm.v), h;
    $('pmTitle').textContent = pmMix ? '组合付款' : '选择支付方式';
    if (pmMix) {
      h = '<div class="pm-sum"><p><span>' + SHORT[pmSel] + '余额抵扣</span><b>−¥' + s.part.toFixed(2) + '</b></p><p><span>还需支付</span><b>¥' + s.wx.toFixed(2) + '</b></p></div><p class="pm-lab">选择补差方式</p>' +
        '<div class="pm-it is-on"><span class="pm-main">' + ICO.wx + '<span><b>微信支付</b></span><i></i></span></div><p class="pm-tip">' + (pmSel === 'shop' && pm.coupon ? '商家卡不能和优惠券一起用，这一单按原价 ¥' + y(due('shop')) + ' 计算' : '先扣' + SHORT[pmSel] + '余额，剩下的用微信付') + '</p>';
    } else {
      h = '<p class="pm-need">需支付<b>¥' + due(pmSel).toFixed(2) + '</b></p><div role="radiogroup">' + ['card'].concat(M().state.shopCards[pm.v] ? ['shop'] : [], 'wx').map(wayRow).join('') + '</div>';
    }
    $('pmBody').innerHTML = h;
    $('pmBack').hidden = !pmMix;
    $('pmOk').textContent = pmMix ? '确认组合付款' : '确定';
  }
  function toMix(way) { pmSel = way; pmMix = true; renderWay(); if ($('pmBody').animate) $('pmBody').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: NN.EASE_OUT }); }
  $('pmBody').addEventListener('click', function (e) {
    var b = e.target.closest('[data-pm]'), m = e.target.closest('[data-pm-mix]');
    if (m) { toMix(m.getAttribute('data-pm-mix')); return; }
    if (!b) return;
    var way = b.getAttribute('data-pm'), have = balance(way, pm.v);
    if (way !== 'wx' && !have) { NN.toast(SHORT[way] + '里没有余额了'); return; }
    pmSel = way;
    if (way !== 'wx' && have < due(way)) NN.toast(SHORT[way] + '余额不足，可选择组合付款');
    renderWay();
  });
  $('pmBack').addEventListener('click', function () { pmMix = false; renderWay(); });
  $('pmOk').addEventListener('click', function () {
    if (!pmMix && pmSel !== 'wx' && balance(pmSel, pm.v) < due(pmSel)) { toMix(pmSel); return; }       // 余额不够：先把怎么补差价说清楚，再确认
    var f = pm.onPick, way = pmSel;
    NN.closeSheet(true);
    f(way);
  });

  /* ---------- 3. 付款 ---------- */
  var job = null, timer = 0;
  var load = $('wxload');
  function loading(on, own) {
    load.classList.toggle('is-on', on);
    if (on) load.classList.toggle('is-own', !!own);          // 只用余额付时，不出现微信的标志
    load.setAttribute('aria-hidden', String(!on));
  }
  /* 换页、返回时调用：把「支付中」收掉。付款已经点过、但还没出结果就离开的，按没付成处理 */
  NN.hideLoading = function () {
    clearTimeout(timer);
    loading(false);
  };
  NN.pay = function (opt) {
    job = opt;
    if (!(opt.amount > 0)) { finish(); return; }          // 免费的不用付款，直接成功
    opt.split = split(opt.way || 'wx', opt.amount, opt.v);
    if (!opt.split.wx) {                                   // 余额够付：确认一下就扣
      NN.club.dialog({ title: '用' + NAME[opt.split.way] + '支付 ¥' + y(opt.amount) + '？', text: '付款后余额还剩 ¥' + (balance(opt.split.way, opt.v) - opt.amount).toFixed(2) + '。', okText: '确认支付', cancelText: '再想想',
        onOk: function () { run(900, true); }, onCancel: function () { job = null; } });
      return;
    }
    $('wxMch').textContent = opt.title || '牛牛运动';
    $('wxAmt').textContent = Number(opt.split.wx).toFixed(2);
    NN.openSheet('wxpay');
  };
  function run(ms, own) {
    loading(true, own);
    clearTimeout(timer);
    timer = setTimeout(function () { loading(false); finish(); }, ms);
  }
  function finish() {
    var j = job, s = j && j.split;
    job = null;
    if (!j) return;
    if (s && s.part) M().spend(s.way, j.v, Math.round(s.part * 100), j.title);
    if (j.onOk) j.onOk(s ? { text: text(s), way: s.way, part: s.part, v: j.v } : null);
  }
  $('wxPay').addEventListener('click', function () {
    var j = job;
    job = null;                                           // 先拿走，避免关弹层时被当成「取消」
    NN.closeSheet(true);
    job = j;
    run(1500);
  });
  NN.hooks['sheet-wxpay'] = {
    leave: function () {                                  // 点 × 或暗处关掉：没付款
      var j = job;
      job = null;
      if (j && j.onCancel) j.onCancel();
    }
  };
  /* 订单取消、退款、超时关闭：优惠券还回钱包，余额付的那部分按比例退回卡里 */
  ST.onCancel(function (o) {
    if (!M()) return;
    coupons().forEach(function (c) { if (c.used === o.id) c.used = null; });
    if (o.st === 'use' && o.paid && o.paid.part) M().giveBack(o.paid.way, o.paid.v, Math.round(ST.refundOf(o).back * o.paid.part / o.pay * 100), o.name);
    setTimeout(M().notify, 0);                             // 等订单状态改完再通知，避免在这里又触发一次取消
  });

  /* ---------- 4. 付款结果：支付未完成 → 查询中 → 订单已关闭 ---------- */
  var pid = null, checking = 0;
  function left(o) { var s = Math.max(0, Math.ceil((o.payEnd - C.now().getTime()) / 1000)); return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2); }
  function kv(k, v, cls) { return '<div class="es-fee"><span>' + k + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</b></div>'; }
  var INFO = '<svg viewBox="0 0 28 28" fill="none" stroke="#111" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="14" cy="14" r="9.6"/><path d="M14 13v5M14 9.4v.2"/></svg>';
  var CLOCK = '<svg viewBox="0 0 28 28" fill="none" stroke="#111" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="9.6"/><path d="M14 8.6V14l3.6 2.4"/></svg>';
  function itemCard(o) {
    return '<section class="es-card"><img src="' + (o.thumb || o.img) + '" alt=""><div><b>' + o.name + '</b><span>' + (o.date ? C.day(o.date) + ' ' + o.s + '–' + o.e : o.pack || '') + '</span><span>' + (o.kind === 'book' ? NN.booking.VENUES[o.v].area + ' · ' + o.court : '有效期至 ' + C.full(o.until)) + '</span><i>' + o.sport + '</i></div></section>';
  }
  function renderRes() {
    var o = pid && ST.get(pid);
    if (!o) return;
    var book = o.kind === 'book', st = o.st === 'pay' ? (checking ? 'check' : 'fail') : o.st === 'cancel' ? 'closed' : '';
    if (!st) return;
    var t = { fail: ['支付未完成', book ? '场地还给你留着，确认没有扣款后可以重新支付' : '订单还给你留着，确认没有扣款后可以重新支付'], check: ['支付结果确认中', '正在核对支付结果，如果已经扣款，请不要重复支付'], closed: ['订单已关闭', book ? '支付时间已经结束，场次已经释放' : '支付时间已经结束，名额已经释放'] }[st];
    $('pyTitle').textContent = st === 'closed' ? '订单详情' : '支付结果';
    $('pyBody').innerHTML = (book && st !== 'closed' ? NN.booking.stepsHTML(6) : '') +
      '<div class="py-top' + (st === 'check' ? ' is-check' : '') + '" role="status"><i>' + (st === 'check' ? CLOCK : INFO) + '</i><h2>' + t[0] + '</h2><p>' + t[1] + '</p></div>' + (st === 'closed' ? itemCard(o) : '') +
      '<section class="ev-box"><h3>订单信息</h3>' + kv('订单号', o.id) +
        (st === 'closed' ? kv('订单状态', '已关闭', 'is-gray') + kv('关闭原因', /超时/.test(o.why) ? '超时未支付' : '你取消了订单') : kv(st === 'check' ? '支付金额' : '应付金额', '¥' + y(o.pay)) + (st === 'check' ? kv('支付方式', text(split(o.pw || 'wx', o.pay, o.v))) : kv('剩余保留时间', '<span id="pyClock">' + left(o) + '</span>', 'is-red'))) + '</section>' +
      '<section class="ev-box is-lime"><h3>' + { fail: '已经扣款，却显示未完成？', check: '可以放心离开', closed: book ? '这个场次可能还有空位' : '还可以重新购买' }[st] + '</h3><p class="ev-txt is-sec">' +
        { fail: '可能是银行处理慢了一点。先查一下支付结果，避免重复付款。', check: '订单保存在「我的订单」里，回来以后可以再查。', closed: book ? '重新选择后，会按最新的价格和空场生成新订单。' : '重新下单后，会按最新的价格生成新订单。' }[st] + '</p>' + (st === 'fail' ? '<button class="py-ask" data-py="check">查询支付结果<img src="assets/icons/chev-12-g6.svg" alt=""></button>' : '') + '</section>';
    $('pyFoot').innerHTML = st === 'closed' ? '<button class="btn btn-primary btn-lg tap" data-py="again">' + (book ? '重新选择场次' : '重新购买') + '</button>'
      : '<button class="btn btn-outline btn-lg tap" data-py="order">查看订单</button><button class="btn btn-primary btn-lg tap" data-py="' + (st === 'check' ? '' : 'retry') + '"' + (st === 'check' ? ' disabled' : '') + '>' + (st === 'check' ? '正在查询…' : '重试支付') + '</button>';
    $('pyFoot').classList.toggle('is-two', st !== 'closed');
  }
  function endCheck() { clearTimeout(checking); checking = 0; }
  NN.hooks.payres = { enter: function () { endCheck(); renderRes(); }, resume: function () { var o = pid && ST.get(pid); if (!o || (o.st !== 'pay' && o.st !== 'cancel')) NN.back(); else renderRes(); }, leave: endCheck };
  /* 关掉支付弹层以后：订单留 15 分钟，来这一页可以重试 */
  NN.payFail = function (id) { pid = id; NN.go('payres', 'replace'); };
  $('page-payres').addEventListener('click', function (e) {
    var b = e.target.closest('[data-py]'), o = pid && ST.get(pid);
    if (!b || !o) return;
    b = b.getAttribute('data-py');
    if (b === 'order') NN.orders.open(o.id);
    if (b === 'retry') NN.payOrder(o);
    if (b === 'again') { if (o.kind === 'book') NN.booking.again(o); else NN.deals.again(o); }
    if (b === 'check') { checking = setTimeout(function () { checking = 0; if (NN.current() !== 'payres') return; renderRes(); NN.toast('没有查到扣款，可以放心重试'); }, 1800); renderRes(); }
  });
  /* 给一张还没付款的订单付钱，付好去对应的成功页 */
  NN.payOrder = function (o, onOk) {
    NN.pay({ amount: o.pay, title: o.name, way: o.pw, v: o.v, order: o,
      onOk: function (paid) {
        ST.set(o.id, { st: 'use', payEnd: 0, way: paid ? paid.text : o.way, paid: paid });
        if (onOk) onOk(); else if (o.kind === 'book') NN.booking.success(o.id); else NN.deals.success(o.id);
      },
      onCancel: function () { NN.toast('还没付款，订单先给你留着'); }
    });
  };
  setInterval(function () {                               // 倒计时；到点订单自动关闭，页面跟着变
    if (document.hidden || NN.current() !== 'payres') return;
    var o = pid && ST.get(pid), el = $('pyClock');
    if (o && o.st === 'pay') { if (el) el.textContent = left(o); } else if (o && el) { endCheck(); if (NN.isSheetOpen()) { job = null; NN.closeSheet(true); } renderRes(); }
  }, 1000);
})();
