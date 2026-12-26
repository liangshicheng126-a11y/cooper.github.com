/* =========================================================
   牛牛 · 发布：点中间「+」选类型（笔记 / 组局 / 活动 / 赛事）→ 填表 → 发布成功 → 邀请好友
   笔记的编辑页在 js/notes.js
   组局：先有一场付过款的订场（Figma「21 / 组局发布」）
   活动、赛事：填表 → 发布前确认 → 发布（Figma「15 / 活动发布」「16 / 赛事发布」）
   发布后的场次加进 js/juniu.js 的列表里，详情页和别人的一样
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, C = NN.clock, ST = NN.store, J = NN.juniu, K = NN.club, M = NN.mine, EV = NN.event;
  var esc = K.esc;
  function $(id) { return document.getElementById(id); }
  function yuan(n) { return '¥' + (Math.round(n * 100) / 100); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  var ARROW = '<img src="assets/icons/chev-12-g6.svg" alt="">';
  var PB = NN.publish = {};
  var ME = 'niuniu', PHONE = '138 **** 9807';

  /* ---------- 1. 选类型 ---------- */
  var TYPES = [['note', '发布笔记', '图文视频，分享日常'], ['game', '发布组局', '一键约球，轻松开局'], ['act', '发布活动', '趣味运动，多样体验'], ['match', '发布赛事', '分组竞技，赛场争锋']];
  var pick = 'note';
  function paintPick() {
    $('puOpts').innerHTML = TYPES.map(function (t) { var on = t[0] === pick; return '<button class="' + (on ? 'is-on' : '') + '" data-k="' + t[0] + '" role="radio" aria-checked="' + on + '"><b>' + t[1] + '</b><span>' + t[2] + '</span><i></i></button>'; }).join('');
  }
  PB.choose = function () { paintPick(); NN.openSheet('publish'); };
  $('puOpts').addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b) { pick = b.getAttribute('data-k'); paintPick(); } });
  $('puGo').addEventListener('click', function () {
    if (pick === 'game') { startGame(); return; }
    NN.closeSheet(true);
    if (pick === 'note') NN.notes.compose(); else openForm(pick);
  });

  /* ---------- 2. 组局：引导 → 规则 → 选一场已订的场地 ---------- */
  var ruleOk = false, guided = false, want = null;
  PB.canUse = function (o) { return o.kind === 'book' && o.st === 'use' && !o.pub && C.when(o.date, o.s) - C.now() > 72e5; };   // 至少还有 2 小时才开场
  function usable() { return ST.trips().up.filter(PB.canUse); }
  function startGame(orderId) {
    want = orderId || null;
    if (ruleOk) { afterRule(); return; }
    NN.openSheet(guided ? 'pubrule' : 'pubguide');
  }
  function afterRule() {
    if (want) { NN.closeSheet(true); openForm('game', { order: want }); }
    else if (usable().length) NN.openSheet('pubcourt');
    else { NN.closeSheet(true); NN.go('book'); NN.toast('先订一片场地，付款后就能发布组局'); }
  }
  PB.fromOrder = startGame;
  $('pgOk').addEventListener('click', function () { guided = true; NN.openSheet('pubrule'); });
  NN.hooks['sheet-pubrule'] = { enter: function () { paintRule(); $('prOk').textContent = want ? '开始填写' : usable().length ? '选择已订的场地' : '去订场'; } };
  function paintRule() { $('prCk').classList.toggle('is-on', ruleOk); $('prCk').setAttribute('aria-checked', String(ruleOk)); $('prOk').classList.toggle('is-dis', !ruleOk); $('prOk').setAttribute('aria-disabled', String(!ruleOk)); }
  $('prCk').addEventListener('click', function () { ruleOk = !ruleOk; paintRule(); });
  $('prOk').addEventListener('click', function () { if (!ruleOk) { NN.toast('请先勾选组局规则'); return; } afterRule(); });
  NN.hooks['sheet-pubcourt'] = {
    enter: function () {
      $('pcList').innerHTML = usable().map(function (o) {
        return '<button class="pc-it tap" data-id="' + o.id + '">' + '<span class="tx"><b>' + esc(o.name) + '</b><span>' + esc(o.sport) + ' · ' + C.day(o.date) + ' ' + o.s + '–' + o.e + '</span><span>' + esc(o.court) + ' · 实付 ' + yuan(o.pay) + '</span></span>' + ARROW + '</button>';
      }).join('');
    }
  };
  $('pcList').addEventListener('click', function (e) { var b = e.target.closest('[data-id]'); if (b) { NN.closeSheet(true); openForm('game', { order: b.getAttribute('data-id') }); } });
  $('pcNew').addEventListener('click', function () { NN.closeSheet(true); NN.go('book'); });

  /* ---------- 3. 表单数据 ---------- */
  var P = null;                 // { type, order, d, tried, draft }
  var SPORTS = { '羽毛球': 'assets/img/act-badminton-cover.jpg', '篮球': 'assets/img/venue-xingyue.jpg', '网球': 'assets/img/act-tennis.jpg', '足球': 'assets/img/banner-football.jpg', '跑步': 'assets/img/act-run-cover.jpg', '匹克球': 'assets/club/cover-pickle.jpg' };
  var VIS = [['所有人可见', '在牛牛公开展示，所有人都能报名'], ['仅邀请可见', '不公开展示，只有收到邀请的人能看到']];
  var REFUND = [['24', '24 小时退', '开始前 24 小时以上全额退，之后收 20% 手续费'], ['any', '随时退', '开始前都可以全额退']];
  var SAFE = [['none', '不添加保障', '由参加的人自己购买'], ['std', '标准保障 ¥2 / 人', '意外医疗 1 万元，当天有效'], ['full', '全面保障 ¥5 / 人', '意外医疗 5 万元，含紧急救援']];
  var FORMAT = [['个人计时赛', '按个人净计时排名'], ['小组循环 + 淘汰赛', '小组前两名进入淘汰赛'], ['单败淘汰赛', '输一场出局，决出冠亚军'], ['多人轮转赛', '随机换搭档，按个人积分排名']];
  function blank(type) {
    if (type === 'game') return { title: '', cap: 8, min: 4, have: 1, level: '', tags: [], note: '', fee: 'aa', price: '' };
    var d = { pics: [], title: '', note: '', vis: VIS[0][0], sport: '', start: '', end: '', place: '', contact: ME, phone: PHONE, until: '', cap: 16, free: false, price: '', split: false, groups: [{ name: '轻对抗组', cap: 12, price: '' }, { name: '强对抗组', cap: 8, price: '' }], early: false, wait: true, refund: '24', safe: 'none' };
    if (type === 'match') { d.who = 'me'; d.club = ''; d.mode = '个人参赛'; d.item = ''; d.format = ''; d.score = ''; d.meet = ''; d.need = ''; d.cap = 32; }
    return d;
  }
  function openForm(type, o) {
    o = o || {};
    P = { type: type, order: o.order || null, d: Object.assign(blank(type), o.data || {}), tried: false, draft: o.draft || null, done: false };
    NN.go('pubform');
  }
  function num(v) { v = parseFloat(v); return isNaN(v) ? 0 : Math.round(v * 100) / 100; }
  function dt(v) { return v ? C.long(v.slice(0, 10)) + ' ' + v.slice(11) : ''; }
  function addMin(v, m) { var d = new Date(C.when(v.slice(0, 10), v.slice(11)).getTime() + m * 6e4); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function until() { return P.d.until || (P.d.start ? addMin(P.d.start, -120) : ''); }

  /* 每一项还差什么：返回 [字段, 提示]；空数组表示可以发布 */
  function problems() {
    var d = P.d, r = [];
    function need(ok, key, msg) { if (!ok) r.push([key, msg]); }
    if (P.type === 'game') {
      need(d.title.trim(), 'title', '请输入组局标题');
      if (d.fee === 'custom') { need(num(d.price) > 0, 'price', '请填写线上报名价'); if (num(d.price) > 0) need(num(d.price) <= maxPrice(), 'price', '收款不能超过订场实付'); }
      return r;
    }
    var m = P.type === 'match', w = m ? '赛事' : '活动';
    need(d.title.trim(), 'title', '请输入' + w + (m ? '名称' : '标题'));
    need(d.sport, 'sport', '请选择运动项目');
    need(d.start, 'start', '请选择开始时间');
    need(d.end && d.end > d.start, 'end', d.end ? '结束时间要晚于开始时间' : '请选择结束时间');
    need(d.place, 'place', '请选择' + (m ? '比赛场地' : '活动地点'));
    if (d.start) need(until() < d.start && until() > C.today + ' ' + p2(C.now().getHours()) + ':' + p2(C.now().getMinutes()), 'until', '报名截止要晚于现在、早于开始时间');
    if (m) { need(d.item.trim(), 'item', '请填写比赛项目'); need(d.format, 'format', '请选择赛制'); }
    if (d.split && !m) { need(d.groups.every(function (g) { return g.name.trim(); }), 'groups', '请给每个分组起个名字'); if (!d.free) need(d.groups.every(function (g) { return num(g.price) > 0; }), 'groups', '请填写每个分组的报名费，或设为免费'); }
    else if (!d.free) need(num(d.price) > 0, 'price', '请填写报名费，或设为免费');
    need(d.contact.trim(), 'contact', '请填写联系人');
    return r;
  }
  function has(key) { if (!P.tried) return ''; var x = problems().filter(function (p) { return p[0] === key; })[0]; return x ? x[1] : ''; }

  /* ---------- 4. 表单的小零件 ---------- */
  function box(title, inner, sub) { return '<section class="ev-box"><h3>' + title + '</h3>' + (sub ? '<p class="pb-sub">' + sub + '</p>' : '') + inner + '</section>'; }
  function fld(key, label, inner, must) { var m = has(key); return '<div class="es-f' + (m ? ' is-bad' : '') + '" data-f="' + key + '"><p class="l">' + label + (must ? ' *' : '') + '</p>' + inner + (m ? '<p class="m">' + m + '</p>' : '') + '</div>'; }
  function input(key, ph, max, attr) { return '<input class="es-in" data-in="' + key + '" maxlength="' + (max || 30) + '" value="' + esc(P.d[key]) + '" placeholder="' + ph + '" autocomplete="off" enterkeyhint="done" ' + (attr || '') + '>'; }
  function area(key, ph, max) { return '<textarea class="es-in is-area" data-in="' + key + '" maxlength="' + (max || 200) + '" placeholder="' + ph + '">' + esc(P.d[key]) + '</textarea>'; }
  function row(key, label, value, must, ph) {
    var m = has(key);
    return '<button class="pb-row' + (m ? ' is-bad' : '') + '" data-pb="' + key + '" data-f="' + key + '"><span><b>' + label + (must ? ' *' : '') + '</b><small' + (value ? '' : ' class="ph"') + '>' + esc(value || ph || '请选择') + '</small>' + (m ? '<em>' + m + '</em>' : '') + '</span>' + ARROW + '</button>';
  }
  function sw(key, label, desc) { var on = !!P.d[key]; return '<button class="pb-row is-sw" data-sw="' + key + '" role="switch" aria-checked="' + on + '"><span><b>' + label + '</b><small>' + desc + '</small></span><i class="es-sw' + (on ? ' is-on' : '') + '"></i></button>'; }
  function seg(key, list) { return '<div class="pb-seg" role="radiogroup">' + list.map(function (x) { var on = P.d[key] === x[0]; return '<button class="' + (on ? 'is-on' : '') + '" data-seg="' + key + '" data-v="' + x[0] + '" role="radio" aria-checked="' + on + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
  function stepper(key, label, val, lo, hi) {
    return '<div class="pb-step"><span>' + label + '</span><button data-step="' + key + '" data-d="-1" aria-label="减少"' + (val <= lo ? ' disabled' : '') + '>−</button><b aria-live="polite">' + val + '</b><button data-step="' + key + '" data-d="1" aria-label="增加"' + (val >= hi ? ' disabled' : '') + '>＋</button></div>';
  }
  function money(attr, value, unit) { return '<label class="es-in es-money"><i>¥</i><input inputmode="decimal" maxlength="7" ' + attr + ' value="' + esc(value) + '" placeholder="0" autocomplete="off" enterkeyhint="done"><span>/ ' + (unit || '人') + '</span></label>'; }

  /* ---------- 5. 组局表单 ---------- */
  function left() { return P.d.cap - P.d.have; }
  function maxPrice() { return Math.floor(ST.get(P.order).pay * 100 / left()) / 100; }
  function gameHTML() {
    var o = ST.get(P.order), d = P.d, h = '', t;
    h += '<section class="ev-box pb-order"><p><b>已订场</b>订单 ' + o.id + '</p><h3>' + esc(o.name) + '</h3><p>' + esc(o.sport) + '  ·  ' + C.full(o.date) + ' ' + C.week(o.date) + '  ·  ' + o.s + '–' + o.e + '</p><p>' + esc(o.court) + '  ·  订场实付 ' + yuan(o.pay) + '</p><i class="od-line"></i><p>全额退款截止  ' + C.day(C.add(o.date, -1)) + ' ' + o.s + '</p></section>';
    h += box('组局信息', fld('title', '组局标题', input('title', '例如：周六羽毛球 · 一起打双打', 20), true));
    h += box('人数设置', stepper('cap', '组局总人数', d.cap, Math.max(2, d.min, d.have + 1), 20) + stepper('min', '最低成行人数', d.min, 2, d.cap) + stepper('have', '已有人数（含发起人）', d.have, 1, d.cap - 1) + '<p class="pb-tip"><b>还可招募 ' + left() + ' 人</b>发起人默认占 1 位</p>');
    h += box('参与要求', row('level', '水平限制', J.LEVEL[d.level] || '', false, '不限水平') + row('tags', '标签', d.tags.join('、'), false, '可添加运动或组局标签') + fld('note', '概述 · 选填', area('note', '可补充集合方式、装备或注意事项', 140)));
    t = '<div class="pb-seg is-three" role="radiogroup">' + [['aa', 'AA 平摊'], ['boss', '老板买单'], ['custom', '自定义收费']].map(function (x) { var on = d.fee === x[0]; return '<button class="' + (on ? 'is-on' : '') + '" data-seg="fee" data-v="' + x[0] + '" role="radio" aria-checked="' + on + '">' + x[1] + '</button>'; }).join('') + '</div>' + '<div id="pbFee">' + feeHTML() + '</div>';
    h += box('收费方式', t);
    return h + '<p class="pb-end">报名及成行判断以订单中的全额退款截止时间为准。</p>';
  }
  function feeHTML() {
    var d = P.d, o = ST.get(P.order), n = left(), v = num(d.price);
    if (d.fee === 'aa') return '<p class="pb-tip"><b>预计 ' + yuan(Math.ceil(o.pay / d.cap)) + '–' + Math.ceil(o.pay / d.min) + ' / 人</b>按实际到场人数平摊</p><p class="pb-sub">' + d.min + ' 人成行每人 ' + yuan(Math.ceil(o.pay / d.min)) + '，' + d.cap + ' 人满员每人 ' + yuan(Math.ceil(o.pay / d.cap)) + '。</p>';
    if (d.fee === 'boss') return '<p class="pb-tip"><b>参与者免费</b>订场费用由你承担</p>';
    var over = v > maxPrice();
    return '<div class="es-f' + (over || has('price') ? ' is-bad' : '') + '" data-f="price"><p class="l">线上报名价</p>' + money('data-in="price"', d.price) + '<p class="' + (over ? 'm' : 'pb-sub') + '" id="pbPriceTip">' + priceTip() + '</p></div>';
  }
  function priceTip() {
    var v = num(P.d.price), n = left(), o = ST.get(P.order);
    if (v > maxPrice()) return '每人最多 ' + yuan(maxPrice()) + '（' + n + ' 位，场地实付 ' + yuan(o.pay) + '）。当前预计收款 ' + yuan(v * n) + '，超出 ' + yuan(v * n - o.pay);
    return v ? '最高收款  ' + yuan(v) + ' × ' + n + ' 位 = ' + yuan(v * n) : '每人最多 ' + yuan(maxPrice()) + '，收款总额不超过订场实付 ' + yuan(o.pay);
  }

  /* ---------- 6. 活动 / 赛事表单 ---------- */
  function photos() {
    var l = P.d.pics;
    return '<div class="rv-media">' + l.map(function (p, i) { return '<span class="rv-pic"><img src="' + p + '" alt="第 ' + (i + 1) + ' 张图片">' + (i ? '' : '<em class="pb-cover">封面</em>') + '<button data-delpic="' + i + '" aria-label="删除">×</button></span>'; }).join('') +
      (l.length < 9 ? '<label class="rv-add"><input type="file" accept="image/*" multiple id="pbPics"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="#323233" stroke-width="1.5" stroke-linecap="round"/></svg>添加图片</label>' : '') + '</div><p class="pb-sub">' + (l.length ? l.length + ' / 9 张 · 第一张是封面' : '最多 9 张，第一张是封面；不加就用默认封面。只在本机预览，不会上传') + '</p>';
  }
  function owned() { return NN.clubData.clubs.filter(function (c) { return K.roleOf(c.id) === 'owner' && !c.dissolved; }); }
  function groupsHTML() {
    var d = P.d, m = has('groups');
    return '<div data-f="groups"' + (m ? ' class="es-f is-bad"' : '') + '>' + d.groups.map(function (g, i) {
      return '<div class="pb-group"><div class="t"><input class="es-in" data-g="' + i + '" data-gk="name" maxlength="8" value="' + esc(g.name) + '" placeholder="分组名称" aria-label="分组名称" autocomplete="off">' + (d.groups.length > 1 ? '<button data-delg="' + i + '" aria-label="删除这个分组">删除</button>' : '') + '</div>' + stepper('g' + i, '人数', g.cap, 2, 60) +
        (d.free ? '' : '<div class="pb-gp"><span>报名费</span>' + money('data-g="' + i + '" data-gk="price"', g.price) + '</div>') + '</div>';
    }).join('') + (m ? '<p class="m">' + m + '</p>' : '') + '</div>' + (d.groups.length < 4 ? '<button class="pb-add tap" data-addg>＋ 新增报名分组</button>' : '');
  }
  function formHTML() {
    var d = P.d, m = P.type === 'match', h = '', bad = P.tried ? problems() : [];
    if (bad.length) h += '<section class="ev-box pb-bad" role="alert"><b>还有信息需要完善</b><p>' + bad[0][1] + (bad.length > 1 ? '，另外还有 ' + (bad.length - 1) + ' 处' : '') + '</p></section>';
    if (m) {
      var mine = owned(), c = mine.filter(function (x) { return x.id === d.club; })[0];
      h += '<div class="pb-lead"><h2>让热爱，成为一场比赛</h2><p>完善赛事信息，邀请同好一起站上起跑线。</p></div>';
      h += box('发布身份', seg('who', [['me', '个人发布'], ['club', '俱乐部发布']]) + (d.who === 'club' ? '<button class="pb-club" data-pb="club"><img src="' + (c ? c.logo : 'assets/img/av-mascot.jpg') + '" alt=""><span><b>' + (c ? esc(c.name) : '选择俱乐部') + '</b><small>' + (c ? '我是主理人 · 切换俱乐部' : '只能选择你担任主理人的俱乐部') + '</small></span>' + ARROW + '</button>' : '') + '<p class="pb-sub">俱乐部发布的赛事，主办方显示为俱乐部名称。</p>');
    }
    h += box(m ? '赛事内容' : '活动内容', photos() + fld('title', m ? '赛事名称' : '活动标题', input('title', m ? '例如：滨江 10KM 夜跑挑战赛' : '给活动起个吸引人的名字', 20), true) + fld('note', (m ? '赛事介绍' : '活动介绍') + ' · 选填', area('note', m ? '介绍比赛亮点、报名费包含什么' : '介绍活动亮点、安排和参与须知')) + row('sport', '运动项目', d.sport, true) + row('vis', '公开状态', d.vis));
    h += box('时间与地点', row('start', m ? '比赛开始' : '活动开始时间', dt(d.start), true, '请选择开始时间') + row('end', m ? '比赛结束' : '活动结束时间', dt(d.end), true, '请选择结束时间') + row('place', m ? '比赛场地' : '活动地点', d.place, true, '选择入驻场馆，或手动填写') + (m ? fld('meet', '集合说明 · 选填', input('meet', '例如：起跑区，按指引领取号码布', 40)) : ''));
    if (m) h += box('参赛与赛制', seg('mode', [['个人参赛', '个人参赛'], ['团队参赛', '团队参赛']]) + fld('item', '比赛项目', input('item', '例如：10KM、混合双打、3V3', 16), true) + row('format', '赛制', d.format, true) + fld('score', '计分规则 · 选填', area('score', '例如：三局两胜，每局 21 分')));
    h += box('报名设置', row('until', '报名截止时间', dt(until()), true, '先选开始时间，默认提前 2 小时') + (d.split && !m ? '' : '<div class="pb-stepbox">' + stepper('cap', m ? (d.mode === '团队参赛' ? '参赛队伍' : '参赛名额') : '活动名额', d.cap, 2, 200) + '</div>') +
      sw('free', m ? '免费报名' : '设为免费活动', '打开后不收报名费') + (d.free || (d.split && !m) ? '' : fld('price', '报名费用', money('data-in="price"', d.price, d.mode === '团队参赛' ? '队' : '人'), true)) +
      (m ? '' : sw('split', '报名分组', '按水平分组，各组单独设置人数和价格') + (d.split ? groupsHTML() : '')) + (m || d.free || d.split ? '' : sw('early', '早鸟票', '前三分之一名额打 8 折')) + sw('wait', '允许候补', '满员后可以排队，空出名额按顺序补位'));
    h += box(m ? '参赛须知' : '退款与保障', (m ? fld('need', '参赛要求 · 选填', area('need', '例如：需要有基础跑步经验，请佩戴号码布')) : '') + row('refund', '退款政策', REFUND.filter(function (x) { return x[0] === d.refund; })[0][1]) + row('safe', m ? '赛事保障' : '添加保障', SAFE.filter(function (x) { return x[0] === d.safe; })[0][1]));
    h += box('联系方式', fld('contact', m ? '主办方联系人' : '联系人', input('contact', '怎么称呼你', 12), true) + row('phone', '联系电话', d.phone + (d.phone === PHONE ? ' · 绑定手机号' : ''), true), '只用于活动咨询与现场沟通');
    return h;
  }

  /* ---------- 7. 表单：显示和操作 ---------- */
  var NAME = { game: '发布组局', act: '发布活动', match: '发布赛事' };
  function render() {
    if (!P) return;
    var top = $('pbScroll').scrollTop;
    $('pbTitle').textContent = NAME[P.type];
    $('pbSave').hidden = false;
    $('pbBody').innerHTML = P.type === 'game' ? gameHTML() : formHTML();
    $('pbFoot').className = 'ev-foot' + (P.type === 'game' ? '' : ' is-two');
    $('pbFoot').innerHTML = P.type === 'game' ? '<button class="btn btn-primary btn-lg tap" data-pf="next">发布组局</button>' : '<button class="btn btn-outline btn-lg tap" data-pf="draft">存草稿</button><button class="btn btn-primary btn-lg tap" data-pf="next">' + (P.type === 'match' ? '预览并发布' : '活动预览') + '</button>';
    paintFoot();
    $('pbScroll').scrollTop = top;
  }
  function paintFoot() { var b = $('pbFoot').querySelector('[data-pf="next"]'); if (P.type === 'game' && b) b.classList.toggle('is-dis', P.d.fee === 'custom' && num(P.d.price) > maxPrice()); }
  function clearBad(el) { var f = el.closest('.es-f'); if (f) { f.classList.remove('is-bad'); var m = f.querySelector('.m'); if (m && m.id !== 'pbPriceTip') m.remove(); } }
  $('pbBody').addEventListener('input', function (e) {
    var t = e.target, k = t.getAttribute('data-in'), g = t.getAttribute('data-g');
    if (t.inputMode === 'decimal') { var v = t.value.replace(/[^\d.]/g, '').replace(/^(\d*\.?\d{0,2}).*$/, '$1'); if (v !== t.value) t.value = v; }
    if (k) P.d[k] = t.value;
    if (g != null) P.d.groups[+g][t.getAttribute('data-gk')] = t.value;
    if (k === 'price' && P.type === 'game') {
      var tip = $('pbPriceTip'), over = num(t.value) > maxPrice();
      tip.textContent = priceTip(); tip.className = over ? 'm' : 'pb-sub';
      t.closest('.es-f').classList.toggle('is-bad', over);
      paintFoot();
    } else clearBad(t);
  });
  $('pbBody').addEventListener('change', function (e) {
    if (e.target.id !== 'pbPics') return;
    Array.prototype.slice.call(e.target.files || [], 0, 9 - P.d.pics.length).forEach(function (f) { P.d.pics.push(URL.createObjectURL(f)); });
    render();
  });
  var pickers = {
    level: function () { opt('水平限制', [['', '不限水平', '谁都可以来']].concat([['新手', '新手友好', '刚开始打，轻松交流'], ['进阶', '进阶', '能稳定来回，有基础'], ['高手', '高手', '有比赛经验']]), 'level'); },
    tags: function () {
      K.optSheet({ title: '选择标签', sub: '最多 3 个', multi: true, max: 3, value: P.d.tags, options: ['双打', '单打', '女生友好', '可以蹭课', '有教练', '打完聚餐', '可以带朋友', '准时开打'].map(function (t) { return { key: t, label: t }; }), onPick: function (v) { P.d.tags = v; render(); } });
    },
    sport: function () { opt('运动项目', Object.keys(SPORTS).map(function (s) { return [s, s, '']; }), 'sport'); },
    vis: function () { opt('公开状态', VIS.map(function (v) { return [v[0], v[0], v[1]]; }), 'vis'); },
    refund: function () { opt('退款政策', REFUND, 'refund'); },
    safe: function () { opt('添加保障', SAFE, 'safe', '保费由发起人承担，报名成功后自动投保'); },
    format: function () { opt('赛制', FORMAT.map(function (v) { return [v[0], v[0], v[1]]; }), 'format'); },
    club: function () {
      var l = owned();
      if (!l.length) { K.dialog({ title: '你还没有自己的俱乐部', text: '只有主理人才能用俱乐部的名义发布赛事。可以先用个人身份发布，或者去创建一个俱乐部。', okText: '去创建', cancelText: '个人发布', onOk: function () { NN.go('clcreate'); }, onCancel: function () { P.d.who = 'me'; render(); } }); return; }
      opt('选择俱乐部', l.map(function (c) { return [c.id, c.name, '我是主理人']; }), 'club');
    },
    start: function () {
      NN.pickTime({ title: '开始时间', value: P.d.start || C.next(6, 1) + ' 14:00', check: function (v) { return C.when(v.slice(0, 10), v.slice(11)) - C.now() < 3 * 36e5 ? '开始时间至少要在 3 小时以后' : ''; },
        onOk: function (v) { P.d.start = v; if (!P.d.end || P.d.end <= v) P.d.end = addMin(v, 120); if (P.d.until && P.d.until >= v) P.d.until = ''; render(); } });
    },
    end: function () {
      if (!P.d.start) { NN.toast('先选开始时间'); return; }
      NN.pickTime({ title: '结束时间', value: P.d.end, check: function (v) { return v <= P.d.start ? '结束时间要晚于开始时间' : v.slice(0, 10) !== P.d.start.slice(0, 10) ? '请选择同一天结束' : ''; }, onOk: function (v) { P.d.end = v; render(); } });
    },
    until: function () {
      if (!P.d.start) { NN.toast('先选开始时间'); return; }
      NN.pickTime({ title: '报名截止时间', value: until(), check: function (v) { return v >= P.d.start ? '报名截止要早于开始时间' : C.when(v.slice(0, 10), v.slice(11)) <= C.now() ? '报名截止要晚于现在' : ''; }, onOk: function (v) { P.d.until = v; render(); } });
    },
    place: function () {
      var list = NN.booking.VENUES.map(function (v) { return [v.name, v.name, v.addr]; });
      if (P.d.place && !list.some(function (x) { return x[0] === P.d.place; })) list.unshift([P.d.place, P.d.place, '手动填写的地点']);
      K.optSheet({ title: P.type === 'match' ? '比赛场地' : '活动地点', value: P.d.place, options: list.map(function (x) { return { key: x[0], label: x[1], desc: x[2] }; }).concat([{ key: '+', label: '＋ 手动填写地点', desc: '公园、滨江步道等没有入驻的地方' }]),
        onPick: function (k) {
          if (k !== '+') { P.d.place = k; render(); return; }
          K.textSheet({ title: '填写地点', sub: '写清楚集合的位置，方便大家找到', placeholder: '例如：西岸滨江 · 龙腾大道起跑区', max: 30, required: '请填写地点', onOk: function (v) { P.d.place = v; render(); } });
        } });
    },
    phone: function () {
      K.optSheet({ title: '联系电话', sub: '报名成功的人才能看到', value: P.d.phone, options: [{ key: PHONE, label: PHONE, desc: '绑定手机号' }, { key: '+', label: '换一个号码', desc: '填写 11 位手机号' }],
        onPick: function (k) {
          if (k !== '+') { P.d.phone = k; render(); return; }
          K.textSheet({ title: '填写联系电话', placeholder: '11 位手机号', max: 11, required: '请填写手机号', onOk: function (v) { if (!/^1[3-9]\d{9}$/.test(v)) { NN.toast('手机号不对，请检查'); return; } P.d.phone = v.slice(0, 3) + ' **** ' + v.slice(-4); render(); } });
        } });
    }
  };
  function opt(title, list, key, sub) { K.optSheet({ title: title, sub: sub, value: P.d[key], options: list.map(function (x) { return { key: x[0], label: x[1], desc: x[2] }; }), onPick: function (v) { P.d[key] = v; render(); } }); }
  $('pbBody').addEventListener('click', function (e) {
    var t = e.target, b, d = P && P.d;
    if (!P) return;
    if ((b = t.closest('[data-pb]'))) { document.activeElement && document.activeElement.blur(); pickers[b.getAttribute('data-pb')](); return; }
    if ((b = t.closest('[data-sw]'))) { var k = b.getAttribute('data-sw'); d[k] = !d[k]; render(); return; }
    if ((b = t.closest('[data-seg]'))) { d[b.getAttribute('data-seg')] = b.getAttribute('data-v'); if (d.who === 'club' && !d.club && owned()[0]) d.club = owned()[0].id; render(); return; }
    if ((b = t.closest('[data-step]'))) {
      var key = b.getAttribute('data-step'), n = +b.getAttribute('data-d');
      if (key.charAt(0) === 'g') d.groups[+key.slice(1)].cap = Math.max(2, Math.min(60, d.groups[+key.slice(1)].cap + n)); else d[key] = Math.max(1, d[key] + n);
      if (P.type === 'game') { d.min = Math.min(d.min, d.cap); d.have = Math.min(d.have, d.cap - 1); }
      render(); return;
    }
    if ((b = t.closest('[data-delg]'))) { d.groups.splice(+b.getAttribute('data-delg'), 1); render(); return; }
    if (t.closest('[data-addg]')) { d.groups.push({ name: '', cap: 8, price: '' }); render(); return; }
    if ((b = t.closest('[data-delpic]'))) { URL.revokeObjectURL(d.pics.splice(+b.getAttribute('data-delpic'), 1)[0]); render(); }
  });
  $('pbFoot').addEventListener('click', function (e) {
    var b = e.target.closest('[data-pf]');
    if (!b) return;
    if (b.getAttribute('data-pf') === 'draft') { if (!save()) { NN.toast('先写个标题再存草稿'); return; } NN.toast('草稿已保存', 'ok'); P.done = true; NN.back(); return; }
    next();
  });
  function next() {
    var bad = problems();
    P.tried = true;
    if (bad.length) {
      render();
      NN.toast(bad[0][1]);
      var el = $('pbBody').querySelector('[data-f="' + bad[0][0] + '"]'), sc = $('pbScroll');
      if (el) sc.scrollTo({ top: Math.max(0, sc.scrollTop + (el.getBoundingClientRect().top - sc.getBoundingClientRect().top) / NN.scale() - 120), behavior: NN.reduced() ? 'auto' : 'smooth' });
      return;
    }
    if (P.type !== 'game') { NN.go('pubview'); return; }
    if (P.d.fee === 'boss') {                                  // 老板买单：再确认一次
      K.dialog({ title: '这一场由你买单？', text: '参与的人不用付钱，场地费 ' + yuan(ST.get(P.order).pay) + ' 由你承担。发布后不能改成收费。', okText: '我来买单', cancelText: '再想想', onOk: publish });
      return;
    }
    publish();
  }
  NN.hooks.pubform = {
    enter: function () { $('pbScroll').scrollTop = 0; render(); },
    resume: function () { if (P && P.done) NN.back(); else render(); },   // 已经发布过：不再停在表单上
    leave: function () { if (P && !P.done) save(); }           // 离开时自动存成草稿
  };

  /* ---------- 8. 草稿 ---------- */
  var DRAFT_TYPE = { game: 'game', act: 'activity', match: 'match' };
  function summary() {
    var d = P.d;
    if (P.type === 'game') return '已订场 · ' + d.cap + ' 人局 · ' + { aa: 'AA 平摊', boss: '老板买单', custom: '自定义收费' }[d.fee];
    return [d.sport || '运动项目待选', d.start ? dt(d.start) : '时间待填写', d.place || '地点待选'].join(' · ');
  }
  function save() {
    var d = P.d, list = M.state.drafts, x = P.draft && list.filter(function (r) { return r.id === P.draft; })[0];
    if (!d.title.trim() && !x) return false;
    if (!x) { x = { id: 'pub-' + Date.now(), type: DRAFT_TYPE[P.type] }; list.unshift(x); P.draft = x.id; }
    x.title = d.title.trim() || '未命名' + { game: '组局', act: '活动', match: '赛事' }[P.type];
    x.body = summary(); x.cover = P.type === 'game' ? ST.get(P.order).img : d.pics[0] || SPORTS[d.sport] || '';
    x.updated = Date.now(); x.clock = '刚刚'; x.form = { type: P.type, order: P.order, data: Object.assign({}, d) };
    M.notify();
    return true;
  }
  /* 从草稿箱打开：示例草稿没有表单内容，按标题补几项 */
  PB.fromDraft = function (id) {
    var x = M.state.drafts.filter(function (r) { return r.id === id; })[0], f = x && x.form, sat = C.next(6, 1);
    if (!x) return;
    if (!f) f = x.type === 'game' ? { type: 'game', order: null, data: { title: x.title } }
      : x.type === 'match' ? { type: 'match', data: { title: x.title, sport: '跑步', note: '沿西岸滨江一起奔跑，按个人净计时排名。报名费含计时、基础补给与完赛纪念。', item: '10KM', format: '个人计时赛', pics: ['assets/img/act-run-cover.jpg'] } }
        : { type: 'act', data: { title: x.title, sport: '羽毛球', start: sat + ' 20:00', end: sat + ' 22:00', place: '妞妞羽毛球馆', note: '欢迎新朋友！分组轮转，轻松挥拍。请提前 15 分钟到场热身，球拍自备。', pics: ['assets/img/venue-niuniu.jpg'] } };
    if (f.type === 'game') {
      var o = f.order && ST.get(f.order);
      if (!o || !PB.canUse(o)) o = usable().filter(function (r) { return r.sport === '羽毛球'; })[0] || usable()[0];
      if (!o) { NN.toast('这份草稿对应的场地已经不能用了，先订一场'); NN.go('book'); return; }
      f = { type: 'game', order: o.id, data: f.data };
    }
    openForm(f.type, { order: f.order, data: f.data, draft: id });
  };
  M.actions['draft-open'] = function (b) {
    var id = b.getAttribute('data-my-id'), d = M.drafts('all').filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    if (d.type === 'note') NN.notes.compose(null, id); else PB.fromDraft(id);
  };

  /* ---------- 9. 发布前确认、发布 ---------- */
  function build() {
    var d = P.d, o, it, groups;
    if (P.type === 'game') {
      o = ST.get(P.order);
      var full = C.add(o.date, -1) + ' ' + o.s, late = C.when(C.add(o.date, -1), o.s) <= C.now();
      it = { type: 'game', title: d.title.trim(), sport: o.sport, date: o.date, s: o.s, e: o.e, place: o.name, addr: o.addr, km: o.km, org: ME, fee: d.fee, price: d.fee === 'aa' ? Math.ceil(o.pay / d.cap) : d.fee === 'boss' ? 0 : num(d.price), most: Math.ceil(o.pay / d.min),
        level: d.level, tags: d.tags.slice(), note: d.note.trim(), min: d.min, have: d.have, cover: o.img, book: o.id, until: late ? addMin(o.date + ' ' + o.s, -30) : full };
      return { it: it, groups: [{ name: '一起上车', n: d.have, cap: d.cap, price: d.fee === 'custom' ? num(d.price) : 0 }] };
    }
    var m = P.type === 'match', price = d.free ? 0 : num(d.price), c = m && d.who === 'club' ? NN.clubData.byId[d.club] : null, v = NN.booking.VENUES.filter(function (x) { return x.name === d.place; })[0];
    if (d.split && !m) groups = d.groups.map(function (g) { return { name: g.name.trim(), n: 0, cap: g.cap, price: d.free ? 0 : num(g.price) }; });
    else if (d.early && price && !m) { var e = Math.max(1, Math.round(d.cap / 3)); groups = [{ name: '早鸟票', n: 0, cap: e, price: Math.round(price * 80) / 100 }, { name: '正常票', n: 0, cap: d.cap - e, price: price }]; }
    else groups = [{ name: m ? d.item.trim() + '公开组' : '全部水平', n: 0, cap: d.cap, price: price }];
    var pics = d.pics.length ? d.pics.slice() : null;
    it = { type: P.type, title: d.title.trim(), sport: d.sport, date: d.start.slice(0, 10), s: d.start.slice(11), e: d.end.slice(11), place: d.place, addr: v ? v.addr : '', km: v ? v.dist : 0, org: c ? c.name : ME, price: Math.max.apply(null, groups.map(function (g) { return g.price; })), level: '', note: d.note.trim(), cover: pics ? pics[0] : SPORTS[d.sport], pics: pics, until: until(), refund: d.refund, invite: d.vis !== VIS[0][0], noWait: !d.wait,
      format: m ? d.format + (d.score.trim() ? '。' + d.score.trim() : '') : '', contact: d.contact, phone: d.phone };
    return { it: it, groups: groups };
  }
  NN.hooks.pubview = {
    enter: function () {
      var b = build();
      b.it.id = 'preview'; b.it.mine = true; b.it.preview = true; b.it.groups = b.groups; b.it.n = 0; b.it.cap = b.groups.reduce(function (s, g) { return s + g.cap; }, 0);
      $('pvScroll').scrollTop = 0;
      $('pvBody').innerHTML = '<img class="pv-cover" src="' + b.it.cover + '" alt="">' + EV.bodyOf(b.it);
      $('pvOk').textContent = '确认发布';
    }
  };
  $('pvOk').addEventListener('click', publish);
  var made = null;
  function publish() {
    var b = build(), it = J.add(b.it, b.groups);
    if (it.book) ST.set(it.book, { pub: it.id });
    if (P.draft) M.deleteDrafts([P.draft]);
    P.done = true;
    made = it.id;
    NN.go('pubok', 'replace');
  }
  /* 场地退了：用它发布的组局也一起取消 */
  ST.onCancel(function (o) { if (o.pub && J.get(o.pub)) { J.remove(o.pub); o.pub = null; NN.toast('这片场地上的组局也一起取消了'); } });

  /* ---------- 10. 发布成功 ---------- */
  function okHTML(it) {
    var w = J.typeLabel(it.type), h = '<div class="ek-top"><i><svg viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M6 14.5l5.5 5.5L22.5 9" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></i><h2>' + w + '发布成功</h2><p>' + (it.invite ? '只有收到邀请的人能看到，快把它发给朋友吧' : w + '已在牛牛开放报名，快邀请伙伴加入') + '</p></div>', i, bar = '';
    if (it.type !== 'game') return h + '<section class="ev-box pk-big"><img src="' + it.cover + '" alt=""><h3>' + esc(it.title) + '</h3><p>' + EV.when(it) + '</p><p>' + esc(it.place) + ' · ' + esc(it.sport) + '</p><i class="ev-pill is-on">' + J.priceText(it) + '</i></section>' + okBtns(it);
    h += '<section class="ev-box"><div class="ev-h"><h3>' + esc(it.title) + '</h3><span class="ev-pill is-on">报名中</span></div><p class="pb-sub">' + esc(it.sport) + '  ·  ' + C.full(it.date) + ' ' + C.week(it.date) + '  ·  ' + it.s + '–' + it.e + '</p><p class="pb-sub is-dark">' + esc(it.place) + '</p></section>';
    for (i = 0; i < it.cap; i++) bar += '<i class="' + (i < it.n ? 'is-in' : i < it.min ? 'is-min' : '') + '"></i>';
    h += '<section class="ev-box pk-bar"><p>已确认 ' + it.n + ' / ' + it.cap + ' 人  ·  最低 ' + it.min + ' 人成行</p><div>' + bar + '</div><p class="r"><b>已确认 ' + it.n + ' 人</b><span>' + it.min + ' 人成行</span><span>' + it.cap + ' 人满员</span></p></section>';
    var o = ST.get(it.book);
    h += '<section class="ev-box">' + (it.fee === 'boss' ? '<h3>老板买单 · 参与者免费</h3><p class="pb-tip"><b>参与者免费</b>订场费用由你承担</p>' : it.fee === 'aa' ? '<h3>AA 平摊 · 预计 ¥' + it.price + '–' + it.most + ' / 人</h3><p class="pb-tip"><b>' + it.min + ' 人成行 ¥' + it.most + ' / 人</b>' + it.cap + ' 人满员 ¥' + it.price + ' / 人</p>' : '<h3>自定义收费 · ' + yuan(it.price) + ' / 人</h3><p class="pb-tip"><b>每位参与者 ' + yuan(it.price) + '</b>按发布时设定金额收费</p>') + '<p class="pb-sub">' + esc(o.court) + '  ·  订场实付 ' + yuan(o.pay) + '</p></section>';
    return h + okBtns(it);
  }
  function okBtns(it) {
    return '<div class="pk-two"><button class="btn btn-primary btn-lg tap" data-pk="wx">通知微信好友</button><button class="btn btn-white btn-lg tap" data-pk="nn">通知牛牛好友</button></div><div class="pk-links"><button data-pk="ev">查看' + J.typeLabel(it.type) + '</button>' + (it.book ? '<button data-order="' + it.book + '">查看订单</button>' : '') + '<button data-pk="list">回到牛牛</button></div>';
  }
  function leaveOk() { if (NN.stackNow().indexOf('pubform') > 0) NN.leave('pubform'); else NN.back(); }        // 成功页往回走：跳过填表和预览
  $('pkBack').addEventListener('click', leaveOk);
  NN.hooks.pubok = { enter: function () { var it = J.get(made); if (it) $('pkBody').innerHTML = okHTML(it); $('pkScroll').scrollTop = 0; }, resume: function () { if (!J.get(made)) leaveOk(); } };
  $('pkBody').addEventListener('click', function (e) {
    var b = e.target.closest('[data-pk]'), it = J.get(made), k = b && b.getAttribute('data-pk');
    if (!b || !it) return;
    if (k === 'ev') EV.open(it.id);
    if (k === 'list') NN.go('niuniu:act', 'tab');
    if (k === 'wx') NN.invite.wechat(EV.shareCard(it));
    if (k === 'nn') NN.invite.friends(EV.shareCard(it));
  });
})();
