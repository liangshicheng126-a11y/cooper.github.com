/* =========================================================
   牛牛「活动」栏 · 活动 / 组局 / 赛事：详情 → 报名确认 → 支付 → 报名成功
   设计来源：Figma「13 / 活动报名」「14 / 候补」「20B / 赛事」
   场次数据在 js/juniu.js（NN.juniu.items），报名后生成的订单在 js/store.js；
   俱乐部自己的活动、赛事直接进俱乐部那一页，不在这里重复做
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, C = NN.clock, ST = NN.store, J = NN.juniu, K = NN.club, M = NN.mine;
  var app = document.getElementById('app'), esc = K.esc, ic = K.ic;
  function $(id) { return document.getElementById(id); }
  function yuan(n) { return '¥' + (Math.round(n * 100) / 100); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function shift(hm, min) { var d = new Date(C.when(C.today, hm).getTime() + min * 6e4); return p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function when(it) { return C.day(it.date) + ' ' + it.s + '–' + it.e; }
  function verb(it) { return it.type === 'game' ? '上车' : '报名'; }
  var EV = NN.event = {};

  /* ---------- 1. 各项运动的说明文字、地址 ---------- */
  var A = 'assets/img/', CL = 'assets/club/';
  var KIT = {
    '羽毛球': { gear: ['羽毛球鞋', '球拍', '饮用水'], tip: '热身请用旧球，正式对打的球由组织者准备。', play: '双打轮换', how: '自由组合双打，21 分制，人多时每局轮换上场。', pics: [A + 'vd-hero.jpg', A + 'vd-photo-2.jpg'] },
    '篮球': { gear: ['篮球鞋', '护膝', '饮用水'], tip: '现场有 7 号球，也可以带自己顺手的球。', play: '分组对抗', how: '先得 11 分的一队留场，连胜 3 局换人休息。', pics: [A + 'venue-xingyue.jpg', A + 'vd-photo-3.jpg'] },
    '网球': { gear: ['网球鞋', '球拍', '防晒'], tip: '每片场备 6 只练习球，用完请放回球筐。', play: '对拉与双打', how: '先对拉 20 分钟找手感，再轮换打双打。', pics: [A + 'act-tennis.jpg', A + 'note-tennis.jpg'] },
    '足球': { gear: ['碎钉鞋', '护腿板', '饮用水'], tip: '主办方准备比赛用球和分队背心。', play: '分队对抗', how: '每节 20 分钟，人多时三队轮转。', pics: [A + 'banner-football.jpg'] },
    '跑步': { gear: ['跑鞋', '反光配饰', '饮用水'], tip: '可以轻装来，现场有存包点。', play: '出发', how: '按配速分组，每组有领跑员，中途可以随时停下休息。', pics: [A + 'act-run-cover.jpg', CL + 'photo-nightrun.jpg'] },
    '匹克球': { gear: ['运动鞋', '球拍（可借）', '饮用水'], tip: '没有球拍可以现场借，先到先得。', play: '双打轮换', how: '11 分制，赢 2 分为胜，每局换搭档。', pics: [CL + 'cover-pickle.jpg'] }
  };
  function kit(it) { return KIT[it.sport] || { gear: ['运动鞋', '饮用水', '毛巾'], tip: '器材由组织者准备。', play: '一起开练', how: '按水平分组，轮流上场。', pics: [] }; }
  var ADDR = { '国展体育公园': '浦东新区龙阳路2345号', '徐汇网球中心': '徐汇区龙吟路1号', '闵行体育公园': '闵行区新镇路456号', '西岸滨江': '徐汇区龙腾大道2350号', '徐汇滨江': '徐汇区龙腾大道3398号', '唐镇体育公园': '浦东新区唐镇顾唐路1688号', '同金体育中心': '浦东新区金桥路666号' };
  function venueOf(name) { var v = NN.booking.VENUES, i; for (i = 0; i < v.length; i++) if (name.indexOf(v[i].name) === 0) return i; return -1; }
  function addrOf(it) {
    var v = venueOf(it.place), k;
    if (it.addr) return it.addr;
    if (v >= 0) return NN.booking.VENUES[v].addr;
    for (k in ADDR) if (it.place.indexOf(k) === 0) return ADDR[k];
    return '上海市';
  }
  function plan(it) {
    var k = kit(it);
    if (it.plan) return it.plan;
    if (it.type === 'match') return [[shift(it.s, -30), '检录签到', '核对姓名，领取号码布'], [it.s, '小组赛', '按抽签分组进行，请提前 10 分钟候场'], [shift(it.e, -60), '决赛', '小组前两名进入决赛'], [it.e, '颁奖合影', '颁发名次奖牌和参与证书']];
    if (it.sport === '跑步') return [[shift(it.s, -15), '集合热身', '领跑员带大家做动态拉伸'], [it.s, '出发', k.how], [shift(it.e, -10), '到达终点', '补水、拉伸、合影'], [it.e, '自由解散', '']];
    return [[shift(it.s, -15), '签到热身', '到场馆入口签到，完成热身拉伸'], [it.s, k.play, k.how], [shift(it.e, -10), '放松拉伸', '结束对打，补水并放松拉伸'], [it.e, '结束离场', '带好随身物品，有序离场']];
  }
  function ruleText(it) {
    return (it.type === 'game' || it.noWait ? '满员后不再接受报名，也没有候补。' : '满员后可以候补：候补先付款，按顺序补位，没有排到自动全额退回。') +
      '\n\n' + (it.price ? (it.refund === 'any' ? '开始前随时可以取消，全额退款；开始后不能再退。' : '开始前 24 小时以上取消，全额退款；不到 24 小时取消，收取 20% 手续费；开始后不能再退。') : '免费场次开始前都可以取消，请尽早把名额让给别人。') +
      '\n\n' + (it.type === 'game' ? '到报名截止还没凑够最低人数，组局自动取消，已付的钱全部退回。' : '活动取消或改期，会在活动群和服务通知里第一时间告诉你，已付的钱全部退回。');
  }
  var DISCLAIM = '运动有一定风险，上场前请充分热身。报名即代表你了解自己的身体状况适合参加；如有心脏病、高血压等不适合剧烈运动的情况，请不要参加。现场请听从组织者安排，贵重物品自行保管。';
  var NAMES = ['阿凯', '小周', '小林', '阿杰', '小乔', '安安', '阿阳', '小雨', '大伟', '豆豆', 'Luna', '晨晨', '小鹿', '老周', '小满', '阿伟'];
  var FACES = ['av-boy', 'av-girl', 'av-man', 'ny-akai-av', 'ny-xiaolin-av', 'ny-xiaoyu-av', 'ny-anan-av', 'av-people'];
  function seed(s) { var n = 7, i; for (i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) % 9973; return n; }
  function face(i) { return A + FACES[i % FACES.length] + '.jpg'; }
  var META = 'assets/icons/';

  /* ---------- 2. 详情 ---------- */
  var cur = null, followed = {};
  var car = new NN.Carousel($('evCar'));
  car.onChange = function (i) { $('evCnt').textContent = (i + 1) + ' / ' + $('evTrack').children.length; };
  var solid = false;
  function setSolid(v) {
    if (v === solid) return;
    solid = v;
    $('evHead').classList.toggle('is-solid', v);
    NN.setStatusBar('event', v ? 'dark' : 'light');
  }
  $('evScroll').addEventListener('scroll', function () { setSolid(this.scrollTop > 160); }, { passive: true });

  function pill(it) {
    var ph = J.phase(it), st = J.stateOf(it), full = it.n >= it.cap;
    var t = ph === 'over' ? ['已结束', 'mute'] : ph === 'live' ? ['进行中', 'dark'] : st === 'wait' ? ['候补中', 'wait'] : st === 'in' ? ['已' + verb(it), 'ok'] : st === 'pay' ? ['待付款', 'on'] : ph === 'closed' ? ['报名截止', 'mute'] : full ? ['已满员', 'mute'] : ['报名中', 'on'];
    return '<span class="ev-pill is-' + t[1] + '">' + t[0] + '</span>';
  }
  function meta(icon, html, act) {
    return '<div class="ev-meta"' + (act ? ' data-eva="' + act + '" role="button"' : '') + '><img src="' + META + icon + '.svg" alt="">' + html + '</div>';
  }
  function faces(n, from, me) { var h = '', i; for (i = 0; i < Math.min(5, n); i++) h += '<img src="' + (me && !i ? D_ME : face(from + i)) + '" alt="">'; return '<span class="ev-avs">' + h + (n > 5 ? '<i>…</i>' : '') + '</span>'; }
  function feeTag(it) { return it.fee === 'aa' ? 'AA 平摊' : it.fee === 'boss' ? '发起人买单' : !it.price ? '免费参加' : it.type === 'game' ? 'AA 预收款' : it.type === 'match' ? '含场地与用球' : '含场地费'; }
  function groupBox(it) {
    var sd = seed(it.id);
    return '<section class="ev-box is-lime"><div class="ev-h"><h3>' + (it.type === 'match' ? '报名名额' : it.type === 'game' ? '加入组局一起玩' : '加入活动一起玩') + '</h3><span>' + it.n + ' / ' + it.cap + ' 人</span></div>' +
      it.groups.map(function (g, i) {
        var full = g.n >= g.cap;
        return '<div class="ev-grp">' + faces(g.n, sd + i * 3, it.mine || (J.stateOf(it) === 'in' && it.joined === i)) + '<div class="r"><p><b>' + esc(g.name) + '</b>' + (it.fee === 'aa' ? '' : '<span>' + (g.price ? yuan(g.price) : '免费') + '</span>') +
          (full ? '<em>' + (it.type === 'game' || it.noWait ? '已满' : '可候补') + '</em>' : g.cap - g.n <= 3 ? '<em class="is-few">余 ' + (g.cap - g.n) + ' 位</em>' : '') + '</p>' +
          '<div class="bar"><i style="width:' + Math.min(100, Math.round(g.n / g.cap * 100)) + '%"></i><small>' + g.n + '/' + g.cap + '</small></div></div></div>';
      }).join('') + (it.min ? '<p class="ev-note">最低 ' + it.min + ' 人成行，' + (it.n >= it.min ? '人数已经够了' : '还差 ' + (it.min - it.n) + ' 人') + '</p>' : '') + '</section>';
  }
  function steps(it) {
    var ph = J.phase(it), at = ph === 'before' ? 0 : ph === 'closed' ? 2 : ph === 'live' ? 3 : 4;
    return '<section class="ev-box"><div class="ev-steps">' + ['报名中', '已截止', '待抽签', '进行中', '已结束'].map(function (t, i) { return '<span class="' + (i < at ? 'is-done' : i === at ? 'is-on' : '') + '"><i></i>' + t + '</span>'; }).join('') + '</div>' +
      '<div class="ev-kv"><span>赛制</span><p>' + esc(it.format || (it.sport === '篮球' ? '小组循环 + 淘汰赛，先得 21 分或 10 分钟领先者胜。' : it.sport === '足球' ? '五人制，小组循环 + 决赛，每场上下半场各 15 分钟。' : '小组循环 + 淘汰赛，三局两胜，每局 21 分。')) + '</p></div>' +
      '<div class="ev-kv"><span>分组</span><p>' + (ph === 'before' ? '报名截止后自动抽签，同俱乐部尽量错开，结果发在赛事群' : '抽签结果已发在赛事群') + '</p></div></section>';
  }
  function people(it) {
    var n = it.n, sd = seed(it.id), h = '', i, me = J.stateOf(it) === 'in' || it.mine, others = n - (me ? 1 : 0);
    if (!n) return '';
    if (me) h += '<span><img src="' + D_ME + '" alt="">我</span>';
    for (i = 0; i < Math.min(me ? 7 : 8, others); i++) h += '<span><img src="' + face(sd + i) + '" alt="">' + (it.org === NAMES[(sd + i) % 16] && i ? '球友' : NAMES[(sd + i) % 16]) + '</span>';
    return '<section class="ev-box"><div class="ev-h"><h3>已' + verb(it) + '球友</h3><span>' + n + ' / ' + it.cap + '</span></div><div class="ev-people">' + h + '</div></section>';
  }
  var D_ME = 'assets/img/av-mascot.jpg';
  function hostBox(it) {
    var sd = seed(it.org), f = !!followed[it.org];
    return '<section class="ev-box ev-host"><img src="' + (it.mine ? D_ME : face(sd)) + '" alt=""><div><b>' + esc(it.org) + '</b><span>' + (it.mine ? '我发起的' : '发起过 ' + (6 + sd % 60) + ' 场 · ' + (120 + sd % 880) + ' 人关注') + '</span></div>' +
      (it.mine ? '<span class="ev-pill is-on">发起人</span>' : '<button class="cl-btn is-xs ff-btn ' + (f ? 'is-gray' : 'is-out') + '" data-eva="follow" aria-pressed="' + f + '">' + (f ? '已关注' : '＋关注') + '</button>') + '</section>';
  }
  function moreBox(it) {
    if (it.preview) return '';
    var rows = J.items.filter(function (x) { return x !== it && J.phase(x) === 'before' && !J.stateOf(x) && x.n < x.cap; });
    rows = rows.filter(function (x) { return x.sport === it.sport; }).concat(rows.filter(function (x) { return x.sport !== it.sport; })).slice(0, 5);
    if (!rows.length) return '';
    return '<div class="ev-more"><h3>其他场次</h3><div class="ev-row" data-dragscroll>' + rows.map(function (x) {
      return '<button class="ev-mini tap" data-ev="' + x.id + '"><img src="' + x.cover + '" alt=""' + (x.pos ? ' style="object-position:' + x.pos + '"' : '') + ' loading="lazy" decoding="async"><b>' + esc(x.title) + '</b><span>' + C.day(x.date) + ' ' + x.s + '</span><em>' + J.priceText(x) + ' · 余 ' + (x.cap - x.n) + ' 位</em></button>';
    }).join('') + '</div></div>';
  }
  function body(it) {
    var k = kit(it), dl = J.deadline(it), dlDay = dl.getFullYear() + '-' + p2(dl.getMonth() + 1) + '-' + p2(dl.getDate()), h = '';
    h += '<section class="ev-box ev-top"><div class="ev-h"><h1>' + esc(it.title) + '</h1>' + pill(it) + '</div><p class="ev-tags"><span>#' + esc(it.sport) + '</span><span>#' + (J.LEVEL[it.level] || '不限水平') + '</span>' + (it.played ? '<span>' + it.played + ' 人玩过</span>' : '') +
      (it.tags || []).map(function (t) { return '<span>#' + esc(t) + '</span>'; }).join('') + (it.preview ? '' : favBtn(it)) + '</p>' +
      meta('calendar-14', '<p>' + C.long(it.date) + ' ' + it.s + '–' + it.e + '</p>') +
      meta('mappin-14b', '<p>' + esc(it.place) + '<small>' + esc(addrOf(it)) + (it.km ? ' · ' + it.km + ' km' : '') + '</small></p><span class="ev-map"><img src="' + META + 'map-18.svg" alt="">地图</span>', 'map') +
      '<div class="ev-meta"><svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><circle cx="7" cy="7" r="5.6" stroke="#323233"/><path d="M4.8 4l2.2 2.6L9.2 4M4.7 7h4.6M4.7 8.9h4.6M7 6.7V10.3" stroke="#323233" stroke-linecap="round" stroke-linejoin="round"/></svg><p>' + (it.fee === 'aa' ? J.priceText(it) + ' / 人' : it.price ? J.priceText(it) + ' / 人' : '免费') + '<i>' + feeTag(it) + '</i></p></div>' +
      '<div class="ev-meta" data-eva="rule" role="button"><img src="' + META + 'clock-14.svg" alt=""><p>' + C.day(dlDay) + ' ' + p2(dl.getHours()) + ':' + p2(dl.getMinutes()) + ' 截止 · <u>报名与取消规则</u></p></div></section>';
    h += groupBox(it) + (it.type === 'match' ? steps(it) : '') + hostBox(it);
    h += '<section class="ev-box"><h3>' + (it.type === 'match' ? '赛事介绍' : it.type === 'game' ? '组局说明' : '活动介绍') + '</h3><p class="ev-txt">' + esc(it.note || lead(it)) + '</p>' +
      '<div class="ev-kv"><span>带什么</span><p class="ev-chips">' + k.gear.map(function (g) { return '<i>' + g + '</i>'; }).join('') + '</p></div><div class="ev-kv"><span>用球用具</span><p>' + k.tip + '</p></div>' +
      '<div class="ev-kv"><span>保险</span><p>' + (it.type === 'game' ? '可以在报名时选择是否购买运动意外险' : '需要实名报名，已含当天运动意外险') + '</p></div></section>';
    h += '<section class="ev-box"><h3>' + (it.type === 'match' ? '赛程安排' : '行程安排') + '</h3><div class="ev-tl">' + plan(it).map(function (p) { return '<div><time>' + p[0] + '</time><i></i><p><b>' + esc(p[1]) + '</b>' + (p[2] ? '<span>' + esc(p[2]) + '</span>' : '') + '</p></div>'; }).join('') + '</div></section>';
    h += people(it);
    h += '<section class="ev-box"><h3>交通与停车</h3><div class="ev-kv"><span>到达</span><p>' + (venueOf(it.place) >= 0 ? NN.booking.VENUES[venueOf(it.place)].walk : '搜索「' + esc(it.place.split(' · ')[0]) + '」，步行约 8 分钟到集合点') + '</p></div><div class="ev-kv"><span>停车</span><p>场馆门前有停车位，先到先停</p></div></section>';
    h += '<section class="ev-box"><h3>免责声明</h3><p class="ev-txt is-sec">' + DISCLAIM + '</p></section>' + moreBox(it);
    return h;
  }
  function favBtn(it) { var on = M.isActSaved(it.id); return '<button class="ev-fav' + (on ? ' is-on' : '') + '" data-eva="fav" aria-pressed="' + on + '" aria-label="收藏"><img class="off" src="' + META + 'star-18.svg" alt=""><img class="on" src="' + META + 'star-18-on.svg" alt=""></button>'; }
  function lead(it) {
    if (it.type === 'match') return it.org + '主办的' + it.sport + '比赛，面向' + (it.level === '新手' ? '入门爱好者，重在参与' : it.level === '高手' ? '有比赛经验的选手' : '有一定基础的球友') + '。报名后按抽签分组，现场有裁判和计分员。';
    if (it.type === 'game') return '场地已经订好，就等你来。' + (it.level === '新手' ? '新手友好，' : '水平差不多就行，') + '人齐就开打，迟到请提前在群里说一声。';
    return '欢迎新朋友！' + (it.level === '新手' ? '第一次来也不用紧张，会有人带你热身、分组。' : '节奏比较快，建议有一定基础再来。') + '人少的时候可以多打几局。';
  }
  function bar(it) {
    var ph = J.phase(it), st = J.stateOf(it), o = J.orderOf(it), full = it.n >= it.cap, b;
    function btn(cls, t, attr) { return '<button class="btn btn-lg tap ' + cls + '" ' + (attr || '') + '>' + t + '</button>'; }
    if (st === 'mine') b = btn('btn-outline is-s', '取消发布', 'data-eva="unpub"') + btn('btn-primary', '邀请好友', 'data-eva="share"');
    else if (ph === 'over') b = btn('is-dis', '已结束', 'disabled');
    else if (st === 'pay') b = btn('btn-primary', '去支付 ' + yuan(o.pay), 'data-order="' + o.id + '"');
    else if (st) b = btn('btn-primary', st === 'wait' ? '查看我的候补' : '查看我的报名', 'data-order="' + o.id + '"');
    else if (ph !== 'before') b = btn('is-dis', ph === 'live' ? '已经开始了' : '报名已截止', 'disabled');
    else if (full && it.type === 'game') b = btn('is-dis', '已满员', 'disabled');
    else b = btn('btn-primary', full ? '加入候补' : it.type === 'game' ? '上车 · ' + (it.fee === 'aa' ? 'AA 平摊' : J.priceText(it)) : '立即报名 · ' + J.priceText(it), 'data-ev-join="' + it.id + '"');
    return '<button class="od-act" data-eva="share">' + SHARE + '分享</button>' + (it.mine ? '' : '<button class="od-act" data-eva="host">' + CHAT + '联系' + (it.type === 'game' ? '发起人' : '负责人') + '</button>') + '<div class="ev-ops">' + b + '</div>';
  }
  var SHARE = '<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M10.5 3.5L16 8.2l-5.5 4.7V10C6.5 10 4 11.2 2 14.3 2.6 9.8 5.5 6.9 10.5 6.5v-3z" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
  var CHAT = '<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M9 2.5a6.5 6 0 00-5.6 9l-.9 3 3.2-.8A6.5 6 0 109 2.5z" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';

  function pics(it) {
    var l = (it.pics && it.pics.length ? it.pics : [it.cover].concat(kit(it).pics)), out = [];
    l.forEach(function (p) { if (out.indexOf(p) < 0) out.push(p); });
    return out.slice(0, it.pics && it.pics.length ? 9 : 3);
  }
  function render(first) {
    var it = J.get(cur);
    if (!it) return;
    if (first) {
      M.record('activity', it.id);                 // 记到「浏览记录」
      var l = pics(it), tr = $('evTrack');
      tr.innerHTML = l.map(function (p, i) { return '<img src="' + p + '" alt=""' + (it.pos && !i ? ' style="object-position:' + it.pos + '"' : '') + ' decoding="async">'; }).join('');
      tr.classList.remove('is-snapping');
      tr.style.transform = 'translate3d(0,0,0)';
      requestAnimationFrame(function () { car.goTo(0); });
      $('evCnt').textContent = '1 / ' + l.length;
      $('evCnt').hidden = l.length < 2;
      $('evTitle').textContent = it.type === 'match' ? '赛事详情' : it.type === 'game' ? '组局详情' : '活动详情';
    }
    $('evBody').innerHTML = body(it);
    $('evBar').innerHTML = bar(it);
    var row = $('evBody').querySelector('.ev-row');
    if (row && NN.dragScroll) NN.dragScroll(row);
  }
  function open(id, mode) {
    var it = J.get(id);
    if (!it) { NN.toast('这一场已经不在了'); return; }
    if (it.src) {                                           // 俱乐部的活动、赛事：去俱乐部那一页
      K.S.club = it.club;
      if (it.act.charAt(0) === 'e') { K.S.ev = it.act; K.S.evTab = 'intro'; NN.go('clevent'); } else { K.S.act = it.act; NN.go('clact'); }
      return;
    }
    cur = id;
    if (NN.current() === 'event') {                         // 从「其他场次」换到另一场：原地换内容，回到顶部
      $('evScroll').scrollTop = 0;
      setSolid(false);
      render(true);
      if (!NN.reduced() && $('evBody').animate) $('evBody').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: NN.EASE_OUT });
      return;
    }
    NN.go('event', mode);
  }
  EV.open = open;
  EV.bodyOf = body;                                        // 发布前的预览也用同一份内容
  EV.when = when;
  EV.ruleText = ruleText;
  EV.shareCard = function (it) { return { kind: 'event', id: it.id, title: it.title, sub: when(it) + ' · ' + it.place, cover: it.cover }; };
  NN.hooks.event = {
    enter: function () { solid = false; K.resetPhotoHead('event', 'evHead'); $('evScroll').scrollTop = 0; render(true); },
    resume: function () { render(false); }
  };

  function placeInfo(it) {
    var v = venueOf(it.place);
    return v >= 0 ? NN.map.find('venue-' + v) : { name: it.place, sports: [it.sport], addr: addrOf(it), dist: it.km || '', walk: '', hours: '' };
  }
  var act = {
    map: function (it) { NN.map.showPlace(placeInfo(it)); },
    rule: function (it) { K.textSheet({ title: '报名与取消规则', value: ruleText(it), readOnly: true }); },
    share: function (it) { NN.msg.openShare('', { kind: 'card', card: EV.shareCard(it) }); },
    host: function (it) { NN.msg.askHost(it.org, face(seed(it.org)), EV.shareCard(it)); },
    fav: function (it, b) { var on = M.toggleActivity(it.id); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); NN.pop(b); NN.toast(on ? '已收藏，在「我的收藏」里' : '已取消收藏'); },
    follow: function (it, b) {
      var on = !followed[it.org];
      followed[it.org] = on;
      NN.followFx(b, function () { b.textContent = on ? '已关注' : '＋关注'; b.className = 'cl-btn is-xs ff-btn ' + (on ? 'is-gray' : 'is-out'); b.setAttribute('aria-pressed', String(on)); }, on);
    },
    unpub: function (it) {
      K.dialog({ title: '取消发布这场' + J.typeLabel(it.type) + '？', text: it.n > (it.have || 0) ? '已经报名的 ' + (it.n - (it.have || 0)) + ' 人会收到通知，付过的钱全部退回。' + (it.book ? '订好的场地不受影响。' : '') : '取消后牛牛里不再展示。' + (it.book ? '订好的场地不受影响，可以重新发布。' : ''),
        okText: '取消发布', cancelText: '再想想', danger: true,
        onOk: function () { EV.unpublish(it); NN.toast('已取消发布'); if (NN.current() === 'event') NN.back(); } });
    }
  };
  EV.unpublish = function (it) {
    if (it.book && ST.get(it.book)) ST.set(it.book, { pub: null });
    J.remove(it.id);
  };
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ev-join],[data-ev],[data-eva],[data-cl],[data-order],[data-oa]');
    if (!b) return;
    if (b.hasAttribute('data-eva')) { var it = J.get(cur), fn = act[b.getAttribute('data-eva')]; if (it && fn) fn(it, b); return; }
    if (b.hasAttribute('data-ev-join')) { join(b.getAttribute('data-ev-join')); return; }
    if (b.hasAttribute('data-ev')) open(b.getAttribute('data-ev'));
  });
  app.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.act[data-ev]')) { e.preventDefault(); e.target.click(); }
  });

  /* ---------- 3. 报名确认 ---------- */
  var G = null;
  var LV = [['新手', '刚开始打，轻松交流'], ['进阶', '能稳定来回，有基础'], ['高手', '有比赛经验']];
  function join(id) {
    var it = J.get(id);
    if (!it) return;
    if (it.src) { open(id); setTimeout(function () { var b = document.querySelector('.page.is-visible .cl-bbar [data-cl="act-sign"], .page.is-visible .cl-bbar [data-cl="ev-sign"]'); if (b) b.click(); }, NN.reduced() ? 260 : 420); return; }
    if (J.phase(it) !== 'before') { NN.toast('这一场的报名已经截止了'); return; }
    if (it.n >= it.cap && it.type === 'game') { NN.toast('已经满员了，看看其他组局'); return; }
    var gi = 0, i;
    for (i = 0; i < it.groups.length; i++) if (it.groups[i].n < it.groups[i].cap) { gi = i; break; }
    G = { it: it, gi: gi, nick: G && G.nick || 'niuniu', phone: '', level: G && G.level || '', person: M.state.people.length ? M.state.people[0].id : '', ins: false, agree: false, tried: false, clash: false };
    cur = id;
    NN.go('evsign');
  }
  function need(it) { return it.type !== 'game'; }              // 活动、赛事要实名；组局不用
  function wait() { var g = G.it.groups[G.gi]; return g.n >= g.cap; }
  function total() { return (G.it.fee === 'aa' ? 0 : G.it.groups[G.gi].price) + (G.ins ? 2 : 0); }
  function evCard(it) {
    return '<section class="es-card"><img src="' + it.cover + '" alt=""' + (it.pos ? ' style="object-position:' + it.pos + '"' : '') + '><div><b>' + esc(it.title) + '</b><span>' + when(it) + '</span><span>' + esc(it.place) + ' · ' + esc(it.sport) + '</span><i>' + (J.LEVEL[it.level] || '不限水平') + '</i></div></section>';
  }
  function err(key) { return G.tried && !valid(key) ? ' is-bad' : ''; }
  function valid(key) { return key === 'nick' ? G.nick.trim().length > 0 : key === 'level' ? !!G.level : key === 'person' ? !need(G.it) || !!G.person : G.agree; }
  function missing() { return ['person', 'nick', 'level', 'agree'].filter(function (k) { return !valid(k); }); }
  function field(label, inner, key, msg) { return '<div class="es-f' + err(key) + '"><p class="l">' + label + '</p>' + inner + (G.tried && !valid(key) ? '<p class="m">' + msg + '</p>' : '') + '</div>'; }
  function renderSign() {
    var it = G.it, h = '', bad = missing(), g = it.groups[G.gi], p = M.person(G.person), t = total();
    if (G.tried && bad.length) h += '<section class="ev-box is-lime es-tip" role="alert"><b>请完善报名信息</b><p>' + { person: '活动和赛事需要实名，请选择参加人', nick: '请填写昵称', level: '请选择运动水平', agree: '请阅读并勾选报名规则' }[bad[0]] + '</p></section>';
    h += evCard(it);
    if (it.groups.length > 1) h += '<section class="ev-box"><h3>选择组别</h3><div class="es-groups" role="radiogroup">' + it.groups.map(function (x, i) {
      var full = x.n >= x.cap, on = i === G.gi;
      return '<button class="es-g' + (on ? ' is-on' : '') + '" data-es-g="' + i + '" role="radio" aria-checked="' + on + '"><i class="ck"></i><span><b>' + esc(x.name) + '</b><small>' + x.n + '/' + x.cap + ' 人' + (full ? ' · 已满，可以候补' : ' · 余 ' + (x.cap - x.n) + ' 位') + '</small></span><em>' + (x.price ? yuan(x.price) : '免费') + '</em></button>';
    }).join('') + '</div></section>';
    h += '<section class="ev-box"><h3>报名信息</h3>';
    if (need(it)) h += field('参加人（实名） *', '<button class="es-in es-pick" data-es="person">' + (p ? '<span>' + esc(M.maskName(p.name)) + '　' + esc(M.maskIdentity(p.identity)) + '</span>' : '<span class="ph">从常用信息里选择</span>') + '<img src="' + META + 'chev-12-g6.svg" alt=""></button>', 'person', '活动和赛事需要实名和保险，请选择参加人');
    h += field('昵称 *', '<input class="es-in" id="esNick" maxlength="16" value="' + esc(G.nick) + '" placeholder="请填写昵称" autocomplete="off" enterkeyhint="done">', 'nick', '请填写昵称，方便大家认识你');
    h += field('联系电话 · 选填', '<input class="es-in" id="esPhone" type="tel" inputmode="numeric" maxlength="11" value="' + esc(G.phone) + '" placeholder="选填，只用于活动联系" autocomplete="off" enterkeyhint="done">', 'phoneX', '');
    h += field(it.sport + '水平 *', '<div class="es-lv" role="radiogroup">' + LV.map(function (x) { var on = G.level === x[0]; return '<button class="' + (on ? 'is-on' : '') + '" data-es-lv="' + x[0] + '" role="radio" aria-checked="' + on + '"><b>' + x[0] + '</b><small>' + x[1] + '</small></button>'; }).join('') + '</div>', 'level', '请选择运动水平，方便分组');
    h += '</section>';
    h += '<section class="ev-box"><h3>费用明细</h3><div class="es-fee"><span>' + (it.type === 'game' ? '组局费用' : '报名费') + (it.groups.length > 1 ? ' · ' + esc(g.name) : '') + '</span><b>' + (it.fee === 'aa' ? '到场按人数平摊' : g.price ? yuan(g.price) : '免费') + '</b></div>' +
      (it.type === 'game' ? '<button class="es-fee is-sw" data-es="ins" role="switch" aria-checked="' + G.ins + '"><span>运动意外险<small>当天有效，最高保障 10 万元</small></span><b>¥2</b><i class="es-sw' + (G.ins ? ' is-on' : '') + '"></i></button>' : '<div class="es-fee"><span>运动意外险<small>活动和赛事必须投保，已含在报名费里</small></span><b>¥0</b></div>') +
      '<div class="es-fee is-sum"><span>合计</span><b>' + (t ? yuan(t) : '免费') + '</b></div>' + (wait() ? '<p class="ev-note">这一组已经满了，付款后进入候补，前面还有 ' + ahead() + ' 人。没有排到会自动全额退回。</p>' : '') + '</section>';
    h += '<div class="es-agree' + (G.tried && !G.agree ? ' is-bad' : '') + '"><button data-es="agree" role="checkbox" aria-checked="' + G.agree + '" class="' + (G.agree ? 'is-on' : '') + '"><i></i>我已阅读并同意</button><button data-es="rule">《报名与取消规则》</button></div>';
    $('esBody').innerHTML = h;
    paintSign();
  }
  function ahead() { return 2 + seed(G.it.id) % 4; }
  function paintSign() {
    var t = total(), w = wait();
    $('esTitle').textContent = w ? '加入候补' : G.it.type === 'game' ? '上车确认' : '报名确认';
    $('esOk').textContent = w ? (t ? '确认候补并支付 ' + yuan(t) : '确认加入候补') : t ? '确认' + verb(G.it) + '并支付 ' + yuan(t) : '确认' + verb(G.it);
  }
  $('esBody').addEventListener('input', function (e) {
    if (e.target.id === 'esNick') G.nick = e.target.value;
    if (e.target.id === 'esPhone') { G.phone = e.target.value.replace(/\D/g, ''); if (G.phone !== e.target.value) e.target.value = G.phone; }
    if (G.tried) { var f = e.target.closest('.es-f'); if (f && valid('nick')) { f.classList.remove('is-bad'); var m = f.querySelector('.m'); if (m) m.remove(); } }
  });
  $('esBody').addEventListener('click', function (e) {
    var g = e.target.closest('[data-es-g]'), l = e.target.closest('[data-es-lv]'), a = e.target.closest('[data-es]');
    if (g) { G.gi = +g.getAttribute('data-es-g'); renderSign(); return; }
    if (l) { G.level = l.getAttribute('data-es-lv'); renderSign(); return; }
    if (!a) return;
    a = a.getAttribute('data-es');
    if (a === 'agree') { G.agree = !G.agree; renderSign(); }
    if (a === 'ins') { G.ins = !G.ins; renderSign(); }
    if (a === 'rule') K.textSheet({ title: '报名与取消规则', value: ruleText(G.it), readOnly: true, okText: '同意', onOk: function () { G.agree = true; renderSign(); } });
    if (a === 'person') K.optSheet({ title: '选择参加人', sub: '来自「我的 › 常用信息」，只用于实名和投保', value: G.person,
      options: M.state.people.map(function (p) { return { key: p.id, label: M.maskName(p.name), desc: M.maskIdentity(p.identity).trim() }; }).concat([{ key: '+', label: '＋ 添加新的参加人', desc: '填写姓名、证件号和电话' }]),
      onPick: function (k) { if (k === '+') { NN.go('myinfo'); return; } G.person = k; renderSign(); } });
  });
  $('esOk').addEventListener('click', function () {
    var it = G.it, bad = missing();
    G.tried = true;
    if (bad.length) { renderSign(); $('esScroll').scrollTo({ top: 0, behavior: NN.reduced() ? 'auto' : 'smooth' }); return; }
    var hit = ST.trips().up.filter(function (o) { return o.date === it.date && o.s < it.e && it.s < o.e; })[0];
    if (hit && !G.clash) {                                    // 和已有行程撞时间：提醒一下，不拦着
      K.dialog({ title: '这个时间你已经有安排', text: '「' + hit.name + '」' + C.day(hit.date) + ' ' + hit.s + '–' + hit.e + '，和这一场时间重叠，还要报名吗？', okText: '继续报名', cancelText: '再想想', onOk: function () { G.clash = true; pay(); } });
      return;
    }
    pay();
  });
  function pay() {
    NN.pay({ amount: total(), title: G.it.org, onOk: function () { done('use'); }, onCancel: function () { done('pay'); } });
  }
  function done(st) {
    var it = G.it, g = it.groups[G.gi], w = g.n >= g.cap;
    if (!w) g.n += 1;
    var o = ST.add({
      kind: 'join', st: st, wait: w, name: it.title, sport: it.sport, group: g.name, org: it.org, n: it.n, cap: it.cap, place: it.place, addr: addrOf(it), v: venueOf(it.place) >= 0 ? venueOf(it.place) : null,
      date: it.date, s: it.s, e: it.e, km: it.km, total: total(), parts: G.ins ? [['其中运动意外险', 2]] : null, img: it.cover, ref: { ev: it.id }, pos: w ? ahead() + 1 : 0, payEnd: st === 'pay' ? C.now().getTime() + 9e5 : 0, level: G.level, nick: G.nick.trim()
    });
    it.order = o.id; it.joined = G.gi;
    J.render();
    if (st === 'pay') { NN.toast(w ? '候补位置先留 15 分钟' : '名额先给你留 15 分钟'); NN.orders.open(o.id, 'replace'); return; }
    lastOk = o.id;
    NN.go('evok', 'replace');
  }
  NN.hooks.evsign = { enter: function () { $('esScroll').scrollTop = 0; renderSign(); }, resume: function () { if (G) { if (!M.person(G.person)) G.person = M.state.people.length ? M.state.people[0].id : ''; renderSign(); } } };

  /* ---------- 4. 报名成功 / 已加入候补 ---------- */
  var lastOk = null;
  function renderOk() {
    var o = ST.get(lastOk), it = o && J.get(o.ref.ev);
    if (!it) return;
    var h = '<div class="ek-top"><i>' + (o.wait ? '<svg viewBox="0 0 28 28" fill="none" aria-hidden="true"><circle cx="14" cy="14" r="10" stroke="#111" stroke-width="2.4"/><path d="M14 8.5V14l3.6 2.4" stroke="#111" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '<svg viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M6 14.5l5.5 5.5L22.5 9" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>') + '</i>' +
      '<h2>' + (o.wait ? '已加入候补，等待空位' : it.type === 'game' ? '上车成功，一起上场' : '报名成功，一起上场') + '</h2><p>' + (o.wait ? '当前第 ' + o.pos + ' 位，前方还有 ' + (o.pos - 1) + ' 位伙伴' : it.type === 'match' ? '报名截止后自动抽签，结果发在赛事群' : '你已获得本次' + J.typeLabel(it.type) + '的正式名额') + '</p></div>' + evCard(it);
    if (!o.wait) h += '<button class="ev-box ek-chat tap" data-ek="chat"><span><img src="' + META + 'msg-24b.svg" alt=""></span><div><b>已自动加入' + { act: '活动群', game: '组局群', match: '赛事群' }[it.type] + '</b><small>集合、变更通知都在群里发</small></div><em>进入群聊<img src="' + META + 'chev-12-g6.svg" alt=""></em></button>';
    h += '<section class="ev-box"><h3>我的' + (it.type === 'game' ? '组局' : '报名') + '</h3><div class="es-fee"><span>报名组别</span><b>' + esc(o.group) + '</b></div><div class="es-fee"><span>已付金额</span><b>' + (o.pay ? yuan(o.pay) : '免费') + '</b></div><div class="es-fee"><span>当前状态</span><b>' + (o.wait ? '等待空位' : '正式报名') + '</b></div></section>';
    h += '<section class="ev-box is-lime"><h3>' + (o.wait ? '留意名额通知' : '到场提醒') + '</h3><p class="ev-txt">' + (o.wait ? '有空位时按顺序补位，补上后会发服务通知，并自动加入群聊。没有排到，' + (o.pay ? '报名费会全额退回。' : '活动开始后自动结束候补。') : C.day(o.date) + ' ' + shift(o.s, it.type === 'match' ? -30 : -15) + ' 在' + esc(it.place) + '集合，请带好' + kit(it).gear.slice(0, 2).join('和') + '。') + '</p></section>';
    $('ekBody').innerHTML = h;
    $('ekTitle').textContent = o.wait ? '候补成功' : it.type === 'game' ? '上车成功' : '报名成功';
    $('ekOk').textContent = o.wait ? '查看我的候补' : '查看我的报名';
    $('ekOk').setAttribute('data-order', o.id);
    $('ekEv').setAttribute('data-ek', 'ev');
  }
  NN.hooks.evok = { enter: function () { $('ekScroll').scrollTop = 0; renderOk(); }, resume: function () { var o = ST.get(lastOk); if (!o || o.st !== 'use') NN.back(); else renderOk(); } };   // 回来时报名已经取消：再往前退一页
  $('page-evok').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ek]'), o = ST.get(lastOk);
    if (!b || !o) return;
    if (b.getAttribute('data-ek') === 'chat') NN.msg.openGroup(o.id);
    else open(o.ref.ev, 'replace');
  });

  /* ---------- 5. 群聊：报名成功自动进群，取消报名自动退群 ---------- */
  function syncGroups() {
    ST.all().forEach(function (o) {
      if (o.kind !== 'join' || !o.ref || !o.ref.ev) return;
      var it = J.get(o.ref.ev);
      if (o.st === 'use' && !o.wait && !o.chat && it) { o.chat = true; NN.msg.joinGroup(o, it.type, shift(o.s, it.type === 'match' ? -30 : -15)); }
      else if (o.chat && (o.st === 'refund' || o.st === 'cancel')) { o.chat = false; NN.msg.leaveGroup(o); }
    });
  }
  ST.on(syncGroups);
})();
