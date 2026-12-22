/* =========================================================
   场馆：设施和服务、订场必读、找场馆指引、评价（列表、详情、回复）、订场筛选
   设计来源：Figma「订场 / 场馆信息」「场馆设施」「场馆评价」「评论详情」「订场首页 / 筛选弹窗」
   文字内容在 js/venue-data.js；场馆名称、价格、空场在 js/booking.js
   页面上写 data-vq="map | call | rule | info | reviews | guide | fac | serv | venue"（可加 data-v="第几家"）就能打开对应内容
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, C = NN.clock, ST = NN.store, K = NN.club, B = NN.booking, D = NN.venueData, esc = K.esc;
  var app = document.getElementById('app');
  function $(id) { return document.getElementById(id); }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  var CHEV = '<img src="assets/icons/chev-12-g6.svg" alt="">';
  var cur = 0;                                             // 正在看第几家场馆
  function V() { return B.VENUES[cur]; }
  function data() { return D.list[cur]; }

  /* ---------- 1. 说明弹层：设施、服务、订场必读、找场馆指引共用 ---------- */
  function sheet(title, items, num) {
    $('vlTitle').textContent = title;
    $('vlBody').innerHTML = items.map(function (x, i) {
      return '<div class="vl-it' + (num ? ' is-num' : '') + '">' + (num ? '<i>' + (i + 1) + '</i>' : x[0] ? D.icon(x[0]) : '') + '<div>' + (x[1] ? '<b>' + x[1] + '</b>' : '') + '<p>' + x[2] + '</p></div></div>';
    }).join('');
    $('vlBody').scrollTop = 0;
    NN.openSheet('vlist');
  }
  function onlineEnd(v) { return Math.min(22, parseInt(v.hours.slice(-5), 10)); }
  function rules() {
    var v = V(), w = data().wear;
    return [
      ['', '预订', '可以订今天起 30 天内的场次，1 小时起订，按半小时加。线上可订时段 10:00–' + onlineEnd(v) + ':00，其他时间请打电话。'],
      ['', '付款', '提交订单后场地保留 15 分钟，超时没有付款会自动取消。'],
      ['', '退改', '开场前 24 小时以上取消，全额退款；不到 24 小时收 20% 手续费；开场以后不能退。不支持改签，可以退掉重新订。'],
      ['', '入场', '提前 10 分钟到场，给前台看入场码，或报手机号后四位。迟到的时间不补。'],
      ['', '着装', '请穿' + w + '。'],
      ['', '安全', '身体不舒服、饮酒以后请不要运动。贵重物品放进储物柜。'],
      ['', '其他', '没有经过场馆同意，不能做收费培训和商业拍摄。']
    ];
  }

  /* ---------- 2. 场馆信息 ---------- */
  function grid(list, act) {
    return '<div class="vi-grid">' + list.map(function (f) { return '<span>' + D.icon(f[0]) + f[1] + '</span>'; }).join('') + '</div><button class="vi-more" data-vq="' + act + '" data-v="' + cur + '">查看更多' + CHEV + '</button>';
  }
  function row(k, v, cls) { return '<p class="vi-kv' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span>' + v + '</p>'; }
  function renderInfo() {
    var v = V(), d = data(), rest = B.rest(v), q = ' data-v="' + cur + '"';
    $('viBody').innerHTML = '<section class="ev-box"><h3>基础信息</h3>' +
      '<div class="vi-b"><h4>' + D.icon('clock') + '营业时间</h4>' + row('周一至周日', v.hours.replace(/ /g, '')) + row('线上可订', '10:00–' + onlineEnd(v) + ':00') + (rest && C.diff(rest) >= 0 ? row('场地保养', C.long(rest) + ' 不营业', 'is-warn') : '') + '</div>' +
      '<div class="vi-b"><h4>' + D.icon('home') + '门店概览</h4><div class="vi-addr"><button data-vq="map"' + q + '><span>' + v.addr + '<small>' + v.walk + '</small></span>' + CHEV + '</button><button class="call" data-vq="call"' + q + ' aria-label="打电话给' + v.name + '"><img src="assets/icons/phone-28.svg" alt="">电话</button></div></div>' +
      '<div class="vi-b"><h4>' + D.icon('pin') + '交通信息</h4>' + row('附近公交', d.bus) + row('附近地铁', d.metro) + '</div>' +
      '<button class="vi-more" data-vq="guide"' + q + '>找不到场馆？查看找场馆指引' + CHEV + '</button></section>' +
      '<section class="ev-box"><h3>场地设施</h3>' + grid(d.fac, 'fac') + '</section>' +
      '<section class="ev-box"><h3>场馆服务</h3>' + grid(d.serv, 'serv') + '</section>' +
      '<section class="ev-box"><h3>订场必读</h3><ul class="bo-ul"><li>1 小时起订，可以订今天起 30 天内的场次</li><li>开场前 24 小时以上全额退，之后收 20% 手续费</li><li>请穿' + d.wear + '</li></ul><button class="vi-more" data-vq="rule"' + q + '>查看完整规则' + CHEV + '</button></section>';
  }
  NN.hooks.vinfo = { enter: renderInfo };

  /* ---------- 3. 评价 ---------- */
  var MONTH = function (iso) { var a = iso.split('-'); return a[0] + '年' + (+a[1]) + '月' + (+a[2]) + '日'; };
  var said = {}, vote = {};                                // 我写的回复、点过的「有用 / 踩」
  /* 我自己写的评价来自订单，排在最前面 */
  function mine(i) {
    return ST.all().filter(function (o) { return o.v === i && o.review && (o.kind === 'book' || o.kind === 'deal' || o.kind === 'course'); }).map(function (o) {
      var r = o.review;
      return { key: 'me-' + o.id, me: true, n: r.anon ? '匿名用户' : 'niuniu', a: r.anon ? 'assets/img/av-mascot.jpg' : 'assets/img/avatar-me-44.png', at: r.at, s: r.star, y: o.sport + ' · ' + (o.date ? (C.when(o.date, o.e) - C.when(o.date, o.s)) / 36e5 + ' 小时' : o.pack), k: r.tags || [], t: r.text, media: r.media || [], u: 0 };
    });
  }
  function reviews(i) {
    return mine(i).concat(D.list[i].reviews.map(function (r, n) {
      return { key: i + '-' + n, n: r.n, a: r.a, at: C.at(-r.d), s: r.s, y: r.y, k: r.k, t: r.t, media: (r.p || []).map(function (p) { return { src: p }; }), u: r.u, r: r.r || 1, b: (r.b || []).map(function (x) { return { at: C.at(-x[0]), hm: x[1], t: x[2] }; }) };
    }));
  }
  function find(key) { var hit = null; B.VENUES.some(function (v, i) { hit = reviews(i).filter(function (r) { return r.key === key; })[0]; if (hit) hit.v = i; return !!hit; }); return hit; }
  function count(v) { return v.reviews + mine(B.VENUES.indexOf(v)).length; }
  function stars(n) {                                      // 4.8 分这种小数，最后一颗只亮一部分
    var off = '', on = '';
    for (var i = 0; i < 5; i++) { off += '<img src="assets/order/star-off.svg" alt="">'; on += '<img src="assets/order/star-on.svg" alt="">'; }
    return '<span class="vr-stars" role="img" aria-label="' + n + ' 星"><span>' + off + '</span><span style="width:' + n * 20 + '%">' + on + '</span></span>';
  }
  var OP = {
    say: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12v8.6H8.6L5.8 14v-2.4H2z"/><path d="M5.2 7.3h.1M8 7.3h.1M10.8 7.3h.1"/></svg>',
    up: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 7l2.6-5c1 0 1.8.8 1.8 1.8V6h3.4a1.3 1.3 0 011.3 1.5l-.8 5a1.4 1.4 0 01-1.4 1.2H5zM5 7H2v6.7h3z"/></svg>',
    down: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 9l-2.6 5c-1 0-1.8-.8-1.8-1.8V10H3.2a1.3 1.3 0 01-1.3-1.5l.8-5a1.4 1.4 0 011.4-1.2H11zM11 9h3V2.3h-3z"/></svg>'
  };
  function replies(r) { return (r.b || []).length + (said[r.key] || []).length; }
  function card(r, full) {
    var v = vote[r.key] || 0, up = r.u + (v > 0 ? 1 : 0), n = replies(r);
    return '<article class="vr-it' + (full ? '' : ' tap') + '"' + (full ? '' : ' data-vr="' + r.key + '" role="button" tabindex="0" aria-label="' + esc(r.n) + '的评价，查看详情"') + '>' +
      '<div class="hd"><img src="' + r.a + '" alt=""><b>' + esc(r.n) + '</b>' + (r.me ? '<i>我的评价</i>' : '') + '<time>' + MONTH(r.at) + '</time></div>' +
      '<div class="st">' + stars(r.s) + '<em>' + r.s.toFixed(1) + '分</em><small>' + r.y + (r.r > 1 ? ' · 第 ' + r.r + ' 次来' : '') + '</small></div>' +
      (r.t ? '<p class="tx">' + esc(r.t) + '</p>' : '') +
      (r.media.length ? '<div class="pics">' + r.media.slice(0, full ? 9 : 3).map(function (m) { return m.video ? '<video src="' + m.src + '" muted playsinline preload="metadata"></video>' : '<button data-vr-pic="' + m.src + '" aria-label="看大图"><img src="' + m.src + '" alt="" loading="lazy" decoding="async"></button>'; }).join('') + '</div>' : '') +
      (r.k.length ? '<p class="tg">' + r.k.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</p>' : '') +
      (!full && r.b && r.b.length ? '<p class="re"><b>商家回复</b>' + r.b[0].t + '</p>' : '') +
      '<div class="ops"><button data-vo="say" data-k="' + r.key + '">' + OP.say + '评论' + (n ? ' ' + n : '') + '</button><button data-vo="up" data-k="' + r.key + '" class="' + (v > 0 ? 'is-on' : '') + '" aria-pressed="' + (v > 0) + '">' + OP.up + '有用' + (up ? ' ' + up : '') + '</button><button data-vo="down" data-k="' + r.key + '" class="' + (v < 0 ? 'is-on' : '') + '" aria-pressed="' + (v < 0) + '">' + OP.down + '踩</button></div></article>';
  }
  var F = { tab: 'all', tag: '', q: '' };
  var TAB = { all: function () { return true; }, pic: function (r) { return r.media.length > 0; }, good: function (r) { return r.s >= 5; }, paid: function (r) { return !!r.y; }, back: function (r) { return r.r > 1; } };
  function topTags(list) {
    var n = {};
    list.forEach(function (r) { r.k.forEach(function (t) { n[t] = (n[t] || 0) + 1; }); });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 3);
  }
  function renderTop() {
    var v = V();
    $('vrTop').innerHTML = '<div class="sc"><b>' + v.rate.toFixed(1) + '</b>' + stars(v.rate) + '<span>' + v.word + '</span></div><div class="tg"><span>共 ' + count(v) + ' 条评论</span>' +
      topTags(reviews(cur)).map(function (t) { var on = F.tag === t; return '<button data-vr-tag="' + t + '" class="' + (on ? 'is-on' : '') + '" aria-pressed="' + on + '">' + t + '</button>'; }).join('') + '</div>';
    document.querySelector('#vrTabs [data-tab-key="all"]').textContent = '全部(' + count(v) + ')';
  }
  function renderList(fade) {
    var q = F.q.trim(), all = reviews(cur), list = all.filter(function (r) { return TAB[F.tab](r) && (!F.tag || r.k.indexOf(F.tag) >= 0) && (!q || (r.t + r.k.join('') + r.n + (r.b || []).map(function (b) { return b.t; }).join('')).indexOf(q) >= 0); });
    $('vrList').innerHTML = list.map(function (r) { return card(r); }).join('') + (list.length ? '<p class="vr-end">' + (list.length === all.length ? '已显示最近 ' + all.length + ' 条评论' : '找到 ' + list.length + ' 条，只在最近的评论里找') + '</p>'
      : '<div class="bk-none"><img src="assets/order/empty.svg" alt=""><b>没有找到相关评论</b><p>' + (q ? '换个词试试，比如「灯光」「停车」' : '换个条件看看') + '</p></div>');
    if (fade && $('vrList').animate) $('vrList').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: NN.EASE_OUT });
  }
  var tabs = NN.initTabs($('vrTabs'), function (key) { F.tab = key; toBar(); renderList(true); });
  function toBar() { var s = $('vrScroll'), y = $('vrBar').offsetTop - 88; if (s.scrollTop > y) s.scrollTop = y; }      // 列表已经往下滑了：换条件后回到列表开头
  $('vrTop').addEventListener('click', function (e) {
    var b = e.target.closest('[data-vr-tag]');
    if (!b) return;
    b = b.getAttribute('data-vr-tag');
    F.tag = F.tag === b ? '' : b;
    renderTop(); renderList(true);
  });
  $('vrSearch').addEventListener('input', function () { F.q = this.value; renderList(); });
  $('vrSearch').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); this.blur(); } });
  NN.hooks.vreviews = {
    enter: function () { F = { tab: 'all', tag: '', q: '' }; $('vrSearch').value = ''; renderTop(); tabs.select('all'); renderList(); },
    resume: function () { renderTop(); renderList(); }
  };

  /* ---------- 4. 评论详情和回复 ---------- */
  var one = null, focus = false;
  function renderOne() {
    var r = one && find(one);
    if (!r) return;
    cur = r.v;
    var b = r.b || [], me = said[one] || [];
    $('vwBody').innerHTML = card(r, true) + (b.length ? '<h2 class="vw-h">商家回复（' + b.length + '）</h2>' + b.map(function (x) { return '<section class="ev-box vw-re"><b>' + V().name + '</b><p>' + x.t + '</p><time>' + MONTH(x.at) + ' ' + x.hm + '</time></section>'; }).join('') : '') +
      (me.length ? '<h2 class="vw-h">我的回复（' + me.length + '）</h2>' + me.map(function (x) { return '<section class="ev-box vw-re"><b>niuniu</b><p>' + esc(x.t) + '</p><time>' + MONTH(x.at) + ' ' + x.hm + '</time></section>'; }).join('') : '') +
      (!b.length && !me.length ? '<p class="vr-end">还没有人回复，说点什么吧</p>' : '');
    $('vwInput').placeholder = r.me ? '补充说点什么…' : '回复' + r.n + '…';
  }
  function paintSend() { $('vwSend').classList.toggle('is-dis', !$('vwInput').value.trim()); }
  $('vwInput').addEventListener('input', paintSend);
  $('vwForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var t = $('vwInput').value.trim(), now = C.now();
    if (!t) { NN.toast('先写点内容'); return; }
    (said[one] = said[one] || []).push({ t: t, at: C.today, hm: ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2) });
    $('vwInput').value = '';
    $('vwInput').blur();
    paintSend();
    renderOne();
    $('vwScroll').scrollTo({ top: 9999, behavior: NN.reduced() ? 'auto' : 'smooth' });
    NN.toast('回复已发送', 'ok');
  });
  NN.hooks.vreview = { enter: function () { $('vwInput').value = ''; paintSend(); renderOne(); }, show: function () { if (focus) { focus = false; $('vwInput').focus({ preventScroll: true }); } } };

  /* 看大图：点一下关掉 */
  function view(src) { $('vrView').innerHTML = '<img src="' + src + '" alt="评价图片">'; $('vrView').hidden = false; $('vrView').focus({ preventScroll: true }); }
  $('vrView').addEventListener('click', function () { this.hidden = true; });
  window.addEventListener('hashchange', function () { $('vrView').hidden = true; });       // 按手机返回键离开时，一起收掉
  $('vrView').addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); this.hidden = true; } });

  /* ---------- 5. 订场筛选 ---------- */
  var SPORTS = ['足球', '篮球', '羽毛球', '网球', '匹克球', '乒乓球', '飞盘', '排球', '滑雪', '高尔夫'];
  var AREAS = ['浦东新区', '黄浦区', '徐汇区', '长宁区', '静安区', '普陀区', '虹口区', '杨浦区', '闵行区', '宝山区', '嘉定区', '松江区', '青浦区', '奉贤区', '金山区', '崇明区'];
  var TIMES = [['am', '早场', '08:00–12:00', '<path d="M2 13.5h14M4.6 13.5a4.4 4.4 0 018.8 0M9 3v3M6.8 4.8L9 2.6l2.2 2.2M3.4 8l1.2 1M14.6 8l-1.2 1"/>'], ['pm', '下午场', '12:00–18:00', '<circle cx="9" cy="9" r="3.2"/><path d="M9 1.8v1.8M9 14.4v1.8M1.8 9h1.8M14.4 9h1.8M3.9 3.9l1.3 1.3M12.8 12.8l1.3 1.3M14.1 3.9l-1.3 1.3M5.2 12.8l-1.3 1.3"/>'], ['night', '晚场', '18:00–24:00', '<path d="M14.8 10.6A6.4 6.4 0 017.4 3.2 6.4 6.4 0 109 15.4a6.4 6.4 0 005.8-4.8z"/>']];
  var SORTS = [['reco', '推荐排序'], ['near', '距离最近'], ['soon', '时间优先'], ['price', '价格低至高'], ['hot', '人气优先'], ['fresh', '热度优先']];
  var P = null;
  function opt(key, v, label) { var on = P[key] === v; return '<button data-vf="' + key + '" data-val="' + v + '" class="' + (on ? 'is-on' : '') + '" role="radio" aria-checked="' + on + '">' + label + '</button>'; }
  function sec(title, tip, inner) { return '<div class="nf-sec"><p class="nf-lab">' + title + (tip ? '<span>' + tip + '</span>' : '') + '</p>' + inner + '</div>'; }
  function renderFilter() {
    $('vfBody').innerHTML = sec('项目', '', '<div class="nf-grid" role="radiogroup">' + opt('sport', '', '全部') + SPORTS.map(function (s) { return opt('sport', s, s); }).join('') + '</div>') +
      sec('场地区域', '', '<div class="nf-grid" role="radiogroup">' + opt('area', '', '全部区域') + AREAS.map(function (a) { return opt('area', a, a); }).join('') + '</div>') +
      sec('运动时间', '近 7 天有空场，可多选', '<div class="bkf-time">' + TIMES.map(function (t) { var on = P.time.indexOf(t[0]) >= 0; return '<button data-vf="time" data-val="' + t[0] + '" class="' + (on ? 'is-on' : '') + '" aria-pressed="' + on + '"><b>' + t[1] + '<svg viewBox="0 0 18 18" fill="none" stroke="#323233" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + t[3] + '</svg></b><small>' + t[2] + '</small></button>'; }).join('') + '</div>') +
      sec('排序', '', '<div class="nf-grid is-three" role="radiogroup">' + SORTS.map(function (s) { return opt('sort', s[0], s[1]); }).join('') + '</div>');
    var n = B.filter.count(P);
    $('vfOk').textContent = n ? '查看 ' + n + ' 家场馆' : '没有符合条件的场馆';
    $('vfOk').classList.toggle('is-none', !n);
  }
  $('vfBody').addEventListener('click', function (e) {
    var b = e.target.closest('[data-vf]');
    if (!b) return;
    var k = b.getAttribute('data-vf'), v = b.getAttribute('data-val');
    if (k === 'time') { var i = P.time.indexOf(v); if (i >= 0) P.time.splice(i, 1); else P.time.push(v); } else P[k] = v;
    renderFilter();
  });
  $('vfReset').addEventListener('click', function () { P = B.filter.none(); renderFilter(); });
  $('vfOk').addEventListener('click', function () { NN.closeSheet(); B.filter.set(P); });
  NN.hooks['sheet-vfilter'] = { enter: function () { var f = B.filter.state; P = { sport: f.sport, area: f.area, time: f.time.slice(), sort: f.sort }; renderFilter(); $('vfBody').scrollTop = 0; } };

  /* ---------- 6. 点击 ---------- */
  var ACT = {
    map: function () { NN.map.showPlace(NN.map.find('venue-' + cur)); },
    call: function () { NN.map.callPlace(NN.map.find('venue-' + cur)); },
    rule: function () { sheet('订场必读', rules()); },
    info: function () { NN.go('vinfo'); },
    reviews: function () { NN.go('vreviews'); },
    guide: function () { sheet('找场馆指引', data().guide.map(function (t) { return ['', '', t]; }), true); },
    fac: function () { sheet('场地设施', data().fac); },
    serv: function () { sheet('场馆服务', data().serv); },
    venue: function () { B.open(cur); }
  };
  app.addEventListener('click', function (e) {
    var q = e.target.closest('[data-vq]'), p = e.target.closest('[data-vr-pic]'), o = e.target.closest('[data-vo]'), r = e.target.closest('[data-vr]');
    if (q) { var i = q.getAttribute('data-v'); cur = i === null ? B.VENUES.indexOf(B.S.v) : +i; ACT[q.getAttribute('data-vq')](); return; }
    if (p) { view(p.getAttribute('data-vr-pic')); return; }
    if (o) {
      var key = o.getAttribute('data-k'), a = o.getAttribute('data-vo');
      if (a === 'say') { if (NN.current() === 'vreview') $('vwInput').focus({ preventScroll: true }); else { focus = true; one = key; NN.go('vreview'); } return; }
      var v = a === 'up' ? 1 : -1;
      vote[key] = vote[key] === v ? 0 : v;
      each(document.querySelectorAll('.page.is-visible [data-vo][data-k="' + key + '"]'), function (b) {
        var w = b.getAttribute('data-vo'), on = w === 'up' ? vote[key] > 0 : w === 'down' ? vote[key] < 0 : false, x = find(key);
        if (w === 'say') return;
        b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
        if (w === 'up') b.lastChild.textContent = '有用' + (x.u + (on ? 1 : 0) ? ' ' + (x.u + (on ? 1 : 0)) : '');
      });
      if (vote[key]) NN.pop(o);
      if (vote[key] < 0) NN.toast('已收到，谢谢你的反馈');
      return;
    }
    if (r) { one = r.getAttribute('data-vr'); NN.go('vreview'); }
  });
  app.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.vr-it[data-vr],.deal[data-deal],[data-vq][role="button"]')) { e.preventDefault(); e.target.click(); }
  });

  NN.venue = { count: count, reviews: reviews, card: card, sheet: sheet, stars: stars, topTags: topTags };
})();
