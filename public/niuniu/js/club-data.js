/* =========================================================
   俱乐部模块 · 演示数据（Figma「04 / 聚牛与俱乐部」「04 / 主理人页面」「04 / 非主理人页面」）
   纯前端：所有改动只在本次打开期间有效，刷新恢复示例数据
   ========================================================= */
(function () {
  var NN = window.NN = window.NN || {};
  var A = 'assets/club/';
  var MASCOT = A + 'mascot-av.webp';

  /* 日期都按「今天」现算（见 clock.js）：带「周末」「周六」字样的一定落在对应的日子，其余按今天起第几天 */
  var C = NN.clock, at = C.at, add = C.add, md = C.md, day = C.day, week = C.week, left = C.left, short = C.short;
  var a1 = at(2), a2 = at(3), a3 = at(4), a4 = C.next(6, 5), a5 = add(a4, 1), a6 = at(-6), d1 = at(13);
  var last1 = add(a1, -7), last2 = add(a2, -7);                       // 上一次「追着晚风」「日出有氧」
  var e3 = C.next(6, 4), e4 = add(e3, 7), e1 = add(e3, 14), e2 = C.weekend(2), e5 = C.prev(6, -4), open1 = at(3), cut2 = at(-1);
  function wk(days) {                                                 // [周五, 周三] → 「周三、周五」，从周一排起
    return days.map(function (d) { return week(d); }).sort(function (a, b) { return '一二三四五六日'.indexOf(a.slice(1)) - '一二三四五六日'.indexOf(b.slice(1)); });
  }
  var runDays = wk([a1, a3]);                                         // 夜行跑步俱乐部每周固定的两次夜跑

  /* 头像：设计稿里成员头像统一用牛牛吉祥物，赛事报名列表用了几张真人照片 */
  var AV = { mascot: MASCOT, runner: A + 'av-runner.jpg', tennis: A + 'av-tennis.jpg', hoop: A + 'av-hoop.jpg', racket: A + 'av-racket.jpg' };

  /* 活动详情共用的说明（设计稿只画了「追着晚风」一场，其余活动沿用同一套报名须知） */
  var RULES = [
    ['报名与分组', '轻松组适合社交慢跑；进阶组已满，可加入候补，空出名额后按顺序递补。'],
    ['取消与候补', '无法到场时，请提前联系发起人，释放名额，也方便领跑员核对人数。'],
    ['变更通知', '如遇大雨或活动调整，将在活动群内通知；出发前请留意最新集合消息。']
  ];
  var RULES_GENERAL = [
    ['报名与名额', '名额有限，先报先得；满员后可加入候补，空出名额后按顺序递补。'],
    ['取消与候补', '无法到场时，请提前联系发起人，释放名额，也方便领跑员核对人数。'],
    ['变更通知', '如遇大雨或活动调整，将在活动群内通知；出发前请留意最新集合消息。']
  ];

  var night = {
    id: 'night', name: '夜行跑步俱乐部', sport: 'run', sportName: '跑步', unit: '跑友',
    card: A + 'photo-nightrun.jpg',          // 俱乐部广场卡片封面
    cover: A + 'photo-hands.jpg',            // 详情页满幅头图（主理人可在相册里「设为封面」）
    logo: MASCOT,
    desc: '不卷配速，沿着滨江一起跑进城市夜色。',
    joinedTip: '每周相约滨江夜跑，一起跑起来',
    intro: '把城市跑成我们的主场。每周相约滨江夜跑，\n不卷配速，只为一起出发的快乐。',
    tags: ['新手友好', '每' + runDays[0] + ' / ' + runDays[1].slice(1), '5–10 KM'],
    tagPool: ['滨江夜跑', '不卷配速'],
    city: '上海', province: '上海市', district: '徐汇区', area: '徐汇滨江',
    km: 3.4, fee: 0,                         // 离「我」的距离（km）、入会费（0 = 免费），俱乐部广场筛选用
    schedule: '每' + runDays.join('、') + ' 19:00 夜跑', founded: '2023.04', freq: '每周 2 次',
    weekActs: 4, activeRate: '86%', weekTodo: '本周 2 场活动',
    top: { name: '小乔', text: '本周参加活动 3 次' },
    extraMembers: 121, hiddenAdmins: 1,   // 列表里只放了 7 位成员，其余按人数统计
    members: [
      { id: 'm0', name: '阿林', role: 'owner', title: '跑步领队', info: '主理人 · 跑步领队', bio: '陪你跑过城市的每一个夜晚', av: MASCOT, joined: '2023.04 创建', month: 6, total: 86 },
      { id: 'm1', name: '小乔', role: 'member', info: '领跑员 · 6′00″ 配速', bio: '不卷速度，一起跑得更远', av: MASCOT, joined: short(at(-39)), month: 3, total: 14, followed: true },
      { id: 'm2', name: '陈默', role: 'admin', info: '管理员 · 5′30″ 配速', bio: '滨江跑道上的老朋友', av: MASCOT, joined: '2023.05', month: 5, total: 63 },
      { id: 'm3', name: '阿哲', role: 'member', info: '成员 · 累计跑步 326 KM', bio: '下班后的快乐，是晚风给的', av: MASCOT, joined: '2024.03', month: 2, total: 31 },
      { id: 'm4', name: '小满', role: 'member', info: '成员 · 夜跑新朋友', bio: '从第一个 5KM 开始', av: MASCOT, joined: short(at(-18)), month: 1, total: 2, followed: true },
      { id: 'm5', name: '周也', role: 'member', info: '成员 · 本月出勤 8 次', bio: '每' + runDays.join('、') + '都在起点等你', av: MASCOT, joined: '2025.06', month: 8, total: 47 },
      { id: 'm6', name: 'Luna', role: 'member', info: '成员 · 喜欢跑后拉伸', bio: '用脚步收藏城市夜景', av: MASCOT, joined: short(at(-61)), month: 2, total: 6 }
    ],
    acts: [
      {
        id: 'a1', title: '追着晚风，跑过西岸', vis: 'pub', status: 'open', date: day(a1), iso: a1, km: 3.4, time: '19:00–20:30',
        place: '西岸滨江 · 龙腾大道集合', price: 0, count: '18 / 30 人', badge: '新手友好',
        cover: A + 'photo-nightrun.jpg', photos: [A + 'photo-nightrun.jpg', A + 'photo-shoe.jpg', A + 'photo-hands.jpg'],
        tags: ['新手友好', '轻松社交跑', '全程 7 KM'],
        groups: [
          { name: '轻松组', cap: 22, signed: 10, pace: '配速 6′30″–7′30″ / KM' },
          { name: '进阶组', cap: 8, signed: 8, pace: '配速 5′30″–6′00″ / KM' }
        ],
        meet: '西岸滨江 · 龙腾大道集合点',
        meetNote: '18:45 集合热身，19:00 准时出发。沿滨江往返，领跑与收尾全程陪跑。',
        lead: '不卷配速，不赶终点。用 7 公里的晚风，换一整天的好心情。',
        how: '轻松组与进阶组分别出发，按自己的节奏完成滨江往返。',
        who: '新手友好，轻松组适合社交慢跑；进阶组已满，可加入候补。',
        plan: [['18:45', '集合签到', '确认分组与装备'], ['18:50', '动态热身', '讲解路线与跑步手势'], ['19:00', '分组出发', '领跑与收尾全程陪跑'], ['20:00', '终点集合', '补水及放松拉伸'], ['20:15', '合影交流', '20:30 前结束活动']],
        feeNote: '交通与个人补给自行安排。',
        bring: '适合跑步的运动鞋、饮水与反光装备；轻装出发，贵重物品随身保管。',
        provide: '领跑、热身与跑后拉伸。',
        rules: RULES,
        noteOwner: '满员后自动开启候补，可在「管理报名」中调整分组与名额。',
        noteMember: '满员可候补，空出名额后按顺序补位。'
      },
      {
        id: 'a2', title: '日出有氧 · 滨江慢跑 5KM', vis: 'pub', status: 'soon', date: day(a2), iso: a2, time: '07:00–08:30',
        place: '徐汇滨江 · 龙美术馆南广场', price: 0, count: '12 / 24 人 · 新手友好', badge: '新手友好', note: '新手友好',
        cover: A + 'photo-sunrise.jpg', photos: [A + 'photo-sunrise.jpg', A + 'photo-shoe.jpg'],
        tags: ['新手友好', '晨跑', '全程 5 KM'],
        groups: [{ name: '慢跑组', cap: 24, signed: 12, pace: '配速 7′00″–8′00″ / KM' }],
        meet: '徐汇滨江 · 龙美术馆南广场', meetNote: '06:45 集合热身，07:00 出发。沿滨江往返 5 公里，跑完一起吃早餐。',
        lead: '早起 5 公里，和日出一起开启新的一天。', how: '全程一组出发，领跑控制配速，掉队有收尾陪跑。', who: '刚开始跑步、想养成晨跑习惯的跑友。',
        plan: [['06:45', '集合签到', '确认装备'], ['06:55', '动态热身', '活动关节'], ['07:00', '出发', '沿滨江往返'], ['08:00', '终点拉伸', '放松与合影'], ['08:15', '一起早餐', '08:30 前结束活动']],
        feeNote: '早餐 AA，交通自理。', bring: '跑鞋、饮水；清晨风大，可带一件薄外套。', provide: '领跑、热身与跑后拉伸。', rules: RULES_GENERAL
      },
      {
        id: 'a3', title: week(a3) + '节奏跑 · 一起进阶', vis: 'pri', status: 'full', date: day(a3), iso: a3, time: '19:30–21:00',
        place: '徐汇滨江 · 龙美术馆集合', price: 0, count: '20 / 20 人', badge: '成员专享',
        cover: A + 'photo-track.jpg', photos: [A + 'photo-track.jpg', A + 'photo-nightrun.jpg'],
        tags: ['成员专享', '节奏跑', '全程 8 KM'],
        groups: [{ name: '节奏组', cap: 20, signed: 20, pace: '配速 5′00″–5′40″ / KM' }],
        meet: '徐汇滨江 · 龙美术馆集合', meetNote: '19:15 集合，19:30 出发。3 公里热身 + 4 公里节奏跑 + 1 公里放松。',
        lead: '固定配速练节奏，跑完再慢慢聊。', how: '按配速分段跑，领跑员控制节奏。', who: '能连续跑 8 公里、想提升配速的成员。',
        plan: [['19:15', '集合签到', '确认配速'], ['19:30', '热身跑', '3 公里'], ['19:50', '节奏跑', '4 公里'], ['20:20', '放松跑', '1 公里'], ['20:40', '拉伸交流', '21:00 前结束活动']],
        feeNote: '交通与个人补给自行安排。', bring: '跑鞋、饮水、心率带（可选）。', provide: '领跑与配速指导。', rules: RULES_GENERAL
      },
      {
        id: 'a4', title: '周末社交跑 · 跑完喝杯咖啡', vis: 'pub', status: 'open', date: day(a4), iso: a4, time: '08:00–09:30',
        place: '前滩休闲公园 · 南入口集合', price: 29, count: '16/20 人 · 余4席', badge: '报名中',
        cover: A + 'photo-nightrun.jpg', photos: [A + 'photo-nightrun.jpg', A + 'photo-sunrise.jpg'],
        tags: ['社交跑', '含咖啡', '全程 5 KM'],
        groups: [{ name: '社交组', cap: 20, signed: 16, pace: '配速 6′30″–7′30″ / KM' }],
        meet: '前滩休闲公园 · 南入口', meetNote: '07:50 集合，08:00 出发。跑完到园内咖啡店坐一坐。',
        lead: '5 公里轻松跑，跑完一杯咖啡，认识新朋友。', how: '一组出发，边跑边聊，不追配速。', who: '想认识跑友、喜欢轻松氛围的你。',
        plan: [['07:50', '集合签到', '领取咖啡券'], ['08:00', '出发', '园区环线 5 公里'], ['08:45', '拉伸', '放松'], ['09:00', '咖啡时间', '09:30 前结束活动']],
        feeNote: '¥29 / 人，含一杯咖啡。', bring: '跑鞋、饮水。', provide: '领跑、咖啡一杯。', rules: RULES_GENERAL
      },
      {
        id: 'a5', title: '私享配速课 · 核心跑友训练', vis: 'pri', status: 'open', date: day(a5), iso: a5, time: '19:00–20:30',
        place: '集合地点仅受邀成员可见', price: 0, count: '仅限受邀 · 8 / 12 人', invite: true, badge: '成员专享',
        cover: A + 'photo-track.jpg', photos: [A + 'photo-track.jpg'],
        tags: ['仅限受邀', '配速课'],
        groups: [{ name: '训练组', cap: 12, signed: 8, pace: '配速 4′40″–5′20″ / KM' }],
        meet: '集合地点仅受邀成员可见', meetNote: '受邀成员会在活动群收到集合地点。',
        lead: '教练带练间歇跑，帮核心跑友突破配速。', how: '分组间歇训练，教练逐个纠正动作。', who: '收到邀请的核心跑友。',
        plan: [['19:00', '集合热身', ''], ['19:15', '间歇训练', '400 米 × 8'], ['20:10', '放松拉伸', '20:30 前结束活动']],
        feeNote: '受邀免费。', bring: '跑鞋、饮水、毛巾。', provide: '教练指导与拉伸。', rules: RULES_GENERAL
      },
      {
        id: 'a6', title: '城市灯光 · 轻松跑一圈', vis: 'pub', status: 'ended', date: day(a6), iso: a6, time: '19:00–20:00',
        place: '北外滩滨江 · 观景平台', price: 0, count: '24 人参与', badge: '新手友好',
        cover: A + 'photo-sunrise.jpg', photos: [A + 'photo-sunrise.jpg', A + 'photo-hands.jpg'],
        tags: ['新手友好', '夜景', '全程 6 KM'],
        groups: [{ name: '轻松组', cap: 24, signed: 24, pace: '配速 6′30″–7′30″ / KM' }],
        meet: '北外滩滨江 · 观景平台', meetNote: '活动已结束，感谢 24 位跑友一起出发。',
        lead: '沿北外滩看城市灯光，跑一圈就好。', how: '一组出发，边跑边拍照。', who: '新手友好。',
        plan: [['18:45', '集合签到', ''], ['19:00', '出发', '北外滩滨江 6 公里'], ['19:45', '合影', '20:00 前结束活动']],
        feeNote: '交通与个人补给自行安排。', bring: '跑鞋、饮水。', provide: '领跑与合影。', rules: RULES_GENERAL
      },
      {
        id: 'd1', title: '跨江夜行 · 解锁10公里', vis: 'pub', status: 'draft', date: day(d1), iso: d1, time: '19:30–21:15',
        place: '浦东滨江 · 望江驿集合', price: 0, count: '草稿 · 未发布', badge: '草稿',
        cover: A + 'photo-shoe.jpg', photos: [A + 'photo-shoe.jpg'],
        tags: ['进阶', '全程 10 KM'],
        groups: [{ name: '进阶组', cap: 24, signed: 0, pace: '配速 5′30″–6′30″ / KM' }],
        meet: '浦东滨江 · 望江驿', meetNote: '草稿还没发布，发布后成员才能看到。',
        lead: '跨过黄浦江，第一次跑满 10 公里。', how: '一组出发，中途两次补给。', who: '能跑 8 公里以上的跑友。',
        plan: [['19:15', '集合', ''], ['19:30', '出发', '10 公里'], ['21:00', '拉伸', '21:15 前结束']],
        feeNote: '交通与个人补给自行安排。', bring: '跑鞋、饮水、反光装备。', provide: '领跑与补给。', rules: RULES_GENERAL
      }
    ],
    events: [
      {
        id: 'e1', title: '滨江 5KM 冬日夜跑赛', vis: 'pub', status: 'recruit', date: day(e1), iso: e1, time: '19:00–21:00',
        place: '西岸滨江 · 龙腾大道起跑', price: 29, unit: '人', cap: 80, signed: 0, openAt: md(open1) + ' 开始报名',
        cover: A + 'photo-nightrun.jpg', tags: ['#个人计时', '#冬日夜跑', '#新手可参加'],
        intro: '冬天也要跑起来。沿西岸滨江完成 5KM 指定路线，按个人净计时排名，完赛可领取冬日限定奖牌。',
        meet: '集合与检录：西岸滨江 · 龙腾大道起跑区',
        notice: '报名开放后先到先得；请佩戴号码布与反光装备，遵守现场领跑员指引。',
        stage: 0, countdown: ['距开始报名', left(open1, '10:00')],
        steps: [['待招募', '当前阶段'], ['开始报名', md(open1), '10:00'], ['报名截止', md(add(e1, -1)), '18:00'], ['鸣笛开跑', md(e1), '19:00'], ['赛事结束', md(e1), '21:00']],
        sched: [[md(open1), '10:00', '开始报名', '名额 80 人'], [md(add(e1, -1)), '18:00', '报名截止', ''], [md(e1), '18:30', '开放检录', '西岸滨江 · 龙腾大道起跑区'], [md(e1), '19:00', '鸣笛开跑', '5KM 个人计时'], [md(e1), '21:00', '赛事结束', '']]
      },
      {
        id: 'e2', title: '城市接力 · 周末挑战赛', vis: 'pub', status: 'soon', date: day(e2), iso: e2, time: '18:30–21:00',
        place: '徐汇滨江 · 云锦路集合', price: 99, unit: '队', cap: 16, signed: 16, team: true,
        cover: A + 'photo-track.jpg', tags: ['#4 人接力', '#团队赛'],
        intro: '4 人一队，每人 2.5KM 接力完成 10KM，按团队总成绩排名。报名已截止，等待开赛。',
        meet: '集合与检录：徐汇滨江 · 云锦路集合点',
        notice: '每队需 4 人到场检录，接力棒由主办方提供；报名费用含计时与基础补给。',
        stage: 2, countdown: ['距鸣笛开跑', left(e2, '18:30')],
        steps: [['报名中', md(at(-21)), '10:00'], ['报名截止', md(cut2), '18:00'], ['待举办', '当前阶段'], ['鸣笛开跑', md(e2), '18:30'], ['赛事结束', md(e2), '21:00']],
        sched: [[md(cut2), '18:00', '报名截止', '16 支队伍已满员'], [md(e2), '18:00', '开放检录', '徐汇滨江 · 云锦路集合点'], [md(e2), '18:30', '鸣笛开跑', '4 × 2.5KM 接力'], [md(e2), '21:00', '赛事结束', '']]
      },
      {
        id: 'e3', title: '滨江 10KM 夜跑挑战赛', vis: 'pub', status: 'open', date: day(e3), iso: e3, km: 3.4, time: '19:00–21:00',
        place: '西岸滨江 · 龙腾大道起跑', price: 39, unit: '人', cap: 100, signed: 100,
        cover: A + 'photo-nightrun.jpg', tags: ['#个人计时', '#新手可参加', '#人生首赛'],
        intro: '沿西岸滨江完成 10KM 指定路线，按个人净计时排名。比赛设 90 分钟关门时间，完赛可领取纪念奖牌。',
        meet: '集合与检录：西岸滨江 · 龙腾大道起跑区',
        notice: '请佩戴号码布与反光装备，遵守现场领跑员指引。报名费用含计时、基础补给与完赛纪念。',
        stage: 0, countdown: ['距报名截止', left(add(e3, -1), '18:00')],
        steps: [['报名中', '当前阶段'], ['报名截止', md(add(e3, -1)), '18:00'], ['开放检录', md(e3), '18:30'], ['鸣笛开跑', md(e3), '19:00'], ['赛事结束', md(e3), '21:00']],
        sched: [[md(add(e3, -1)), '18:00', '报名截止', ''], [md(e3), '18:30', '开放检录', '西岸滨江 · 龙腾大道起跑区'], [md(e3), '19:00', '鸣笛开跑', '10KM 个人计时'], [md(e3), '21:00', '赛事结束', '']],
        people: [['张一', AV.mascot], ['周七', AV.runner], ['赵十二', AV.tennis], ['王十', AV.hoop], ['李二', AV.racket], ['钱五', AV.mascot], ['周十五', AV.runner], ['陈六', AV.tennis], ['林晓羽', AV.hoop]],
        waitlist: [['郑子涵', md(at(-2)) + ' 21:14 加入', AV.racket], ['吴可可', md(at(-2)) + ' 22:40 加入', AV.mascot], ['孙一鸣', md(at(-1)) + ' 09:02 加入', AV.runner]]
      },
      {
        id: 'e4', title: '城市接力 · 一起跑出光', vis: 'pub', status: 'open', date: day(e4), iso: e4, time: '18:30–21:00',
        place: '徐汇滨江 · 云锦路集合', price: 99, unit: '队', cap: 16, signed: 12, team: true,
        cover: A + 'photo-track.jpg', tags: ['#4 人接力', '#夜跑', '#团队赛'],
        intro: '4 人一队，每人 2.5KM 接力完成 10KM，按团队总成绩排名。还剩 4 个队伍名额。',
        meet: '集合与检录：徐汇滨江 · 云锦路集合点',
        notice: '每队需 4 人到场检录，接力棒由主办方提供；报名费用含计时与基础补给。',
        stage: 0, countdown: ['距报名截止', left(add(e4, -1), '18:00')],
        steps: [['报名中', '当前阶段'], ['报名截止', md(add(e4, -1)), '18:00'], ['开放检录', md(e4), '18:00'], ['鸣笛开跑', md(e4), '18:30'], ['赛事结束', md(e4), '21:00']],
        sched: [[md(add(e4, -1)), '18:00', '报名截止', ''], [md(e4), '18:00', '开放检录', '徐汇滨江 · 云锦路集合点'], [md(e4), '18:30', '鸣笛开跑', '4 × 2.5KM 接力'], [md(e4), '21:00', '赛事结束', '']]
      },
      {
        id: 'e5', title: '月度 5KM · 跑出新纪录', vis: 'pri', status: 'ended', date: day(e5), iso: e5, time: '19:00–20:30',
        place: '浦东滨江 · 源深体育场', price: 0, unit: '人', cap: 40, signed: 40, finished: 40,
        cover: A + 'photo-hands.jpg', tags: ['#月度挑战', '#个人计时'],
        intro: '每月一次 5KM 计时跑，记录自己的进步。本月 40 位成员完赛。',
        meet: '集合与检录：浦东滨江 · 源深体育场',
        notice: '仅俱乐部成员可报名；成绩以计时芯片为准。',
        stage: 4, countdown: ['赛事已结束', '40 人完赛'],
        steps: [['报名中', md(add(e5, -16)), '10:00'], ['报名截止', md(add(e5, -1)), '18:00'], ['开放检录', md(e5), '18:30'], ['鸣笛开跑', md(e5), '19:00'], ['赛事结束', '已结束']],
        sched: [[md(add(e5, -1)), '18:00', '报名截止', ''], [md(e5), '18:30', '开放检录', '浦东滨江 · 源深体育场'], [md(e5), '19:00', '鸣笛开跑', '5KM 个人计时'], [md(e5), '20:30', '赛事结束', '40 人完赛']]
      }
    ],
    album: [
      {
        title: md(last1) + ' · 追着晚风，跑过西岸', photos: [
          { src: A + 'photo-nightrun.jpg', title: '西岸滨江夜跑', date: C.full(last1), by: 'm0', caption: '跑完的快乐，值得记录' },
          { src: A + 'photo-shoe.jpg', title: '出发前系好鞋带', date: C.full(last1), by: 'm0', caption: '每一步，都算数' },
          { src: A + 'photo-hands.jpg', title: '跑完一起加油', date: C.full(last1), by: 'm1', caption: '跑完这场，快乐加倍' },
          { src: A + 'photo-track.jpg', title: '进阶组冲刺', date: C.full(last1), by: 'm2', caption: '风是暖的，配速是稳的' }
        ]
      },
      {
        title: md(last2) + ' · 日出有氧 · 滨江慢跑', photos: [
          { src: A + 'photo-sunrise.jpg', title: '日出时分的滨江', date: C.full(last2), by: 'm5', caption: '把晚霞装进跑步路线' }
        ]
      }
    ],
    moments: [
      { photo: 0, text: '跑完这场，快乐加倍', who: '小乔 · ' + md(last1), img: A + 'photo-hands.jpg', at: [0, 2] },
      { photo: 1, text: '把晚霞装进跑步路线', who: '周也 · ' + md(last2), img: A + 'photo-sunrise.jpg', at: [1, 0] },
      { photo: 2, text: '每一步，都算数', who: '阿林 · ' + md(last1), img: A + 'photo-shoe.jpg', at: [0, 1] }
    ],
    chat: {
      notice: day(a1) + ' 19:00 西岸滨江集合，记得带头灯和饮用水',
      msgs: [
        { t: 'time', text: '昨天 19:42' },
        { t: 'msg', who: '小乔', av: MASCOT, text: week(a1) + '晚上 7 点，西岸滨江集合！' },
        { t: 'me', text: '收到，起点见。' },
        { t: 'card', owner: true, act: 'a1' },
        { t: 'msg', who: '小乔', av: MASCOT, text: '记得带好饮用水，一起热身。' }
      ]
    },
    apply: {
      pending: [
        { id: 'p1', name: '林晓羽', from: '来自活动「追着晚风」· ' + md(at(-1)) + ' 申请', reason: '刚搬到徐汇，想找人一起夜跑', av: MASCOT },
        { id: 'p2', name: '周七', from: '朋友邀请 · ' + md(at(-1)) + ' 申请', reason: '配速 6 分左右，周末都有空', av: MASCOT },
        { id: 'p3', name: '王十', from: '搜索加入 · ' + md(at(-2)) + ' 申请', reason: '想参加滨江 10KM 挑战赛', av: MASCOT }
      ],
      approved: [
        { name: '小满', from: short(at(-18)) + ' 通过 · 朋友邀请' }, { name: 'Luna', from: short(at(-61)) + ' 通过 · 搜索加入' }, { name: '张一', from: short(at(-67)) + ' 通过 · 来自活动' },
        { name: '钱五', from: short(at(-73)) + ' 通过 · 搜索加入' }, { name: '陈六', from: short(at(-82)) + ' 通过 · 朋友邀请' }, { name: '周十五', from: short(at(-91)) + ' 通过 · 来自活动' },
        { name: '郑子涵', from: short(at(-100)) + ' 通过 · 搜索加入' }, { name: '吴可可', from: short(at(-115)) + ' 通过 · 朋友邀请' }, { name: '孙一鸣', from: short(at(-127)) + ' 通过 · 来自活动' },
        { name: '阿辰', from: short(at(-141)) + ' 通过 · 搜索加入' }, { name: '小雨', from: short(at(-155)) + ' 通过 · 朋友邀请' }, { name: '安安', from: short(at(-168)) + ' 通过 · 来自活动' }
      ],
      rejected: [{ name: 'Kevin', from: md(at(-10)) + ' 拒绝 · 想找羽毛球搭子' }]
    },
    settings: { needReview: true, searchable: true, aa: true, deadline: '活动前 3 小时', nNew: true, nSign: true, nStart: true, nResult: false }
  };

  /* 其余 5 个俱乐部：设计稿只画了广场卡片，详情页按访客身份展示，内容从广场卡片和「活动」栏里取 */
  function lite(o) {
    o.lite = true;
    o.logo = MASCOT;
    o.members = [{ id: o.id + '-o', name: o.owner, role: 'owner', title: o.ownerTitle, info: '主理人 · ' + o.ownerTitle, bio: o.desc, av: MASCOT, joined: '', month: 0, total: 0 }];
    o.extraMembers = o.count - 1; o.hiddenAdmins = 1;
    o.events = []; o.album = [{ title: '俱乐部瞬间', photos: [{ src: o.card, title: o.name, date: C.full(at(-20)).slice(0, 7), by: o.id + '-o', caption: o.desc }] }];
    o.moments = [{ photo: 0, text: o.desc, who: o.owner + ' · ' + +at(-20).slice(5, 7) + '月', img: o.card, at: [0, 0] }];
    o.chat = { notice: '', msgs: [] };
    o.apply = { pending: [], approved: [], rejected: [] };
    o.settings = { needReview: o.join !== 'free', searchable: true, aa: true, deadline: '活动前 3 小时', nNew: true, nSign: true, nStart: true, nResult: false };
    o.top = { name: o.topName, text: '本周参加活动 2 次' };
    o.cover = o.card;
    o.founded = '2024.06'; o.freq = '每周 ' + Math.max(1, o.weekActs - 1) + ' 次';
    o.acts.forEach(function (a) {
      a.iso = a.date; a.date = day(a.iso); a.km = o.km;
      a.photos = [a.cover]; a.vis = 'pub';
      a.groups = [{ name: '全员', cap: a.cap, signed: a.signed, pace: a.level }];
      a.meet = a.place; a.meetNote = a.meetNote || '提前 10 分钟到场签到，现场有俱乐部成员接待。';
      a.lead = a.lead || o.desc; a.how = a.how || '一组出发，现场按水平分组。'; a.who = a.who || '新手友好，按自己的节奏来。';
      a.plan = a.plan || [[a.time.split('–')[0], '集合签到', '确认分组'], ['', '开始活动', ''], [a.time.split('–')[1], '结束', '合影交流']];
      a.feeNote = a.feeNote || '场地费按人数分摊。'; a.bring = a.bring || '运动鞋与饮水。'; a.provide = a.provide || '比赛用球与现场组织。';
      a.rules = RULES_GENERAL;
      a.count = a.signed + ' / ' + a.cap + ' 人';
    });
    return o;
  }

  var others = [
    lite({ id: 'badminton', name: '国展羽毛球俱乐部', sport: 'badminton', sportName: '羽毛球', unit: '球友', count: 54, km: 2.6, fee: 60, feeText: '¥60 / 年', area: '浦东新区', district: '浦东新区', province: '上海市', city: '上海', weekActs: 3,
      card: A + 'cover-badminton.jpg', desc: '下班挥拍，快乐双打，新手也能轻松上场。', intro: '每' + week(a1) + '晚上在国展体育公园打双打，\n新手也能很快上场。',
      tags: ['新手友好', '每' + week(a1), '双打'], tagPool: ['球馆AA'], schedule: '每' + week(a1) + ' 20:00 双打', owner: 'MoFish', ownerTitle: '羽毛球教练', topName: '阿伟',
      acts: [{ id: 'b1', title: '国展' + week(a1) + ' · 羽毛球', status: 'open', date: a1, time: '20:00–22:00', place: '国展体育公园', price: 0, cap: 30, signed: 24, level: '双打 · 新手友好', cover: 'assets/img/act-badminton.jpg', tags: ['新手友好', '双打'], badge: '报名中', provide: '比赛用球与场地。' }] }),
    lite({ id: 'tennis', name: '周末网球俱乐部', sport: 'tennis', sportName: '网球', unit: '球友', count: 86, km: 4.2, fee: 0, join: 'free', area: '徐汇区', district: '徐汇区', province: '上海市', city: '上海', weekActs: 2,
      card: A + 'cover-tennis.jpg', desc: '从第一拍开始，把周末交给阳光和球场。', intro: '周末上午约在徐汇网球中心，\n双打轮转，打完一起吃早午餐。',
      tags: ['周末', '双打', 'NTRP 2.0+'], tagPool: ['新手友好'], schedule: '每周六 09:00 双打', owner: '小鹿', ownerTitle: '网球领队', topName: 'Coco',
      acts: [{ id: 't1', title: '周末网球双打局', status: 'open', date: C.next(6, 1), time: '09:00–11:00', place: '徐汇网球中心 · 3 号场', price: 0, cap: 8, signed: 6, level: '双打轮转', cover: 'assets/img/act-tennis.jpg', tags: ['双打', '周末'], badge: '报名中' }] }),
    lite({ id: 'pickle', name: '超级匹克球俱乐部', sport: 'pickle', sportName: '匹克球', unit: '球友', count: 62, km: 9.6, fee: 0, join: 'free', area: '闵行区', district: '闵行区', province: '上海市', city: '上海', weekActs: 3,
      card: A + 'cover-pickle.jpg', desc: '零基础也能上手，周末一起来打匹克球。', intro: '球拍和球都能借，\n零基础半小时就能打起来。',
      tags: ['零基础', '周末', '可借拍'], tagPool: ['亲子'], schedule: '每周日 14:00 体验局', owner: '大鹏', ownerTitle: '匹克球教练', topName: '豆豆',
      acts: [{ id: 'k1', title: '匹克球新手体验局', status: 'open', date: C.next(0, 1), time: '14:00–16:00', place: '闵行体育公园 · 匹克球馆', price: 0, cap: 16, signed: 10, level: '零基础可报', cover: A + 'cover-pickle.jpg', tags: ['零基础', '可借拍'], badge: '报名中' }] }),
    lite({ id: 'morning', name: '滨江晨跑团', sport: 'run', sportName: '跑步', unit: '跑友', count: 73, km: 3.8, fee: 0, join: 'free', area: '徐汇滨江', district: '徐汇区', province: '上海市', city: '上海', weekActs: 5,
      card: A + 'photo-sunrise.jpg', desc: '早起 5 公里，和日出一起开启新一天。', intro: '工作日早上 6:30 滨江见，\n跑完 5 公里刚好去上班。',
      tags: ['晨跑', '工作日', '5 KM'], tagPool: ['新手友好'], schedule: '工作日 06:30 晨跑', owner: '晨晨', ownerTitle: '晨跑领队', topName: '阿岚',
      acts: [{ id: 'r1', title: '日出 5KM · 滨江晨跑', status: 'open', date: C.work(3), time: '06:30–07:30', place: '徐汇滨江 · 龙美术馆南广场', price: 0, cap: 30, signed: 15, level: '配速 6′30″–7′30″ / KM', cover: A + 'photo-sunrise.jpg', tags: ['晨跑', '新手友好'], badge: '报名中' }] }),
    lite({ id: 'track', name: '田径进阶训练营', sport: 'run', sportName: '跑步', unit: '跑友', count: 41, km: 5.8, fee: 199, feeText: '¥199 / 季', area: '静安区', district: '静安区', province: '上海市', city: '上海', weekActs: 2,
      card: A + 'photo-track.jpg', desc: '教练带练，间歇跑与配速课一次学会。', intro: '每周两次教练带练，\n用间歇跑和配速课帮你跑得更快。',
      tags: ['教练带练', '间歇跑', '进阶'], tagPool: ['配速课'], schedule: '每周二、五 19:00 训练', owner: '刘教练', ownerTitle: '田径教练', topName: '阿成',
      acts: [{ id: 'k2', title: '400 米间歇训练课', status: 'open', date: C.next([2, 5], 3), time: '19:00–20:30', place: '静安体育中心 · 田径场', price: 0, cap: 20, signed: 12, level: '能连续跑 5 公里', cover: A + 'photo-track.jpg', tags: ['进阶', '间歇跑'], badge: '报名中' }] }),
    /* 篮球、足球、骑行、飞盘、瑜伽：俱乐部广场筛选新加的运动，各补一个俱乐部（封面先借用现有图片） */
    lite({ id: 'hoop', name: '星跃篮球俱乐部', sport: 'basketball', sportName: '篮球', unit: '球友', count: 236, km: 2.1, fee: 0, join: 'free', area: '浦东新区', district: '浦东新区', province: '上海市', city: '上海', weekActs: 4,
      card: 'assets/img/note-hoop.jpg', desc: '下班来打半场，3V3 随到随打。', intro: '每周二、四、六晚上在星跃篮球馆，\n人多分队打全场，人少打半场。',
      tags: ['随到随打', '3V3', '每周三次'], tagPool: ['新手友好'], schedule: '每周二、四、六 19:00', owner: '大伟', ownerTitle: '篮球队长', topName: '老周',
      acts: [{ id: 'h1', title: '周六篮球半场局', status: 'open', date: C.next(6, 1), time: '14:00–16:00', place: '星跃篮球馆', price: 20, cap: 10, signed: 8, level: '有一定基础', cover: 'assets/img/vd-photo-3.jpg', tags: ['半场', '3V3'], badge: '报名中' }] }),
    lite({ id: 'soccer', name: '源深周末足球队', sport: 'football', sportName: '足球', unit: '球友', count: 45, km: 4.5, fee: 50, feeText: '¥50 / 月', area: '浦东新区', district: '浦东新区', province: '上海市', city: '上海', weekActs: 1,
      card: 'assets/img/banner-football.jpg', desc: '固定周日上午踢八人制，缺人随时补位。', intro: '每周日上午在源深体育中心踢八人制，\n会费用来订场和买队服。',
      tags: ['八人制', '每周日', '有队服'], tagPool: ['业余联赛'], schedule: '每周日 09:30 八人制', owner: '小满', ownerTitle: '足球队长', topName: '阿杰',
      acts: [{ id: 's1', title: '周日足球凑一队', status: 'open', date: C.next(0, 1), time: '09:30–11:30', place: '源深体育中心', price: 30, cap: 16, signed: 11, level: '能完整踢一场', cover: 'assets/img/note-stadium.jpg', tags: ['八人制'], badge: '报名中' }] }),
    lite({ id: 'ride', name: '滨江骑行社', sport: 'ride', sportName: '骑行', unit: '骑友', count: 312, km: 12.5, fee: 0, join: 'free', area: '浦东前滩', district: '浦东新区', province: '上海市', city: '上海', weekActs: 3,
      card: A + 'cover-ride.jpg', desc: '沿着黄浦江骑 30 公里，看日落也看城市灯光。', intro: '周末傍晚从前滩出发沿江骑行，\n公路车、山地车、通勤车都欢迎。',
      tags: ['周末', '30 KM', '看日落'], tagPool: ['新手友好'], schedule: '每周六 16:30 江边骑行', owner: '阿骁', ownerTitle: '骑行领队', topName: '小川',
      acts: [{ id: 'y1', title: '周六日落 30KM 江边骑', status: 'open', date: C.next(6, 1), time: '16:30–18:30', place: '前滩休闲公园', price: 0, cap: 40, signed: 26, level: '均速 20 KM/H', cover: A + 'cover-ride.jpg', tags: ['日落', '30 KM'], badge: '报名中', provide: '领骑、补给点与收队车。' }] }),
    lite({ id: 'disc', name: '城市飞盘俱乐部', sport: 'frisbee', sportName: '飞盘', unit: '盘友', count: 38, km: 1.8, fee: 0, join: 'free', area: '徐汇区', district: '徐汇区', province: '上海市', city: '上海', weekActs: 2,
      card: A + 'cover-frisbee.jpg', desc: '零基础教学 + 分队对抗，一起在草地上奔跑。', intro: '每周六上午草地见，先教传接盘，\n再分队打一场。',
      tags: ['零基础', '分队对抗', '每周六'], tagPool: ['新手友好'], schedule: '每周六 10:00 草地飞盘', owner: 'Momo', ownerTitle: '飞盘教练', topName: '阿乐',
      acts: [{ id: 'f1', title: '飞盘新手教学局', status: 'open', date: C.next(6, 1), time: '10:00–12:00', place: '徐汇滨江草坪', price: 0, cap: 24, signed: 15, level: '零基础可报', cover: A + 'cover-frisbee.jpg', tags: ['零基础'], badge: '报名中', provide: '飞盘与分队背心。' }] }),
    lite({ id: 'yoga', name: '晨光瑜伽社', sport: 'yoga', sportName: '瑜伽', unit: '成员', count: 156, km: 2.2, fee: 168, feeText: '¥168 / 月', area: '静安区', district: '静安区', province: '上海市', city: '上海', weekActs: 6,
      card: A + 'cover-yoga.jpg', desc: '老师带练流瑜伽和拉伸，下班放松一小时。', intro: '每周六节小班课，\n会费包含老师课时和场地。',
      tags: ['老师带练', '小班课', '拉伸放松'], tagPool: ['新手友好'], schedule: '工作日 19:30 小班课', owner: 'Yuki', ownerTitle: '瑜伽老师', topName: '安安',
      acts: [{ id: 'g1', title: '下班流瑜伽 · 小班课', status: 'open', date: C.work(1), time: '19:30–20:30', place: '静安 · 晨光瑜伽馆', price: 0, cap: 12, signed: 9, level: '零基础可练', cover: A + 'cover-yoga.jpg', tags: ['小班', '零基础'], badge: '报名中', provide: '瑜伽垫与拉伸带。' }] })
  ];

  var clubs = [night].concat(others);
  var byId = {};
  clubs.forEach(function (c) { byId[c.id] = c; });

  /* 每个俱乐部里「我」的身份：owner 主理人 / member 成员 / visitor 未加入 / pending 申请中 / restricted 被限制访问 / removed 被移出 */
  var role = { night: 'member' };

  /* 主理人注册 / 创建俱乐部（审核状态：none 未申请 / review 审核中 / pass 通过 / fail 未通过） */
  var reg = {
    state: 'none',
    profile: { nick: '阿林', gender: '男', phone: '138****6721', star: '', mbti: '', tags: [] },
    club: { name: '', size: '', sport: '跑步', region: '上海市 · 徐汇区', intro: '每周相约滨江夜跑，不卷配速，一起出发。', tags: ['新手友好', '滨江夜跑'], logo: '' },
    skipped: false, submittedAt: '', reviewedAt: ''
  };

  NN.clubData = {
    A: A, MASCOT: MASCOT, AV: AV,
    clubs: clubs, byId: byId, role: role, reg: reg,
    pastDay: { act: md(last1), ev: md(e5) },     // 最近一次活动、赛事的日期
    dates: { a1: a1, e3: e3 },
    STATUS: { open: '报名中', soon: '待举办', full: '已满员', ended: '已结束', draft: '草稿', recruit: '待招募' },
    SPORT_ICON: { run: A + 'sport-run.svg', badminton: A + 'sport-badminton.svg', tennis: A + 'sport-tennis.svg', pickle: A + 'sport-pickle.svg',
      basketball: A + 'sport-basketball.svg', football: A + 'sport-football.svg', ride: A + 'sport-ride.svg', frisbee: A + 'sport-frisbee.svg', yoga: A + 'sport-yoga.svg' }
  };
})();
