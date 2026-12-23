/* =========================================================
   订单中心：订场、课包、报名、体旅、团购券，全部记在这一份里
   「我的行程」「我的订单」「我的报名」都从这里取，一处改了，其他地方跟着变
   纯前端演示：数据只在本次打开期间有效，刷新恢复示例；不会真的扣款
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, C = NN.clock;
  var I = 'assets/img/', O = 'assets/order/', subs = [], undo = [], serial = 0;

  /* 状态：pay 待付款 / use 待使用 / review 待评价 / done 已完成 / refund 退款中 / refunded 已退款 / refundfail 退款失败 / cancel 已取消 / expired 已过期 */
  function stamp(day, hm) { return day + ' ' + hm; }
  function no(day) { serial += 1; return 'NN' + day.replace(/-/g, '') + ('000' + serial).slice(-4); }
  function clockText(t) { return ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2); }

  function make(o) {
    var day = o.made ? o.made.slice(0, 10) : C.today;
    o.id = o.id || no(day);
    o.made = o.made || stamp(C.today, clockText(C.now()));
    o.off = o.off || 0;
    o.total = o.total || 0;
    o.pay = Math.round((o.total - o.off) * 100) / 100;
    o.way = o.way || '微信支付';
    o.img = o.img || I + ['venue-niuniu.jpg', 'venue-xingyue.jpg', 'trip-1.jpg', 'banner-football.jpg', '../venue/qingning-s.webp', '../venue/lvyin-s.webp', '../venue/xuejing-s.webp'][o.v || 0];   // 没带照片的订单用场馆自己的
    return o;
  }

  /* ---------- 示例订单（日期都按今天算；周末的几场放在上午，不会和晚上订的场撞时间） ---------- */
  var sat = C.next(6, 1), run = C.at(10), old = C.at(-5);
  var orders = [
    // 待付款
    { key: 'unpaid', kind: 'book', st: 'pay', name: '妞妞羽毛球馆', v: 0, sport: '羽毛球', court: '3号场', date: C.at(1), s: '16:00', e: '18:00', total: 100, off: 10,
      payEnd: C.now().getTime() + 795000 },
    { key: 'hold', kind: 'join', st: 'pay', name: '羽毛球新手欢乐局', sport: '羽毛球', group: '新手组', org: '牛牛', n: 12, cap: 12, place: '妞妞羽毛球馆', v: 0, addr: '浦东新区王桥路299号',
      date: C.at(4), s: '19:30', e: '21:30', km: 4.3, total: 45, img: O + 'badminton.webp', thumb: O + 'badminton-s.webp', payEnd: C.now().getTime() + 899000 },
    // 待使用（会出现在「我的行程」里）
    { key: 'first', kind: 'book', st: 'use', name: '浦发银行东方体育中心', v: 2, sport: '羽毛球', court: '2号场', date: C.at(1), s: '19:00', e: '21:00', km: 1.2, total: 116, off: 10,
      img: I + 'trip-1.jpg', card: I + 'trip-card-bg-1.jpg', made: stamp(C.at(-1), '20:16') },
    { kind: 'book', st: 'use', name: '三林体育场', sport: '足球', court: '1号场', addr: '浦东新区上南路1249号', date: C.at(3), s: '15:00', e: '17:00', km: 2.8, total: 240, off: 10,
      img: I + 'trip-2.jpg', made: stamp(C.at(-2), '12:08') },
    { kind: 'book', st: 'use', name: '源深体育中心', v: 3, sport: '网球', court: '1号场', date: C.at(5), s: '20:00', e: '22:00', km: 4.5, total: 90,
      img: I + 'act-tennis.jpg', made: stamp(C.at(-2), '21:40') },
    { kind: 'book', st: 'use', name: '星跃篮球馆', v: 1, sport: '篮球', court: '2号场', date: C.at(8), s: '18:00', e: '20:00', km: 2.1, total: 160, off: 10,
      img: I + 'venue-xingyue.jpg', made: stamp(C.at(-3), '09:52') },
    { key: 'run', chat: true, kind: 'join', st: 'use', name: C.week(run) + '滨江夜跑', sport: '跑步', group: '轻松组', org: '小乔', n: 14, cap: 20, place: '徐汇滨江跑道', addr: '徐汇区龙腾大道3398号',
      date: run, s: '19:30', e: '21:00', km: 5.6, total: 29, img: I + 'act-run.jpg', made: stamp(C.at(-3), '22:05') },
    { key: 'later', kind: 'book', st: 'use', name: '妞妞羽毛球馆', v: 0, sport: '羽毛球', court: '3号场', date: C.at(12), s: '16:00', e: '18:00', km: 4.3, total: 100, off: 10,
      img: I + 'venue-niuniu.jpg', made: stamp(C.at(-4), '11:30') },
    { key: 'badminton', chat: true, kind: 'join', st: 'use', name: '周末羽毛球 · 快乐挥拍', sport: '羽毛球', group: '轻对抗组', org: '牛牛', n: 12, cap: 16, place: '唐镇体育公园 · 羽毛球馆', addr: '浦东新区唐镇顾唐路1688号',
      date: sat, s: '10:00', e: '12:00', km: 4.8, total: 39, img: 'assets/mine/draft-cover.webp', made: stamp(C.at(-4), '19:12') },
    { key: 'easy', chat: true, kind: 'join', st: 'use', name: '轻松局 全场免费 找搭子', sport: '羽毛球', group: '组局', org: '阿凯', n: 7, cap: 8, place: '妞妞羽毛球馆', addr: '浦东新区王桥路299号', v: 0,
      date: C.next(0, 1), s: '10:00', e: '12:00', km: 4.3, total: 0, img: I + 'act-badminton.jpg', made: stamp(C.at(-1), '10:35') },
    { key: 'relay', chat: true, kind: 'join', st: 'use', name: '周末羽毛球多人转', sport: '羽毛球', group: '混双组', org: '同金体育中心', n: 16, cap: 16, place: '同金体育中心', addr: '浦东新区金桥路666号',
      date: C.add(sat, 7), s: '09:30', e: '12:30', km: 5.2, total: 59, img: I + 'act-badminton-cover.jpg', made: stamp(C.at(-1), '10:31') },
    // 团购券、课包、体旅
    { kind: 'deal', st: 'use', name: '妞妞羽毛球馆', v: 0, sport: '羽毛球', pack: '新人体验卡', count: 1, until: C.at(27), total: 39.6, img: I + 'venue-niuniu.jpg', made: stamp(C.at(-3), '11:45') },
    { kind: 'course', st: 'use', name: '工作日上班族解压包', pack: '6 节进阶小班课 + 4 张 2 小时场馆畅打券', sport: '羽毛球', place: '妞妞羽毛球馆', v: 0, addr: '浦东新区王桥路299号',
      left: '6 节课 · 4 张券', lessons: [6, 6], rule: '每次 90 分钟 · 请提前联系教练预约', until: C.at(58), total: 498, off: 30, img: O + 'course-adv.webp', made: stamp(C.at(-6), '20:31') },
    { kind: 'course', st: 'use', name: '羽毛球基础提升课', pack: '10 节基础小班课', sport: '羽毛球', place: '妞妞羽毛球馆', v: 0, addr: '浦东新区王桥路299号',
      left: '8 节课', lessons: [8, 10], rule: '每次 90 分钟 · 请提前联系教练预约', until: C.at(45), total: 880, img: O + 'course-adv.webp', made: stamp(C.at(-45), '20:12') },
    { kind: 'course', st: 'use', name: '网球入门训练营', pack: '8 节双人课', sport: '网球', place: '徐汇网球中心', addr: '徐汇区龙吟路1号',
      left: '6 节课', lessons: [6, 8], rule: '每次 60 分钟 · 使用规则以购课约定为准', until: C.at(76), total: 960, img: O + 'course-pt.webp', made: stamp(C.at(-33), '12:36') },
    { kind: 'tour', st: 'use', name: '上海滴水湖骑行之旅', pack: '滴水湖环湖骑行 + 旅店住宿', sport: '骑行', org: '牛牛', n: 6, cap: 12, place: '滴水湖地铁站 1 号口', addr: '浦东新区环湖西一路',
      date: C.next(6, 15), s: '08:30', e: '17:30', km: 58, total: 399, img: O + 'ride.webp', thumb: O + 'ride-s.webp', made: stamp(C.at(-7), '09:18') },
    // 已结束
    { key: 'nightrun', kind: 'join', st: 'review', name: '追着晚风，跑过西岸', sport: '跑步', group: '轻松组', org: '阿林', n: 26, cap: 30, place: '西岸滨江 · 龙腾大道集合', addr: '徐汇区龙腾大道2350号',
      date: old, s: '19:00', e: '20:30', km: 3.4, total: 0, img: 'assets/mine/activity-cover.webp', made: stamp(C.at(-9), '18:26') },
    { kind: 'book', st: 'review', name: '前滩体育公园', sport: '足球', court: '3号场', note: '五人制', addr: '浦东新区东育路168号', date: C.prev(0, -8), s: '18:00', e: '20:00', km: 3.3, total: 260, off: 10,
      img: I + 'banner-football.jpg', made: stamp(C.at(-18), '10:44') },
    { kind: 'book', st: 'done', name: '世纪公园网球场', sport: '网球', court: '2号场', addr: '浦东新区锦绣路1001号', date: C.prev(6, -15), s: '09:00', e: '11:00', km: 6.1, total: 120, off: 10,
      img: I + 'act-tennis.jpg', made: stamp(C.at(-24), '15:20'), review: { star: 5, tags: ['场地好', '停车方便'], text: '场地平整，球网很新，周末早上人不多，打得很过瘾。', at: C.at(-12) } },
    { kind: 'join', st: 'review', name: '周末匹克球对抗赛', sport: '匹克球', group: '混双组', org: '牛牛', n: 12, cap: 12, place: '闵行体育公园 · 匹克球馆', addr: '闵行区新镇路456号',
      date: C.prev(0, -9), s: '16:00', e: '18:00', km: 9.6, total: 58, img: O + 'pickle.webp', thumb: O + 'pickle-s.webp', made: stamp(C.at(-19), '12:40') },
    { kind: 'course', st: 'review', name: '1v1 深度进阶私教包', pack: '5 节一对一私教课，已全部上完', sport: '羽毛球', place: '妞妞羽毛球馆', v: 0, addr: '浦东新区王桥路299号',
      left: '已上完 5 节', lessons: [0, 5], rule: '课时已用完 · 可以去评价教练', until: C.at(12), total: 899, off: 50, img: O + 'course-pt.webp', made: stamp(C.at(-46), '18:02') },
    { kind: 'tour', st: 'review', name: '上海雷鸣山徒步青旅', pack: '雷鸣山徒步 + 旅店住宿', sport: '徒步', org: '牛牛', n: 12, cap: 12, place: '雷鸣山景区东门', addr: '松江区佘山镇',
      date: C.prev(6, -22), s: '08:00', e: '17:00', km: 41, total: 329, img: O + 'hike.webp', thumb: O + 'hike-s.webp', made: stamp(C.at(-36), '21:07') },
    // 退款 / 售后、已取消、已过期
    { kind: 'course', st: 'refund', name: '周末网球入门包', pack: '4 节入门小班课 + 球拍借用', sport: '网球', place: '源深体育中心', v: 3, addr: '浦东新区源深路655号',
      left: '还没开课', until: C.at(40), total: 328, back: 328, img: O + 'course-adv.webp', made: stamp(C.at(-8), '13:26'), askAt: stamp(C.at(-1), '16:20') },
    { key: 'refunded', kind: 'book', st: 'refunded', name: '妞妞羽毛球馆', v: 0, sport: '羽毛球', court: '4号场', date: C.at(2), s: '21:00', e: '22:00', km: 4.3, total: 50,
      img: I + 'venue-niuniu.jpg', made: stamp(C.at(-5), '21:33'), back: 50, askAt: stamp(C.at(-2), '18:05'), refundAt: stamp(C.ago('09:40').slice(0, 2) === '今天' ? C.today : C.at(-1), '09:40') },
    { kind: 'book', st: 'refundfail', name: '源深体育中心', v: 3, sport: '足球', court: '2号场', date: C.at(-3), s: '19:00', e: '21:00', km: 4.5, total: 90, back: 90, img: I + 'banner-football.jpg',
      made: stamp(C.at(-12), '10:12'), askAt: stamp(C.at(-7), '09:30') },
    { kind: 'book', st: 'cancel', name: '星跃篮球馆', v: 1, sport: '篮球', court: '1号场', date: C.at(-4), s: '19:00', e: '20:00', km: 2.1, total: 80, img: I + 'venue-xingyue.jpg', made: stamp(C.at(-11), '22:18'), why: '你已取消订单，场地名额已释放' },
    { kind: 'deal', st: 'expired', name: '妞妞羽毛球馆', v: 0, sport: '羽毛球', pack: '双人畅打 2 小时', count: 1, until: C.at(-14), total: 88, back: 88, img: I + 'venue-niuniu.jpg', made: stamp(C.at(-44), '12:55') },
    { kind: 'course', st: 'expired', name: '篮球基础小班课 4 节', pack: '4 节 4–6 人小班课', sport: '篮球', place: '星跃篮球馆', v: 1, deal: '1-base',
      left: '1 节没上', lessons: [1, 4], rule: '每节 90 分钟 · 请提前联系教练预约', until: C.at(-12), total: 399, back: 99.75, img: I + 'banner-basketball.jpg', made: stamp(C.at(-72), '19:26') }
  ].map(make);

  /* ---------- 自动变化：过了结束时间 → 待评价；过了付款时间 → 自动取消 ---------- */
  function tick() {
    var hit = false, now = C.now().getTime();
    orders.forEach(function (o) {
      if (o.st === 'use' && o.date && o.e && C.past(o.date, o.e)) { o.st = o.wait ? 'cancel' : 'review'; if (o.wait) o.why = '候补没有排到，报名费已原路退回'; hit = true; }
      if (o.st === 'pay' && o.payEnd && now >= o.payEnd) { undo.forEach(function (fn) { fn(o); }); o.st = 'cancel'; o.why = '超时未支付，订单已自动取消'; hit = true; }
    });
    return hit;
  }
  function emit() { subs.forEach(function (fn) { fn(); }); }
  function all() { tick(); return orders; }
  function get(id) { return all().filter(function (o) { return o.id === id; })[0]; }
  function byKey(key) { return all().filter(function (o) { return o.key === key; })[0]; }
  function add(o) { o = make(o); orders.unshift(o); emit(); return o; }
  function set(id, patch) { var o = get(id); if (!o) return null; for (var k in patch) o[k] = patch[k]; emit(); return o; }

  /* 现在申请退款能退多少：开场前 24 小时以上全额；24 小时内收 20% 手续费；开始后不能退。课包、团购券没用过就全额 */
  function refundOf(o) {
    if (o.kind === 'course') {
      var l = o.lessons || [1, 1], part = l[0] < l[1];
      return { ok: l[0] > 0, back: Math.round(o.pay * l[0] / l[1] * 100) / 100, fee: 0, rule: !l[0] ? '课时已经用完，不能再退款' : part ? '按没上的 ' + l[0] + ' 节课退款' : '还没开始上课，可以全额退款' };
    }
    if (o.kind === 'deal') return { ok: true, back: o.pay, fee: 0, rule: '未使用随时退，过期自动退' };
    var end = C.when(o.date, o.s).getTime() - 864e5, now = C.now().getTime(), day = C.add(o.date, -1);
    if (now >= end + 864e5) return { ok: false, back: 0, fee: 0, rule: '已经开始了，不能再退款' };
    if (o.wait) return { ok: true, back: o.pay, fee: 0, rule: '候补没有排到前，随时全额退' };
    if (now < end) return { ok: true, back: o.pay, fee: 0, free: true, rule: C.cn(day) + ' ' + o.s + ' 前全额退款' };
    var fee = Math.round(o.pay * 20) / 100;
    return { ok: true, back: Math.round((o.pay - fee) * 100) / 100, fee: fee, rule: '离开始不到 24 小时，收 20% 手续费' };
  }
  /* 券码：由订单编号算出来，同一张订单每次打开都一样 */
  function code(o) {
    var n = 7, s = '', i;
    for (i = 0; i < o.id.length; i++) n = (n * 31 + o.id.charCodeAt(i)) % 999983;
    for (i = 0; i < 12; i++) { n = (n * 48271 + 11) % 2147483647; s += n % 10; }
    return s.slice(0, 4) + ' ' + s.slice(4, 8) + ' ' + s.slice(8);
  }

  /* 取消：付过钱的走退款，没付钱的直接取消。名额怎么还回去，由各模块用 onCancel 登记 */
  function cancel(id, why) {
    var o = get(id);
    if (!o || (o.st !== 'use' && o.st !== 'pay')) return null;
    var paid = o.st === 'use' && o.pay > 0;
    undo.forEach(function (fn) { fn(o); });
    return set(id, paid ? { st: 'refund', back: refundOf(o).back, askAt: stamp(C.today, clockText(C.now())), why: why || '' } : { st: 'cancel', why: why || '' });
  }

  /* ---------- 我的行程：有具体日期的订场、报名（候补中的还不算） ---------- */
  function when(o) { return o.date + ' ' + o.s; }
  function trips() {
    var rows = all().filter(function (o) { return o.date && !o.wait && (o.st === 'use' || o.st === 'review' || o.st === 'done') && o.kind !== 'course' && o.kind !== 'deal'; });
    var up = rows.filter(function (o) { return o.st === 'use'; }).sort(function (a, b) { return when(a) < when(b) ? -1 : 1; });
    var end = rows.filter(function (o) { return o.st !== 'use'; }).sort(function (a, b) { return when(a) < when(b) ? 1 : -1; });
    return { up: up, end: end };
  }

  NN.store = {
    all: all, get: get, byKey: byKey, add: add, set: set, cancel: cancel, trips: trips, emit: emit,
    onCancel: function (fn) { undo.push(fn); }, refundOf: refundOf, code: code,
    on: function (fn) { subs.push(fn); },
    /* 这家场馆这一天有没有订过（日历上标「已约」） */
    booked: function (v, date) { return all().some(function (o) { return o.kind === 'book' && o.v === v && o.date === date && o.st === 'use'; }); },
    stamp: function () { return stamp(C.today, clockText(C.now())); }
  };
})();
