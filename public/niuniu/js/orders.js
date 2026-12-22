/* =========================================================
   我的订单：列表、订单详情、入场码、申请退款、取消订单、评价
   设计来源：Figma「09 / 订单」「09.1 / 全部订单」「06 / 评价」
   数据都在「订单中心」js/store.js，这里只负责显示和操作
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, ST = NN.store, C = NN.clock;
  var app = document.getElementById('app');
  function $(id) { return document.getElementById(id); }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function yuan(n) { return '¥' + (Math.round(n * 100) / 100); }
  function money(o) { return o.pay ? yuan(o.pay) : '免费'; }
  function img(name) { return 'assets/order/' + name + '.svg'; }

  /* ---------- 1. 文案和颜色 ---------- */
  var STATES = [['all', '全部'], ['pay', '待付款'], ['use', '待使用'], ['review', '待评价'], ['after', '退款/售后']];
  var AFTER = { refund: 1, refunded: 1, refundfail: 1 };
  var TAG = { pay: '待付款', review: '待评价', done: '已完成', refund: '退款中', refunded: '已退款', refundfail: '退款失败', cancel: '已取消', expired: '已过期' };
  function tagText(o) { return o.st === 'use' ? (o.wait ? '候补中' : o.kind === 'course' || o.kind === 'deal' ? '待使用' : '待开始') : TAG[o.st]; }
  function tag(o) { return '<span class="or-tag is-' + o.st + (o.wait && o.st === 'use' ? ' is-wait' : '') + '">' + tagText(o) + '</span>'; }
  var SPORT = { '足球': 'icons/s36-football', '羽毛球': 'icons/s36-badminton', '网球': 'icons/s36-tennis', '篮球': 'icons/s36-basketball', '匹克球': 'icons/s36-pickleball', '飞盘': 'icons/s36-frisbee',
    '排球': 'icons/s36-volleyball', '乒乓球': 'icons/s36-pingpong', '滑雪': 'icons/s36-ski', '高尔夫': 'icons/s36-golf', '跑步': 'club/sport-run', '骑行': 'club/sport-ride', '瑜伽': 'club/sport-yoga' };
  function sportBox(sport) { return '<span class="or-ico"><img src="assets/' + (SPORT[sport] || SPORT['羽毛球']) + '.svg" alt=""></span>'; }
  function photo(o) { return '<span class="or-photo"><img src="' + (o.thumb || o.img) + '" alt="" loading="lazy" decoding="async"></span>'; }
  function hoursOf(o) { return (C.when(o.date, o.e) - C.when(o.date, o.s)) / 36e5; }
  function dateLine(o) { return o.date ? C.full(o.date) + ' ' + C.week(o.date) + '&nbsp;&nbsp;' + o.s + '-' + o.e : '有效期至 ' + C.full(o.until); }

  /* 每种状态能做什么：[按钮文字, 动作, 样式]，最后一个是主要操作 */
  function ops(o, detail) {
    if (o.st === 'pay') return [['取消订单', 'cancel'], [detail ? '继续支付' : '立即支付', 'pay', 'pri']];
    if (o.st === 'use') {
      if (o.wait) return [['退出候补', 'quit']];
      if (o.kind === 'join') return [['取消报名', 'quit'], ['签到码', 'code', 'pri']];
      if (o.kind === 'tour') return [['取消报名', 'quit'], detail ? ['签到码', 'code', 'pri'] : ['查看行程', 'open', 'pri']];
      return [['申请退款', 'refund'], [o.kind === 'book' ? '入场码' : '立即使用', 'code', 'pri']];
    }
    if (o.st === 'review') return (detail && o.pay ? [['开发票', 'invoice']] : o.kind === 'tour' ? [] : [['再来一单', 'again']]).concat([['评价', 'review', 'pri']]);
    if (o.st === 'done') return (detail && o.pay ? [['开发票', 'invoice']] : []).concat(o.review && !detail ? [['查看评价', 'myreview']] : [], [['再来一单', 'again', detail ? 'pri' : '']]);
    if (o.st === 'refund') return detail ? [] : [['退款进度', 'open']];
    if (o.st === 'refunded') return detail ? [['再次预订', 'again', 'pri']] : [['退款进度', 'open'], ['再来一单', 'again']];
    if (o.st === 'refundfail') return [['联系客服处理', 'kefu', 'pri']];
    return [[o.kind === 'deal' ? '再次购买' : detail ? '再次预订' : '再来一单', 'again', detail ? 'pri' : '']];
  }
  function opsHTML(o, detail) {
    return ops(o, detail).map(function (b) { return '<button class="or-btn' + (b[2] ? ' is-' + b[2] : '') + '" data-oa="' + b[1] + '" data-id="' + o.id + '">' + b[0] + '</button>'; }).join('');
  }

  /* ---------- 2. 我的订单（列表） ---------- */
  var F = { type: 'all', state: 'all', q: '' };
  var scroller = document.querySelector('#page-orders .scroll'), listEl = $('orList');
  function typeOf(o) { return o.kind === 'deal' ? 'book' : o.kind; }
  function inState(o, s) { return s === 'all' || o.st === s || (s === 'after' && AFTER[o.st]); }
  function rows() {
    var q = F.q.trim();
    return ST.all().filter(function (o) {
      return (F.type === 'all' || typeOf(o) === F.type) && inState(o, F.state) &&
        (!q || (o.name + ' ' + (o.pack || '') + ' ' + (o.court || '') + ' ' + (o.sport || '') + ' ' + (o.place || '') + ' ' + o.id).toLowerCase().indexOf(q.toLowerCase()) >= 0);
    }).sort(function (a, b) {
      var x = a.st === 'pay' ? 0 : 1, y = b.st === 'pay' ? 0 : 1;             // 等着付款的排最前，其余按下单时间倒序
      return x !== y ? x - y : a.made < b.made ? 1 : a.made > b.made ? -1 : 0;
    });
  }
  /* 24 小时内就要开始的那一场，卡片上方加一条绿色提示（Figma 订场页签第一张卡） */
  function nextUp(list) {
    return list.filter(function (o) { return o.st === 'use' && o.date && !o.wait && C.when(o.date, o.s) - C.now() < 36 * 36e5; })
      .sort(function (a, b) { return a.date + a.s < b.date + b.s ? -1 : 1; })[0];
  }
  function body(o) {
    if (o.kind === 'book') return sportBox(o.sport) + '<div class="tx"><b>' + esc(o.court) + ' ｜ ' + Math.round(hoursOf(o) * 10) / 10 + ' 小时</b><span>' + dateLine(o) + '</span></div>';
    if (o.kind === 'deal') return sportBox(o.sport) + '<div class="tx"><b>' + esc(o.pack) + ' × ' + (o.count || 1) + '</b><span>' + dateLine(o) + '</span></div>';
    if (o.kind === 'course') return photo(o) + '<div class="tx"><b>' + esc(o.pack) + '</b><span>' + dateLine(o) + '</span></div>';
    var left = o.cap - o.n;
    return photo(o) + '<div class="tx"><b>' + esc(o.pack || o.name) + '</b><span>' + dateLine(o) + '</span><i>组织者：' + esc(o.org) + ' ｜ ' + (o.st === 'use' && left > 0 ? '剩余名额 ' + left + '/' + o.cap : '已报 ' + o.n + '/' + o.cap + ' 人') + '</i></div>';
  }
  function cardHTML(o, hot) {
    return '<article class="or-wrap' + (hot ? ' is-next' : '') + '">' + (hot ? '<p class="or-flag"><svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M2.5 13V1.5h9L9.2 4.6l2.3 3.1h-9" stroke="#111" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"/></svg>即将进行的活动</p>' : '') +
      '<div class="or-card tap" data-order="' + o.id + '" role="button" tabindex="0" aria-label="' + esc(o.name) + '，' + tagText(o) + '">' +
      '<div class="or-hd"><img src="assets/icons/venue-bld-22.svg" alt=""><b>' + esc(o.name) + '</b>' + tag(o) + '</div>' +
      '<div class="or-bd">' + body(o) + '</div>' +
      '<div class="or-ft"><p>' + (o.st === 'pay' ? '应付' : '总价') + '：' + money(o) + '</p><div class="or-ops">' + opsHTML(o) + '</div></div></div></article>';
  }
  function emptyHTML() {
    var s = STATES.filter(function (x) { return x[0] === F.state; })[0][1];
    return '<div class="or-empty"><img src="' + img('empty') + '" alt=""><p>' + (F.q ? '没有找到「' + esc(F.q.trim()) + '」相关的订单' : F.state === 'all' ? '暂无订单' : '没有' + s + '的订单') + '</p>' +
      (F.q ? '' : '<button class="or-btn is-pri is-l" data-go="book">去订一场</button>') + '</div>';
  }
  function renderList() {
    var list = rows(), hot = F.state === 'all' || F.state === 'use' ? nextUp(list) : null;
    listEl.innerHTML = list.map(function (o) { return cardHTML(o, o === hot); }).join('') || emptyHTML();
    each(document.querySelectorAll('#orPills [data-st]'), function (b) {
      var on = b.getAttribute('data-st') === F.state;
      b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on));
    });
  }
  function swap() {                                       // 换条件：列表淡入，回到顶部
    renderList();
    scroller.scrollTop = 0;
    if (listEl.animate) listEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: NN.EASE_OUT });
  }
  $('orPills').innerHTML = STATES.map(function (s) { return '<button role="tab" data-st="' + s[0] + '">' + s[1] + '</button>'; }).join('');
  $('orPills').addEventListener('click', function (e) {
    var b = e.target.closest('[data-st]');
    if (!b || b.getAttribute('data-st') === F.state) return;
    F.state = b.getAttribute('data-st');
    swap();
  });
  var typeTabs = NN.initTabs($('orTypes'), function (key) { F.type = key; swap(); });
  $('orSearch').addEventListener('input', function () { F.q = this.value; renderList(); });
  $('orSearch').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); this.blur(); } });
  NN.hooks.orders = { enter: function () { renderList(); }, resume: renderList };
  function openList(state) {
    F = { type: 'all', state: state || 'all', q: '' };
    $('orSearch').value = '';
    typeTabs.select('all');
    if (NN.current() === 'orders') swap(); else NN.go('orders');
  }

  /* ---------- 3. 订单详情 ---------- */
  var cur = null, open = false;                           // open：价格明细是否展开
  function at(o, hm) { return C.cn(o.date) + ' ' + hm; }
  function clockLeft(o) { var s = Math.max(0, Math.ceil((o.payEnd - C.now().getTime()) / 1000)); return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2); }
  function banner(o) {
    var b = {
      pay: ['warn', 'st-clock', '待付款', '还剩 <span id="odClock">' + (o.payEnd ? clockLeft(o) : '') + '</span>，' + (o.key === 'hold' ? '超时名额会让给下一位' : '超时未支付订单将自动取消')],
      review: ['ok', 'st-check', '已完成', o.kind === 'book' ? '感谢光临，欢迎评价本次场地体验' : '感谢参与，说说这次体验怎么样'],
      done: ['ok', 'st-check', '已完成', o.review ? '已评价，谢谢你帮大家找到好场地' : '感谢光临，期待下次见'],
      refund: ['warn', 'st-loading', '退款处理中', '预计 1–3 个工作日原路退回 ' + yuan(o.back || o.pay)],
      refunded: ['ok', 'st-refund', '已退款', yuan(o.back || o.pay) + ' 已原路退回，可在支付账户查看到账记录'],
      refundfail: ['bad', 'st-info', '退款失败', '原账户无法退回，请联系客服处理'],
      cancel: ['mute', 'st-close', '已取消', esc(o.why || '订单已取消，名额已释放')],
      expired: ['mute', 'st-ticket', '已过期', yuan(o.back || o.pay) + ' 已自动退回原支付账户，无需操作']
    }[o.st];
    if (o.st === 'use') {
      b = o.wait ? ['info', 'st-clock', '候补中', '有人取消就会按顺序补位，并第一时间通知你']
        : o.kind === 'course' || o.kind === 'deal' ? ['info', 'st-ticket', '待使用', C.full(o.until) + ' 前有效，到店出示券码即可使用']
          : ['info', 'st-calendar', '待开始', at(o, o.s) + (o.kind === 'book' ? ' 开场，请提前到场' : o.kind === 'tour' ? ' 出发，请提前到集合点' : ' 开始，请准时集合')];
    }
    return '<div class="od-banner is-' + b[0] + '" role="status"><i><img src="' + img(b[1]) + '" alt=""></i><div><b>' + b[2] + '</b><p>' + b[3] + '</p></div></div>';
  }
  function kv(k, v, cls) { return '<div class="od-kv' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span><div>' + v + '</div></div>'; }
  function info(o) {
    var h = '<div class="od-title">' + (o.kind === 'book' || o.kind === 'deal' ? sportBox(o.sport) : photo(o)) + '<b>' + esc(o.kind === 'book' ? o.sport : o.kind === 'deal' ? o.pack : o.name) + '</b>' +
      (o.ref && (!o.ref.ev || NN.juniu.get(o.ref.ev)) ? '<button class="od-go" data-oa="event" data-id="' + o.id + '">查看活动<img src="assets/icons/chev-12-g6.svg" alt=""></button>' : '') + '</div>';
    var d = o.date ? o.date + '（' + C.week(o.date) + '）' : '';
    if (o.kind === 'book') h += kv('预订日期', d) + kv('时间场地', esc(o.court) + ' · ' + o.s + '–' + o.e) + (o.note ? kv('场地类型', esc(o.note)) : '');
    else if (o.kind === 'deal') h += kv('有效期至', C.full(o.until) + ' 23:59') + kv('购买数量', (o.count || 1) + ' 张');
    else if (o.kind === 'course') h += kv('课包内容', esc(o.pack)) + kv('剩余课时', esc(o.left)) + kv('有效期至', C.full(o.until) + ' 23:59');
    else h += kv(o.kind === 'tour' ? '出行日期' : '活动时间', d + ' ' + o.s + '–' + o.e) + (o.kind === 'tour' ? kv('行程内容', esc(o.pack)) : kv('报名分组', esc(o.group) + ' · ' + (o.people || 1) + ' 人')) + kv('组织者', esc(o.org));
    h += kv('订单编号', o.id + '<button class="od-copy" data-oa="copy" data-id="' + o.id + '">复制</button>') + kv('下单时间', o.made);
    if (o.st !== 'pay' && o.st !== 'cancel' && o.pay) h += kv('支付方式', esc(o.way));
    var word = o.st === 'pay' ? '应付金额' : o.st === 'cancel' ? '订单金额' : '实付金额';
    h += kv(word, '<em>' + money(o) + '</em>' + (o.off ? '<button class="od-more' + (open ? ' is-open' : '') + '" data-oa="detail" data-id="' + o.id + '" aria-expanded="' + open + '">价格明细<svg viewBox="0 0 10 6" fill="none" aria-hidden="true"><path d="M1 1l4 4 4-4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : ''));
    if (o.off && open) h += '<div class="od-sub">' + kv('订单原价', yuan(o.total)) + kv(o.offName || '代金券', '−' + yuan(o.off)) + (o.parts || []).map(function (p) { return kv(p[0], yuan(p[1])); }).join('') + '</div>';
    if (AFTER[o.st] || o.st === 'expired') {
      var tip = { refund: '到账时间以支付渠道通知为准', refunded: '退款完成时间 ' + (o.refundAt || ''), refundfail: '原支付账户异常，无法入账', expired: '到账时间以支付渠道通知为准' }[o.st];
      h += '<i class="od-line"></i>' + kv('退款金额', yuan(o.back || o.pay) + ' · ' + { refund: '原路退回', refunded: '已原路退回', refundfail: '原路退回失败', expired: '过期自动原路退回' }[o.st] + '<small>' + tip + '</small>');
    } else if (o.kind === 'book' && (o.st === 'use' || o.st === 'review' || o.st === 'done')) {
      h += '<i class="od-line"></i>' + kv('预订人手机', '138 **** <b class="od-ok">9807</b>' + (o.st === 'use' ? '<small>到场报后四位，或出示下方二维码</small>' : ''));
    }
    return '<section class="od-card">' + h + '</section>';
  }
  /* 退款进度：三步，走到哪一步哪一步亮 */
  function progress(o) {
    if (!o.askAt) return '';
    var ok = o.st === 'refunded', bad = o.st === 'refundfail';
    var s = [['提交退款申请', o.askAt, 'done'], [bad ? '原账户退回失败' : '场馆确认退款', bad ? '请联系客服换一个收款方式' : '已同意', bad ? 'bad' : 'done'], [bad ? '等待处理' : '退回支付账户', ok ? o.refundAt : bad ? '客服会在 1 个工作日内联系你' : '预计 1–3 个工作日到账', ok ? 'done' : bad ? '' : 'cur']];
    return '<section class="od-card od-steps"><h3>退款进度</h3>' + s.map(function (x) { return '<div class="od-step is-' + (x[2] || 'wait') + '"><i></i><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('') + '</section>';
  }
  function qrCard(o) {
    if (o.st !== 'use' || o.wait) return '';
    return '<section class="od-card od-qr"><img src="assets/icons/qr-code.svg" alt="核销二维码"><b>' + ST.code(o) + '</b><p>' + (o.kind === 'join' || o.kind === 'tour' ? '到场后给组织者扫码签到' : '到店后给工作人员扫码核销，使用前不要把券码发给别人') + '</p></section>';
  }
  function place(o) {
    var name = o.place || o.name;
    return '<section class="od-card od-place"><div><p><img src="assets/icons/venue-bld-22.svg" alt=""><b>' + esc(name) + '</b></p><span>' + esc(addrOf(o)) + '</span></div>' +
      '<button data-oa="map" data-id="' + o.id + '"><img src="assets/icons/map-18.svg" alt="">地图</button><button data-oa="phone" data-id="' + o.id + '"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M5.6 1.9c.5-.2 1 0 1.3.5l1.3 2.4c.2.4.1.9-.2 1.2L6.9 7.2c.8 1.6 2.1 2.9 3.8 3.8l1.2-1.2c.3-.3.8-.4 1.2-.2l2.5 1.3c.4.3.6.8.4 1.3-.5 1.8-2 2.9-3.8 2.7C7.1 14.4 3.4 10.7 2.9 5.7 2.7 3.9 3.8 2.4 5.6 1.9z" fill="#323233"/></svg>电话</button></section>';
  }
  function addrOf(o) { return o.addr || (o.v != null ? NN.booking.VENUES[o.v].addr : ''); }
  function rule(o) {
    var r = ST.refundOf(o), t = [];
    if (o.kind === 'deal') t = [['随时退', 'ok'], ['过期退', 'warn']];
    else if (o.kind === 'course') t = r.ok ? [['未上的课可退', 'ok']] : [['课时已用完', 'warn']];
    else if (!o.pay) t = [['免费取消', 'ok']];
    else t = [['提前退', 'ok'], ['不支持改签', 'warn']];
    var line = o.kind === 'deal' || o.kind === 'course' ? r.rule : !o.pay ? '开始前都可以取消，把名额让给别人' : o.wait ? '没有补上位置全额退回；补上以后，开始前 24 小时以上取消全额退' : C.past(C.add(o.date, -1), o.s) ? '离开始已经不到 24 小时，取消收 20% 手续费' : C.cn(C.add(o.date, -1)) + ' ' + o.s + ' 前全额退款，之后到开始前收 20% 手续费';
    return '<section class="od-card">' + kv('退改规则', line + '<span class="od-tags">' + t.map(function (x) { return '<i class="is-' + x[1] + '">' + x[0] + '</i>'; }).join('') + '</span>') + '</section>';
  }
  function myReview(o) {
    var r = o.review;
    if (!r) return '';
    return '<section class="od-card od-review"><h3>我的评价</h3>' + reviewHTML(r) + '</section>';
  }
  function renderDetail() {
    var o = cur && ST.get(cur);
    if (!o) return;
    $('odBody').innerHTML = banner(o) + info(o) + gameCard(o) + qrCard(o) + progress(o) + myReview(o) + place(o) + rule(o);
    var b = opsHTML(o, true);
    $('odBar').innerHTML = '<button class="od-act" data-oa="kefu" data-id="' + o.id + '"><svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M3 10V8.5a6 6 0 0112 0V10M3 9.5h1.5a.8.8 0 01.8.8v2.4a.8.8 0 01-.8.8H4.2A1.2 1.2 0 013 12.3V9.5zM15 9.5h-1.5a.8.8 0 00-.8.8v2.4a.8.8 0 00.8.8h.3A1.2 1.2 0 0015 12.3V9.5zM14.5 13.5c-.6 1.5-2 2-3.9 2" stroke="#323233" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>联系客服</button>' +
      '<button class="od-act" data-oa="share" data-id="' + o.id + '"><svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M10.5 3.5L16 8.2l-5.5 4.7V10C6.5 10 4 11.2 2 14.3 2.6 9.8 5.5 6.9 10.5 6.5v-3z" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>分享</button><div class="od-ops">' + b + '</div>';
  }
  function openOrder(id, mode) {
    if (!ST.get(id)) return;
    cur = id; open = false;
    if (NN.current() === 'orderd') { renderDetail(); return; }
    NN.go('orderd', mode || 'push');
  }
  NN.hooks.orderd = { enter: renderDetail, resume: renderDetail };

  /* 待付款倒计时：详情页开着时每秒走一下；到点自动取消 */
  setInterval(function () {
    var page = NN.current();
    if (document.hidden || (page !== 'orderd' && page !== 'orders' && page !== 'mine')) return;
    var before = ST.all().filter(function (o) { return o.st === 'pay'; }).length;
    if (before !== payCount) { payCount = before; ST.emit(); return; }
    var o = cur && page === 'orderd' ? ST.get(cur) : null, el = $('odClock');
    if (o && o.st === 'pay' && el) el.textContent = clockLeft(o);
  }, 1000);
  var payCount = ST.all().filter(function (o) { return o.st === 'pay'; }).length;

  /* ---------- 4. 入场码 / 签到码 ---------- */
  function openCode(id) {
    var o = ST.get(id);
    if (!o) return;
    var sign = o.kind === 'join' || o.kind === 'tour';
    $('ocTitle').textContent = sign ? '签到码' : o.kind === 'book' ? '入场码' : '券码';
    $('ocName').textContent = o.kind === 'deal' || o.kind === 'course' ? o.name + ' · ' + (o.kind === 'deal' ? o.pack : '课包') : o.name;
    $('ocWhen').textContent = o.date ? C.long(o.date) + ' ' + o.s + '–' + o.e + (o.court ? ' · ' + o.court : '') : '有效期至 ' + C.full(o.until);
    $('ocCode').textContent = ST.code(o);
    $('ocTip').textContent = sign ? '到场后给组织者扫码签到' : '给工作人员扫码，或报手机号后四位 9807';
    $('ocOpen').setAttribute('data-order', o.id);
    NN.openSheet('ordcode');
  }

  /* ---------- 5. 申请退款 ---------- */
  var refundId = null;
  function openRefund(id) {
    var o = ST.get(id), r = o && ST.refundOf(o);
    if (!r) return;
    if (!r.ok) { NN.toast(r.rule + '，可以联系客服'); return; }
    refundId = id;
    $('rfAmt').textContent = yuan(r.back);
    $('rfRule').textContent = (r.fee ? r.rule + ' ' + yuan(r.fee) : r.free ? '截止 ' + r.rule : r.rule) + ' · 原路退回';
    NN.openSheet('ordrefund');
  }
  $('rfOk').addEventListener('click', function () {
    var id = refundId;
    NN.closeSheet(true);
    if (!ST.cancel(id, '你申请了退款')) return;
    NN.toast('退款申请已提交', 'ok');
    openOrder(id);
  });

  /* ---------- 6. 各个按钮 ---------- */
  function ask(cfg) { NN.club.dialog(cfg); }
  /* 报名订单 → 回到那一场：聚牛的去活动详情，俱乐部的去俱乐部活动页 */
  function openEvent(o) {
    if (o.ref.ev) { NN.event.open(o.ref.ev); return; }
    NN.club.S.club = o.ref.club;
    if (o.ref.type === 'ev') { NN.club.S.ev = o.ref.id; NN.club.S.evTab = 'intro'; NN.go('clevent'); } else { NN.club.S.act = o.ref.id; NN.go('clact'); }
  }
  /* 已经付款、还没开始的订场：可以拿来发布组局；发布过的显示报名进度 */
  function gameCard(o) {
    if (o.kind !== 'book' || o.st !== 'use') return '';
    var it = o.pub && NN.juniu.get(o.pub);
    if (it) return '<section class="od-card od-pub" data-ev="' + it.id + '" role="button"><div><b>已发布组局 · ' + it.n + '/' + it.cap + ' 人</b><span>' + esc(it.title) + '</span></div><button class="or-btn">查看</button></section>';
    if (!NN.publish.canUse(o)) return '';
    return '<section class="od-card od-pub"><div><b>缺人一起打？</b><span>用这片场地发布组局，招募球友一起分摊</span></div><button class="or-btn is-pri" data-oa="pub" data-id="' + o.id + '">发布组局</button></section>';
  }
  function placeOf(o) {
    if (o.v != null) return NN.map.find('venue-' + o.v);
    return { name: o.place || o.name, sports: [o.sport || '运动'], addr: addrOf(o), dist: o.km || '', walk: '', hours: '' };
  }
  function toInvoice(o) {
    var M = NN.mine, list = M.state.invoiceOrders;
    if (!list.some(function (x) { return x.id === o.id; })) list.unshift({ id: o.id, amount: Math.round(o.pay * 100), name: o.name, date: o.date || o.made.slice(0, 10), time: o.date ? o.s + '-' + o.e : '', court: o.court || o.pack || o.group || '' });
    M.walletTab = 'invoice';
    M.openPage('mywallet');
    NN.toast('选中这张订单就能开发票');
  }
  var act = {
    open: function (o) { openOrder(o.id); },
    event: openEvent,
    pub: function (o) { NN.publish.fromOrder(o.id); },
    code: function (o) { openCode(o.id); },
    refund: function (o) { openRefund(o.id); },
    pay: function (o) {
      NN.pay({
        amount: o.pay, title: o.name, order: o,
        onOk: function () { ST.set(o.id, { st: 'use', payEnd: 0 }); NN.toast('支付成功', 'ok'); openOrder(o.id); },
        onCancel: function () { NN.toast('还没付款，订单先给你留着'); }
      });
    },
    cancel: function (o) {
      ask({ title: '取消这笔订单？', text: '取消后可以在订单详情查看状态。', okText: '确认取消', cancelText: '保留订单', focusCancel: true,
        onOk: function () { ST.cancel(o.id, '你已取消订单，名额已释放'); NN.toast('订单已取消'); openOrder(o.id); } });
    },
    quit: function (o) {
      var r = ST.refundOf(o);
      if (!r.ok) { NN.toast(r.rule); return; }
      ask({ title: o.wait ? '退出候补？' : '取消报名？', text: (o.wait ? '退出后位置会让给后面的人。' : '名额会释放给其他人，开始前可以重新报名。') + (o.pay ? '将原路退回 ' + yuan(r.back) + (r.fee ? '（' + r.rule + '）' : '') + '。' : ''),
        okText: o.wait ? '退出候补' : '取消报名', cancelText: '再想想', danger: true,
        onOk: function () { ST.cancel(o.id, o.wait ? '你已退出候补' : '你已取消报名'); NN.toast(o.wait ? '已退出候补' : '已取消报名'); if (NN.current() === 'orderd') renderDetail(); } });
    },
    again: function (o) {
      if (o.kind === 'join') { if (o.ref && (!o.ref.ev || NN.juniu.get(o.ref.ev))) openEvent(o); else NN.go('juniu', 'tab'); return; }
      if (o.v != null) { NN.booking.S.v = NN.booking.VENUES[o.v]; NN.booking.S.sport = o.sport; NN.go('venue'); return; }
      NN.go('book');
    },
    review: function (o) { openReview(o.id); },
    myreview: function (o) { openOrder(o.id); },
    detail: function () { open = !open; renderDetail(); },
    invoice: toInvoice,
    copy: function (o) {
      var done = function () { NN.toast('订单编号已复制', 'ok'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(o.id).then(done, function () { NN.toast('没有复制成功，可以长按编号选中'); }); else NN.toast('没有复制成功，可以长按编号选中');
    },
    map: function (o) { NN.map.showPlace(placeOf(o)); },
    phone: function (o) { NN.map.callPlace(placeOf(o)); },
    kefu: function (o) { NN.msg.openSupport(o.id); },
    share: function (o) {
      NN.msg.openShare('', { kind: 'card', card: { kind: 'order', id: o.id, title: o.name, sub: (o.date ? C.day(o.date) + ' ' + o.s + '–' + o.e : '有效期至 ' + C.full(o.until)), cover: o.thumb || o.img } });
    }
  };
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-oa],[data-code],[data-orders],[data-order],[data-trip]');
    if (!b) return;
    if (b.hasAttribute('data-oa')) { var o = ST.get(b.getAttribute('data-id')); if (o && act[b.getAttribute('data-oa')]) act[b.getAttribute('data-oa')](o); return; }
    if (b.hasAttribute('data-code')) { openCode(b.getAttribute('data-code')); return; }
    if (b.hasAttribute('data-orders')) { openList(b.getAttribute('data-orders')); return; }
    var id = b.getAttribute('data-order') || b.getAttribute('data-trip');
    if (NN.isSheetOpen && NN.isSheetOpen()) NN.closeSheet(true);
    openOrder(id);
  });
  app.addEventListener('keydown', function (e) {            // 键盘和读屏：卡片能用回车打开
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.or-card,.trip-card[data-trip],.trip[data-trip]')) { e.preventDefault(); e.target.click(); }
  });

  /* ---------- 7. 评价 ---------- */
  var WORD = ['', '很差', '一般', '还行', '很棒', '超赞'];
  var PART = { book: ['场地', '服务'], deal: ['场地', '服务'], course: ['课程', '教练'], join: ['活动', '组织'], tour: ['路线', '领队'] };
  var TAGS = {
    book: ['停车方便', '灯光好', '价格合理', '场地好', '服务热情', '更衣室干净'],
    course: ['讲解清楚', '有耐心', '纠正到位', '节奏紧凑', '环境好', '还想续课'],
    join: ['氛围好', '组织有序', '新手友好', '准时开始', '水平相当', '还想再来'],
    tour: ['风景好', '领队专业', '安排合理', '住得舒服', '吃得不错', '还想再去']
  };
  TAGS.deal = TAGS.book;
  var R = null, rvId = null;
  function stars(n, size, key) {
    var h = '';
    for (var i = 1; i <= 5; i++) h += (key ? '<button data-star="' + i + '" data-key="' + key + '" aria-label="' + i + ' 星，' + WORD[i] + '" aria-pressed="' + (i === n) + '">' : '<span>') + '<img src="' + img(i <= n ? 'star-on' : 'star-off') + '" alt="" style="width:' + size + 'px;height:' + size + 'px">' + (key ? '</button>' : '</span>');
    return h;
  }
  function orderHead(o) {
    return '<div class="rv-order">' + '<img src="' + (o.thumb || o.img) + '" alt=""><div><p><b>' + esc(o.name) + '</b><span class="tag tag-brand">' + esc(o.sport) + '</span></p>' +
      '<span>' + esc(o.kind === 'book' ? [o.court, o.note, hoursOf(o) + ' 小时'].filter(Boolean).join(' · ') : o.pack || o.group) + '</span><span>' + dateLine(o) + '</span></div></div>';
  }
  function openReview(id) {
    rvId = id;
    R = { star: 0, a: 0, b: 0, tags: [], text: '', media: [], anon: false };
    NN.go('review');
  }
  function renderReview() {
    var o = ST.get(rvId);
    if (!o || !R) return;
    var p = PART[o.kind], h = orderHead(o);
    h += '<section class="rv-card"><h2>整体评价</h2><div class="rv-stars">' + stars(R.star, 32, 'star') + '</div>' +
      (R.star ? '<p class="rv-word">' + WORD[R.star] + '</p>' : '<p class="rv-hint">点击星星，为本次体验打分</p>') + '<i class="od-line"></i>' +
      p.map(function (name, i) { var k = i ? 'b' : 'a'; return '<div class="rv-sub"><span>' + name + '</span><div>' + stars(R[k], 20, k) + '</div><em>' + (R[k] ? WORD[R[k]] : '未评分') + '</em></div>'; }).join('') +
      (R.star ? '<i class="od-line"></i><p class="rv-tt">选择标签<small>可多选</small></p><div class="rv-tags">' + TAGS[o.kind].map(function (t) { var on = R.tags.indexOf(t) >= 0; return '<button class="' + (on ? 'is-on' : '') + '" data-tag="' + t + '" aria-pressed="' + on + '">' + t + '</button>'; }).join('') + '</div>' : '') + '</section>';
    h += '<section class="rv-card"><label class="rv-text"><textarea id="rvText" maxlength="140" placeholder="' + (o.kind === 'book' ? '说说场地、服务怎么样吧（10-140字）' : '说说这次体验怎么样吧（10-140字）') + '">' + esc(R.text) + '</textarea><span id="rvCount">' + R.text.length + '/140</span></label>' +
      '<div class="rv-media" id="rvMedia"></div><p class="rv-hint is-left">最多 9 张图片或 1 个视频，只在本机预览</p></section>';
    $('rvBody').innerHTML = h;
    paintMedia();
    paintSubmit();
  }
  function video() { return R.media[0] && R.media[0].video; }
  function paintMedia() {
    var h = R.media.map(function (m, i) {
      return '<span class="rv-pic">' + (m.video ? '<video src="' + m.src + '" muted playsinline preload="metadata"></video><i class="play"></i>' : '<img src="' + m.src + '" alt="第 ' + (i + 1) + ' 张图片">') + '<button data-del="' + i + '" aria-label="删除">×</button></span>';
    }).join('');
    if (!video()) {
      if (R.media.length < 9) h += '<label class="rv-add"><input type="file" accept="image/*" multiple data-pick="image"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3 6.5h2.6l1.2-2h6.4l1.2 2H17v9.5H3V6.5z" stroke="#5f6672" stroke-width="1.3" stroke-linejoin="round"/><circle cx="10" cy="11" r="2.7" stroke="#5f6672" stroke-width="1.3"/></svg>' + (R.media.length ? R.media.length + '/9' : '上传图片') + '</label>';
      if (!R.media.length) h += '<label class="rv-add"><input type="file" accept="video/*" data-pick="video"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M2.5 5h10v10h-10zM12.5 8.5l5-2.5v8l-5-2.5" stroke="#5f6672" stroke-width="1.3" stroke-linejoin="round"/></svg>上传视频</label>';
    }
    $('rvMedia').innerHTML = h;
  }
  function ready() { var n = R.text.trim().length; return R.star > 0 && (n === 0 || n >= 10); }
  function paintSubmit() {
    $('rvOk').classList.toggle('is-off', !ready());
    $('rvOk').setAttribute('aria-disabled', String(!ready()));
    $('rvAnon').classList.toggle('is-on', R.anon);
    $('rvAnon').setAttribute('aria-checked', String(R.anon));
  }
  $('rvBody').addEventListener('click', function (e) {
    var s = e.target.closest('[data-star]'), t = e.target.closest('[data-tag]'), d = e.target.closest('[data-del]');
    if (s) {
      var n = +s.getAttribute('data-star'), k = s.getAttribute('data-key');
      R[k] = n;
      if (k === 'star') { if (!R.a) R.a = n; if (!R.b) R.b = n; }     // 先打总分时，两个分项先跟着填上，可以再改
      renderReview();
      if (k === 'star') each(document.querySelectorAll('.rv-stars img'), function (im, i) { if (i < n) NN.pop(im); });
    } else if (t) {
      var v = t.getAttribute('data-tag'), i = R.tags.indexOf(v);
      if (i >= 0) R.tags.splice(i, 1); else R.tags.push(v);
      t.classList.toggle('is-on', i < 0); t.setAttribute('aria-pressed', String(i < 0));
    } else if (d) { URL.revokeObjectURL(R.media[+d.getAttribute('data-del')].src); R.media.splice(+d.getAttribute('data-del'), 1); paintMedia(); }
  });
  $('rvBody').addEventListener('input', function (e) {
    if (e.target.id !== 'rvText') return;
    R.text = e.target.value;
    $('rvCount').textContent = R.text.length + '/140';
    paintSubmit();
  });
  $('rvBody').addEventListener('change', function (e) {
    var kind = e.target.getAttribute('data-pick');
    if (!kind) return;
    each(e.target.files, function (f) {
      if (f.type.indexOf(kind) !== 0) { NN.toast(kind === 'image' ? '请选择图片' : '请选择视频'); return; }
      if (kind === 'video') R.media = [{ src: URL.createObjectURL(f), video: true }];
      else if (R.media.length < 9) R.media.push({ src: URL.createObjectURL(f) });
      else NN.toast('最多 9 张图片');
    });
    paintMedia();
  });
  $('rvAnon').addEventListener('click', function () { R.anon = !R.anon; paintSubmit(); });
  $('rvOk').addEventListener('click', function () {
    if (!ready()) { NN.toast(R.star ? '多写几句吧，至少 10 个字' : '先点星星打个分'); return; }
    var o = ST.get(rvId);
    R.at = C.today;
    R.names = PART[o.kind];
    ST.set(o.id, { st: 'done', review: R });
    NN.go('reviewed', 'replace');
  });
  function reviewHTML(r) {
    var names = r.names || PART.book;
    return '<div class="rv-row"><img class="av" src="' + (r.anon ? 'assets/img/av-mascot.jpg' : 'assets/img/avatar-me-44.png') + '" alt=""><b>' + (r.anon ? '匿名用户' : 'niuniu') + '</b><time>' + C.cn(r.at) + '</time></div>' +
      '<div class="rv-row is-star">' + stars(r.star, 14) + '<b>' + r.star.toFixed(1) + ' 分 · ' + WORD[r.star] + '</b></div>' +
      (r.a ? '<p class="rv-part">' + names[0] + ' ' + WORD[r.a] + ' · ' + names[1] + ' ' + WORD[r.b] + '</p>' : '') +
      (r.tags.length ? '<p class="rv-mark">' + r.tags.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</p>' : '') +
      (r.text ? '<p class="rv-say">' + esc(r.text) + '</p>' : '') +
      (r.media && r.media.length ? '<div class="rv-media">' + r.media.map(function (m) { return '<span class="rv-pic">' + (m.video ? '<video src="' + m.src + '" muted playsinline preload="metadata"></video><i class="play"></i>' : '<img src="' + m.src + '" alt="">') + '</span>'; }).join('') + '</div>' : '');
  }
  NN.hooks.review = { enter: renderReview };
  NN.hooks.reviewed = { enter: function () { var o = ST.get(rvId); if (o && o.review) $('rdBody').innerHTML = reviewHTML(o.review); } };

  /* ---------- 8. 「我的」页面：订单入口上的数字 ---------- */
  function badges() {
    var all = ST.all();
    each(document.querySelectorAll('#page-mine [data-orders]'), function (b) {
      var k = b.getAttribute('data-orders'), n = k === 'all' ? 0 : all.filter(function (o) { return k === 'after' ? o.st === 'refund' || o.st === 'refundfail' : inState(o, k); }).length;
      var el = b.querySelector('.or-badge');
      el.textContent = n;
      el.hidden = !n;
    });
  }
  badges();
  ST.on(function () {
    badges();
    var page = NN.current();
    if (page === 'orders') renderList();
    if (page === 'orderd') renderDetail();
  });

  NN.orders = {
    event: openEvent, open: openOrder, list: openList, code: openCode, reviewHTML: reviewHTML, sportBox: sportBox, tagText: tagText };
})();
