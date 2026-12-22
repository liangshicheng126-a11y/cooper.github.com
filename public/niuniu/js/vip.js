/* =========================================================
   会员中心（2026-12-09）：会员卡 / 优惠券 / 权益卡、优惠券历史记录、牛牛雪怪权益卡详情
   - 余额读「我的钱包」的演示余额，明细 / 流水进入钱包；优惠券复用钱包里的同一套卡券数据和样式
   - 「立即购买」只在本次页面内记为已购买，不发起支付、不扣款
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, M = NN.mine, U = M.ui, $ = U.$, esc = U.esc;
  var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var tab = 'card', bought = false;
  var BENEFITS = [
    { id: 'snow', name: '牛牛雪怪权益卡', img: 'assets/vip/benefit-snow.jpg' },
    { id: 'basketball', name: '篮球权益卡', img: 'assets/vip/benefit-basketball.jpg' },
    { id: 'badminton', name: '羽毛球权益卡', img: 'assets/vip/benefit-badminton.jpg' }
  ];
  var C = NN.clock;
  var HISTORY = [
    { value: 10, min: 100, title: '场馆预订10元券', expires: C.full(C.at(-35)) + '至' + C.full(C.at(-5)), state: '已使用' },
    { value: 10, min: 100, title: '场馆预订10元券', expires: C.full(C.at(-62)) + '至' + C.full(C.at(-32)), state: '已失效' }
  ];

  function help() { return '<span class="vip-help" aria-hidden="true"><img src="assets/vip/help-circle.svg" alt=""><img class="mark" src="assets/vip/help-mark.svg" alt=""></span>'; }
  function cardPane() {
    return '<div class="vip-card-pane">' +
      '<div class="vip-card" role="img" aria-label="NiuGo 会员卡，默认卡片">' +
        '<span class="vip-card-no">2105137896870776</span>' +
        '<span class="vip-card-tag"><img src="assets/vip/tag-default.svg" alt=""><span>默认卡片</span></span>' +
        '<img class="vip-card-mascot" src="assets/vip/card-mascot.webp" alt="">' +
        '<span class="vip-card-exp">卡有效期：' + (+C.today.slice(0, 4) + 1) + '-11-10</span>' +
        '<button class="vip-card-flow" data-vip-act="flow">明细/流水' + help() + '</button>' +
      '</div>' +
      '<div class="vip-balance">' +
        '<button data-vip-act="balance" aria-label="余额 ' + M.money(M.state.wallet.available) + ' 元"><span class="num"><small>¥</small><b>' + M.money(M.state.wallet.available) + '</b></span><span class="lab">余额</span></button>' +
        '<button data-vip-act="benefits" aria-label="权益卡 ' + benefitCount() + ' 张"><span class="num"><b>' + benefitCount() + '</b><small>张</small></span><span class="lab">权益卡</span></button>' +
        '<button data-vip-act="points" aria-label="积分 0 个"><span class="num"><b>0</b><small>个</small></span><span class="lab">积分</span></button>' +
      '</div></div>';
  }
  function benefitCount() { return NN.vipFan ? NN.vipFan.count : BENEFITS.length; }
  function couponPane() {
    var list = M.state.coupons.filter(function (c) { return !c.expired && !c.used; });
    return '<div class="vip-coupon-pane">' + (list.length ? list.map(M.couponHTML).join('') : U.empty('暂无可用的优惠券')) +
      '<button class="vip-history-link" data-go="viphistory">历史记录<img src="assets/icons/chev-12-dark.svg" alt=""></button></div>';
  }
  function benefitPane() {
    return '<div class="vip-benefit-pane">' + BENEFITS.map(function (b) {
      return '<button class="vip-benefit" data-vip-benefit="' + b.id + '" aria-label="' + b.name + '"><img src="' + b.img + '" alt=""></button>';
    }).join('') + '</div>';
  }
  function render(animate) {
    each(document.querySelectorAll('[data-vip-tab]'), function (b) {
      var on = b.getAttribute('data-vip-tab') === tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
    });
    var body = $('vipBody');
    // 权益卡栏：Apple Wallet 式大卡堆叠（js/vip-wallet.js，2026-12-21）；没加载到时退回原来的叠卡 / 列表
    if (tab === 'benefit' && NN.vipWallet) { body.innerHTML = ''; if (NN.vipFan) NN.vipFan.hide(); NN.vipWallet.show(animate); return; }
    if (NN.vipWallet) NN.vipWallet.hide();
    if (tab === 'benefit' && NN.vipFan) { body.innerHTML = ''; NN.vipFan.show('tab'); return; }
    body.innerHTML = tab === 'card' ? cardPane() : tab === 'coupon' ? couponPane() : benefitPane();
    if (animate) { body.classList.remove('vip-pane-in'); void body.offsetWidth; body.classList.add('vip-pane-in'); }
    // 会员卡页：余额卡片下方也放一组叠卡
    if (NN.vipFan) { if (tab === 'card') NN.vipFan.show('embed'); else NN.vipFan.hide(); }
  }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function setTab(t) {
    if (t === tab) return;
    tab = t;
    $('vipScroll').scrollTop = 0;
    render(true);
  }
  // 进「我的」以后先悄悄把会员中心的卡面图取好，点进去不用等
  var mh = NN.hooks.mine || (NN.hooks.mine = {}), mineShow = mh.show;
  mh.show = function (mode) { if (mineShow) mineShow.call(mh, mode); setTimeout(function () { NN.fetchImages('vip'); }, 500); };
  NN.hooks.vip = {
    enter: function () {
      // 预览用：网址 #vip?tab=benefit 直接打开权益卡栏（平时从「我的」进来仍是会员卡栏）
      tab = /[?&]tab=benefit\b/.test(location.hash) ? 'benefit' : 'card';
      render(false);   // 下划线由 app.js 的 NN.tabLine 跟随（进页面时直接到位，不滑）
    },
    resume: function () { render(false); }
  };
  M.subscribe(function () { if (NN.current() === 'vip') render(false); });

  var page = $('page-vip');
  var navTitle = page.querySelector('.nav-title'), backBtn = page.querySelector('[data-back]');
  var centerTitle = navTitle.textContent;
  NN.vip = {
    setDetailTitle: function (name) {
      navTitle.textContent = name || centerTitle;
      backBtn.setAttribute('aria-label', name ? '返回卡片列表' : '返回');
    }
  };
  page.addEventListener('click', function (e) {
    var b;
    if (e.target.closest('[data-back]') &&
        ((NN.vipWallet && NN.vipWallet.close()) || (NN.vipFan && NN.vipFan.close()))) {
      e.preventDefault(); e.stopPropagation(); return;
    }
    if ((b = e.target.closest('[data-vip-tab]'))) { setTab(b.getAttribute('data-vip-tab')); return; }
    if ((b = e.target.closest('[data-vip-act]'))) {
      var act = b.getAttribute('data-vip-act');
      if (act === 'flow' || act === 'balance') { M.walletTab = 'wallet'; M.openPage('mywallet'); return; }
      if (act === 'points') { NN.toast('积分明细演示版暂未开放'); return; }
      if (act === 'benefits') { setTab('benefit'); return; }
    }
    if ((b = e.target.closest('[data-vip-benefit]'))) {
      var id = b.getAttribute('data-vip-benefit');
      if (id === 'snow') { NN.go('vipbenefit'); return; }
      var item = BENEFITS.filter(function (x) { return x.id === id; })[0];
      NN.toast(item.name + '详情演示版暂未开放');
    }
  });
  page.addEventListener('keydown', function (e) {
    var b = e.target.closest('[data-vip-tab]');
    if (!b || ['ArrowLeft', 'ArrowRight'].indexOf(e.key) < 0) return;
    e.preventDefault();
    var order = ['card', 'coupon', 'benefit'], i = order.indexOf(b.getAttribute('data-vip-tab'));
    var next = order[(i + (e.key === 'ArrowRight' ? 1 : 2)) % 3];
    setTab(next);
    page.querySelector('[data-vip-tab="' + next + '"]').focus();
  });

  /* ---------- 历史记录：已使用 / 已失效 ---------- */
  function historyHTML(c) {
    return '<article class="vip-hc"><img class="ticket" src="assets/mine/coupon-ticket.svg" alt=""><img class="ticket-value-bg" src="assets/mine/coupon-footer-gray.svg" alt="">' +
      '<div class="my-coupon-pattern"><img src="assets/mine/coupon-use.svg" alt=""></div>' +
      '<span class="vip-hc-yen">¥</span><b class="vip-hc-value">' + c.value + '</b><span class="vip-hc-min">满¥' + c.min + '可用</span>' +
      '<span class="vip-hc-title">' + esc(c.title) + '</span><span class="vip-hc-tag">' + c.state + '</span>' +
      '<span class="vip-hc-expires">' + esc(c.expires) + '</span><span class="vip-hc-note">*仅限购买指定商品</span></article>';
  }
  function renderHistory() {
    var expired = M.state.coupons.filter(function (c) { return c.expired || c.used; }).map(function (c) {
      return { value: c.value, min: c.min, title: c.title, expires: c.expires, state: c.used ? '已使用' : '已失效' };
    });
    $('vipHistoryList').innerHTML = HISTORY.concat(expired).map(historyHTML).join('');
  }
  NN.hooks.viphistory = { enter: renderHistory, resume: renderHistory };

  /* ---------- 牛牛雪怪权益卡 ---------- */
  function syncBuy() {
    var btn = $('vbBuy');
    btn.textContent = bought ? '已购买' : '立即购买';
    btn.classList.toggle('is-bought', bought);
  }
  NN.hooks.vipbenefit = { enter: function () { syncBuy(); } };
  $('vbAccHead').addEventListener('click', function () {
    var acc = $('vbAcc'), open = !acc.classList.contains('is-open');
    acc.classList.toggle('is-open', open);
    this.setAttribute('aria-expanded', String(open));
  });
  $('vbBuy').addEventListener('click', function () {
    if (bought) { NN.toast('已购买，可在会员中心「权益卡」中查看'); return; }
    U.dialog({
      title: '购买牛牛雪怪权益卡',
      html: '<p>优惠套餐 <b>¥199.99</b></p><p class="my-muted">这是演示页面：不会发起微信支付，也不会扣款。确认后只在本次打开的页面中显示为已购买。</p>',
      confirm: '确认购买（演示）',
      submit: function () {
        bought = true;
        syncBuy();
        if (!reduceMQ.matches && NN.pop) NN.pop($('vbBuy'));
        NN.toast('购买成功（演示）', 'ok');
        return true;
      }
    });
  });
})();
