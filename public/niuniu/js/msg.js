/* =========================================================
   消息模块
   - 消息列表：私信 / 互动 / 服务三类；会话左滑露出「置顶 / 静音 / 不显示 / 删除」，
     长按会话打开「会话操作」；搜索能找回已隐藏的会话；删空了显示空态
   - 会话页（群聊、私信共用一个页面）：发消息、长按气泡（复制 / 删除 / 引用）、语音输入切换、
     点别人头像弹出「分享至」
   - 牛牛客服：顶部关联订单，可以「更换订单」（底部弹层选择），快捷问题自动回复
   - 关注 / 粉丝：回关、更改备注、取消关注
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var $ = function (id) { return document.getElementById(id); };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var EASE_IO = 'cubic-bezier(0.77, 0, 0.175, 1)';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function img(name) { return name.indexOf('/') >= 0 ? name : 'assets/img/' + name + '.jpg'; }

  /* ---------- 1. 数据：人和会话 ---------- */
  var USERS = {
    zhou: { name: '运动搭子小周', av: 'av-girl', desc: '羽毛球 · 飞盘｜一起坚持运动', iFollow: false, fan: true },
    akai: { name: '阿凯爱运动', av: 'av-boy', desc: '每周约球，记录运动日常', iFollow: false, fan: true },
    qiao: { name: '小乔的户外日记', av: 'ny-anan-av', desc: '徒步 · 桨板｜周末去看风景', iFollow: false, fan: true },
    lin: { name: '小林的运动日常', av: 'av-man', desc: '羽毛球新手，一起进步', iFollow: true, fan: true },
    jie: { name: '羽球少年阿杰', av: 'ny-akai-av', desc: '双打找搭子，周末常在线', iFollow: true, fan: true },
    yu: { name: '网球小雨', av: 'ny-xiaoyu-av', desc: '认真练球，也认真享受好天气', iFollow: false, fan: true },
    fly: { name: '周末飞盘社', av: 'av-people', desc: '每周六世纪公园飞盘局', iFollow: true, fan: false },
    club: { name: '妞妞羽毛球馆', av: 'av-court', desc: '浦东 · 羽毛球馆官方号', iFollow: true, fan: false }
  };
  var FOLLOW_ORDER = ['lin', 'jie', 'fly', 'club'];
  var FANS_ORDER = ['zhou', 'akai', 'qiao', 'lin', 'jie', 'yu'];
  function uname(id) { return USERS[id].remark || USERS[id].name; }
  // 群里的人：名字 → 头像 / 对应的用户
  var MEMBERS = { '阿凯': ['av-boy', 'akai'], '小周': ['av-girl', 'zhou'], '阿杰': ['ny-akai-av', 'jie'], '小乔': ['ny-anan-av', 'qiao'], '小林': ['av-man', 'lin'] };

  /* 群里的活动日期：都落在接下来的周末；消息时间如果今天还没到，就算昨天的 */
  var C = NN.clock, SAT = C.next(6, 1), SUN = C.next(0, 1), SAT2 = C.add(SAT, 7), D3 = C.at(-3), D9 = C.at(-9);
  var CHATS = [
    { id: 'kefu', name: '牛牛客服 · 官方', logo: true, kind: 'kefu', time: C.list('09:42'), badge: 2, pin: true, last: '您的退款申请已有处理结果' },
    {
      id: 'act', name: '周末羽毛球 · 活动群', av: 'av-court', kind: 'group', time: '刚刚', badge: 2, title: '周末羽毛球 · 活动群 (12)',
      notice: C.day(SAT) + ' 09:45 入口集合，迟到请在群里说',
      key: 'badminton', card: ['av-court', '周末羽毛球 · 快乐挥拍', C.day(SAT) + ' 10:00–12:00 · 唐镇体育公园', '已报名', '已报名 12/16 人'],
      msgs: [{ t: '刚刚' }, { s: '你已报名「周末羽毛球 · 快乐挥拍」，已自动加入本群' }, { who: '阿凯', role: '群主', text: '欢迎新朋友！' + C.day(SAT) + ' 09:45 在唐镇体育公园入口集合，球拍自带～' }]
    },
    {
      id: 'zuju', name: '轻松局找搭子 · 组局群', av: 'av-people', kind: 'group', time: C.list('10:35'), badge: 2, title: '轻松局找搭子 · 组局群 (8)',
      notice: C.day(SUN) + ' 10:00 妞妞羽毛球馆，场地费发起人请',
      key: 'easy', card: ['av-court', '轻松局 全场免费 找搭子', C.day(SUN) + ' 10:00–12:00 · 妞妞羽毛球馆', '已加入', '已加入 7/8 人'],
      msgs: [{ t: C.ago('10:35') }, { s: '你已加入组局「轻松局 全场免费 找搭子」，已自动进群' }, { who: '阿凯', role: '发起人', text: '欢迎！周日 10:00 开打，场地费我请，大家准时到哈' }]
    },
    {
      id: 'match', name: '羽毛球多人转 · 赛事群', av: 'av-court', kind: 'group', time: C.list('10:31'), badge: 2, title: '羽毛球多人转 · 赛事群 (16)',
      notice: C.day(SAT2) + ' 09:00 签到，09:30 开赛',
      key: 'relay', card: ['av-court', '周末羽毛球多人转', C.day(SAT2) + ' 09:30–12:30 · 同金体育中心', '已报名', '已报名 16/16 人'],
      msgs: [{ t: C.ago('10:31') }, { s: '你已报名「周末羽毛球多人转」，已自动加入赛事群' }, { who: '阿凯', role: '主办方', text: '欢迎参赛！请 09:00 前到场签到，分组和赛程开赛前一天在群里公布' }]
    },
    {
      id: 'club', name: '周末羽毛球俱乐部群', av: 'av-mascot', kind: 'group', time: C.list('10:28'), badge: 2, title: '周末羽毛球群 (28)',
      notice: C.day(SAT2) + ' 18:45 集合，先热身再上场',
      card: ['av-court', '周末羽毛球友谊局', C.day(SAT2) + ' 19:00–21:00 · 唐镇体育公园', '报名中', '已报名 7/8 人'],
      msgs: [
        { t: C.ago('09:42') }, { who: '阿凯', role: '群主', text: C.day(SAT2) + ' 19 点开打，18:45 在场馆门口集合，记得带好球拍～' },
        { me: 1, text: '收到，我和朋友都想去！' }, { s: '阿凯邀请了小周加入群聊' },
        { who: '小周', text: '我第一次打，可以一起热身吗？' }, { who: '阿凯', role: '群主', text: '当然可以！新手友好，我来带大家热身。' },
        { t: C.ago('10:28') }, { who: '阿杰', text: '周六下午有人一起订场吗？' }
      ]
    },
    {
      id: 'lin', name: '小林的运动日常', av: 'av-man', kind: 'pm', user: 'lin', time: '昨天',
      msgs: [{ t: '昨天 21:08' }, { who: '小林', text: '周六一起打球吗？' }, { me: 1, text: '可以呀，明晚先去球场练一会儿？' }, { who: '小林', text: '好呀，那我们明晚球场见！' }]
    },
    {
      id: 'fly', name: '牛牛周末飞盘交流群', av: 'av-mascot', kind: 'group', time: '昨天', badge: 12, mute: true, title: '牛牛周末飞盘交流群 (36)',
      notice: '集合地点已更新：世纪公园 7 号门',
      msgs: [{ t: '昨天 18:20' }, { who: '小周', role: '群主', text: '这周六下午的飞盘局，有人一起吗？' }, { who: '小乔', text: '我可以！新手也能参加吗？' }, { who: '小周', role: '群主', text: '当然可以～集合地点已更新到世纪公园 7 号门' }]
    },
    {
      id: 'akai', name: '爱打羽毛球的阿凯同学', av: 'av-boy', kind: 'pm', user: 'akai', time: C.week(D3),
      msgs: [{ t: C.week(D3) + ' 20:16' }, { who: '阿凯', text: '给你推荐一个球馆' }, { who: '阿凯', pic: 'venue-niuniu' }, { who: '阿凯', text: '这是我平时最常去的场馆，环境很不错' }]
    },
    {
      id: 'zhou', name: '运动搭子小周', av: 'av-girl', kind: 'pm', user: 'zhou', time: +D9.slice(5, 7) + '/' + +D9.slice(8),
      msgs: [{ t: C.cn(D9) + ' 19:30' }, { me: 1, text: '今天打得太开心了！' }, { who: '小周', text: '收到，下次约球记得叫我～' }]
    }
  ];
  function byId(id) { for (var i = 0; i < CHATS.length; i++) if (CHATS[i].id === id) return CHATS[i]; return null; }
  function lastMsg(c) {
    if (!c.msgs) return null;
    for (var i = c.msgs.length - 1; i >= 0; i--) if (c.msgs[i].text || c.msgs[i].pic || c.msgs[i].share || c.msgs[i].invite) return c.msgs[i];
    return null;
  }
  // 消息的文字形式（预览、复制、引用共用）
  function msgText(m) { return m.invite ? '[运动邀请] ' + m.invite[0] : m.pic ? '[图片]' : m.share ? ({ note: '[笔记] ', order: '[行程] ', event: '[活动] ', deal: '[团购] ' }[m.share.kind] || '[主页] ') + m.share.title : m.text; }
  function preview(c) {
    if (c.kind === 'kefu') return c.last;
    var m = lastMsg(c);
    if (!m) return c.kind === 'friend' ? '你们已互相匹配，打个招呼吧' : '';
    var body = msgText(m);
    return (c.kind === 'group' && !m.me ? m.who + '：' : '') + body;
  }

  var NM = NN.msg = { cur: null, op: null, flTab: 'follow', users: USERS, uname: uname };

  /* ---------- 2. 消息列表：三个分类 ---------- */
  var msgCat = 'pm';
  var IND_X = { pm: 75, hd: 173.5, fw: 272 };
  var pm = $('msgPm'), query = '', navTab = document.querySelector('#tabbar .tab[data-tab="msg"]');
  var catRead = { hd: false, fw: false };

  function avatarHTML(c) {
    return c.logo ? '<img src="assets/icons/logo-niu-50.svg" alt="">' : '<img src="' + img(c.av) + '" alt="">';
  }
  function visibleChats() {
    var q = query.trim();
    var arr = CHATS.filter(function (c) {
      if (c.deleted) return false;
      if (q) return c.name.indexOf(q) >= 0 || preview(c).indexOf(q) >= 0;
      return !c.hidden;
    });
    return arr.filter(function (c) { return c.pin; }).concat(arr.filter(function (c) { return !c.pin; }));
  }
  function rowHTML(c) {
    var unread = c.badge > 0;
    return '<div class="chat' + (c.mute ? ' is-mute' : '') + '" data-id="' + c.id + '">' +
      '<div class="chat-act"><button data-act="pin">' + (c.pin ? '取消置顶' : '置顶') + '</button><button data-act="mute">' + (c.mute ? '取消静音' : '静音') + '</button><button data-act="hide">不显示</button><button data-act="del">删除</button></div>' +
      '<div class="chat-in"><span class="av">' + avatarHTML(c) + '</span>' +
      '<p class="nm">' + esc(c.name) + (c.hidden ? '<span class="tag-hid">已隐藏</span>' : '') + '</p>' +
      '<span class="flags">' + (c.pin ? '<img src="assets/icons/pin-12.svg" alt="置顶">' : '') + (c.mute ? '<img src="assets/icons/mute-12.svg" alt="静音">' : '') + '</span>' +
      '<p class="pv">' + (c.mute && unread ? '[' + c.badge + '条] ' : '') + esc(preview(c)) + '</p><p class="tm">' + esc(c.time) + '</p>' +
      (unread && !c.mute ? '<span class="badge">' + c.badge + '</span>' : '') + '</div></div>';
  }
  function unreadChats() { return CHATS.filter(function (c) { return !c.deleted && !c.hidden && !c.mute && c.badge > 0; }).length; }
  function syncBadges() {
    var n = unreadChats(), b = catBadge('pm');
    if (n) b.textContent = n;
    b.classList.toggle('is-read', !n);
    catBadge('hd').classList.toggle('is-read', catRead.hd);
    var fw = NOTES.filter(function (x) { return x.fresh; }).length;
    if (fw) catBadge('fw').textContent = fw;
    catRead.fw = !fw;
    catBadge('fw').classList.toggle('is-read', !fw);
    // 底部导航的「消息」：还有没读的就亮红点
    var dot = n > 0 || !catRead.hd || !catRead.fw;
    navTab.classList.toggle('has-dot', dot);
    navTab.setAttribute('aria-label', dot ? '消息，有未读' : '消息');
    var off = msgCat === 'pm' ? !CHATS.some(function (c) { return !c.deleted && c.badge > 0; }) : catRead[msgCat];
    $('msgRead').classList.toggle('is-off', !!off);
  }
  // flip = true：会话换位置时（置顶 / 取消置顶）用动画滑到新位置
  function renderPm(flip) {
    closeRow(null, true);
    var before = {};
    if (flip) each(pm.children, function (r) { before[r.getAttribute('data-id')] = r.getBoundingClientRect().top; });
    var list = visibleChats();
    pm.innerHTML = list.map(rowHTML).join('');
    if (flip && !NN.reduced()) each(pm.children, function (r) {
      var b = before[r.getAttribute('data-id')];
      if (b == null) return;
      var dy = (b - r.getBoundingClientRect().top) / NN.scale();
      if (Math.abs(dy) > 1) r.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 320, easing: EASE_IO });
    });
    var none = !list.length && !query.trim();
    $('msgPmNone').classList.toggle('is-on', none);
    $('msgHit').classList.toggle('is-on', !list.length && !!query.trim());
    syncBadges();
    if (msgCat === 'pm') fitHeight();
  }

  // 互动：收到的赞 / 评论 / @我的 / 新关注
  var HD = {
    like: [
      { av: 'av-boy', t: '阿凯等5人赞了你的笔记', d: '《下班后的一小时羽毛球》', m: '2分钟前' },
      { av: 'av-man', t: '小林赞了你的评论', d: '“坚持运动，状态越来越好！”', m: '18分钟前' },
      { av: 'av-people', t: '周末飞盘社赞了你的笔记', d: '《第一次飞盘，也能玩得很尽兴》', m: '1小时前' },
      { av: 'av-girl', t: '小周等3人赞了你的笔记', d: '《球场见，周末快乐！》', m: '昨天 20:16' }
    ],
    cmt: [
      { av: 'av-man', t: '小林评论了你的笔记', d: '打得不错，下次一起约球！', m: '5分钟前' },
      { av: 'av-boy', t: '阿凯回复了你的评论', d: '这家球馆灯光很好，推荐试试。', m: '22分钟前' },
      { av: 'ny-anan-av', t: '小乔评论了你的笔记', d: '周末飞盘局还有名额吗？', m: '1小时前' },
      { av: 'av-girl', t: '小周回复了你的评论', d: '已经报名，周六球场见！', m: '昨天 19:40' }
    ],
    at: [
      { av: 'ny-akai-av', t: '阿杰在评论中@了你', d: '@你 周末缺一位双打搭子', m: '3分钟前' },
      { av: 'ny-anan-av', t: '小乔在笔记中@了你', d: '一起解锁第一次桨板体验', m: '35分钟前' },
      { av: 'av-people', t: '飞盘搭子在评论中@了你', d: '@你 这次进攻配合太默契了', m: '2小时前' },
      { av: 'av-boy', t: '阿凯在笔记中@了你', d: '下班后的羽毛球训练记录', m: '昨天 18:20' }
    ],
    fans: [{ u: 'zhou', m: '刚刚' }, { u: 'akai', m: '12分钟前' }, { u: 'qiao', m: '1小时前' }, { u: 'lin', m: '昨天 21:08' }]
  };
  var hdKey = 'cmt';
  function renderHd() {
    var list = HD[hdKey];
    $('msgHdList').innerHTML = list.map(function (n, i) {
      var top = 'top:' + (68 + 104 * i) + 'px';
      if (hdKey === 'fans') {
        var u = USERS[n.u];
        return '<div class="note-row" style="' + top + '" data-u="' + n.u + '"><img class="av" src="' + img(u.av) + '" alt="">' +
          '<p class="t">' + esc(u.name) + '关注了你</p><p class="d">' + esc(u.desc) + '</p><p class="m">' + n.m + '</p>' +
          '<button class="fb ff-btn tap' + (u.iFollow ? ' is-on' : '') + '">' + (u.iFollow ? '已关注' : '回关') + '</button></div>';
      }
      return '<div class="note-row" style="' + top + '"><img class="av" src="' + img(n.av) + '" alt=""><p class="t">' + esc(n.t) + '</p>' +
        '<p class="d">' + esc(n.d) + '</p><p class="m">' + n.m + '</p><img class="th" src="assets/img/venue-niuniu.jpg" alt=""></div>';
    }).join('');
    $('msgHdNone').classList.toggle('is-on', !list.length);
    if (msgCat === 'hd') fitHeight();
  }
  NN.initTabs($('msgHdTabs'), function (key) { hdKey = key; renderHd(); });
  $('msgHdList').addEventListener('click', function (e) {
    var row = e.target.closest('.note-row');
    if (!row) return;
    var id = row.getAttribute('data-u');
    if (!id) { if (NN.notes) NN.notes.openMessage(row.textContent); else NN.toast('笔记详情演示版暂未开放'); return; }
    var fb = e.target.closest('.fb');
    if (fb && !USERS[id].iFollow) {            // 回关
      NN.followFx(fb, function () {
        followUser(id);
        fb.classList.add('is-on');
        fb.textContent = '已关注';
      }, true);
      NN.toast('已回关');
      return;
    }
    openFollow(fb ? 'follow' : 'fans');
  });

  /* 服务通知：跟着「我的订单」走。订场、报名、付款、退款、取消以后，这里自动多一条 */
  //      图标      标题            标签       标签底色   字色    按钮        待办
  var SVC = {
    hold: ['clock', '候补名额已释放', '待确认', '#cce95b', '#000', '去支付', true],
    fail: ['wallet', '订单支付失败', '支付失败', '#cc3340', '#fff', '重新支付', true],
    pay: ['wallet', '订单还没付款', '待付款', '#cce95b', '#000', '去支付', true],
    ok: ['cal', '订场成功', '已确认', '#5ef6af', '#000', '查看预约'],
    join: ['cal', '报名成功', '已确认', '#5ef6af', '#000', '查看报名'],
    queue: ['clock', '已加入候补', '候补中', '#eef0f3', '#323233', '查看候补'],
    buy: ['wallet', '购买成功', '待使用', '#5ef6af', '#000', '查看券码'],
    refund: ['wallet', '退款申请已提交', '退款中', '#111', '#fff', '查看进度'],
    cancel: ['wallet', '订单已取消', '已取消', '#eef0f3', '#323233', '查看订单']
  };
  var firstOrder = NN.store.byKey('first');
  var NOTES = [
    { k: 'hold', id: NN.store.byKey('hold').id, tm: '刚刚', fresh: true },
    { k: 'fail', id: NN.store.byKey('unpaid').id, tm: '刚刚', fresh: true },
    { k: 'ok', id: firstOrder.id, tm: (C.rel(firstOrder.made.slice(0, 10)) || C.cn(firstOrder.made.slice(0, 10))) + ' ' + firstOrder.made.slice(11) }
  ];
  var orderSt = {}, fwTab = 'all';
  function svcKind(n, o) { return n.k === 'hold' || n.k === 'queue' ? 'wait' : o.kind === 'join' || o.kind === 'tour' ? 'join' : 'book'; }
  function svcHTML(n) {
    var o = NN.store.get(n.id), d = SVC[n.k], over = d[6] && o.st !== 'pay';          // 待办已经处理过：标签变灰，按钮改成查看订单
    var what = o.kind === 'book' ? o.sport + ' ' + o.court : o.kind === 'join' || o.kind === 'tour' ? o.group || o.pack : o.pack;
    var when = o.date ? C.long(o.date) + ' ' + o.s + '–' + o.e : '有效期至 ' + C.full(o.until);
    var l2 = over ? when : { hold: '请在 15 分钟内确认并支付，超时会让给下一位', fail: '订单金额 ¥' + o.pay.toFixed(2) + ' · 预约尚未生效', pay: '订单金额 ¥' + o.pay.toFixed(2) + ' · 超时会自动取消',
      refund: '¥' + (o.back || o.pay).toFixed(2) + ' · 预计 1–3 个工作日原路退回', cancel: o.why || when }[n.k] || when;
    return '<div class="svc tap" data-kind="' + svcKind(n, o) + '" data-order="' + o.id + '" data-note="' + NOTES.indexOf(n) + '" role="button" tabindex="0">' +
      '<img class="ic" src="assets/icons/svc-' + d[0] + '.svg" alt=""><p class="t">' + d[1] + '</p>' +
      '<span class="st" style="background:' + (over ? '#eef0f3' : d[3]) + ';color:' + (over ? '#323233' : d[4]) + '">' + (over ? '已处理' : d[2]) + '</span>' +
      '<p class="l1">' + esc(n.k === 'hold' && !over ? o.name + ' · 已为你保留 1 个名额' : o.name + ' · ' + what) + '</p><p class="l2' + (n.k === 'hold' && !over ? ' is-warn' : '') + '">' + esc(l2) + '</p>' +
      '<p class="tm">' + n.tm + '</p><span class="b' + (d[6] && !over && n.k !== 'fail' ? ' dark' : '') + '">' + (over ? '查看订单' : d[5]) + '</span></div>';
  }
  function renderSvc() {
    var rows = NOTES.filter(function (n) { var o = NN.store.get(n.id); return o && (fwTab === 'all' || svcKind(n, o) === fwTab); });
    $('msgFwList').innerHTML = rows.map(svcHTML).join('');
    $('msgFwNone').classList.toggle('is-on', !rows.length);
  }
  function watchOrders() {                       // 订单的状态和上次不一样 → 加一条通知
    var hit = false;
    NN.store.all().forEach(function (o) {
      if (orderSt[o.id] === o.st) return;
      var isNew = !orderSt[o.id] || orderSt[o.id] === 'pay', k = o.st === 'pay' ? 'pay' : o.st === 'refund' ? 'refund' : o.st === 'cancel' ? 'cancel'
        : o.st === 'use' && isNew ? (o.kind === 'book' ? 'ok' : o.wait ? 'queue' : o.kind === 'deal' || o.kind === 'course' ? 'buy' : 'join') : '';
      orderSt[o.id] = o.st;
      if (k) { NOTES.unshift({ k: k, id: o.id, tm: '刚刚', fresh: true }); catRead.fw = false; hit = true; }
    });
    renderSvc();
    if (hit) { syncBadges(); if (msgCat === 'fw') fitHeight(); }
  }
  NN.store.all().forEach(function (o) { orderSt[o.id] = o.st; });
  NN.store.on(watchOrders);
  renderSvc();
  $('msgFwList').addEventListener('click', function (e) {          // 点开看过的不再算未读（打开订单由 orders.js 处理）
    var s = e.target.closest('[data-note]'), n = s && NOTES[+s.getAttribute('data-note')];
    if (n) { n.fresh = false; syncBadges(); }
  });
  // 服务：全部 / 订场 / 报名 / 候补
  NN.initTabs($('msgFwTabs'), function (key) { fwTab = key; renderSvc(); fitHeight(); });

  /* 当前这一类占多高：聊天有内容时由列表自己撑开（删掉一条，页脚跟着平滑上移），其他情况按内容算 */
  function paneH() {
    if (msgCat === 'pm') return pm.children.length ? 0 : $('msgPmNone').classList.contains('is-on') ? 380 : 120;
    if (msgCat === 'hd') return Math.max(68 + 104 * HD[hdKey].length, HD[hdKey].length ? 0 : 380);
    var n = $('msgFwList').querySelectorAll('.svc:not(.is-hidden)').length;
    return Math.max(36 + 140 * n, n ? 0 : 380);
  }
  function fitHeight() { document.querySelector('#page-msg .msg-pane[data-pane="' + msgCat + '"]').style.minHeight = paneH() + 'px'; }
  function showCat(cat) {
    msgCat = cat;
    each(document.querySelectorAll('#page-msg .msg-cat'), function (b) { b.classList.toggle('is-on', b.getAttribute('data-cat') === cat); });
    each(document.querySelectorAll('#page-msg .msg-pane'), function (p) { p.classList.toggle('is-on', p.getAttribute('data-pane') === cat); });
    $('msgInd').style.transform = 'translate3d(' + IND_X[cat] + 'px,0,0)';
    syncBadges();
    fitHeight();
  }
  each(document.querySelectorAll('#page-msg .msg-cat'), function (b) {
    b.addEventListener('click', function () { closeRow(null); showCat(b.getAttribute('data-cat')); });
  });
  function catBadge(cat) { return document.querySelector('#page-msg .msg-cat[data-cat="' + cat + '"] .badge'); }

  // 全部已读：当前分类的红点消失，底部出现提示
  var READ_TEXT = { pm: '聊天消息已全部标为已读', hd: '互动消息已全部标为已读', fw: '服务消息已全部标为已读' };
  var msgTimer = 0;
  function msgToast(text) {
    $('msgToastText').textContent = text;
    var t = $('msgToast');
    t.classList.add('is-show');
    clearTimeout(msgTimer);
    msgTimer = setTimeout(function () { t.classList.remove('is-show'); }, 150 + 2000);
  }
  $('msgRead').addEventListener('click', function () {
    if (msgCat === 'pm') {
      CHATS.forEach(function (c) { c.badge = 0; });
      each(pm.querySelectorAll('.badge'), function (b) { b.classList.add('is-read'); });
      each(pm.querySelectorAll('.chat.is-mute .pv'), function (p) { p.textContent = p.textContent.replace(/^\[\d+条\] /, ''); });
    } else {
      catRead[msgCat] = true;
      if (msgCat === 'fw') NOTES.forEach(function (x) { x.fresh = false; });
    }
    syncBadges();
    msgToast(READ_TEXT[msgCat]);
  });

  // 搜索：按会话名或最后一条消息找，已隐藏的会话也能找到
  var msgSearch = $('msgSearch');
  msgSearch.addEventListener('input', function () {
    query = msgSearch.value;
    if (msgCat !== 'pm') showCat('pm');
    renderPm();
  });
  msgSearch.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) msgSearch.blur(); });   // 键盘上的「搜索」：收起键盘
  // 打字时收起底部导航：有的手机键盘弹出来会把它顶到键盘上面，挡住结果
  ['focus', 'blur'].forEach(function (type) {
    msgSearch.addEventListener(type, function () { document.getElementById('tabbar').classList.toggle('is-typing', type === 'focus'); });
  });

  // 空态按钮
  $('page-msg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tabgo]');
    if (b) NN.go(b.getAttribute('data-tabgo'), 'tab');
  });

  /* ---------- 3. 会话行：左滑操作、长按、点开 ---------- */
  var drag = null, openRow = null, lpTimer = 0, lpFired = false;
  function setOpen(row, on) {
    var inn = row.querySelector('.chat-in'), act = row.querySelector('.chat-act');
    inn.style.transform = act.style.transform = '';
    row.classList.toggle('is-open', on);
    openRow = on ? row : (openRow === row ? null : openRow);
  }
  function closeRow(except, instant) {
    if (!openRow || openRow === except) return;
    var r = openRow;
    if (instant) r.classList.add('is-drag');
    setOpen(r, false);
    if (instant) requestAnimationFrame(function () { r.classList.remove('is-drag'); });
  }
  pm.addEventListener('pointerdown', function (e) {
    var row = e.target.closest('.chat');
    if (!row || e.target.closest('.chat-act')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    closeRow(row);
    lpFired = false;
    drag = { row: row, x: e.clientX, y: e.clientY, id: e.pointerId, decided: false, p: 0, open: row.classList.contains('is-open') };
    clearTimeout(lpTimer);
    lpTimer = setTimeout(function () {
      if (!drag || drag.decided || drag.row !== row) return;
      drag = null;
      lpFired = true;
      longPress(row);
    }, 450);
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var s = NN.scale(), dx = (e.clientX - drag.x) / s, dy = (e.clientY - drag.y) / s;
    if (!drag.decided) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      drag.decided = true;
      clearTimeout(lpTimer);
      if (Math.abs(dx) <= Math.abs(dy)) { drag = null; return; }   // 竖着划是滚动列表
      drag.row.classList.add('is-drag');
    }
    // 手指拖 150px 完全打开：内容左移 62px，操作按钮从右边滑进来
    var p = Math.max(0, Math.min(1, ((drag.open ? 150 : 0) - dx) / 150));
    drag.p = p;
    drag.row.querySelector('.chat-in').style.transform = 'translate3d(' + (-62 * p).toFixed(1) + 'px,0,0)';
    drag.row.querySelector('.chat-act').style.transform = 'translate3d(' + (100 * (1 - p)).toFixed(2) + '%,0,0)';
  });
  function endDrag(e) {
    clearTimeout(lpTimer);
    if (!drag || (e && e.pointerId !== drag.id)) return;
    var d = drag;
    drag = null;
    if (!d.decided) return;
    NN.suppressNextClick();
    d.row.classList.remove('is-drag');
    setOpen(d.row, d.p > 0.4);
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  // 手机上长按时浏览器会先发出 contextmenu（同时取消触摸），这里也当作长按处理
  pm.addEventListener('contextmenu', function (e) {
    var row = e.target.closest('.chat');
    if (!row) return;
    e.preventDefault();
    if (lpFired || row.classList.contains('is-open') || (drag && drag.decided)) return;
    clearTimeout(lpTimer);
    drag = null;
    lpFired = true;
    longPress(row);
  });
  // 点列表以外的地方，收起已打开的会话
  document.addEventListener('pointerdown', function (e) {
    if (openRow && !openRow.contains(e.target)) closeRow(null);
  }, true);

  // 长按触发后，松手时浏览器还会补一个「点击」，落到新页面上会误触，这里吞掉它
  var swallow = false;
  document.addEventListener('pointerdown', function () { swallow = false; }, true);
  document.addEventListener('click', function (e) {
    if (!swallow) return;
    swallow = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  function longPress(row) {
    swallow = true;
    var c = byId(row.getAttribute('data-id'));
    if (!c) return;
    if (navigator.vibrate) try { navigator.vibrate(10); } catch (err) { /* 忽略 */ }
    NM.op = c;
    NN.go('msgop');
  }

  var delTarget = null;
  pm.addEventListener('click', function (e) {
    var row = e.target.closest('.chat');
    if (!row) return;
    var c = byId(row.getAttribute('data-id'));
    var act = e.target.closest('[data-act]');
    if (act) { doAct(act.getAttribute('data-act'), c, row); return; }
    if (lpFired) { lpFired = false; return; }
    if (row.classList.contains('is-open')) { setOpen(row, false); return; }
    openChat(c);
  });
  function doAct(act, c, row) {
    if (act === 'del') { delTarget = c; openDialog($('msgDel')); return; }
    if (act === 'hide') { hideChat(c, row); return; }
    setOpen(row, false);
    if (act === 'pin') {
      c.pin = !c.pin;
      setTimeout(function () { renderPm(true); }, 200);
    } else if (act === 'mute') {
      c.mute = !c.mute;
      setTimeout(function () { renderPm(false); }, 200);
      NN.toast(c.mute ? '已开启消息免打扰' : '已关闭消息免打扰');
    }
  }

  // 左滑「不显示」：不跳页面，这一行原地收起（和删除同一套动画），只弹一个灰色小提示
  function hideChat(c, row) {
    c.hidden = true;
    if (query.trim()) setOpen(row, false);   // 正在搜索时，隐藏的会话仍留在结果里，标「已隐藏」
    else row.classList.add('is-gone');
    setTimeout(function () { renderPm(false); }, 230);
    NN.toast('会话已隐藏', 'ok');
  }

  // 居中弹窗（删除会话、添加备注共用）
  function openDialog(d) {
    clearTimeout(d._goneTimer);
    if (d.classList.contains('is-gone')) { d.classList.remove('is-gone'); void d.offsetHeight; }   // 先排一次版，淡入才会动
    d.classList.add('is-on'); d.setAttribute('aria-hidden', 'false');
  }
  function closeDialog(d) {
    if (!d.classList.contains('is-on')) return;
    d.classList.remove('is-on'); d.setAttribute('aria-hidden', 'true');
    if (d.classList.contains('is-root')) d._goneTimer = setTimeout(function () { d.classList.add('is-gone'); }, 240);   // 淡出放完再撤掉
  }
  each(document.querySelectorAll('.m-dialog'), function (d) {
    d.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) closeDialog(d); });
  });
  $('msgDelOk').addEventListener('click', function () {
    var c = delTarget;
    closeDialog($('msgDel'));
    if (!c) return;
    c.deleted = true;
    if (c.kind === 'friend') { c.person.msgs.length = 0; c.person.used = {}; c.person.pendingReply = null; }
    c.badge = 0;
    var row = pm.querySelector('.chat[data-id="' + c.id + '"]');
    if (row) row.classList.add('is-gone');
    setTimeout(function () { renderPm(false); }, 230);
    NN.toast('会话已删除', 'ok');
  });

  /* ---------- 4. 会话操作 / 会话已隐藏 ---------- */
  var pendingFlip = false;
  NN.hooks.msgop = {
    enter: function () {
      var c = NM.op;
      if (!c) return;
      var m = lastMsg(c);
      $('moSub').textContent = '选择对「' + c.name + '」的操作';
      $('moName').textContent = c.name;
      $('moLast').textContent = c.kind === 'kefu' ? c.last : (m ? (m.pic ? '[图片]' : m.text) : '暂无消息');
      $('moTime').textContent = c.time || '—';
      $('moPin').textContent = c.pin ? '取消置顶' : '置顶会话';
    }
  };
  $('moPin').addEventListener('click', function () {
    var c = NM.op;
    if (!c) return;
    c.pin = !c.pin;
    pendingFlip = true;
    NN.toast(c.pin ? '已置顶' : '已取消置顶');
    NN.back();
  });
  $('moHide').addEventListener('click', function () {
    var c = NM.op;
    if (!c) return;
    c.hidden = true;
    NN.go('msghide', 'replace');
  });
  NN.hooks.msghide = { enter: function () { if (NM.op) $('mhSub').textContent = '「' + NM.op.name + '」已从列表移除'; } };

  NN.hooks.msg = {
    // 从底部导航切过来：停在上次看的那一类，搜索清空；内容没变就不重画（iPhone 上不闪）
    show: function (mode) {
      if (mode === 'pop') return;                    // 从会话等页面返回：下面的 resume 已经刷新过
      query = msgSearch.value = '';
      NN.keepSame(function () { renderHd(); renderPm(false); });
      showCat(msgCat);
    },
    resume: function () {
      renderPm(pendingFlip);
      pendingFlip = false;
      renderHd();
      fitHeight();
    }
  };
  syncBadges();                                      // 打开时就算好红点
  window.addEventListener('hashchange', function () { $('msgToast').classList.remove('is-show'); closeDialog($('msgDel')); });   // 这两个在最外层，离开时一起收起

  /* ---------- 5. 会话页（群聊 / 私信） ---------- */
  var chPage = $('page-chat'), chMsgs = $('chMsgs'), chScroll = $('chScroll'), chInput = $('chInput');
  var quote = null, replyTimer = 0;
  function avOf(c, m) {
    if (c.kind === 'pm' && c.user) return USERS[c.user].av;
    if (c.kind === 'pm' && m.who === c.name) return c.av;                        // 活动负责人、场馆：用会话自己的头像
    return MEMBERS[m.who] ? MEMBERS[m.who][0] : 'av-mascot';
  }
  function chRow(c, m, i, fresh) {
    if (m.t || m.s) return '<p class="ch-time">' + esc(m.t || m.s) + '</p>';
    var bub = m.share ? shareBubble(m.share, i) : '<p class="ch-bub' + (m.pic ? ' pic' : '') + '" data-i="' + i + '">' + (m.q ? '<span class="q">' + esc(m.q) + '</span>' : '') +
      (m.pic ? '<img src="' + img(m.pic) + '" alt="图片">' : esc(m.text)) + '</p>';
    if (m.me) return '<div class="ch-row me' + (fresh ? ' is-in' : '') + '" data-i="' + i + '"><div class="ch-body">' + bub + '</div><img class="ch-av" src="assets/img/av-mascot.jpg" alt=""></div>';
    var name = c.kind === 'group' ? '<p class="ch-name">' + esc(m.who) + (m.role ? '<span class="ch-role">' + esc(m.role) + '</span>' : '') + '</p>' : '';
    return '<div class="ch-row' + (fresh ? ' is-in' : '') + '" data-i="' + i + '"><img class="ch-av" data-who="' + esc(m.who || '') + '" src="' + img(avOf(c, m)) + '" alt=""><div class="ch-body">' + name + bub + '</div></div>';
  }
  function toBottom(smooth) {
    if (smooth && !NN.reduced() && chScroll.scrollTo) chScroll.scrollTo({ top: chScroll.scrollHeight, behavior: 'smooth' });
    else chScroll.scrollTop = chScroll.scrollHeight;
  }
  function renderChat() {
    var c = NM.cur;
    if (!c) return;
    clearTimeout(replyTimer);
    closeMenu();
    $('chTitle').textContent = c.title || c.name;
    chPage.classList.toggle('no-notice', !c.notice);
    chPage.classList.toggle('no-card', !c.card);
    if (c.notice) $('chNoticeT').textContent = c.notice;
    if (c.card) {
      $('chCardCv').src = img(c.card[0]);
      $('chCardT').textContent = c.card[1];
      $('chCardS').textContent = c.card[2];
      $('chCardTag').textContent = c.card[3];
      $('chCardX').textContent = c.card[4];
    }
    c.msgs = c.msgs || [];
    var html = c.msgs.map(function (m, i) { return chRow(c, m, i, false); }).join('');
    if (!c.msgs.length) html = '<p class="ch-time">' + (c.user && USERS[c.user].iFollow && USERS[c.user].fan ? '你们已互相关注，打个招呼吧' : '打个招呼，开始聊天吧') + '</p>';
    chMsgs.innerHTML = html;
    chPage.classList.remove('is-voice', 'has-text');
    $('chModeIc').src = 'assets/icons/m-voice.svg';
    chInput.value = '';
    setQuote(null);
    requestAnimationFrame(function () { toBottom(false); });
  }
  NN.hooks.chat = { enter: renderChat, resume: function () { if (NM.cur && NM.cur.kind === 'group' && CHATS.indexOf(NM.cur) < 0) { NN.toast('你已退出这个群聊'); NN.back(); } } };

  // 发出一条消息：会话挪到最前（置顶的除外），被隐藏 / 删除的会话重新出现
  function pushMsg(c, m) {
    c.msgs.push(m);
    c.time = '刚刚';
    c.hidden = false;
    c.deleted = false;
    var i = CHATS.indexOf(c);
    if (i >= 0) CHATS.splice(i, 1);
    var at = 0;
    while (at < CHATS.length && CHATS[at].pin) at++;
    CHATS.splice(c.pin ? 0 : at, 0, c);
    if (NM.cur === c && NN.current() === 'chat') {
      var empty = chMsgs.querySelector('.ch-time:only-child');
      if (empty && c.msgs.length === 1) chMsgs.innerHTML = '';
      chMsgs.insertAdjacentHTML('beforeend', chRow(c, m, c.msgs.length - 1, true));
      toBottom(true);
    }
  }
  var REPLIES = ['好呀，没问题！', '哈哈收到～', '那就这么说定了！', '好的，到时候球场见～'];
  function send() {
    var c = NM.cur, v = chInput.value.trim();
    if (!c || !v) return;
    var m = { me: 1, text: v };
    if (quote) m.q = quote;
    pushMsg(c, m);
    chInput.value = '';
    setQuote(null);
    syncSend();
    if (c.kind === 'pm' && c.user) {
      clearTimeout(replyTimer);
      replyTimer = setTimeout(function () {
        pushMsg(c, { who: USERS[c.user].name.slice(0, 2), text: REPLIES[c.msgs.length % REPLIES.length] });
      }, 1200);
    }
  }
  // 打字时加号换成「发送」，输入框变窄：一次贴进很长的字时，把末尾和光标滚回看得见的地方
  function setTyping(page, input, on) {
    if (page.classList.contains('has-text') === on) return;
    page.classList.toggle('has-text', on);
    if (on && input.selectionEnd === input.value.length) input.scrollLeft = input.scrollWidth;
  }
  function syncSend() { setTyping(chPage, chInput, !chPage.classList.contains('is-voice') && !!chInput.value.trim()); }
  chInput.addEventListener('input', syncSend);
  chInput.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } });
  $('chSend').addEventListener('click', send);
  // 语音 / 文字输入切换
  $('chMode').addEventListener('click', function () {
    var v = chPage.classList.toggle('is-voice');
    $('chModeIc').src = 'assets/icons/' + (v ? 'm-keyboard' : 'm-voice') + '.svg';
    $('chMode').setAttribute('aria-label', v ? '切换文字输入' : '切换语音输入');
    if (v) chInput.blur(); else chInput.focus();
    syncSend();
  });
  var hold = $('chHold');
  hold.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    hold.classList.add('is-hold');
    hold.textContent = '松开 结束';
  });
  function holdEnd() {
    if (!hold.classList.contains('is-hold')) return;
    hold.classList.remove('is-hold');
    hold.textContent = '按住说话';
    NN.toast('语音消息演示版暂未开放');
  }
  hold.addEventListener('pointerup', holdEnd);
  hold.addEventListener('pointerleave', holdEnd);
  hold.addEventListener('pointercancel', holdEnd);
  hold.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // 引用
  function setQuote(text) {
    quote = text;
    $('chQuote').classList.toggle('is-on', !!text);
    if (text) $('chQuoteT').textContent = '引用 ' + text;
  }
  $('chQuoteX').addEventListener('click', function () { setQuote(null); });

  // 长按气泡：复制 / 删除 / 引用
  var menu = $('chMenu'), menuTarget = null, bpTimer = 0;
  chMsgs.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('.ch-bub');
    if (!b || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var sx = e.clientX, sy = e.clientY;
    b.classList.add('is-press');
    clearTimeout(bpTimer);
    bpTimer = setTimeout(function () { b.classList.remove('is-press'); stop(); openMenu(b); }, 450);
    function cancel(ev) {
      if (ev.type === 'pointermove' && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 8) return;
      clearTimeout(bpTimer);
      b.classList.remove('is-press');
      stop();
    }
    function stop() {
      window.removeEventListener('pointermove', cancel);
      window.removeEventListener('pointerup', cancel);
      window.removeEventListener('pointercancel', cancel);
    }
    window.addEventListener('pointermove', cancel);
    window.addEventListener('pointerup', cancel);
    window.addEventListener('pointercancel', cancel);
  });
  chMsgs.addEventListener('contextmenu', function (e) {
    var b = e.target.closest('.ch-bub');
    if (!b) return;
    e.preventDefault();
    clearTimeout(bpTimer);
    b.classList.remove('is-press');
    if (!menu.classList.contains('is-on')) openMenu(b);
  });
  function openMenu(b) {
    swallow = true;
    menuTarget = b;
    var pr = chPage.getBoundingClientRect(), r = b.getBoundingClientRect(), s = NN.scale();
    var bx = (r.left - pr.left) / s, by = (r.top - pr.top) / s, bw = r.width / s, bh = r.height / s;
    var x = Math.max(8, Math.min(375 - 8 - 166.5, bx + bw / 2 - 83.25));
    var below = by - 59 < 96;
    var y = below ? by + bh + 8 : by - 59;
    var cx = bx + bw / 2 - x;
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';
    menu.style.transformOrigin = cx + 'px ' + (below ? '0' : '100%');
    menu.querySelector('.tri').style.left = (cx - 4.8) + 'px';
    menu.classList.toggle('is-below', below);
    menu.classList.add('is-on');
    menu.setAttribute('aria-hidden', 'false');
    if (navigator.vibrate) try { navigator.vibrate(10); } catch (err) { /* 忽略 */ }
  }
  function closeMenu() {
    menu.classList.remove('is-on');
    menu.setAttribute('aria-hidden', 'true');
    menuTarget = null;
  }
  document.addEventListener('pointerdown', function (e) {
    if (menu.classList.contains('is-on') && !e.target.closest('#chMenu')) closeMenu();
  }, true);
  chScroll.addEventListener('scroll', function () { if (menuTarget) closeMenu(); }, { passive: true });
  function copyText(t) {
    try {
      if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(t); return; }
      var ta = document.createElement('textarea');
      ta.value = t;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch (err) { /* 复制失败也不影响演示 */ }
  }
  menu.addEventListener('click', function (e) {
    var b = e.target.closest('[data-m]'), c = NM.cur;
    if (!b || !menuTarget || !c) return;
    var i = Number(menuTarget.getAttribute('data-i')), m = c.msgs[i];
    var act = b.getAttribute('data-m');
    var row = menuTarget.closest('.ch-row');
    closeMenu();
    if (!m) return;
    if (act === 'copy') { copyText(msgText(m)); NN.toast('已复制'); }
    else if (act === 'quote') { setQuote((m.me ? '我' : m.who) + '：' + msgText(m)); if (!chPage.classList.contains('is-voice')) chInput.focus(); }
    else if (act === 'del') {
      m.removed = true;
      row.classList.add('is-out');
      setTimeout(function () {
        c.msgs = c.msgs.filter(function (x) { return !x.removed; });
        renderChatKeepScroll();
      }, 180);
    }
  });
  function renderChatKeepScroll() {
    var top = chScroll.scrollTop, c = NM.cur;
    chMsgs.innerHTML = c.msgs.map(function (m, i) { return chRow(c, m, i, false); }).join('');
    chScroll.scrollTop = top;
  }
  // 点别人的头像：分享至 / 加入黑名单 / 举报
  chMsgs.addEventListener('click', function (e) {
    var sh = e.target.closest('[data-share-open]');
    if (sh) { openShared(sh.getAttribute('data-share-kind'), sh.getAttribute('data-share-open')); return; }
    var av = e.target.closest('.ch-av[data-who]');
    if (av) openShare(NM.cur.kind === 'pm' && NM.cur.user ? uname(NM.cur.user) : av.getAttribute('data-who'));
  });

  /* New友 里聊过的人也出现在这里：聊天记录和 New友 会话页是同一份，点进去就是那一页 */
  NM.friend = function (p) {
    p.msgs = p.msgs || [];
    var id = 'ny-' + p.img, c = byId(id), i;
    if (!c) c = { id: id, name: p.name, av: p.img + '-av', kind: 'friend', person: p, badge: 0 };
    else { i = CHATS.indexOf(c); if (c.pin) i = -1; if (i >= 0) CHATS.splice(i, 1); }
    c.msgs = p.msgs; c.time = '刚刚'; c.hidden = c.deleted = false;
    if (CHATS.indexOf(c) < 0) { var at = 0; while (at < CHATS.length && CHATS[at].pin) at++; CHATS.splice(at, 0, c); }
  };
  function openChat(c) {
    if (c.badge) { c.badge = 0; syncBadges(); }
    if (c.kind === 'friend') { NN.ny.chat = c.person; NN.go('nychat'); return; }
    NM.cur = c;
    NN.go(c.kind === 'kefu' ? 'kefu' : 'chat');
  }
  // 从关注 / 粉丝列表发起私信
  function chatWith(uid) {
    var c = null;
    CHATS.forEach(function (x) { if (x.kind === 'pm' && x.user === uid && !c) c = x; });
    if (!c) c = { id: 'u-' + uid, name: uname(uid), av: USERS[uid].av, kind: 'pm', user: uid, time: '', msgs: [] };
    if (c.deleted) { c.deleted = false; c.msgs = []; }
    NM.cur = c;
    NN.go('chat');
  }
  NM.chatWith = chatWith;
  /* 联系活动负责人 / 组局发起人：没聊过就新开一个私信，顺手把这一场的卡片带上 */
  NM.askHost = function (name, av, card, tip, hello) {
    var id = 'h-' + name, c = byId(id);
    if (!c) {
      c = { id: id, name: name, av: av, kind: 'pm', time: '刚刚', msgs: [{ s: tip || '你可以在这里问' + name + '活动相关的问题' }, { me: 1, share: card }, { who: name, text: hello || '你好，关于这一场想了解什么？时间、水平、装备都可以问我。' }] };
      var at = 0; while (at < CHATS.length && CHATS[at].pin) at++;
      CHATS.splice(at, 0, c);
    }
    openChat(c);
  };
  /* 报名成功自动进群、取消报名自动退群 */
  NM.joinGroup = function (o, type, meet) {
    if (byId('g-' + o.id)) return;
    var word = { act: '活动群', game: '组局群', match: '赛事群' }[type], role = { act: '群主', game: '发起人', match: '主办方' }[type], done = type === 'game' ? '已加入 ' : '已报名 ';
    var c = {
      id: 'g-' + o.id, order: o.id, name: (o.name.length > 9 ? o.name.slice(0, 9) + '…' : o.name) + ' · ' + word, title: (o.name.length > 8 ? o.name.slice(0, 8) + '…' : o.name) + ' (' + o.n + ')', av: type === 'game' ? 'av-people' : 'av-court', kind: 'group', time: '刚刚', badge: 1,
      notice: C.day(o.date) + ' ' + meet + ' ' + o.place + '集合', card: [o.img, o.name, C.day(o.date) + ' ' + o.s + '–' + o.e + ' · ' + o.place, type === 'game' ? '已加入' : '已报名', done + o.n + '/' + o.cap + ' 人'],
      msgs: [{ t: '刚刚' }, { s: '你已报名「' + o.name + '」，已自动加入本群' }, { who: o.org, role: role, text: type === 'match' ? '欢迎参赛！请 ' + meet + ' 前到场签到，分组和赛程会在群里公布。' : '欢迎新朋友！' + C.day(o.date) + ' ' + meet + ' 在' + o.place + '集合，有问题随时在群里说。' }]
    };
    var at = 0; while (at < CHATS.length && CHATS[at].pin) at++;
    CHATS.splice(at, 0, c);
    renderPm(); syncBadges();
  };
  function groupOf(orderId) { var o = NN.store.get(orderId); return byId('g-' + orderId) || CHATS.filter(function (c) { return c.key && o && c.key === o.key; })[0]; }
  NM.leaveGroup = function (o) {
    var c = groupOf(o.id), i = CHATS.indexOf(c);
    if (i >= 0) CHATS.splice(i, 1);
    renderPm(); syncBadges();
  };
  NM.openGroup = function (orderId) { var c = groupOf(orderId); if (c) openChat(c); else NN.toast('群聊已经解散了'); };
  /* 群里的活动卡片：自己报过名的看订单，没报名的看活动 */
  $('chCard').addEventListener('click', function () {
    var c = NM.cur, o = c && (c.order ? NN.store.get(c.order) : c.key ? NN.store.byKey(c.key) : null);
    if (o) { NN.orders.open(o.id); return; }
    var it = c && NN.juniu.items.filter(function (x) { return x.title === c.card[1]; })[0];
    if (it) NN.event.open(it.id); else NN.toast('这一场已经结束了');
  });
  NM.openSupport = function (orderId) { if (orderId) kf.order = orderId; openChat(byId('kefu')); };

  /* ---------- 6. 牛牛客服 ---------- */
  /* 客服能关联的订单：直接取「我的订单」里最近 30 天下的单；默认关联刚退完款的那一张 */
  var KF_KIND = { book: 'book', deal: 'book', course: 'book', join: 'act', tour: 'act' };
  var KF_NAME = { book: '订场', deal: '团购券', course: '课包', join: '活动报名', tour: '体旅' };
  function kfOrders() {
    return NN.store.all().filter(function (o) { return C.diff(o.made.slice(0, 10)) >= -30; }).sort(function (a, b) { return a.made < b.made ? 1 : -1; }).map(function (o) {
      return { id: o.id, kind: /赛|多人转/.test(o.name) && o.kind === 'join' ? 'match' : KF_KIND[o.kind], raw: o, t: o.name + ' · ' + KF_NAME[o.kind],
        s: o.date ? C.cn(o.date) + ' ' + o.s + '–' + o.e + (o.court ? ' · ' + o.court : '') : '有效期至 ' + C.full(o.until), no: o.id, p: '¥' + o.pay.toFixed(2),
        st: NN.orders ? NN.orders.tagText(o) : '', ok: o.st === 'refunded' || o.st === 'done' };
    });
  }
  function order(id) { var l = kfOrders(); return l.filter(function (o) { return o.id === id; })[0] || l[0]; }
  var FIRST = NN.store.byKey('refunded').id;
  var kf = { order: FIRST, msgs: {} };
  kf.msgs[FIRST] = [{ t: C.ago('09:42') }, { agent: '您好，您的退款已处理完成，款项已原路退回，请留意到账通知。' }, { refund: true }, { me: 1, text: '退款收到了，谢谢！', read: true }];
  function kfHello(o) {
    var t = { pay: '这笔订单还没付款，超时会自动取消。需要帮你看看吗？', use: '您好，已为您关联这笔订单。您想咨询场地信息，还是订单退改？', refund: '您好，这笔退款正在处理，预计 1–3 个工作日原路退回。',
      refundfail: '您好，这笔退款因为原账户异常没有退成功，可以告诉我一个新的收款方式，我帮您重新退。' }[o.raw.st] || '您好，已为您关联这笔订单，有什么可以帮您？';
    return [{ t: '刚刚' }, { agent: t }];
  }
  function kfChips(o) {
    var st = o.raw.st, mid = st === 'refund' || st === 'refunded' || st === 'refundfail' ? ['退款进度', 'progress'] : ['退改规则', 'rule'];
    return [['关联订单', 'link'], mid, ['常见问题', 'faq']];
  }
  function kfAnswer(q) {
    var o = order(kf.order).raw;
    if (q === 'progress') return ['退款进度怎么样了？', o.st === 'refunded' ? '这笔退款已于 ' + o.refundAt + ' 原路退回，一般 1–3 个工作日到账，请留意银行通知。' : o.st === 'refundfail' ? '原支付账户异常，没有退成功。已帮您登记，1 个工作日内会有同事联系您换收款方式。' : '退款申请已收到，场馆已同意，预计 1–3 个工作日原路退回。'];
    if (q === 'rule') return ['想了解这笔订单的退改规则。', o.date ? '开始前 24 小时以上全额退款；不到 24 小时收取 20% 手续费；开始后不能退，也不支持改签。' : '没用过可以随时全额退；过期没使用会自动退回原支付账户。'];
    return ['常见问题', '你可以直接问我：怎么修改订场时间、发票怎么开、会员有哪些权益。'];
  }
  var kfMsgs = $('kfMsgs'), kfScroll = $('kfScroll'), kfInput = $('kfInput'), kfTimer = 0;
  function kfRow(m, fresh) {
    var f = fresh ? ' is-in' : '';
    if (m.t) return '<p class="ch-time">' + esc(m.t) + '</p>';
    if (m.refund) return '<div class="kf-refund' + f + '"><img class="ok" src="assets/icons/k-ok.svg" alt=""><p class="h">退款已完成</p><p class="amt">¥50.00</p><p class="way">按原支付方式退回</p>' +
      '<button class="lk tap" data-order="' + FIRST + '">查看退款详情<img src="assets/icons/k-arrow.svg" alt=""></button></div>';
    if (m.typing) return '<div class="kf-row" data-typing><img class="av" src="assets/icons/k-av.svg" alt=""><div><p class="nm">牛牛客服</p><div class="kf-typing"><i></i><i></i><i></i></div></div></div>';
    if (m.me) return '<div class="kf-row me' + f + '"><div><p class="kf-bub">' + esc(m.text) + '</p>' + (m.read ? '<p class="kf-read">已读</p>' : '') + '</div><img class="av" src="assets/icons/k-me.svg" alt=""></div>';
    return '<div class="kf-row' + f + '"><img class="av" src="assets/icons/k-av.svg" alt=""><div><p class="nm">牛牛客服</p><p class="kf-bub">' + esc(m.agent) + '</p></div></div>';
  }
  function kfBottom(smooth) {
    if (smooth && !NN.reduced() && kfScroll.scrollTo) kfScroll.scrollTo({ top: kfScroll.scrollHeight, behavior: 'smooth' });
    else kfScroll.scrollTop = kfScroll.scrollHeight;
  }
  function renderKefu(swap) {
    clearTimeout(kfTimer);
    var o = order(kf.order);
    $('kfT').textContent = o.t;
    $('kfS').textContent = o.s;
    var st = $('kfSt');
    st.textContent = o.st;
    st.className = 'st ' + (o.ok ? 'st-ok' : 'st-wait');
    $('kfPay').textContent = '实付 ' + o.p;
    if (swap && !NN.reduced()) { var card = $('kfCard'); card.classList.remove('is-swap'); void card.offsetWidth; card.classList.add('is-swap'); }
    $('kfDet').setAttribute('data-order', o.id);
    if (!kf.msgs[o.id]) kf.msgs[o.id] = kfHello(o);
    kf.order = o.id;
    $('kfChips').innerHTML = kfChips(o).map(function (c) {
      return '<button class="tap" data-q="' + c[1] + '">' + (c[1] === 'link' ? '<img src="assets/icons/k-chip.svg" alt="">' : '') + c[0] + '</button>';
    }).join('');
    kfMsgs.innerHTML = kf.msgs[kf.order].map(function (m) { return kfRow(m, false); }).join('');
    kfInput.value = '';
    $('page-kefu').classList.remove('has-text');
    requestAnimationFrame(function () { kfBottom(false); });
  }
  NN.hooks.kefu = { enter: function () { renderKefu(false); }, resume: function () { renderKefu(false); } };
  function kfPush(m) {
    kf.msgs[kf.order].push(m);
    kfMsgs.insertAdjacentHTML('beforeend', kfRow(m, true));
    kfBottom(true);
  }
  // 我问一句，客服「正在输入」后回答
  function kfAsk(q, a) {
    var list = kf.msgs[kf.order], mine = { me: 1, text: q };
    kfPush(mine);
    var c = byId('kefu');
    c.last = q;
    c.time = '刚刚';
    clearTimeout(kfTimer);
    kfMsgs.insertAdjacentHTML('beforeend', kfRow({ typing: true }));
    kfBottom(true);
    var at = kf.order;
    kfTimer = setTimeout(function () {
      var t = kfMsgs.querySelector('[data-typing]');
      if (t) t.remove();
      mine.read = true;
      if (kf.order !== at) { kf.msgs[at].push({ agent: a }); return; }
      var rows = kfMsgs.querySelectorAll('.kf-row.me');
      var last = rows[rows.length - 1];
      if (last && !last.querySelector('.kf-read')) last.firstChild.insertAdjacentHTML('beforeend', '<p class="kf-read">已读</p>');
      kfPush({ agent: a });
      c.last = a;
    }, 900);
    return list;
  }
  $('kfChips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-q]');
    if (!b) return;
    var q = b.getAttribute('data-q');
    if (q === 'link') { NN.openSheet('kforder', b); return; }
    var qa = kfAnswer(q);
    kfAsk(qa[0], qa[1]);
  });
  function kfSend() {
    var v = kfInput.value.trim();
    if (!v) return;
    kfInput.value = '';
    $('page-kefu').classList.remove('has-text');
    kfAsk(v, '收到～客服正在为你查询，请稍候。');
  }
  kfInput.addEventListener('input', function () { setTyping($('page-kefu'), kfInput, !!kfInput.value.trim()); });
  kfInput.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); kfSend(); } });
  $('kfSend').addEventListener('click', kfSend);

  // 选择要咨询的订单
  var kfSel = FIRST, kfTab = 'all';
  function paintOrders() {
    each($('kfTabs').children, function (b) { b.classList.toggle('is-on', b.getAttribute('data-k') === kfTab); });
    var list = kfOrders().filter(function (o) { return kfTab === 'all' || o.kind === kfTab; });
    $('kfOpts').innerHTML = list.map(function (o) {
      return '<button class="kf-opt' + (o.id === kfSel ? ' is-on' : '') + '" data-o="' + o.id + '"><span class="rd"><img src="assets/icons/k-radio-on.svg" alt=""></span>' +
        '<span class="t">' + o.t + '</span><span class="s">' + o.s + '</span><span class="no">订单号 ' + o.no + '</span><span class="p">' + o.p + '</span>' +
        '<span class="st ' + (o.ok ? 'st-ok' : 'st-wait') + '">' + o.st + '</span></button>';
    }).join('');
    $('kfNone').classList.toggle('is-on', !list.length);
  }
  NN.hooks['sheet-kforder'] = { enter: function () { kfSel = kf.order; kfTab = 'all'; paintOrders(); var on = $('kfOpts').querySelector('.is-on'); $('kfOpts').scrollTop = on ? on.offsetTop - 80 : 0; } };
  $('kfTabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-k]');
    if (!b) return;
    kfTab = b.getAttribute('data-k');
    paintOrders();
  });
  $('kfOpts').addEventListener('click', function (e) {
    var b = e.target.closest('[data-o]');
    if (!b) return;
    kfSel = b.getAttribute('data-o');
    each($('kfOpts').children, function (x) { x.classList.toggle('is-on', x === b); });
  });
  $('kfOk').addEventListener('click', function () {
    NN.closeSheet(true);
    if (kfSel === kf.order) return;
    kf.order = kfSel;
    renderKefu(true);
    NN.toast('已关联新订单');
  });

  /* ---------- 7. 关注 / 粉丝 ---------- */
  var flTab = 'follow', flQuery = '', flUser = null;
  var flList = $('flList');
  function followUser(id) {
    USERS[id].iFollow = true;
    if (FOLLOW_ORDER.indexOf(id) < 0) FOLLOW_ORDER.unshift(id);
    window.dispatchEvent(new CustomEvent('nn:followchange'));
  }
  NM.isFollowing = function (id) { return !!(USERS[id] && USERS[id].iFollow); };
  NM.followingCount = function () { return Object.keys(USERS).filter(function (id) { return USERS[id].iFollow; }).length; };
  NM.setFollowing = function (id, on) {
    if (!USERS[id]) return;
    if (on) followUser(id); else { USERS[id].iFollow = false; window.dispatchEvent(new CustomEvent('nn:followchange')); }
    renderFl(); renderHd();
  };
  function openFollow(tab) { NM.flTab = tab; NN.go('follow'); }
  function renderFl() {
    var q = flQuery.trim();
    var ids = (flTab === 'follow' ? FOLLOW_ORDER : FANS_ORDER).filter(function (id) {
      var u = USERS[id];
      if (flTab === 'follow' ? !u.iFollow : !u.fan) return false;
      return !q || uname(id).indexOf(q) >= 0 || u.name.indexOf(q) >= 0;
    });
    flList.classList.toggle('is-fans', flTab === 'fans');
    flList.innerHTML = ids.map(function (id) {
      var u = USERS[id], btn;
      if (flTab === 'follow') btn = '<button class="fl-b ff-btn tap">' + (u.fan ? '互相关注' : '已关注') + '</button>';
      else btn = u.iFollow ? '<button class="fl-b ff-btn tap">互相关注</button>' : '<button class="fl-b ff-btn back tap">回关</button>';
      return '<div class="fl-row" data-u="' + id + '"><img class="av" src="' + img(u.av) + '" alt=""><p class="nm">' + esc(uname(id)) + '</p>' +
        '<p class="ds">' + esc(u.remark ? '昵称：' + u.name : u.desc) + '</p>' + btn +
        '<button class="fl-more tap" aria-label="更多"><img src="assets/icons/s-more.svg" alt=""></button></div>';
    }).join('');
    $('flNone').textContent = q ? '没有找到相关的人' : (flTab === 'follow' ? '还没有关注任何人' : '还没有粉丝');
    $('flNone').classList.toggle('is-on', !ids.length);
  }
  function setFlTab(t) {
    flTab = t;
    each(document.querySelectorAll('#page-follow .fl-tab'), function (b) { b.classList.toggle('is-on', b.getAttribute('data-t') === t); });
    $('flInd').style.transform = 'translate3d(' + (t === 'follow' ? 91 : 256.5) + 'px,0,0)';
    $('flScroll').scrollTop = 0;
    renderFl();
  }
  each(document.querySelectorAll('#page-follow .fl-tab'), function (b) {
    b.addEventListener('click', function () { setFlTab(b.getAttribute('data-t')); });
  });
  $('flSearch').addEventListener('input', function () { flQuery = $('flSearch').value; renderFl(); });
  NN.hooks.follow = {
    enter: function () {
      flQuery = '';
      $('flSearch').value = '';
      var ind = $('flInd');
      ind.style.transition = 'none';
      setFlTab(NM.flTab || 'follow');
      void ind.offsetWidth;
      ind.style.transition = '';
    },
    resume: renderFl
  };
  flList.addEventListener('click', function (e) {
    var row = e.target.closest('.fl-row');
    if (!row) return;
    var id = row.getAttribute('data-u'), b = e.target.closest('.fl-b, .fl-more');
    if (!b) { if (NM.openProfile) NM.openProfile(id); else chatWith(id); return; }   // 点人：进对方的社交主页
    if (b.classList.contains('back')) {                    // 回关
      NN.followFx(b, function () {
        followUser(id);
        b.classList.remove('back');
        b.textContent = '互相关注';
      }, true);
      NN.toast('已回关');
      return;
    }
    flUser = id;
    NN.openSheet('flact', b);
  });
  // 「···」弹层：更改备注 / 取消关注
  $('flActRemark').addEventListener('click', function () {
    NN.closeSheet(true);
    if (!flUser) return;
    $('flRemarkIn').value = USERS[flUser].remark || '';
    openDialog($('flRemark'));
    setTimeout(function () { $('flRemarkIn').focus(); }, 240);
  });
  $('flActUnf').addEventListener('click', function () {
    NN.closeSheet(true);
    if (!flUser) return;
    var id = flUser;
    if (NN.confirmUnfollow) NN.confirmUnfollow({ name: uname(id), av: img(USERS[id].av) }, function () { unfollowFromList(id); });   // 取消关注先确认
    else unfollowFromList(id);
  });
  function unfollowFromList(id) {
    USERS[id].iFollow = false;
    window.dispatchEvent(new CustomEvent('nn:followchange'));
    var row = flList.querySelector('.fl-row[data-u="' + id + '"]');
    if (flTab === 'follow' && row) { row.classList.add('is-gone'); setTimeout(renderFl, 230); }
    else renderFl();
    NN.toast('已取消关注');
  }
  $('flRemarkClr').addEventListener('click', function () { $('flRemarkIn').value = ''; $('flRemarkIn').focus(); });
  function saveRemark() {
    var v = $('flRemarkIn').value.trim();
    closeDialog($('flRemark'));
    if (!flUser) return;
    if (v) USERS[flUser].remark = v; else delete USERS[flUser].remark;
    renderFl();
    NN.toast(v ? '备注已更新' : '已清除备注');
  }
  $('flRemarkOk').addEventListener('click', saveRemark);
  $('flRemarkIn').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveRemark(); } });

  /* ---------- 8. 分享至 ---------- */
  // 分享内容 → 私信里的卡片（笔记 / 社交主页）；其他场景（群里点头像）只提示，不发卡片
  function shareCard(ctx) {
    var N = NN.notes;
    if (ctx && ctx.card) return ctx.card;                                  // 订单、活动：卡片内容由那一页自己给
    if (!ctx || !N) return null;
    if (ctx.kind === 'note') {
      var n = N.find(ctx.noteId);
      if (!n) return null;
      var cover = '';
      for (var i = 0; i < n.media.length; i++) if (n.media[i].type !== 'video') { cover = n.media[i].src; break; }
      return { kind: 'note', id: n.id, title: n.title, sub: '笔记 · ' + N.person(n.authorId).name, cover: cover };
    }
    if (ctx.kind === 'profile') {
      var p = N.person(ctx.profileId || N.state.profileId);
      return { kind: 'profile', id: p.id, title: p.name, sub: '社交主页 · ' + p.handle, cover: p.profileAvatar };
    }
    return null;
  }
  function shareBubble(card, i) {
    return '<div class="ch-bub ch-share" data-i="' + i + '"><button class="ch-share-card" data-share-open="' + esc(card.id) + '" data-share-kind="' + card.kind + '">' +
      (card.cover ? '<img class="' + (card.kind === 'profile' ? 'is-avatar' : '') + '" src="' + esc(card.cover) + '" alt="">' : '') +
      '<span><strong>' + esc(card.title) + '</strong><small>' + esc(card.sub) + '</small></span></button></div>';
  }
  function openShared(kind, id) {
    if (kind === 'order') { NN.orders.open(id); return; }
    if (kind === 'event') { if (NN.event) NN.event.open(id); return; }
    if (kind === 'deal') { NN.deals.openKey(id); return; }
    var N = NN.notes;
    if (!N) return;
    if (kind === 'note') { if (N.find(id)) N.open(id); else NN.toast('这篇笔记已不可见'); return; }
    if (kind === 'profile') N.profile(id);
  }
  // 找到（或新建）和某人的私信会话，不跳转
  function pmWith(uid) {
    var c = null;
    CHATS.forEach(function (x) { if (x.kind === 'pm' && x.user === uid && !c) c = x; });
    if (!c) c = { id: 'u-' + uid, name: uname(uid), av: USERS[uid].av, kind: 'pm', user: uid, time: '', msgs: [] };
    if (c.deleted) { c.deleted = false; c.msgs = []; }
    c.msgs = c.msgs || [];
    return c;
  }
  var shareWho = '', shareContext = null;
  var SHARE_TO = ['lin', 'jie', 'zhou', 'akai', 'qiao', 'yu'];
  function openShare(who, context) {
    shareWho = who || '';
    shareContext = context || null;
    $('shFriends').innerHTML = SHARE_TO.map(function (id) {
      return '<button class="tap" data-f="' + id + '"><img src="' + img(USERS[id].av) + '" alt=""><span>' + esc(uname(id)) + '</span></button>';
    }).join('');
    $('shFriends').scrollLeft = 0;
    document.getElementById('sheet-share').classList.toggle('is-card', !!(context && context.card));   // 分享订单、活动时，不出现「加黑名单 / 举报」
    NN.openSheet('share');
  }
  NM.openShare = openShare;
  NM.sendCard = function (uid, card) { pushMsg(pmWith(uid), { me: 1, share: card }); };
  $('shFriends').addEventListener('click', function (e) {
    var b = e.target.closest('[data-f]');
    if (!b) return;
    var uid = b.getAttribute('data-f'), card = shareCard(shareContext);
    NN.closeSheet();
    if (card) pushMsg(pmWith(uid), { me: 1, share: card });
    NN.toast('已分享给 ' + uname(uid));
  });
  document.querySelector('#sheet-share').addEventListener('click', function (e) {
    var b = e.target.closest('[data-share]');
    if (!b) return;
    var to = b.getAttribute('data-share');
    if (to === '私信好友') { NN.toast('点上方头像，直接私信分享给好友'); return; }
    NN.closeSheet();
    NN.toast('分享到' + to + '演示版暂未开放');
  });
  $('shBlock').addEventListener('click', function () { NN.closeSheet(); NN.toast(shareWho ? '已将「' + shareWho + '」加入黑名单' : '已加入黑名单'); });
  $('shReport').addEventListener('click', function () {
    NN.closeSheet();
    if (shareContext && shareContext.kind === 'note' && NN.notes) { NN.notes.report(shareContext.noteId); return; }
    NN.toast('举报演示版暂未开放');
  });

  renderHd();
  renderPm(false);
  showCat('pm');
})();
