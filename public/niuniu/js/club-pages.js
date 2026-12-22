/* =========================================================
   俱乐部模块 · 成员能看到的页面：活动、赛事、成员、相册、群聊、加入流程
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var K = NN.club;
  var S = K.S, D = K.D, esc = K.esc, ic = K.ic, el = K.el, setHTML = K.setHTML, btn = K.btn;
  var ACT = NN.clubActions;
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');

  function avs(n, list) {
    var src = list || [];
    var out = '';
    for (var i = 0; i < n; i++) out += '<img decoding="async" src="' + (src[i] || D.MASCOT) + '" alt="">';
    return '<span class="cl-avs">' + out + '</span>';
  }
  function fade(node) {
    if (!node || reduceMQ.matches || typeof node.animate !== 'function') return;
    node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  }
  function seg(action, items, cur) {
    return '<div class="cl-seg is-shadow" role="tablist">' + items.map(function (it) {
      return '<button role="tab" aria-selected="' + (it[0] === cur) + '" class="' + (it[0] === cur ? 'is-on' : '') + '" data-cl="' + action + '" data-id="' + it[0] + '">' + it[1] + '</button>';
    }).join('') + '</div>';
  }
  /* 照片顶部页面：往上滑出现白色标题栏 */
  function photoHead(page, scrollId, headId, limit) {
    var on = false;
    function set(v) {
      if (v === on) return;
      on = v;
      el(headId).classList.toggle('is-solid', v);
      NN.setStatusBar(page, v ? 'dark' : 'light');
    }
    el(scrollId).addEventListener('scroll', function () { set(this.scrollTop > limit); }, { passive: true });
    return function reset() { on = false; K.resetPhotoHead(page, headId); };
  }
  function resetCarousel(car, track) {
    track.classList.remove('is-snapping');
    track.style.transform = 'translate3d(0,0,0)';
    requestAnimationFrame(function () { car.goTo(0); });
  }

  /* ---------- 1. 活动列表 ---------- */
  var actFilter = 'all';
  function actCount(a) {
    var s = K.actSigned(a), cap = K.actCap(a), st = K.actStatus(a);
    if (a.status === 'draft') return '草稿 · 未发布';
    if (st === 'ended') return s + ' 人参与';
    if (a.invite) return '仅限受邀 · ' + s + ' / ' + cap + ' 人';
    var rem = cap - s, t = s + ' / ' + cap + ' 人';
    if (rem > 0 && rem <= 4) t += ' · 余' + rem + '席';
    else if (a.note) t += ' · ' + a.note;
    return t;
  }
  function priceHTML(p, unit) {
    return p ? '¥' + p + '<small> / ' + (unit || '人') + '</small>' : '免费';
  }
  function actCard(a) {
    var st = K.actStatus(a), s = K.actSigned(a);
    var right = a.invite ? '<span class="invite">受邀加入</span>' : '<span class="price">' + priceHTML(a.price) + '</span>';
    return '<button class="cl-acard" data-cl="open-act" data-id="' + a.id + '">' +
      '<span class="cv"><img decoding="async" src="' + a.cover + '" alt="">' + K.visPill(a.vis) + '</span>' +
      '<span class="tx"><span class="tt"><b>' + esc(a.title) + '</b>' + K.statusPill(st) + '</span>' +
      '<span class="cl-info"><img decoding="async" src="' + ic('cal-13') + '" alt=""><span>' + esc(a.date) + '&nbsp;&nbsp;' + esc(a.time) + '</span></span>' +
      '<span class="cl-info"><img decoding="async" src="' + ic('pin-13') + '" alt=""><span>' + esc(a.place) + '</span></span>' +
      '<span class="bt">' + (s ? avs(Math.min(4, s)) : '') + '<span class="cnt">' + actCount(a) + '</span>' + right + '</span></span></button>';
  }
  function renderActs() {
    var c = K.C(), own = K.isOwner();
    var all = c.acts.filter(function (a) { return own || a.status !== 'draft'; });
    var pub = all.filter(function (a) { return a.status !== 'draft'; });
    var drafts = all.length - pub.length;
    if (!own && actFilter === 'draft') actFilter = 'all';
    var list = all.filter(function (a) {
      if (actFilter === 'all') return a.status !== 'draft';
      if (actFilter === 'ing') return a.status !== 'draft' && a.status !== 'ended';
      if (actFilter === 'ended') return a.status === 'ended';
      return a.status === 'draft';
    });
    var opening = pub.filter(function (a) { return K.actStatus(a) === 'open'; }).length;
    var h = '<div class="cl-col">';
    h += '<div class="cl-list-top"><p>' + (own ? '已发布 ' + pub.length + ' 场 · 草稿 ' + drafts + ' 场' : pub.length + ' 场活动 · 报名中 ' + opening + ' 场') + '</p>' +
      (own ? btn('＋ 发起活动', 'is-xs is-pri', 'new-act') : '') + '</div>';
    var tabs = [['all', '全部'], ['ing', '进行中'], ['ended', '已结束']];
    if (own) tabs.push(['draft', '草稿 ' + drafts]);
    h += seg('act-filter', tabs, actFilter);
    h += '<div class="cl-cards" id="clActsList">' + (list.map(actCard).join('') || '<div class="cl-empty"><p>' + (actFilter === 'draft' ? '没有草稿' : '这里还没有活动') + '</p></div>') + '</div>';
    h += '<p class="cl-foot">' + pub.length + ' 场活动 · ' + esc(c.intro.split('。')[0]) + '。</p></div>';
    setHTML('clActsBody', h);
  }
  K.reg('clacts', function (mode) { if (mode === 'push') actFilter = 'all'; renderActs(); });

  /* ---------- 2. 活动详情 ---------- */
  var actCar = new NN.Carousel(el('clActCar'));
  actCar.onChange = function (i) { el('clActCnt').textContent = (i + 1) + ' / ' + el('clActTrack').children.length; };
  var resetActHead = photoHead('clact', 'clActScroll', 'clActHead', 180);
  var followed = {};

  function groupBtn(a, g, gi) {
    var st = K.actStatus(a), full = g.signed >= g.cap;
    if (K.isOwner()) return btn('查看名单', 'is-xs is-out', 'act-roster', ' data-i="' + gi + '"');
    if (st === 'ended' || a.status === 'draft') return '';
    if ((a.vis === 'pri' && !K.isIn()) || (a.invite && a.joined == null)) return '';
    if (a.joined === gi) return btn('已报名', 'is-xs is-gray', 'act-cancel');
    if (a.waitlist === gi) return btn('候补中', 'is-xs is-gray', 'act-cancel');
    if (a.joined != null || a.waitlist != null) return '';
    return btn(full ? '加入候补' : '加入这组', 'is-xs ' + (full ? 'is-out' : 'is-pri'), 'act-sign', ' data-i="' + gi + '"');
  }
  function renderAct() {
    var c = K.C(), a = K.act(), own = K.isOwner(), st = K.actStatus(a), o = K.ownerOf(c);
    S.act = a.id;
    var tr = el('clActTrack');
    tr.innerHTML = a.photos.map(function (p) { return '<img decoding="async" src="' + p + '" alt="">'; }).join('');
    resetCarousel(actCar, tr);
    el('clActCnt').textContent = '1 / ' + a.photos.length;
    el('clActCnt').hidden = a.photos.length < 2;
    el('clActSt').innerHTML = K.statusPill(st, 'is-26');

    var h = '';
    h += '<div class="cl-dtitle"><h1>' + esc(a.title) + '</h1><div class="cl-dtags">' + a.tags.map(function (t, i) { return '<span' + (i ? '' : ' class="is-on"') + '>' + esc(t) + '</span>'; }).join('') + '</div>' +
      '<p class="cl-info"><img decoding="async" src="' + ic('cal-13') + '" alt=""><span>' + esc(a.date) + '&nbsp;&nbsp;' + esc(a.time) + '</span></p></div>';
    var f = followed[o.id] != null ? followed[o.id] : !!o.followed;
    h += '<div class="cl-who"><img decoding="async" class="cl-av" src="' + o.av + '" alt=""><div class="tx"><b>' + esc(o.name) + '</b><span>发起人 · ' + esc(c.name) + '</span></div>' +
      (own ? '<span class="cl-tag is-blue">我发起的</span>' : btn(f ? '已关注' : '＋关注', 'is-xs ff-btn ' + (f ? 'is-gray' : 'is-out'), 'follow', ' data-id="' + o.id + '" aria-pressed="' + f + '"')) + '</div>';
    // 报名分组
    h += '<div class="cl-box"><div class="bh"><h3>和' + c.unit + '一起出发</h3><span>' + K.actSigned(a) + ' / ' + K.actCap(a) + ' 人</span></div>';
    a.groups.forEach(function (g, gi) {
      var full = g.signed >= g.cap;
      h += '<div class="cl-grp"><div class="gh"><span>' + esc(g.name) + '</span><span>' + g.signed + ' / ' + g.cap + ' 人' + (full ? ' · 满员' : '') + '</span></div>' +
        '<div class="gr">' + avs(4) + '<p>' + esc(g.pace) + '</p>' + groupBtn(a, g, gi) + '</div>' +
        '<div class="cl-bar"><i style="width:' + Math.min(100, Math.round(g.signed / g.cap * 100)) + '%"></i></div></div>';
    });
    h += '<p class="sec">' + esc(own ? (a.noteOwner || '满员后自动开启候补，可在「管理报名」中调整分组与名额。') : (a.noteMember || '满员可候补，空出名额后按顺序补位。')) + '</p></div>';
    // 集合地点
    var hideMeet = a.invite && !own && a.joined == null;
    h += '<div class="cl-box"><div class="bh"><h3>集合地点</h3><span>路线示意</span></div>' +
      '<p class="cl-info"><img decoding="async" src="' + ic('pin-13') + '" alt=""><span>' + esc(hideMeet ? '集合地点仅受邀成员可见' : a.meet) + '</span></p>' +
      (hideMeet ? '' : '<div class="cl-map"><img decoding="async" src="' + ic('route-map') + '" alt="路线示意图"><span>' + esc(a.meet) + '</span></div>') +
      '<p class="sec">' + esc(a.meetNote) + '</p></div>';
    // 通用模块
    h += '<section class="cl-mod"><h3>活动介绍</h3><p class="lead">' + esc(a.lead) + '</p>' +
      '<div class="kv"><span>参与方式</span><p>' + esc(a.how) + '</p></div><div class="kv"><span>适合人群</span><p>' + esc(a.who) + '</p></div></section>';
    h += '<section class="cl-mod"><h3>活动安排</h3><div class="cl-tl">' + a.plan.map(function (p) {
      return '<div class="nd"><time>' + esc(p[0]) + '</time><span class="rail"><i></i><s></s></span><div class="c"><b>' + esc(p[1]) + '</b>' + (p[2] ? '<span>' + esc(p[2]) + '</span>' : '') + '</div></div>';
    }).join('') + '</div></section>';
    h += '<section class="cl-mod"><h3>参与准备与费用</h3><div class="cl-fee"><span class="t">参与费用</span><b>' + (a.price ? '¥' + a.price + ' / 人' : '免费') + '</b><span class="d"><span>费用说明</span><span>' + esc(a.feeNote) + '</span></span></div>' +
      '<div class="cl-prep"><p class="h"><img decoding="async" src="' + ic('bag-16') + '" alt="">自备物品</p><p>' + esc(a.bring) + '</p></div><div class="cl-line is-solid"></div>' +
      '<div class="cl-prep"><p class="h"><img decoding="async" src="' + ic('gift-16') + '" alt="">主办方提供</p><p>' + esc(a.provide) + '</p></div></section>';
    h += '<section class="cl-mod"><h3>报名须知</h3>' + a.rules.map(function (r, i) {
      return (i ? '<div class="cl-line is-solid"></div>' : '') + '<div class="cl-rule' + (i === 1 ? ' is-hl' : '') + '"><span class="no">0' + (i + 1) + '</span><div class="c"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></div></div>';
    }).join('') + '</section>';
    h += '<div class="cl-who is-club"><img decoding="async" class="cl-av" src="' + c.logo + '" alt=""><div class="tx"><b>' + esc(c.name) + '</b><span>报名后，请在活动群联系领跑员' + esc(o.name) + '</span></div>' + btn('查看俱乐部', 'is-xs is-out', 'to-club') + '</div>';
    setHTML('clActBody', h);

    // 底部操作
    var share = '<button class="cl-share" data-cl="share" aria-label="分享"><img decoding="async" src="' + ic('share-16') + '" alt=""></button>';
    var b;
    if (a.status === 'draft') b = own ? btn('继续编辑', 'is-out is-fix', 'act-edit', ' style="width:112px"') + btn('发布活动', 'is-pri', 'act-publish') : btn('活动未发布', 'is-dis');
    else if (st === 'ended') b = own ? btn('查看活动回顾', 'is-out', 'album') : btn('活动已结束', 'is-dis');
    else if (own) b = btn('编辑活动', 'is-out is-fix', 'act-edit', ' style="width:112px"') + btn('管理报名 · ' + K.actSigned(a) + '/' + K.actCap(a), 'is-pri', 'act-manage');
    else if (a.vis === 'pri' && !K.isIn()) b = btn(K.role() === 'pending' ? '入会审核中，通过后可报名' : '加入俱乐部后可报名', K.role() === 'pending' ? 'is-dis' : 'is-pri', 'apply');
    else if (a.invite && a.joined == null) b = btn('仅限受邀成员报名', 'is-dis');
    else if (a.joined != null) b = btn('已报名 · ' + esc(a.groups[a.joined].name), 'is-gray', 'act-cancel');
    else if (a.waitlist != null) b = btn('候补中 · 第 1 位', 'is-gray', 'act-cancel');
    else b = btn(K.actFull(a) ? '加入候补' : '立即报名', 'is-pri', 'act-sign');
    setHTML('clActBar', share + b);
  }
  K.reg('clact', function () { renderAct(); }, { enter: function () { resetActHead(); } });

  /* 报名弹层：选分组 → 确认 → 微信支付（免费的直接成功） */
  var signCfg = null;
  function openSign(kind, gi) {
    var c = K.C();
    if (kind === 'act') {
      var a = K.act();
      var opts = a.groups.map(function (g, i) {
        var full = g.signed >= g.cap;
        return { key: String(i), label: g.name + (full ? '（已满，加入候补）' : '（余 ' + (g.cap - g.signed) + ' 席）'), desc: g.pace };
      });
      var pick = gi != null ? String(gi) : String(Math.max(0, a.groups.findIndex(function (g) { return g.signed < g.cap; })));
      signCfg = { kind: 'act', group: pick };
      el('clSignTitle').textContent = '报名「' + a.title + '」';
      setHTML('clSignAct', '<img decoding="async" src="' + a.cover + '" alt=""><div><b>' + esc(a.title) + '</b><span>' + esc(a.date) + ' ' + esc(a.time) + '</span><span>' + esc(a.place) + '</span></div>');
      setHTML('clSignGroups', opts.length > 1 ? opts.map(function (o) {
        return '<button class="cl-opt' + (o.key === pick ? ' is-on' : '') + '" data-cl="sign-group" data-id="' + o.key + '" role="radio" aria-checked="' + (o.key === pick) + '"><span class="tx"><b>' + esc(o.label) + '</b><span>' + esc(o.desc) + '</span></span><i class="ck"></i></button>';
      }).join('') : '');
      setHTML('clSignSum', '<span>费用</span><b>' + (a.price ? '¥' + a.price + ' / 人' : '免费') + '</b>');
      el('clSignNote').textContent = a.price ? '付款后才算报名成功；候补没排到会全额退回' : '报名后可在活动群联系领跑员';
    } else {
      var e = K.ev();
      var full = e.signed >= e.cap;
      signCfg = { kind: 'ev', wait: full };
      el('clSignTitle').textContent = (full ? '加入候补「' : '报名「') + e.title + '」';
      setHTML('clSignAct', '<img decoding="async" src="' + e.cover + '" alt=""><div><b>' + esc(e.title) + '</b><span>' + esc(e.date) + ' ' + esc(e.time) + '</span><span>' + esc(e.place) + '</span></div>');
      setHTML('clSignGroups', '');
      setHTML('clSignSum', '<span>' + (e.team ? '报名费（按队）' : '报名费') + '</span><b>' + (e.price ? '¥' + e.price + ' / ' + e.unit : '免费') + '</b>');
      el('clSignNote').textContent = full ? '名额已满，付款后进入候补，有人取消时按顺序递补；没排到全额退回' : (e.price ? '付款后才算报名成功' : '报名后请准时到场检录');
    }
    var cost = (kind === 'act' ? K.act() : K.ev()).price;
    el('clSignOk').textContent = cost ? '去支付 ¥' + cost : (kind === 'ev' && signCfg.wait) ? '确认候补' : '确认报名';
    NN.openSheet('clsign');
  }
  function confirmSign() {
    var cfg = signCfg;
    if (!cfg) return;
    NN.closeSheet(true);
    signCfg = null;
    var item = cfg.kind === 'act' ? K.act() : K.ev();
    if (item.price && !cfg.paid) {                            // 要付钱的先付款，付好才占名额（候补也是先付，没排到全额退）
      NN.pay({ amount: item.price, title: K.C().name, onOk: function () { signCfg = cfg; cfg.paid = true; confirmSign(); }, onCancel: function () { NN.toast('还没付款，名额没有占用'); } });
      return;
    }
    if (cfg.kind === 'act') {
      var a = K.act(), gi = +cfg.group, g = a.groups[gi];
      var full = g.signed >= g.cap;
      if (full) { a.waitlist = gi; NN.toast('已加入候补', 'ok'); }
      else { g.signed += 1; a.joined = gi; NN.toast('报名成功', 'ok'); }
      addOrder(a, 'act', g.name, full);
    } else {
      var e = K.ev();
      if (cfg.wait) { e.waitlist = (e.waitlist || []).concat([['我', '刚刚 加入', D.MASCOT, true]]); e.myWait = true; NN.toast('已加入候补', 'ok'); }
      else { e.signed += 1; e.joined = true; NN.toast('报名成功', 'ok'); }
      addOrder(e, 'ev', e.team ? '团队报名' : '个人报名', cfg.wait);
    }
    K.rerender();
  }
  /* 报名成功：记一张「报名」订单，「我的报名」「我的行程」「我的订单」里都能看到；取消时名额还回来 */
  function addOrder(x, type, group, wait) {
    var c = K.C(), t = x.time.split('–');
    x.order = NN.store.add({
      kind: 'join', st: 'use', wait: !!wait, name: x.title, sport: c.sportName, group: group, org: c.name,
      n: type === 'act' ? K.actSigned(x) : x.signed, cap: type === 'act' ? K.actCap(x) : x.cap, place: x.place, date: x.iso, s: t[0], e: t[1],
      km: x.km || c.km, total: x.price || 0, img: x.cover, ref: { club: c.id, type: type, id: x.id }
    }).id;
  }
  NN.store.onCancel(function (o) {
    var r = o.ref, c = r && r.club && D.byId[r.club];
    if (!c) return;
    var x = (r.type === 'ev' ? c.events : c.acts).filter(function (i) { return i.id === r.id; })[0];
    if (!x) return;
    if (r.type === 'ev') {
      if (x.myWait) { x.waitlist = x.waitlist.filter(function (w) { return !w[3]; }); x.myWait = false; }
      else if (x.joined) { x.signed -= 1; x.joined = false; }
    } else if (x.waitlist != null) x.waitlist = null;
    else if (x.joined != null) { x.groups[x.joined].signed -= 1; x.joined = null; }
    x.order = null;
    K.bump();
  });
  function cancelSign(kind) {
    if (kind === 'act') {
      var a = K.act(), waiting = a.waitlist != null;
      K.dialog({
        title: waiting ? '退出候补？' : '取消报名？', text: waiting ? '退出后会把位置让给后面的' + K.C().unit + '。' : '名额会释放给其他' + K.C().unit + '，活动开始前可以重新报名。',
        okText: waiting ? '退出候补' : '取消报名', cancelText: '再想想', danger: true,
        onOk: function () {
          NN.store.cancel(a.order, waiting ? '你已退出候补' : '你已取消报名');
          NN.toast(waiting ? '已退出候补' : '已取消报名');
          K.rerender();
        }
      });
      return;
    }
    var e = K.ev(), w = e.myWait;
    K.dialog({
      title: w ? '退出候补？' : '取消报名？', text: w ? '退出后会把位置让给后面的' + K.C().unit + '。' : '名额会释放给其他' + K.C().unit + '，报名截止前可以重新报名。',
      okText: w ? '退出候补' : '取消报名', cancelText: '再想想', danger: true,
      onOk: function () {
        NN.store.cancel(e.order, w ? '你已退出候补' : '你已取消报名');
        NN.toast(w ? '已退出候补' : '已取消报名');
        K.rerender();
      }
    });
  }

  /* ---------- 3. 赛事列表 ---------- */
  var evFilter = 'all';
  function evCount(e) {
    if (e.status === 'recruit') return esc(e.openAt);
    if (e.status === 'ended') return e.finished + ' 人完赛';
    return e.signed + ' / ' + e.cap + ' ' + e.unit + (e.signed >= e.cap ? ' · 满员' : '');
  }
  function evCard(e) {
    return '<button class="cl-acard is-ev" data-cl="open-ev" data-id="' + e.id + '">' +
      '<span class="cv"><img decoding="async" src="' + e.cover + '" alt="">' + K.visPill(e.vis) + '</span>' +
      '<span class="tx"><span class="tt"><b>' + esc(e.title) + '</b>' + K.statusPill(e.status) + '</span>' +
      '<span class="cl-info"><img decoding="async" src="' + ic('cal-13') + '" alt=""><span>' + esc(e.date) + '&nbsp;&nbsp;' + esc(e.time) + '</span></span>' +
      '<span class="cl-info"><img decoding="async" src="' + ic('pin-13') + '" alt=""><span>' + esc(e.place) + '</span></span>' +
      '<span class="bt">' + (e.status !== 'recruit' && e.signed ? avs(4) : '') + '<span class="cnt">' + evCount(e) + '</span><span class="price is-ev">' + (e.price ? '¥' + e.price + ' / ' + e.unit : '免费') + '</span></span></span></button>';
  }
  function renderEvents() {
    var c = K.C(), own = K.isOwner();
    var list = c.events.filter(function (e) { return evFilter === 'all' || e.status === evFilter; });
    var opening = c.events.filter(function (e) { return e.status === 'open'; }).length;
    var h = '<div class="cl-col">';
    h += '<div class="cl-list-top"><p>' + (own ? '已发布 ' + c.events.length + ' 场 · 报名中 ' + opening + ' 场' : c.events.length + ' 场赛事 · 报名中 ' + opening + ' 场') + '</p>' +
      (own ? btn('＋ 发起赛事', 'is-xs is-pri', 'new-ev') : '') + '</div>';
    h += seg('ev-filter', [['all', '全部'], ['recruit', '待招募'], ['open', '报名中'], ['soon', '待举办'], ['ended', '已结束']], evFilter);
    h += '<div class="cl-cards">' + (list.map(evCard).join('') || '<div class="cl-empty"><p>' + (c.events.length ? '这个阶段没有赛事' : '这个俱乐部还没有发布赛事') + '</p></div>') + '</div>';
    h += '<p class="cl-foot">一起站上起跑线，一起突破自己。</p></div>';
    setHTML('clEvsBody', h);
  }
  K.reg('clevents', function (mode) { if (mode === 'push') evFilter = 'all'; renderEvents(); });

  /* ---------- 4. 赛事详情（介绍 / 报名 / 赛程 / 赛果） ---------- */
  var evCar = new NN.Carousel(el('clEvCar'));
  evCar.onChange = function (i) { el('clEvCnt').textContent = (i + 1) + ' / ' + el('clEvTrack').children.length; };
  var resetEvHead = photoHead('clevent', 'clEvScroll', 'clEvHead', 180);
  var evTabs = NN.initTabs(el('clEvTabs'), function (key) { S.evTab = key; renderEvTab(true); });

  function renderEvTab(anim) {
    var e = K.ev(), own = K.isOwner(), c = K.C(), h = '';
    if (S.evTab === 'intro') {
      h += '<div class="cl-box r12 flat"><h3 class="cl-h16">赛事介绍</h3><p class="txt">' + esc(e.intro) + '</p></div>';
      h += '<div class="cl-box r12 flat"><h3 class="cl-h16">路线与集合</h3><div class="cl-map"><img decoding="async" src="' + ic('route-map') + '" alt="路线示意图"><span>' + esc(e.place.split(' · ')[0]) + ' · 龙腾大道集合点</span></div><p class="sec">' + esc(e.meet) + '</p></div>';
      h += '<div class="cl-box r12 flat"><h3 class="cl-h16">参赛须知</h3><p class="txt">' + esc(e.notice) + '</p></div>';
    } else if (S.evTab === 'sign') {
      if (e.status === 'recruit') {
        h += '<div class="cl-result"><span class="cl-pill">待招募</span><b>报名还没开始</b><p>' + esc(e.openAt) + '，开始后可以在这里看到报名名单</p></div>';
      } else {
        var people = e.people || c.members.filter(function (m) { return m.role !== 'owner'; }).map(function (m) { return [m.name, m.av]; });
        var full = e.signed >= e.cap;
        var showN = Math.min(9, e.signed, people.length);
        h += '<div class="cl-box r12 flat"><div class="bh"><h3>' + (e.team ? '已报名队伍' : '已报名成员') + '</h3><span><b class="cl-dark">' + e.signed + '</b> / ' + e.cap + ' ' + e.unit + (full ? ' · 已满员' : '') + '</span></div>' +
          '<div class="cl-prog"><i style="width:' + Math.min(100, Math.round(e.signed / e.cap * 100)) + '%"></i></div>' +
          '<div class="cl-grid5">' + people.slice(0, showN).map(function (p) { return '<span><img decoding="async" src="' + p[1] + '" alt="">' + esc(e.team ? p[0] + '队' : p[0]) + '</span>'; }).join('') +
          (e.signed > showN ? '<button class="more" data-cl="ev-all"><i>+' + (e.signed - showN) + '</i>查看全部</button>' : '') + '</div></div>';
        var wl = e.waitlist || [];
        if (full && e.status === 'open') {
          h += '<div class="cl-box r12 flat"><div class="bh"><h3 class="cl-row8">候补名单<span class="cl-tag is-gray">候补中</span></h3><span>' + wl.length + ' 人候补</span></div>' +
            '<p class="sec">' + (own ? '名额已满，新报名自动进入候补。有成员取消后按顺序递补，递补成功将通知成员并提醒你。' : '名额已满，报名后进入候补。有人取消时按顺序自动递补，递补成功会通过服务通知提醒你。') + '</p>' +
            '<div class="cl-wait">' + wl.map(function (w, i) {
              return (i ? '<div class="cl-line is-gray"></div>' : '') + '<div class="row' + (w[3] ? ' is-me' : '') + '"><i>' + (i + 1) + '</i><img decoding="async" src="' + w[2] + '" alt=""><b>' + esc(w[0]) + '</b><span>' + esc(w[1]) + '</span></div>';
            }).join('') + '</div></div>';
        }
      }
    } else if (S.evTab === 'sched') {
      h += '<div class="cl-box r12 flat"><div class="bh"><h3>赛事赛程</h3>' + (own ? '<button class="cl-link" data-cl="ev-edit-sched">编辑赛程 ›</button>' : '') + '</div><div class="cl-sch">' +
        e.sched.map(function (r) {
          return '<div class="row"><span class="dt">' + esc(r[0]) + '<b>' + esc(r[1]) + '</b></span><span class="c"><b>' + esc(r[2]) + '</b>' + (r[3] ? '<span>' + esc(r[3]) + '</span>' : '') + '</span></div>';
        }).join('') + '</div></div>';
    } else {
      if (e.status === 'ended') {
        h += '<div class="cl-result"><b>成绩已公布</b><p>' + e.finished + ' 人完赛，成员可以查看自己的净计时与排名</p>' + btn('查看完整成绩', 'is-s is-out', 'ev-results') + '</div>';
      } else {
        h += '<div class="cl-result"><b>赛果尚未公布</b><p>' + (own ? '赛事结束后可录入成绩，公布后成员可查看净计时与排名' : '成绩公布后可在此查看净计时与排名') + '</p>' +
          (own ? btn('录入赛果', 'is-s is-dis') : '') + '</div>';
      }
    }
    var box = setHTML('clEvTab', h);
    if (anim) fade(box);
  }
  function renderEvent() {
    var e = K.ev(), own = K.isOwner();
    S.ev = e.id;
    var photos = [e.cover].concat([D.A + 'photo-track.jpg', D.A + 'photo-shoe.jpg'].filter(function (p) { return p !== e.cover; })).slice(0, 3);
    var tr = el('clEvTrack');
    tr.innerHTML = photos.map(function (p) { return '<img decoding="async" src="' + p + '" alt="">'; }).join('');
    resetCarousel(evCar, tr);
    el('clEvCnt').textContent = '1 / ' + photos.length;
    var h = '<div class="cl-dtitle"><h1>' + esc(e.title) + '</h1><div class="cl-dtags">' + e.tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
      '<p class="cl-info"><img decoding="async" src="' + ic('cal-13') + '" alt=""><span>' + esc(e.date) + '&nbsp;&nbsp;' + esc(e.time) + '</span></p>' +
      '<p class="cl-info"><img decoding="async" src="' + ic('pin-13') + '" alt=""><span>' + esc(e.place) + '</span></p></div>';
    h += '<div class="cl-box"><div class="cl-stage">' + e.steps.map(function (s, i) {
      var cls = i < e.stage ? 'is-done' : i === e.stage ? 'is-cur' : '';
      return '<div class="st ' + cls + '"><span class="rail"><i></i></span><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span>' + (s[2] ? '<span>' + esc(s[2]) + '</span>' : '') + '</div>';
    }).join('') + '</div><div class="cl-count"><img decoding="async" src="' + ic('clock-15') + '" alt=""><p>' + esc(e.countdown[0]) + '</p><b>' + esc(e.countdown[1]) + '</b></div></div>';
    setHTML('clEvTop', h);
    requestAnimationFrame(function () { evTabs.select(S.evTab); });
    renderEvTab(false);
    var share = '<button class="cl-share" data-cl="share" aria-label="分享"><img decoding="async" src="' + ic('share-16') + '" alt=""></button>';
    var price = e.price ? '¥' + e.price + '/' + e.unit : '免费';
    var b;
    if (own) b = btn('管理赛事', 'is-l is-pri', 'ev-manage');
    else if (e.status === 'ended') b = btn('赛事已结束', 'is-l is-dis');
    else if (e.status === 'recruit') b = btn(esc(e.openAt), 'is-l is-dis');
    else if (e.status === 'soon') b = btn(e.joined ? '已报名 · 等待开赛' : '报名已截止', 'is-l ' + (e.joined ? 'is-gray' : 'is-dis'), e.joined ? 'ev-cancel' : '');
    else if (e.vis === 'pri' && !K.isIn()) b = btn('加入俱乐部后可报名', 'is-l is-pri', 'apply');
    else if (e.joined) b = btn('已报名 · 取消报名', 'is-l is-gray', 'ev-cancel');
    else if (e.myWait) b = btn('候补中 · 退出候补', 'is-l is-gray', 'ev-cancel');
    else b = btn((e.signed >= e.cap ? '加入候补' : '立即报名') + '&nbsp;&nbsp;·&nbsp;&nbsp;' + price, 'is-l is-pri', 'ev-sign');
    setHTML('clEvBar', share + b);
  }
  K.reg('clevent', function () { renderEvent(); }, { enter: function () { resetEvHead(); S.evTab = 'intro'; } });

  /* ---------- 5. 成员列表（成员视角） ---------- */
  var memQuery = '';
  function renderMembers(keepInput) {
    var c = K.C();
    var list = c.members.filter(function (m) { return !memQuery || m.name.toLowerCase().indexOf(memQuery.toLowerCase()) >= 0; });
    var rows = list.map(function (m) {
      var mine = K.isOwner() && m.role === 'owner';
      var f = followed[m.id] != null ? followed[m.id] : !!m.followed;
      return '<div class="cl-mitem"><img decoding="async" class="cl-av" src="' + m.av + '" alt=""><div class="tx"><b>' + esc(m.name) + '</b><span>' + esc(m.info) + '</span><span>' + esc(m.bio) + '</span></div>' +
        (mine ? '<span class="cl-tag is-blue">我</span>' : '<button class="cl-follow ff-btn' + (f ? ' is-on' : '') + '" data-cl="follow" data-id="' + m.id + '" aria-pressed="' + f + '">' + (f ? '已关注' : '＋关注') + '</button>') + '</div>';
    }).join('');
    var listHTML = rows ? '<div class="cl-card is-soft cl-mlist">' + rows + '</div>' : '<div class="cl-empty"><p>没有找到「' + esc(memQuery) + '」</p></div>';
    if (keepInput && el('clMemList')) { setHTML('clMemList', listHTML); return; }
    setHTML('clMemBody', '<div class="cl-col">' +
      '<label class="cl-search"><img decoding="async" src="' + ic('search-16') + '" alt=""><input id="clMemSearch" type="search" placeholder="搜索成员昵称" aria-label="搜索成员昵称" autocomplete="off" value="' + esc(memQuery) + '"></label>' +
      '<div class="cl-mstat"><b>全部成员 · ' + K.memberCount(c) + '</b><span class="cl-sec">主理人 1 · 管理员 ' + K.adminCount(c) + '</span></div>' +
      '<div id="clMemList">' + listHTML + '</div>' +
      (memQuery ? '' : '<p class="cl-foot">只显示最近活跃的 ' + c.members.length + ' 位' + c.unit + '，搜索昵称查看更多</p>') + '</div>');
  }
  el('page-clmembers').addEventListener('input', function (e) {
    if (e.target.id !== 'clMemSearch') return;
    memQuery = e.target.value.trim();
    renderMembers(true);
  });
  K.reg('clmembers', function (mode) { if (mode === 'push') memQuery = ''; renderMembers(); });

  /* ---------- 6. 相册 / 相册详情 ---------- */
  function photos() {
    var c = K.C(), out = [];
    c.album.forEach(function (g, gi) { g.photos.forEach(function (p, pi) { out.push({ g: gi, i: pi, p: p }); }); });
    return out;
  }
  function renderAlbum() {
    var c = K.C(), all = photos();
    var h = '<div class="cl-col"><div class="cl-al-head"><div class="r"><h1>一起跑过的瞬间</h1>' +
      (K.isIn() ? '<button class="cl-btn is-xs is-pri" data-cl="upload"><img decoding="async" src="' + ic('upload-12') + '" alt="">上传照片</button>' : '') + '</div>' +
      '<p class="cl-sec">' + esc(c.name) + ' · ' + all.length + ' 张照片 · ' + c.album.length + ' 场活动</p></div>';
    c.album.forEach(function (g, gi) {
      h += '<section class="cl-al-grp"><div class="gh"><span class="t">' + esc(g.title) + '</span><button class="cl-link" data-cl="photo" data-g="' + gi + '" data-i="0">' + g.photos.length + ' 张 ›</button></div><div class="cl-al-grid">' +
        g.photos.map(function (p, pi) { return '<button data-cl="photo" data-g="' + gi + '" data-i="' + pi + '" aria-label="' + esc(p.title) + '"><img decoding="async" src="' + p.src + '" alt=""></button>'; }).join('') + '</div></section>';
    });
    h += '<p class="cl-foot">把一起出发的快乐，留在这里。</p></div>';
    setHTML('clAlbumBody', h);
  }
  K.reg('clalbum', renderAlbum);

  var photoCar = new NN.Carousel(el('clPhotoCar'));
  var photoList = [];
  function photoInfo(k) {
    var c = K.C(), it = photoList[k];
    if (!it) return;
    var p = it.p, by = K.member(c, p.by) || K.ownerOf(c);
    var mine = K.isOwner() && by.role === 'owner';
    var roleTxt = mine ? '我' : by.role === 'owner' ? '主理人' : by.role === 'admin' ? '管理员' : '成员';
    var isCover = c.cover === p.src;
    el('clPhotoNo').textContent = (k + 1) + ' / ' + photoList.length;
    setHTML('clPhotoInfo', '<div class="cl-ptitle"><b>' + esc(p.title) + '</b><span class="cl-sec">' + esc(p.date) + '</span></div>' +
      '<div class="cl-pub"><img decoding="async" class="cl-av" src="' + by.av + '" alt=""><div class="tx"><b>' + esc(by.name) + '</b><span>' + roleTxt + ' · 发布于' + esc(c.name) + '</span></div>' +
      (K.isOwner() ? btn(isCover ? '当前封面' : '设为封面', 'is-s is-out' + (isCover ? ' is-done' : ''), isCover ? '' : 'set-cover') : '') + '</div>' +
      '<p class="cl-sec">' + esc(p.caption) + '</p>');
    S.photo = [it.g, it.i];
  }
  photoCar.onChange = photoInfo;
  function renderPhoto(mode) {
    photoList = photos();
    var start = 0;
    photoList.forEach(function (it, k) { if (it.g === S.photo[0] && it.i === S.photo[1]) start = k; });
    var tr = el('clPhotoTrack');
    if (mode !== 'refresh' || tr.children.length !== photoList.length) {
      tr.innerHTML = photoList.map(function (it) { return '<img decoding="async" src="' + it.p.src + '" alt="' + esc(it.p.title) + '">'; }).join('');
      tr.classList.remove('is-snapping');
      tr.style.transform = 'translate3d(' + (-start * 355) + 'px,0,0)';
      requestAnimationFrame(function () { photoCar.goTo(start); });
    }
    photoInfo(start);
  }
  K.reg('clphoto', renderPhoto);

  /* ---------- 7. 群聊 ---------- */
  var chatPage = el('page-clchat');
  function msgHTML(m, isNew) {
    var cls = isNew ? ' is-new' : '';
    if (m.t === 'time') return '<p class="cl-time">' + esc(m.text) + '</p>';
    if (m.t === 'sys') return '<p class="cl-time">' + esc(m.text) + '</p>';
    if (m.t === 'me') return '<div class="cl-msg is-me' + cls + '"><p class="mine">' + esc(m.text) + '</p><img decoding="async" class="cl-av" src="' + D.MASCOT + '" alt=""></div>';
    if (m.t === 'card') {
      var a = K.act(m.act);
      return '<div class="cl-msg is-me' + cls + '"><div class="cl-actmsg"><div class="r"><img decoding="async" src="' + a.cover + '" alt=""><div><b>' + esc(a.title) + '</b><span>' + esc(a.date) + ' ' + esc(a.time.split('–')[0]) + ' · ' + K.actSigned(a) + '/' + K.actCap(a) + '</span></div></div>' +
        btn('去报名', 'is-xs is-pri is-full', 'open-act', ' data-id="' + a.id + '"') + '</div><img decoding="async" class="cl-av" src="' + D.MASCOT + '" alt=""></div>';
    }
    return '<div class="cl-msg' + cls + '"><img decoding="async" class="cl-av" src="' + m.av + '" alt=""><div class="c"><span>' + esc(m.who) + '</span><p class="bub">' + esc(m.text) + '</p></div></div>';
  }
  function renderChat() {
    var c = K.C(), o = K.ownerOf(c), own = K.isOwner();
    chatPage.classList.toggle('is-owner', own);
    el('clChatTitle').textContent = '俱乐部群聊（' + K.memberCount(c) + '）';
    var msgs = c.chat.msgs.filter(function (m) { return m.t !== 'card' || own; });
    setHTML('clChatBody',
      '<div class="cl-card cl-chead"><div class="tx"><b>' + esc(c.name) + '群</b><span class="cl-sec">' + K.memberCount(c) + ' 名成员 · 主理人 ' + esc(o.name) + '</span></div>' + btn('查看俱乐部', 'is-s is-out', 'to-club') + '</div>' +
      (c.chat.notice ? '<button class="cl-notice" data-cl="notice"><i><img decoding="async" src="' + ic('notice-16') + '" alt=""></i><p>群公告：' + esc(c.chat.notice) + '</p><img decoding="async" src="' + ic('chev-r-16') + '" alt=""></button>' : '') +
      msgs.map(function (m) { return msgHTML(m); }).join(''));
    setHTML('clChatQuick', own ? ['@全体成员', '发起活动', '发布公告'].map(function (t, i) {
      return '<button class="cl-btn is-xs is-out" data-cl="' + ['chat-at', 'new-act', 'chat-notice'][i] + '">' + t + '</button>';
    }).join('') : '');
    var sc = el('clChatScroll');
    requestAnimationFrame(function () { sc.scrollTop = sc.scrollHeight; });
  }
  function sendChat() {
    var inp = el('clChatIn'), v = inp.value.trim();
    if (!v) { inp.focus(); return; }
    var c = K.C();
    var m = { t: 'me', text: v };
    c.chat.msgs.push(m);
    K.bump();
    inp.value = '';
    var body = el('clChatBody');
    body.insertAdjacentHTML('beforeend', msgHTML(m, true));
    var sc = el('clChatScroll');
    sc.scrollTo({ top: sc.scrollHeight, behavior: reduceMQ.matches ? 'auto' : 'smooth' });
  }
  el('clChatIn').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendChat(); }
  });
  K.reg('clchat', renderChat);

  /* ---------- 8. 已被移出 / 访客·公开 / 已加入·成员 / 申请已提交 ---------- */
  K.reg('clremoved', function () { el('clRemovedTitle').textContent = K.C().name + '群'; });

  function sumCard(c) {
    return '<div class="cl-sum"><img decoding="async" src="' + c.card + '" alt=""><div class="tx"><b>' + esc(c.name) + '</b><span>' + esc(c.schedule) + '</span><span>' + esc(c.area) + ' · ' + esc(c.sportName) + '</span><em>' + K.memberCount(c) + ' 位成员</em></div></div>';
  }
  function kv(rows) {
    return rows.map(function (r) { return '<div class="r"><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('');
  }
  K.reg('clpublic', function () {
    var c = K.C();
    var pubs = c.acts.filter(function (a) { return a.vis === 'pub' && a.status !== 'draft' && a.status !== 'ended'; }).slice(0, 2);
    setHTML('clPubBody', '<div class="cl-col g12">' + sumCard(c) +
      '<div class="cl-card cl-kv"><h3>俱乐部简介</h3>' + kv([['成立时间', c.founded], ['活动频率', c.freq], ['加入方式', c.settings.needReview ? '主理人审核' : '直接加入'], ['入会费用', c.fee ? (c.feeText || '¥' + c.fee) : '免费']]) + '</div>' +
      '<div class="cl-card cl-kv"><h3>近期公开活动</h3>' + pubs.map(function (a) {
        return '<button class="r" data-cl="open-act" data-id="' + a.id + '"><span>' + esc(a.title) + '</span><b>' + esc(a.date.split(' ')[0]) + ' ' + esc(a.time.split('–')[0]) + '</b></button>';
      }).join('') + '</div>' +
      '<div class="cl-card cl-kv is-brand"><h3>加入后可查看</h3><p>成员列表、俱乐部相册和群聊仅成员可见。</p></div></div>');
    var pending = K.role() === 'pending';
    setHTML('clPubDock', btn(pending ? '申请审核中' : '申请加入俱乐部', 'is-l ' + (pending ? 'is-gray' : 'is-pri') + ' is-full', pending ? 'go' : 'apply', pending ? ' data-to="clapplied"' : '') +
      btn('返回俱乐部列表', 'is-l is-out is-full', 'square'));
  });
  K.reg('clmine', function () {
    var c = K.C();
    setHTML('clMineBody', '<div class="cl-col g12"><div class="cl-state"><i><img decoding="async" src="' + ic('success-26') + '" alt=""></i><h1>已加入 · 成员</h1><p>' + esc(c.joinedTip || c.desc) + '</p></div>' + sumCard(c) +
      '<div class="cl-card cl-kv"><h3>我的俱乐部</h3>' + kv([['身份', '成员'], ['加入时间', c.joinedAt || NN.clock.full(NN.clock.at(-101))], ['已参加活动', c.joinedAt ? '0 次' : '8 次']]) + '</div>' +
      '<button class="cl-quit" data-cl="quit">退出俱乐部</button></div>');
    setHTML('clMineDock', btn('进入俱乐部群聊', 'is-l is-pri is-full', 'chat') + btn('查看公开活动', 'is-l is-out is-full', 'acts'));
  });
  K.reg('clapplied', function () {
    var c = K.C(), ap = c.myApply || { reason: '想和大家一起运动', at: '刚刚' };
    setHTML('clAppliedBody', '<div class="cl-col g12"><div class="cl-state"><i><img decoding="async" src="' + ic('waiting-26') + '" alt=""></i><h1>申请已提交</h1><p>主理人审核通过后会通知你，通常 1 天内完成</p></div>' + sumCard(c) +
      '<div class="cl-card cl-kv"><h3>申请信息</h3>' + kv([['当前状态', '待主理人审核'], ['申请时间', NN.clock.full(NN.clock.today)], ['申请理由', ap.reason]]) + '</div></div>');
    setHTML('clAppliedDock', btn('返回首页', 'is-l is-pri is-full', 'square') + btn('撤回申请', 'is-l is-out is-full', 'withdraw'));
  });

  /* ---------- 9. 操作 ---------- */
  var more = {
    'act-filter': function (t) { actFilter = t.getAttribute('data-id'); renderActs(); fade(el('clActsList')); },
    'ev-filter': function (t) { evFilter = t.getAttribute('data-id'); renderEvents(); },
    'open-ev': function (t) { S.ev = t.getAttribute('data-id'); NN.go('clevent'); },
    'new-act': function () { NN.toast('发起活动' + '演示版暂未开放'); },
    'new-ev': function () { NN.toast('发起赛事' + '演示版暂未开放'); },
    share: function () { NN.toast('已复制链接，可以发给运动伙伴', 'ok'); },
    'to-club': function () { K.backTo('club'); },
    follow: function (t) {
      var id = t.getAttribute('data-id'), c = K.C(), m = K.member(c, id) || (K.ownerOf(c) && K.ownerOf(c).id === id ? K.ownerOf(c) : null);
      var on = !(followed[id] != null ? followed[id] : !!(m && m.followed));
      if (!on && !t._ffOk) {                         // 取消关注：先确认，确认后再走取消动效
        NN.confirmUnfollow({ name: m ? m.name : '', av: m && m.av }, function () { t._ffOk = true; more.follow(t); t._ffOk = false; });
        return;
      }
      followed[id] = on;
      // 原地换状态（不整页重画），按钮才能做关注 / 取消关注的过渡；同一个人在本页的其他关注按钮一起变
      Array.prototype.forEach.call(document.querySelectorAll('[data-cl="follow"][data-id="' + id + '"]'), function (b) {
        NN.followFx(b, function () {
          b.textContent = on ? '已关注' : '＋关注';
          b.setAttribute('aria-pressed', String(on));
          if (b.classList.contains('cl-follow')) b.classList.toggle('is-on', on);
          else { b.classList.toggle('is-gray', on); b.classList.toggle('is-out', !on); }
        }, on);
      });
      NN.toast(on ? '已关注' : '已取消关注');
    },
    'act-sign': function (t) { var gi = t.getAttribute('data-i'); openSign('act', gi == null ? null : +gi); },
    'act-cancel': function () { cancelSign('act'); },
    'act-roster': function (t) {
      var a = K.act(), g = a.groups[+t.getAttribute('data-i')];
      var names = K.C().members.filter(function (m) { return m.role !== 'owner'; }).map(function (m) { return m.name; });
      K.textSheet({ title: g.name + ' · ' + g.signed + ' / ' + g.cap + ' 人', readOnly: true, value: names.slice(0, Math.min(names.length, g.signed)).join('、') + (g.signed > names.length ? ' 等 ' + g.signed + ' 人' : '') });
    },
    'act-edit': function () { NN.toast('编辑活动' + '演示版暂未开放'); },
    'act-manage': function () {
      var a = K.act(), names = K.C().members.filter(function (m) { return m.role !== 'owner'; }).map(function (m) { return m.name; });
      K.textSheet({
        title: '管理报名 · ' + K.actSigned(a) + ' / ' + K.actCap(a), readOnly: true, okText: '知道了',
        value: a.groups.map(function (g, i) { return g.name + ' ' + g.signed + ' / ' + g.cap + ' 人：' + names.slice(i * 3, i * 3 + 3).join('、') + ' 等'; }).join('\n')
      });
    },
    'act-publish': function () {
      var a = K.act();
      K.dialog({ title: '发布这场活动？', text: '发布后成员就能看到并报名。', okText: '发布', onOk: function () { a.status = 'open'; NN.toast('活动已发布', 'ok'); K.rerender(); } });
    },
    'sign-group': function (t) {
      if (!signCfg) return;
      signCfg.group = t.getAttribute('data-id');
      Array.prototype.forEach.call(el('clSignGroups').children, function (b) {
        var on = b === t; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on));
      });
    },
    'sign-ok': confirmSign,
    'ev-sign': function () { openSign('ev'); },
    'ev-cancel': function () { cancelSign('ev'); },
    'ev-manage': function () { NN.toast('管理赛事' + '演示版暂未开放'); },
    'ev-all': function () {
      var e = K.ev();
      K.textSheet({ title: (e.team ? '已报名队伍' : '已报名成员') + ' · ' + e.signed, readOnly: true, value: (e.people || []).map(function (p) { return p[0]; }).join('、') + ' 等 ' + e.signed + ' ' + e.unit });
    },
    'ev-edit-sched': function () { NN.toast('编辑赛程' + '演示版暂未开放'); },
    'ev-results': function () { NN.toast('完整成绩' + '演示版暂未开放'); },
    photo: function (t) { S.photo = [+t.getAttribute('data-g'), +t.getAttribute('data-i')]; NN.go('clphoto'); },
    upload: function () { NN.toast('上传照片' + '演示版暂未开放'); },
    'set-cover': function () {
      var it = photoList[photoCar.index()];
      if (!it) return;
      K.C().cover = it.p.src;
      NN.toast('已设为俱乐部封面', 'ok');
      photoInfo(photoCar.index());
    },
    notice: function () { K.textSheet({ title: '群公告', readOnly: true, value: K.C().chat.notice }); },
    'chat-send': sendChat,
    'chat-at': function () { var inp = el('clChatIn'); if (inp.value.indexOf('@全体成员') < 0) inp.value = '@全体成员 ' + inp.value; inp.focus(); },
    'chat-plus': function () { NN.toast('发送图片' + '演示版暂未开放'); },
    'chat-notice': function () {
      var c = K.C();
      K.textSheet({
        title: '发布群公告', sub: '发布后会置顶显示在群聊顶部', value: c.chat.notice, max: 60, okText: '发布', required: '公告内容不能为空',
        onOk: function (v) { c.chat.notice = v; c.chat.msgs.push({ t: 'sys', text: '你发布了新的群公告' }); NN.toast('公告已发布', 'ok'); renderChat(); }
      });
    },
    withdraw: function () {
      var c = K.C();
      K.dialog({
        title: '撤回入会申请？', text: '撤回后可以重新申请加入「' + c.name + '」。', okText: '撤回申请', danger: true,
        onOk: function () { D.role[c.id] = 'visitor'; c.myApply = null; NN.toast('已撤回申请'); K.backTo('club', 'replace'); }
      });
    },
    quit: function () {
      var c = K.C();
      K.dialog({
        title: '退出「' + c.name + '」？', text: '退出后将离开俱乐部群聊，不能再报名成员专享活动。', okText: '退出俱乐部', danger: true,
        onOk: function () { D.role[c.id] = 'visitor'; c.extraMembers = Math.max(0, c.extraMembers - 1); NN.toast('已退出俱乐部'); K.backTo('club', 'replace'); }
      });
    }
  };
  for (var k in more) ACT[k] = more[k];
})();
