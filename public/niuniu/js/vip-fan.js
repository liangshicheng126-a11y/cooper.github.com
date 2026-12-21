/* =========================================================
   会员中心 ·「权益卡」栏：卡包彩虹叠卡弹性展开（Wallet Stacked Cards Fan）
   由 vip.js 在切到「权益卡」时调用 NN.vipFan.show()，切走时 NN.vipFan.hide()
   动效移植自参考实现 wallet-stacked-cards-fan.swift（SwiftUI）：
   · 弹簧（刚度 k、阻尼 c）、逐张错开的刚度、240Hz 子步积分、
     下拉阻尼曲线、选中时的缩放冲量、面板与列表的错峰出现 —— 数值全部原样保留；
   · 去掉了参考里「无人操作时自动演示」的部分（自动下拉/点卡、假手指圆点、
     停手 3.2 秒自动收起、4.1 秒后重播），只响应真实操作。
   · 唯一按 niuniu 版面调整的是尺寸：卡片高度按权益卡图片比例（345:138），
     叠卡起点对齐 Figma（第一张卡 y=147）。
   · 场馆多了以后（2026-12-12）：整叠卡改为从屏幕底部往上叠，往上滑 = 弹性扇形向上展开
     （参考里是顶部往下拉；方向整体倒过来，弹簧/阻尼/错开系数不变，按「离底部第几张」计算）；
     卡多时往下拖可以翻看上面的卡（带惯性），翻到头再往下拖 = 收紧；权益明细统一用牛牛品牌色。
   · 两种摆放：show('tab') 占满「权益卡」标签页（2026-12-12 改为每张卡完整显示、上下排开不重叠，
     可上下滑动；顶部往下拉时卡片间距弹性拉开）；
     show('embed') 放在「会员卡」页余额卡片下方（和参考一样从上往下叠，在顶部往下拉展开），
     整页（会员卡 + 余额 + 叠卡）跟着手指一起滑，往上滑可以看到更多的卡。
   · 新场馆卡面：img 为空时用代码画的占位卡面；拿到正式卡面图后，
     放到 assets/vip/ 并把对应卡片的 img 改成图片路径即可。
   · 统一卡面（2026-12-15）：卡面图只放插画、不带字（assets/vip/face/，按 1029×516 即 2:1 导出），
     logo、卡名、有效期、权益角标、卡号、规则/明细全部由代码写，每张卡位置、字号一样；
     所有卡统一 2:1；卡名和有效期都在顶部 58px 内（叠起来时露出的那一条）；
     已过期的卡排到最后、画面变灰、标「已过期」，会员卡页余额里的权益卡数量只算没过期的。
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var page = document.getElementById('page-vip');
  if (!NN || !page) return;

  /* ---------- 数据 ---------- */
  var ICON = {
    coach: '<circle cx="12" cy="7" r="3.2"/><path d="M5 21v-1a7 7 0 0 1 14 0v1"/>',
    gear: '<path d="M8 3l4 2 4-2 4 4-3 3v11H7V10L4 7z"/>',
    house: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M12 8v13M5 13v8h14v-8M12 8C10 4 7 4 7 6s3 2 5 2zm0 0c2-4 5-4 5-2s-3 2-5 2z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    meal: '<path d="M5 3v8a3 3 0 0 0 6 0V3M8 3v18M17 3c-2 2-2 6 0 8v10"/>',
    court: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M12 6v12M3 12h4M17 12h4"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M8 21h8M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/>',
    drink: '<path d="M7 3h10l-1.5 18h-7zM7.5 8h9"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    waves: '<path d="M2 9c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2M2 16c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
    drop: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',
    dumbbell: '<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>',
    chart: '<path d="M4 20V11M10 20V4M16 20v-7M2 20h20"/>',
    lotus: '<circle cx="12" cy="5" r="2.2"/><path d="M12 8v6M7 11l5 1 5-1M4 19c3-1.2 5-3 8-3s5 1.8 8 3"/>',
    mountain: '<path d="M3 20l6-10 4 6 3-4 5 8z"/>',
    paddle: '<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    whistle: '<path d="M3 10h11a5 5 0 1 1-5 5H3zM14 10l6-4"/>',
    users: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20a6 6 0 0 1 12 0M15 20a4.5 4.5 0 0 1 6.5-4"/>'
  };
  /* 卡面右上角的运动图标（24×24 线性，和原来的角标图标同粗细；2026-12-21 起每张卡用自己的运动） */
  var SPORT = {
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 6l2.5-1.5M9.5 19.5 12 18l2.5 1.5M4.3 10.3l2.6-.1-1.3-2.4M19.7 13.7l-2.6.1 1.3 2.4M4.3 13.7l2.6.1-1.3 2.4M19.7 10.3l-2.6-.1 1.3-2.4"/>',
    basketball: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 5.7c2.3 1.6 3.7 3.8 3.7 6.3s-1.4 4.7-3.7 6.3M18.4 5.7c-2.3 1.6-3.7 3.8-3.7 6.3s1.4 4.7 3.7 6.3"/>',
    badminton: '<path d="M9.2 16.5 5.5 3.5h13l-3.7 13M12 3.5v13M7.4 10h9.2M9 16.5h6v1.2a3 3 0 0 1-6 0z"/>',
    swim: '<circle cx="17" cy="6.5" r="2"/><path d="M3.5 12.5 9 8.5l3.5 3 2.5-1.5M2 16.5c1.7 0 1.7-1.3 3.3-1.3s1.7 1.3 3.4 1.3 1.6-1.3 3.3-1.3 1.7 1.3 3.3 1.3 1.7-1.3 3.4-1.3 1.6 1.3 3.3 1.3M2 20.5c1.7 0 1.7-1.3 3.3-1.3s1.7 1.3 3.4 1.3 1.6-1.3 3.3-1.3 1.7 1.3 3.3 1.3 1.7-1.3 3.4-1.3 1.6 1.3 3.3 1.3"/>',
    tennis: '<ellipse cx="9.5" cy="9.5" rx="5.2" ry="6.4" transform="rotate(-45 9.5 9.5)"/><path d="M6.2 6.2l6.6 6.6M9.5 4.8l-4.7 4.7M14.2 9.5l-4.7 4.7M13.6 13.6 20 20"/><circle cx="19" cy="5" r="2"/>',
    football: '<circle cx="12" cy="12" r="9"/><path d="M12 8.2l3.6 2.6-1.4 4.2H9.8l-1.4-4.2zM12 3v5.2M15.6 10.8l4.9-1.6M14.2 15l3 4.1M9.8 15l-3 4.1M8.4 10.8 3.5 9.2"/>',
    gym: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
    yoga: '<circle cx="12" cy="4.6" r="2"/><path d="M12 7.8V16M12 9.8c-2.2.4-3.8 2-4.8 4.4l2.3.6M12 9.8c2.2.4 3.8 2 4.8 4.4l-2.3.6M4.5 19.5h15c-1.6-2.2-4.4-3.4-7.5-3.4s-5.9 1.2-7.5 3.4z"/>',
    climb: '<path d="M2.5 20.5 9 9.5l4 6.5 2.8-4 5.7 8.5zM9 9.5V3.5l4 1.6-4 1.6"/>',
    pingpong: '<circle cx="9.5" cy="10" r="6.5"/><path d="M14.2 14.5 19 19.3"/><circle cx="19" cy="6" r="2"/>',
    pickle: '<rect x="4.5" y="2.5" width="10" height="12.5" rx="4.5"/><path d="M9.5 15v6"/><circle cx="18" cy="17.5" r="3.2"/><path d="M17.2 16.6h.01M18.9 18.4h.01"/>',
    archery: '<circle cx="10.5" cy="13.5" r="7.5"/><circle cx="10.5" cy="13.5" r="3.5"/><path d="M10.5 13.5 20.5 3.5M17 3.5h3.5V7"/>'
  };
  /* 卡面上的大号运动图形（占位卡面用） */
  var ART = {
    swim: '<path d="M4 30c4 0 4-4 8-4s4 4 8 4 4-4 8-4 4 4 8 4 4-4 8-4M4 40c4 0 4-4 8-4s4 4 8 4 4-4 8-4 4 4 8 4 4-4 8-4"/><circle cx="34" cy="12" r="4"/><path d="M12 22l10-8 8 6 6-4"/>',
    tennis: '<circle cx="24" cy="24" r="18"/><path d="M9 12c8 5 8 19 0 24M39 12c-8 5-8 19 0 24"/>',
    football: '<circle cx="24" cy="24" r="18"/><path d="M24 14l8 6-3 9h-10l-3-9zM24 6v8M32 20l8-3M29 29l5 7M19 29l-5 7M16 20l-8-3"/>',
    gym: '<path d="M6 19v10M11 14v20M37 14v20M42 19v10M11 24h26"/>',
    yoga: '<circle cx="24" cy="9" r="4"/><path d="M24 14v12M14 20l10 3 10-3M8 38c6-2.5 10-6 16-6s10 3.5 16 6"/>',
    climb: '<path d="M4 42l14-24 8 12 6-8 12 20z"/><circle cx="30" cy="12" r="2.5"/><circle cx="20" cy="8" r="2"/><circle cx="38" cy="22" r="2"/>',
    pingpong: '<circle cx="19" cy="19" r="12"/><path d="M28 28l12 12"/><circle cx="38" cy="10" r="3.5"/>',
    pickle: '<rect x="10" y="6" width="20" height="24" rx="9"/><path d="M20 30v12"/><circle cx="36" cy="34" r="5"/><circle cx="35" cy="32.5" r=".8"/><circle cx="37.5" cy="35" r=".8"/>',
    archery: '<circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="11"/><circle cx="24" cy="24" r="4"/><path d="M24 24L44 4M38 4h6v6"/>'
  };
  var NOTES_GENERIC = [
    '权益卡仅限本人使用，不可转赠、不可兑换现金。',
    '场地、课程等需提前在「牛牛运动」小程序预约，高峰时段名额有限，先约先得。',
    '权益仅限有效期内使用，逾期自动失效；最终解释权归牛牛运动所有。'
  ];
  var SHIELD = ['shield', '运动保险', '单次活动意外险', '已含'];
  var DRINK = ['drink', '饮品补给', '运动饮料每次 1 瓶', '赠'];
  function venue(o) { o.notes = o.notes || NOTES_GENERIC; o.glow = o.glow || o.c1; return o; }
  var CARDS = [
    venue({ name: '牛牛雪怪权益卡', sport: 'snow', detail: 'vipbenefit', img: 'assets/vip/face/benefit-snow.jpg', c1: '#7EC8FF', c2: '#2F6FB5', until: '2026-12-01', no: '6058',
      glow: '#7EC8FF', slogan: '雪季畅玩 · 一卡尽享',
      rows: [
        ['coach', '专业教练', '10 年以上教龄教练指导', '9.1折'],
        ['gear', '雪具租赁', '雪板、雪服、头盔等 12 件套', '6.1折'],
        ['house', '住滑套餐', '住宿 + 滑雪一站式', '9.5折'],
        ['gift', '文创周边', '限定滑雪主题周边', '赠'],
        ['shield', '安全保障', '含滑雪相关保险', '已含'],
        ['meal', '酒店早餐', '热食、饮品、点心齐全', '已含']
      ],
      notes: [
        '权益卡仅限本人使用，不可转赠、不可兑换现金；可用雪场及权益细则以小程序页面公示为准。',
        '雪票、住宿等需提前在「牛牛运动」小程序预约，高峰时段名额有限，先约先得。',
        '雪具租赁、餐饮折扣等权益仅限雪季有效期内使用，逾期自动失效。',
        '如遇极端天气、雪场临时关闭等不可抗力，可按平台规则申请延期或赔付。',
        '本次活动为限时活动，结束时间以实际告知为准；权益最终解释权归牛牛运动所有。'
      ] }),
    venue({ name: '篮球权益卡', sport: 'basketball', img: 'assets/vip/face/benefit-basketball.jpg', c1: '#F08A3C', c2: '#7A3A12', until: '2027-11-16', no: '6073', glow: '#FFB061', slogan: '约球不愁 · 场场有份',
      rows: [['court', '场地预订', '合作篮球馆全时段', '9折'], ['coach', '专业陪练', '教练一对一陪练', '8.5折'], ['ball', '装备租借', '篮球、护具免费借用', '免费'], ['trophy', '赛事报名', '牛牛赛事优先报名', '优先'], SHIELD, DRINK] }),
    venue({ name: '羽毛球权益卡', sport: 'badminton', img: 'assets/vip/face/benefit-badminton.jpg', c1: '#5FC79A', c2: '#1E6B52', until: '2027-11-16', no: '6091', glow: '#7FE0B0', slogan: '挥拍自由 · 越打越省',
      rows: [['court', '场地预订', '合作羽毛球馆全时段', '9折'], ['coach', '教练课程', '基础到进阶团课', '8.8折'], ['ball', '比赛用球', '每月赠送 1 筒用球', '赠'], ['clock', '黄金时段', '晚间高峰时段优先约', '优先'], SHIELD, DRINK] }),
    /* ---- 以下为新场馆：img 为空 = 代码画的占位插画，拿到正式卡面图（不带字）后填图片路径 ---- */
    venue({ name: '游泳权益卡', sport: 'swim', img: 'assets/vip/face/benefit-swim.jpg', art: 'swim', c1: '#2AA7E0', c2: '#0B4F93', until: '2027-12-20', no: '6127', slogan: '畅游一夏 · 随到随游',
      rows: [['waves', '泳池入场', '合作泳馆单次入场', '9折'], ['coach', '游泳教练', '成人 / 儿童私教课', '8.8折'], ['key', '储物柜', '恒温更衣区储物柜', '免费'], ['drop', '淋浴毛巾', '每次赠送 1 条毛巾', '赠'], SHIELD, DRINK] }),
    venue({ name: '网球权益卡', sport: 'tennis', img: 'assets/vip/face/benefit-tennis.jpg', art: 'tennis', c1: '#9FB82C', c2: '#3E7A25', until: '2027-11-30', no: '6138', slogan: '红土硬地 · 一卡通打',
      rows: [['court', '场地预订', '室内外网球场全时段', '9折'], ['coach', '网球陪练', '教练陪打 1 小时', '8.5折'], ['paddle', '球拍租借', '专业球拍免费借用', '免费'], ['clock', '发球机练习', '发球机按小时计', '8折'], SHIELD, DRINK] }),
    venue({ name: '足球权益卡', sport: 'football', img: 'assets/vip/face/benefit-football.jpg', art: 'football', c1: '#34A35A', c2: '#165233', until: '2027-12-31', no: '6142', slogan: '五人七人 · 随时开踢',
      rows: [['court', '场地预订', '5 / 7 / 11 人制球场', '9折'], ['trophy', '赛事报名', '牛牛联赛优先报名', '优先'], ['users', '队服背心', '对抗背心免费借用', '免费'], ['whistle', '裁判服务', '专业裁判按场预约', '8.5折'], SHIELD, DRINK] }),
    venue({ name: '健身权益卡', sport: 'gym', img: 'assets/vip/face/benefit-gym.jpg', art: 'gym', c1: '#4A4A58', c2: '#121216', until: '2027-12-31', no: '6155', slogan: '练出状态 · 随练随走',
      rows: [['dumbbell', '健身房入场', '合作健身房单次入场', '8折'], ['coach', '私教体验', '每月 1 节私教体验课', '赠'], ['chart', '体测评估', '体脂、围度专业体测', '免费'], ['key', '储物柜', '更衣区储物柜', '免费'], SHIELD, DRINK] }),
    venue({ name: '瑜伽权益卡', sport: 'yoga', img: 'assets/vip/face/benefit-yoga.jpg', art: 'yoga', c1: '#D98FB2', c2: '#7552B0', until: '2027-12-31', no: '6163', slogan: '舒展身心 · 每周一练',
      rows: [['lotus', '瑜伽团课', '流瑜伽、阴瑜伽等团课', '8.5折'], ['coach', '私教课程', '一对一体式调整', '9折'], ['gear', '瑜伽垫租借', '瑜伽垫、瑜伽砖免费用', '免费'], ['drop', '淋浴毛巾', '课后淋浴赠毛巾', '赠'], SHIELD, ['drink', '饮品补给', '课后花草茶 1 杯', '赠']] }),
    venue({ name: '攀岩权益卡', sport: 'climb', img: 'assets/vip/face/benefit-climb.jpg', art: 'climb', c1: '#E08245', c2: '#7A3E22', until: '2027-12-31', no: '6171', slogan: '向上一步 · 越爬越勇',
      rows: [['mountain', '抱石入场', '室内抱石馆单次入场', '9折'], ['coach', '定级课程', '新手入门与定级课', '8.5折'], ['gear', '攀岩鞋租借', '攀岩鞋、粉袋免费借用', '免费'], ['gift', '镁粉', '每次赠送镁粉 1 份', '赠'], ['shield', '安全保障', '含攀岩专项意外险', '已含'], DRINK] }),
    venue({ name: '乒乓球权益卡', sport: 'pingpong', img: 'assets/vip/face/benefit-pingpong.jpg', art: 'pingpong', c1: '#E2474E', c2: '#7E1B2A', until: '2027-12-31', no: '6184', slogan: '小球大乐 · 随约随打',
      rows: [['court', '球台预订', '合作球馆全时段球台', '9折'], ['coach', '教练陪练', '多球训练与陪练', '8.5折'], ['paddle', '球拍租借', '成品拍免费借用', '免费'], ['clock', '发球机练习', '发球机按小时计', '8折'], SHIELD, DRINK] }),
    venue({ name: '匹克球权益卡', sport: 'pickle', img: '', art: 'pickle', c1: '#3FC3B4', c2: '#1A5F82', until: '2027-11-16', no: '6196', slogan: '新手友好 · 一学就会',
      rows: [['court', '场地预订', '匹克球场全时段', '9折'], ['coach', '入门课程', '每月赠送 1 节入门课', '赠'], ['paddle', '球拍租借', '球拍、用球免费借用', '免费'], ['users', '约球匹配', '同水平球友优先匹配', '优先'], SHIELD, DRINK] }),
    venue({ name: '射箭权益卡', sport: 'archery', img: 'assets/vip/face/benefit-archery.jpg', art: 'archery', c1: '#D2A64B', c2: '#6E4E17', until: '2027-12-31', no: '6203', slogan: '一箭入心 · 专注当下',
      rows: [['target', '射箭体验', '室内射箭馆单次体验', '9折'], ['coach', '教练指导', '持证教练一对一指导', '8.5折'], ['gear', '弓箭护具', '反曲弓、护臂免费借用', '免费'], ['gift', '靶纸纪念', '每次赠送成绩靶纸', '赠'], ['shield', '安全保障', '含场馆安全保险', '已含'], DRINK] })
  ];
  /* 权益明细统一用牛牛品牌色（设计规范：--brand / --brand-emphasis） */
  var TINT = '#5C7010', TINT_SOFT = 'rgba(207, 244, 52, 0.32)';
  /* 过期的卡排到最后（按看页面当天的日期判断，有效期当天还算有效） */
  var TODAY = (function () { var d = new Date(); function p(n) { return (n < 10 ? '0' : '') + n; } return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); })();
  CARDS.forEach(function (c) { c.expired = c.until < TODAY; });
  CARDS = CARDS.filter(function (c) { return !c.expired; }).concat(CARDS.filter(function (c) { return c.expired; }));
  var VALID = CARDS.filter(function (c) { return !c.expired; }).length;
  function untilText(c) { return c.expired ? '已于 ' + c.until + ' 过期' : '有效期至 ' + c.until; }
  var N = CARDS.length;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function clamp01(v) { return clamp(v, 0, 1); }

  /* ---------- 物理模型（与参考 Spring1D 完全一致：半隐式欧拉） ---------- */
  function Spring(x) { this.x = x || 0; this.v = 0; }
  Spring.prototype.step = function (target, k, c, dt) {
    var a = -k * (this.x - target) - c * this.v;
    this.v += a * dt;
    this.x += this.v * dt;
  };

  var m = {
    ys: [], scales: [], sheet: new Spring(0),
    W: 375, H: 812, top: 91,
    selected: null, lastSelected: 0, pull: 0,
    scroll: 0, scrollV: 0, saved: 0,   // 叠卡区滚动（卡多时），选中卡片期间暂存
    inited: false
  };
  for (var i = 0; i < N; i++) { m.ys.push(new Spring(0)); m.scales.push(new Spring(1)); }

  function cardW() { return m.W - 32; }
  function cardH() { return Math.round(cardW() / 2); } // 所有权益卡统一 2:1（343×172），卡面图不同比例时自动居中裁切
  function cardHi() { return cardH(); }
  var PEEK = 58;
  var mode = 'tab', EMBED_TOP = 469; // 嵌入「会员卡」页时，叠卡区从余额卡片下方 16px 开始（136 + 217 + 100 + 16）
  function stackTop() { return mode === 'embed' ? EMBED_TOP : m.top + 56; }
  function fadeTop() { return m.top + 56; }   // 卡片滑到标签栏下沿（y≈147）以上时淡出
  function down() { return true; } // 两种摆放都从上往下排（底部往上叠的写法保留，暂不使用）
  var GAP = 12; // 权益卡页：卡与卡之间的间距
  function screenY(x) { return down() ? x - m.scroll : x + m.scroll; }
  function selY() { return m.top + 9; } // 顶部导航栏下方 12px
  function sheetTop() { return selY() + cardHi(m.lastSelected) + 22; }
  var BOTTOM_GAP = 70; // 最下面一张卡离屏幕底的距离（下面放提示文字 + 底部横条）
  function rj(i) { return N - 1 - i; } // 离底部第几张：最下面一张 = 0
  function bottomTop() { return m.H - BOTTOM_GAP - cardHi(N - 1); }
  function baseY(i) {
    if (mode === 'tab') { // 权益卡页：每张卡完整显示，按各自高度依次往下排
      var y = stackTop();
      for (var k = 0; k < i; k++) y += cardHi(k) + GAP;
      return y;
    }
    return down() ? EMBED_TOP + i * PEEK : bottomTop() - rj(i) * PEEK;
  }
  // 往下翻看上面的卡最多能翻多少（最上面一张露到标签栏下方为止）
  function maxScroll() {
    if (down()) return Math.max(0, baseY(N - 1) + cardHi(N - 1) + 48 - (m.H - 30)); // 往上滑到最后一张卡完整露出
    return Math.max(0, stackTop() - baseY(0));
  }

  function target(i) {
    var s = m.selected;
    if (s !== null) {
      if (i === s) return selY() + Math.max(0, m.pull) * 0.6;
      var j = i < s ? i : i - 1;
      return m.H + 30 + j * 26;
    }
    // 往上滑（pull > 0）向上弹开；越往上的卡走得越多 → 扇形
    if (down()) { // 参考原样：往下拉（pull > 0）向下弹开
      var fd = m.pull >= 0 ? (0.25 + 0.2 * i) : (0.12 + 0.06 * i);
      return baseY(i) + m.pull * fd;
    }
    var j = rj(i), f = m.pull >= 0 ? (0.25 + 0.2 * j) : (0.12 + 0.06 * j);
    return baseY(i) - m.pull * f;
  }

  function layout() {
    m.W = page.offsetWidth || 375;
    m.H = page.offsetHeight || 812;
    if (!m.inited) {
      m.inited = true;
      for (var i = 0; i < N; i++) { m.ys[i].x = target(i); m.ys[i].v = 0; }
    }
  }

  function select(i) {
    // 会员卡页（2026-12-21）：点开一张权益卡改用「权益卡」栏同一套展开方式（vip-wallet.js）——
    // 卡片升到顶部只显示原图、下方半屏明细可上滑成整页、底部收成一小叠；收起时落回这里原来的位置
    if (mode === 'embed' && NN.vipWallet && NN.vipWallet.openFrom) {
      m.scrollV = 0; m.pull = 0;
      NN.vipWallet.openFrom(i, screenY(m.ys[i].x));
      return;
    }
    // 换算到屏幕坐标：选中期间不滚动，收起时还原到原来的滚动位置（屏幕上位置不跳）
    for (var k = 0; k < N; k++) m.ys[k].x = screenY(m.ys[k].x);
    m.saved = m.scroll; m.scroll = 0; m.scrollV = 0;
    m.selected = i; m.lastSelected = i; m.pull = 0;
    m.scales[i].v -= 1.6;
    renderSheet();
    syncA11y();
  }
  function deselect() {
    if (m.selected === null) return;
    m.scales[m.selected].v -= 0.9;
    for (var k = 0; k < N; k++) m.ys[k].x += down() ? m.saved : -m.saved;
    m.scroll = m.saved; m.saved = 0;
    m.selected = null; m.pull = 0;
    syncA11y();
  }

  function hitCard(p) {
    if (!(p.x > 16 && p.x < m.W - 16)) return null;
    for (var i = N - 1; i >= 0; i--) {
      var y = screenY(m.ys[i].x);
      if (i !== m.selected && mode !== 'tab' && y < fadeTop() - 12) continue; // 叠卡区上沿外（已淡出）的卡不响应
      if (p.y >= y && p.y <= y + cardHi(i)) return i;
    }
    return null;
  }

  function rubber(h) { var lim = 260; return (h >= 0 ? 1 : -1) * lim * (1 - 1 / (Math.abs(h) / lim * 0.9 + 1)); }
  function userDrag(t) {
    if (m.selected !== null) { m.pull = rubber(t.y); return; }
    // 往上滑 = 弹性扇形向上展开；卡多时往下拖先翻看上面的卡，翻到头再往下拖 = 收紧
    var want = down() ? scroll0 - t.y : scroll0 + t.y, max = maxScroll();
    if (want < 0) { m.scroll = 0; m.pull = rubber(-want); }
    else if (want > max) { m.scroll = max; m.pull = rubber(max - want); }
    else { m.scroll = want; m.pull = 0; }
  }
  function userEnd(start, t) {
    var moved = Math.hypot(t.x, t.y);
    if (moved < 9) {
      if (stopOnly) { /* 只是按停了惯性滚动 */ }
      else if (m.selected !== null) {
        if (hitCard(start) === m.selected) deselect();
      } else {
        var i = hitCard(start);
        if (i !== null) select(i);
      }
    } else if (m.selected !== null && t.y > 70) {
      deselect();
    } else if (m.selected === null && m.pull === 0) {
      m.scrollV = down() ? -flingV : flingV;    // 松手后惯性滚动
    }
    m.pull = 0;
  }

  var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(reduceMQ && reduceMQ.matches); }

  /* ---------- 积分步进 ---------- */
  var lastT = null;
  function step(now) {
    if (lastT === null) { lastT = now; return; }
    var rawDt = Math.max(0, Math.min(0.1, now - lastT));
    lastT = now;

    if (m.scrollV) { // 惯性滚动（减速度接近 iOS 列表）
      m.scroll += m.scrollV * rawDt;
      m.scrollV *= Math.pow(0.998, rawDt * 1000);
      var mx = maxScroll();
      if (m.scroll < 0) { m.scroll = 0; m.scrollV = 0; }
      if (m.scroll > mx) { m.scroll = mx; m.scrollV = 0; }
      if (Math.abs(m.scrollV) < 8 || reduced()) m.scrollV = 0;
    }

    if (reduced()) { // 系统开了「减弱动态效果」：不弹，直接到位（面板用淡入淡出）
      for (var r = 0; r < N; r++) { m.ys[r].x = target(r); m.ys[r].v = 0; m.scales[r].x = 1; m.scales[r].v = 0; }
      m.sheet.x = m.selected !== null ? 1 : 0; m.sheet.v = 0;
      return;
    }

    var sub = Math.max(1, Math.ceil(rawDt / (1 / 240)));
    var dt = rawDt / sub;
    for (var s = 0; s < sub; s++) {
      for (var i = 0; i < N; i++) {
        var isSel = m.selected === i;
        // 逐张错开的刚度：越往下的卡越「懒」→ 弹性扇形展开
        // 收起状态按「离底部第几张」错开（方向倒过来后，离手指越远越「懒」）
        var o = down() ? i : rj(i);
        var k = isSel ? 210 : (m.selected !== null ? 150 - i * 8 : 230 - o * 16);
        var c = isSel ? 21 : (m.selected !== null ? 21 : 23 - o * 0.8);
        m.ys[i].step(target(i), k, c, dt);
        m.scales[i].step(1, 320, 20, dt);
      }
      m.sheet.step(m.selected !== null ? 1 : 0, 190, 23, dt);
    }
  }

  function settled() {
    if (dragging || m.scrollV) return false;
    for (var i = 0; i < N; i++) {
      if (Math.abs(m.ys[i].v) > 0.5 || Math.abs(m.ys[i].x - target(i)) > 0.05) return false;
      if (Math.abs(m.scales[i].v) > 0.002 || Math.abs(m.scales[i].x - 1) > 0.0005) return false;
    }
    var st = m.selected !== null ? 1 : 0;
    return Math.abs(m.sheet.v) < 0.002 && Math.abs(m.sheet.x - st) < 0.0005;
  }

  /* ---------- DOM（在会员中心页里补上舞台、明细面板） ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var stage = document.createElement('div');
  stage.className = 'vf-stage'; stage.id = 'vfStage'; stage.hidden = true;
  stage.setAttribute('role', 'tabpanel'); stage.setAttribute('aria-label', '权益卡');
  stage.innerHTML = '<div class="vf-glow" id="vfGlow"></div>' +
    '<div class="vf-sheet" id="vfSheet" aria-hidden="true"><div class="vf-sheet-head"><div class="vf-sheet-handle"></div>' +
    '<h2 id="vfSheetTitle">权益明细</h2><p id="vfSheetSub"></p><button type="button" class="vf-sheet-more" id="vfMore" hidden>完整权益<img src="assets/icons/chev-12-dark.svg" alt=""></button></div>' +
    '<div class="vf-sheet-body" id="vfSheetBody"></div></div>' +
    '<div class="vf-hit" id="vfHit"></div><div class="vf-stack" id="vfStack"></div>' +
    '<p class="vf-hint" id="vfHint">轻点卡片查看权益明细 · 向上滑可展开</p>';
  page.appendChild(stage);
  var stackEl = $('vfStack'), sheetEl = $('vfSheet'), sheetBody = $('vfSheetBody');
  var glowEl = $('vfGlow'), hintEl = $('vfHint'), tabsEl = page.querySelector('.vip-tabs'), headEl = tabsEl;
  var moreBtn = $('vfMore'), scrollEl = $('vipScroll'), bodyEl = $('vipBody');
  var cardEls = [], sheenEls = [];

  function buildCards() {
    stackEl.innerHTML = CARDS.map(function (c, i) {
      return '<button type="button" class="vf-card' + (c.expired ? ' is-expired' : '') + '" data-vf-card="' + i + '" aria-expanded="false" aria-label="' + esc(c.name) + '，' + untilText(c) + '，查看权益明细">' +
        faceHTML(c) + '<span class="vf-sheen"></span></button>';
    }).join('');
    Array.prototype.forEach.call(stackEl.querySelectorAll('.vf-face-img'), function (im) {
      if (im.complete && im.naturalWidth) tuneShade(im); else im.addEventListener('load', function () { tuneShade(im); }, { once: true });
    });
    cardEls = Array.prototype.slice.call(stackEl.querySelectorAll('.vf-card'));
    sheenEls = cardEls.map(function (el) { return el.querySelector('.vf-sheen'); });
    var g = CARDS.slice(0, 3).map(function (c, i) {
      return 'radial-gradient(circle at ' + (20 + 30 * i) + '% 86%, ' + hexA(c.glow, 0.22) + ' 0, ' + hexA(c.glow, 0) + ' var(--vf-glow-r))';
    });
    glowEl.style.backgroundImage = g.join(',');
  }
  /* 统一卡面：插画（不带字的卡面图；没有图时用代码画的渐变 + 运动图形）
     + 代码写的 logo、卡名、有效期、权益角标、卡号、规则/明细，每张卡位置、字号一样 */
  function faceHTML(c) {
    var art = c.img
      ? '<img class="vf-face-img" src="' + c.img + '" alt="" draggable="false"' + (c.pos ? ' style="object-position:' + c.pos + '"' : '') + '>'
      : '<svg class="vf-face-art" viewBox="0 0 48 48">' + ART[c.art] + '</svg>';
    return '<span class="vf-face" style="--c1:' + (c.c1 || '#5C7010') + ';--c2:' + (c.c2 || '#26300A') + '" aria-hidden="true">' +
      art + '<span class="vf-face-shade"></span>' +
      '<img class="vf-face-logo" src="assets/icons/logo-bull.svg" alt="">' +
      '<b class="vf-face-name">' + esc(c.name) + '</b>' +
      '<span class="vf-face-until">' + untilText(c) + '</span>' +
      (c.expired ? '<span class="vf-face-tag">已过期</span>'
        : '<span class="vf-face-badge"><svg viewBox="0 0 24 24">' + (SPORT[c.sport] || '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 15l1-6 4 3 4-3 1 6zM7.5 17.5h9"/>') + '</svg>权益</span>') +
      '<span class="vf-face-no">MC20261117146606' + c.no + '</span>' +
      '<span class="vf-face-rule">规则/明细<svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="5"/><path d="M4.6 4.6a1.4 1.4 0 1 1 1.4 1.5v.7M6 8.6v.1"/></svg></span>' +
      '</span>';
  }
  /* 白字垫底：卡面图加载后，量一下文字所在位置有多亮，自动决定垫多深的底色——
     用这张图自己颜色的深色（不是一律灰黑），刚好让卡名、有效期、角标、卡号的白字对比度 ≥ 4.5:1；
     以后换卡面图也会自动适配 */
  function srgbLum(r, g, b) {
    function f(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function needShade(px, tint) { // px：文字区域里最亮那 10% 像素的平均色；返回底色最少要多深
    for (var a = 0.2; a < 0.8; a += 0.02) {
      var r = px[0] * (1 - a) + tint[0] * a, g = px[1] * (1 - a) + tint[1] * a, b = px[2] * (1 - a) + tint[2] * a;
      var lb = srgbLum(r, g, b), lt = srgbLum(r * 0.08 + 234.6, g * 0.08 + 234.6, b * 0.08 + 234.6); // 92% 白字
      if ((lt + 0.05) / (lb + 0.05) >= 4.8) return a; // 留一点余量，实测 ≥ 4.5
    }
    return 0.8;
  }
  function tuneShade(img) {
    var face = img.parentNode, expired = !!face.closest('.is-expired');
    try {
      var W = 172, H = 86, cv = document.createElement('canvas'); cv.width = W; cv.height = H; // 卡片的一半大小
      var ctx = cv.getContext('2d'), s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      var d = ctx.getImageData(0, 0, W, H).data;
      var sample = function (y0, y1, boxes) { // 区域里最亮 10% 像素的平均色 + 整片平均色
        var list = [], sr = 0, sg = 0, sb = 0;
        for (var y = y0; y < y1; y++) boxes.forEach(function (bx) {
          for (var x = bx[0]; x < bx[1]; x++) {
            var k = (y * W + x) * 4, r = d[k], g = d[k + 1], b = d[k + 2];
            if (expired) { r = g = b = (0.299 * r + 0.587 * g + 0.114 * b) * 0.92; } // 过期卡画面是灰的
            list.push([srgbLum(r, g, b), r, g, b]); sr += r; sg += g; sb += b;
          }
        });
        list.sort(function (p, q) { return q[0] - p[0]; });
        var top = list.slice(0, Math.max(1, Math.round(list.length / 10))), hr = 0, hg = 0, hb = 0;
        top.forEach(function (p) { hr += p[1]; hg += p[2]; hb += p[3]; });
        return { hi: [hr / top.length, hg / top.length, hb / top.length], avg: [sr / list.length, sg / list.length, sb / list.length] };
      };
      var apply = function (name, smp) {
        var t = expired ? [0, 0, 0] : smp.avg.map(function (c) { return Math.round(c * 0.28); }); // 同色系的深色
        var rgb = t.join(','), a = needShade(smp.hi, t);
        face.style.setProperty('--' + name, 'rgba(' + rgb + ',' + a.toFixed(2) + ')');
        face.style.setProperty('--' + name + '-0', 'rgba(' + rgb + ',0)');
      };
      apply('shade', sample(4, 25, [[8, 96], [146, 166]]));     // 顶部那条：logo、卡名、有效期、角标（卡上 8~50px）
      apply('shade-b', sample(71, 82, [[8, 112], [126, 166]])); // 底部一行：卡号、规则/明细
    } catch (e) { /* 读不到像素（比如直接双击打开本地文件）时用 CSS 里的默认底色 */ }
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  var sheetFor = -1;
  function renderSheet() {
    var idx = m.lastSelected;
    if (sheetFor === idx) return;
    sheetFor = idx;
    var c = CARDS[idx];
    sheetEl.style.setProperty('--tint', TINT);
    sheetEl.style.setProperty('--tint-soft', TINT_SOFT);
    var rows = c.rows.map(function (r) {
      return '<li class="vf-row" data-vf-row>' +
        '<span class="vf-row-icon"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[r[0]] + '</svg></span>' +
        '<span class="vf-row-text"><strong>' + esc(r[1]) + '</strong><small>' + esc(r[2]) + '</small></span>' +
        '<span class="vf-row-val">' + esc(r[3]) + '</span></li>';
    }).join('');
    var notes = '<li class="vf-notes" data-vf-row><h3>领取与使用须知</h3><ol>' +
      c.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ol></li>';
    $('vfSheetTitle').textContent = '权益明细';
    $('vfSheetSub').textContent = c.slogan + ' · ' + untilText(c);
    sheetBody.innerHTML = '<ul class="vf-rows">' + rows + notes + '</ul>';
    moreBtn.hidden = !c.detail;
    sheetBody.scrollTop = 0;
    rowEls = Array.prototype.slice.call(sheetBody.querySelectorAll('[data-vf-row]'));
  }
  var rowEls = [];

  function syncA11y() {
    cardEls.forEach(function (el, i) {
      var sel = m.selected === i, hidden = m.selected !== null && !sel;
      el.setAttribute('aria-expanded', String(sel));
      el.classList.toggle('is-open', sel); // 点开的卡只显示原图：上下的深色遮罩和卡面文字淡出（2026-12-21）
      el.tabIndex = hidden ? -1 : 0;
      el.setAttribute('aria-hidden', String(hidden));
    });
    sheetEl.setAttribute('aria-hidden', String(m.selected === null));
    tabsEl.setAttribute('aria-hidden', String(m.selected !== null));
    tabsEl.inert = m.selected !== null;
    NN.vip.setDetailTitle(m.selected === null ? null : CARDS[m.selected].name);
    page.classList.toggle('vf-open', m.selected !== null);
  }

  function render() {
    var p = m.sheet.x, pc = clamp01(p);
    var cw = cardW(), ch = cardH();
    var persp = Math.max(cw, ch) / 0.55; // SwiftUI rotation3DEffect perspective 0.55
    for (var i = 0; i < N; i++) {
      var y = screenY(m.ys[i].x);
      var tilt = clamp(-m.ys[i].v * 0.011, -16, 16);
      var el = cardEls[i];
      el.style.width = cw + 'px'; el.style.height = cardHi(i) + 'px';
      // 滑到叠卡区上沿外的卡淡出（选中的那张除外）
      // 会员卡页：滑到上沿外的卡淡出；权益卡页是完整列表，直接在标签栏下沿裁掉（见 CSS .is-list）
      var op = (i === m.selected || mode === 'tab') ? 1 : clamp01((y - (fadeTop() - 21)) / 18);
      el.style.opacity = op.toFixed(3);
      el.style.pointerEvents = op < 0.5 ? 'none' : ''; // 淡出的卡不挡住上面的会员卡、余额
      el.style.transform = 'translate3d(16px,' + y.toFixed(2) + 'px,0) perspective(' + persp.toFixed(0) + 'px) rotateX(' + tilt.toFixed(3) + 'deg) scale(' + m.scales[i].x.toFixed(4) + ')';
      var a = (0.1 - tilt / 28) * 100, b = (0.7 - tilt / 28) * 100;
      sheenEls[i].style.backgroundImage = 'linear-gradient(180deg, rgba(255,255,255,0) ' + a.toFixed(1) + '%, rgba(255,255,255,.22) ' + ((a + b) / 2).toFixed(1) + '%, rgba(255,255,255,0) ' + b.toFixed(1) + '%)';
      sheenEls[i].style.opacity = (Math.abs(tilt) / 16 * 0.9 + 0.08).toFixed(3);
    }
    // 底部彩虹光晕
    glowEl.style.opacity = (1 - pc).toFixed(3);
    // 提示文字跟着最后一张卡走
    // 提示文字始终贴在最下面一张卡的下方，跟着它一起滑动、弹开、收回
    var last = N - 1, lastY = screenY(m.ys[last].x);
    hintEl.style.transform = 'translate3d(0,' + (lastY + cardHi(last) + 14).toFixed(1) + 'px,0)';
    hintEl.style.opacity = (1 - pc).toFixed(3);
    // 权益明细面板（在卡片下面）
    var st = sheetTop();
    sheetEl.style.height = Math.max(100, m.H - st + 60) + 'px';
    if (reduced()) {
      sheetEl.style.transform = 'translate3d(0,' + st + 'px,0)';
      sheetEl.style.opacity = m.selected !== null ? '1' : '0';
    } else {
      sheetEl.style.opacity = '';
      sheetEl.style.transform = 'translate3d(0,' + (st + (1 - p) * (m.H - st + 40)).toFixed(2) + 'px,0)';
    }
    sheetBody.style.paddingBottom = (60 + 30 + 16) + 'px';
    rowEls.forEach(function (r, k) {
      var ra = clamp01(pc * 1.9 - k * 0.12);
      r.style.opacity = ra.toFixed(3);
      r.style.transform = 'translate3d(0,' + ((1 - ra) * 18).toFixed(2) + 'px,0)';
    });
    // 展开权益卡时标签栏淡出；下拉时整体跟一点
    var headY = m.selected !== null ? clamp(m.pull, 0, 400) * 0.12 * (1 - pc) : 0;
    tabsEl.style.opacity = clamp01(1 - pc * 1.6).toFixed(3);
    tabsEl.style.transform = 'translate3d(0,' + (headY - 10 * pc).toFixed(2) + 'px,0)';
    tabsEl.style.pointerEvents = pc < 0.5 ? 'auto' : 'none';
    if (mode === 'embed' && scrollEl) { // 会员卡页：会员卡和余额跟着叠卡一起滑；选中一张权益卡时淡出
      bodyEl.style.transform = 'translate3d(0,' + (-(m.selected !== null ? m.saved : m.scroll)).toFixed(2) + 'px,0)';
      scrollEl.style.opacity = (1 - pc).toFixed(3);
      scrollEl.style.pointerEvents = m.selected !== null ? 'none' : '';
    }
  }

  /* ---------- 帧循环：动起来才跑，停稳就歇 ---------- */
  var raf = 0;
  function frame(ts) {
    raf = 0;
    if (!page.classList.contains('is-visible') || !shown) { lastT = null; return; }
    step(ts / 1000);
    render();
    if (settled() && lastT !== null) { lastT = null; return; }
    raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  /* ---------- 手势（对应参考 DragGesture(minimumDistance: 0)） ---------- */
  var dragging = false, start = null, pid = null, lastTrans = { x: 0, y: 0 };
  var scroll0 = 0, stopOnly = false, flingV = 0, samples = [];
  function local(e) {
    var r = page.getBoundingClientRect();
    var s = r.width / (page.offsetWidth || 375);
    return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }
  // 手势挂在整页上：会员卡页里从会员卡、余额上开始滑也能带动叠卡；
  // 只有移动超过 9px 才接管指针，所以单纯点余额、积分等按钮照常生效
  var captured = false;
  page.addEventListener('pointerdown', function (e) {
    if (!shown || dragging) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('.nav, .vip-tabs, .vf-sheet-body, .vf-sheet-more, .my-dialog')) return; // 明细列表自己滚动
    if (!stage.contains(e.target) && !(mode === 'embed' && scrollEl && scrollEl.contains(e.target))) return;
    dragging = true; captured = false; pid = e.pointerId; start = local(e); lastTrans = { x: 0, y: 0 };
    stopOnly = Math.abs(m.scrollV) > 60; m.scrollV = 0; scroll0 = m.scroll;
    samples = [{ t: e.timeStamp, y: start.y }]; flingV = 0;
    kick();
  });
  page.addEventListener('pointermove', function (e) {
    if (!dragging || e.pointerId !== pid) return;
    var p = local(e);
    lastTrans = { x: p.x - start.x, y: p.y - start.y };
    samples.push({ t: e.timeStamp, y: p.y });
    while (samples.length > 2 && e.timeStamp - samples[0].t > 100) samples.shift();
    if (Math.hypot(lastTrans.x, lastTrans.y) > 9) {
      if (!captured) { captured = true; try { page.setPointerCapture(pid); } catch (err) { /* 忽略 */ } }
      userDrag(lastTrans);
    }
    kick();
  });
  // 拖动过的手势不再触发按钮点击（比如从余额上开始往上滑）
  page.addEventListener('click', function (e) {
    if (swallowClick) { swallowClick = false; e.stopPropagation(); e.preventDefault(); }
  }, true);
  var swallowClick = false;
  function endDrag(e, cancel) {
    if (!dragging || e.pointerId !== pid) return;
    dragging = false;
    if (Math.hypot(lastTrans.x, lastTrans.y) > 9) { swallowClick = true; setTimeout(function () { swallowClick = false; }, 0); }
    var s0 = samples[0], s1 = samples[samples.length - 1];
    flingV = (s1 && s0 && s1.t - s0.t > 10 && e.timeStamp - s1.t < 80) ? (s1.y - s0.y) / ((s1.t - s0.t) / 1000) : 0;
    if (cancel) m.pull = 0; else userEnd(start, lastTrans);
    kick();
  }
  page.addEventListener('pointerup', function (e) { endDrag(e, false); });
  page.addEventListener('pointercancel', function (e) { endDrag(e, true); });
  // 卡片本身是按钮：键盘回车/空格也能打开（鼠标/手指点击已由手势处理）
  stackEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-vf-card]');
    if (!b || e.detail !== 0) return;
    var i = +b.getAttribute('data-vf-card');
    if (m.selected === i) deselect(); else if (m.selected === null) select(i);
    kick();
  });
  page.addEventListener('wheel', function (e) {
    if (NN.vipWallet && NN.vipWallet.isOverlay && NN.vipWallet.isOverlay()) return; // 卡片详情盖在上面时不滚下面的叠卡
    if (!shown || m.selected !== null || e.target.closest('.vf-sheet-body, .my-dialog')) return;
    e.preventDefault();
    m.scrollV = 0;
    m.scroll = clamp(m.scroll + (down() ? e.deltaY : -e.deltaY), 0, maxScroll());
    kick();
  }, { passive: false });
  // 用键盘 Tab 走到下面的卡时，自动把它滚进可见范围
  stackEl.addEventListener('focusin', function (e) {
    var b = e.target.closest('[data-vf-card]');
    if (!b || m.selected !== null) return;
    var i = +b.getAttribute('data-vf-card'), y = screenY(baseY(i));
    if (down()) {
      if (y < fadeTop()) m.scroll = clamp(baseY(i) - fadeTop(), 0, maxScroll());
      else if (y + (mode === 'tab' ? cardHi(i) : PEEK) > m.H - 40) m.scroll = clamp(baseY(i) + (mode === 'tab' ? cardHi(i) : PEEK) - (m.H - 40), 0, maxScroll());
    } else if (y < stackTop()) m.scroll = Math.min(maxScroll(), stackTop() - baseY(i));
    else if (y + PEEK > m.H - BOTTOM_GAP) m.scroll = Math.max(0, m.H - BOTTOM_GAP - PEEK - baseY(i));
    stackEl.scrollTop = 0;
    kick();
  });
  function close() {
    var was = m.selected;
    if (was === null) return false;
    deselect(); kick();
    cardEls[was].focus({ preventScroll: true });
    return true;
  }
  page.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && m.selected !== null) { deselect(); kick(); }
  });

  moreBtn.addEventListener('click', function () {
    var c = CARDS[m.lastSelected];
    if (c.detail) NN.go(c.detail);
  });

  function snapClosed() {
    m.selected = null; m.pull = 0; dragging = false;
    m.scroll = 0; m.scrollV = 0; m.saved = 0;
    m.inited = false; layout();
    for (var i = 0; i < N; i++) { m.scales[i].x = 1; m.scales[i].v = 0; }
    m.sheet.x = 0; m.sheet.v = 0;
    syncA11y(); render();
  }

  /* ---------- 给 vip.js 调用 ---------- */
  var shown = false;
  function show(where) {
    where = where === 'embed' ? 'embed' : 'tab';
    if (shown && where !== mode) { mode = where; snapClosed(); }
    mode = where;
    stage.classList.toggle('is-embed', mode === 'embed');
    stage.classList.toggle('is-list', mode === 'tab');
    $('vfHit').style.top = '136px';
    page.classList.toggle('vf-embed', mode === 'embed');
    hintEl.textContent = mode === 'embed' ? '轻点卡片查看权益明细 · 在顶部往下拉可展开' : '轻点卡片查看权益明细';
    if (mode !== 'embed') bodyEl.style.transform = '';
    if (scrollEl) { scrollEl.hidden = mode === 'tab'; scrollEl.style.opacity = ''; scrollEl.style.pointerEvents = ''; }
    stage.hidden = false;
    if (!shown) { shown = true; snapClosed(); }
    layout(); render(); kick();
  }
  function hide() {
    if (!shown) return;
    shown = false;
    snapClosed();
    stage.hidden = true;
    if (scrollEl) { scrollEl.hidden = false; scrollEl.style.opacity = ''; scrollEl.style.pointerEvents = ''; }
    bodyEl.style.transform = ''; page.classList.remove('vf-embed');
    tabsEl.style.opacity = ''; tabsEl.style.transform = ''; tabsEl.style.pointerEvents = '';
    tabsEl.removeAttribute('aria-hidden');
  }

  buildCards();
  renderSheet();
  syncA11y();
  window.addEventListener('resize', function () { if (shown && page.classList.contains('is-visible')) { layout(); kick(); } });
  if (reduceMQ && reduceMQ.addEventListener) reduceMQ.addEventListener('change', kick);

  NN.vipFan = { count: VALID, show: show, hide: hide, select: function (i) { select(i); kick(); }, close: close, model: m };
  // 给「权益卡」栏的大卡堆叠（js/vip-wallet.js，2026-12-21）共用同一份卡片数据和卡面写法；只读，不改这里的任何行为
  // 给 vip-wallet.js 从会员卡页点开 / 收回时用：这张卡现在在屏幕上的位置、暂时藏起这张卡、收回后把焦点还给它
  NN.vipFan.cardY = function (i) { return screenY(m.ys[i].x); };
  NN.vipFan.setHidden = function (i, on) { if (cardEls[i]) cardEls[i].style.visibility = on ? 'hidden' : ''; };
  NN.vipFan.focusCard = function (i) { if (cardEls[i]) cardEls[i].focus({ preventScroll: true }); };
  NN.vipFan.stageEl = stage;
  NN.vipFan.kit = { cards: CARDS, faceHTML: faceHTML, untilText: untilText, ICON: ICON, TINT: TINT, TINT_SOFT: TINT_SOFT, esc: esc };
})();
