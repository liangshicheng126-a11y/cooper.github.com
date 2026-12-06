/* =========================================================
   首页能点进去的页面：搜索、消息、选择城市、全部行程、我的二维码
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var $ = function (id) { return document.getElementById(id); };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };

  /* ---------- 1. 搜索 ---------- */
  var srInput = $('srInput');
  var srTab = 'venue';
  var srMatched = true;
  var KEYWORDS = /浦东|足球|羽毛球|篮球|网球|乒乓|匹克|飞盘|排球|场|馆|牛|球|运动|体育|附近/;
  var SR_NAME = { venue: '场地', note: '笔记', act: '活动/赛事' };

  function srShow(name) {
    each(document.querySelectorAll('#page-search .sr-pane'), function (p) {
      p.classList.toggle('is-on', p.getAttribute('data-pane') === name);
    });
    var pane = document.querySelector('#page-search [data-pane="' + name + '"]');
    var h = name === 'empty' ? 740 : 214 + pane.offsetHeight + 24;
    $('srContent').style.height = Math.max(812, h) + 'px';
  }
  function srRender() {
    var B = NN.booking;
    $('srVenues').innerHTML = B.VENUES.map(B.cardHTML).join('');
    $('srReco').innerHTML = B.cardHTML(B.VENUES[0]);
  }
  function srUpdate() {
    if (srMatched) srShow(srTab);
    else {
      $('srEmptyText').textContent = '没有找到相关' + SR_NAME[srTab];
      srShow('empty');
    }
    $('srClear').classList.toggle('is-hidden', !srInput.value);
  }
  var srTabs = NN.initTabs($('srTabs'), function (key) { srTab = key; srUpdate(); });
  function doSearch() {
    var q = srInput.value.trim();
    if (!q) { NN.toast('请输入要搜索的内容'); return; }
    srInput.blur();
    srMatched = KEYWORDS.test(q);
    document.querySelector('#page-search .scroll').scrollTop = 0;
    srUpdate();
  }
  $('srGo').addEventListener('click', doSearch);
  srInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); doSearch(); }
  });
  srInput.addEventListener('input', function () { $('srClear').classList.toggle('is-hidden', !srInput.value); });
  $('srClear').addEventListener('click', function (e) {
    e.preventDefault();
    srInput.value = '';
    $('srClear').classList.add('is-hidden');
    srInput.focus();
  });
  $('srNear').addEventListener('click', function () {
    srInput.value = '附近场馆';
    srMatched = true;
    srTab = 'venue';
    srTabs.select('venue');
    srUpdate();
  });
  NN.hooks.search = {
    enter: function () { srRender(); srMatched = KEYWORDS.test(srInput.value.trim() || '浦东'); srUpdate(); },
    resume: function () { srRender(); }
  };

  /* ---------- 2. 消息 ---------- */
  var CHATS = [
    { name: '牛牛客服 · 官方', logo: true, pre: '您的退款申请已有处理结果', time: '09:42', badge: 2, flag: 'pin' },
    { name: '周末羽毛球 · 活动群', av: 'av-court.jpg', pre: '阿凯：欢迎新朋友！11.07 周六 19:45 入口集合', time: '刚刚', badge: 2 },
    { name: '轻松局找搭子 · 组局群', av: 'av-people.jpg', pre: '阿凯：欢迎！周六 20:00 开打，场地费我请', time: '10:35', badge: 2 },
    { name: '羽毛球多人转 · 赛事群', av: 'av-court.jpg', pre: '阿凯：欢迎参赛！请 13:30 前到场签到', time: '10:31', badge: 2 },
    { name: '周末羽毛球俱乐部群', av: 'av-mascot.jpg', pre: '阿杰：周六下午有人一起订场吗？', time: '10:28', badge: 2 },
    { name: '小林的运动日常', av: 'av-man.jpg', pre: '好呀，那我们明晚球场见！', time: '昨天' },
    { name: '牛牛周末飞盘交流群', av: 'av-mascot.jpg', pre: '[12条] 小周：集合地点已更新', time: '昨天', flag: 'mute' },
    { name: '爱打羽毛球的阿凯同学', av: 'av-boy.jpg', pre: '这是我平时最常去的场馆，环境很不错', time: '周一' }
  ];
  var NOTICES = [
    { av: 'av-man.jpg', t: '小林评论了你的笔记', d: '打得不错，下次一起约球！', m: '5分钟前' },
    { av: 'av-boy.jpg', t: '阿凯回复了你的评论', d: '这家球馆灯光很好，推荐试试。', m: '22分钟前' },
    { av: 'av-girl.jpg', t: '小乔评论了你的笔记', d: '周末飞盘局还有名额吗？', m: '1小时前' },
    { av: 'av-mascot.jpg', t: '小周回复了你的评论', d: '已经报名，周六球场见！', m: '昨天 19:40' }
  ];
  $('msgPm').innerHTML = CHATS.map(function (c, i) {
    return '<div class="chat" style="top:' + (13 + 76 * i) + 'px" data-chat="' + i + '">' +
      '<span class="av">' + (c.logo ? '<img src="assets/icons/logo-niu-50.svg" alt="">' : '<img src="assets/img/' + c.av + '" alt="">') + '</span>' +
      '<p class="nm' + (c.flag ? ' short' : '') + '">' + c.name + '</p>' +
      (c.flag ? '<img class="flag" src="assets/icons/' + (c.flag === 'pin' ? 'pin-12' : 'mute-12') + '.svg" alt="">' : '') +
      '<p class="pv">' + c.pre + '</p><p class="tm">' + c.time + '</p>' +
      (c.badge ? '<span class="badge">' + c.badge + '</span>' : '') + '</div>';
  }).join('');
  $('msgHdList').innerHTML = NOTICES.map(function (n, i) {
    return '<div class="note-row" style="top:' + (68 + 104 * i) + 'px">' +
      '<img class="av" src="assets/img/' + n.av + '" alt=""><p class="t">' + n.t + '</p><p class="d">' + n.d + '</p>' +
      '<p class="m">' + n.m + '</p><img class="th" src="assets/img/venue-niuniu.jpg" alt=""></div>';
  }).join('');

  var msgCat = 'pm';
  var IND_X = { pm: 75, hd: 173.5, fw: 272 };
  var paneH = {
    pm: function () { return 13 + 76 * CHATS.length; },
    hd: function () { return 68 + 104 * NOTICES.length; },
    fw: function () { return 36 + 140 * $('msgFwList').querySelectorAll('.svc:not(.is-hidden)').length; }
  };
  function showCat(cat) {
    msgCat = cat;
    each(document.querySelectorAll('#page-msg .msg-cat'), function (b) { b.classList.toggle('is-on', b.getAttribute('data-cat') === cat); });
    each(document.querySelectorAll('#page-msg .msg-pane'), function (p) { p.classList.toggle('is-on', p.getAttribute('data-pane') === cat); });
    $('msgInd').style.transform = 'translate3d(' + IND_X[cat] + 'px,0,0)';
    $('msgContent').style.height = Math.max(812, 216 + paneH[cat]() + 40) + 'px';
  }
  each(document.querySelectorAll('#page-msg .msg-cat'), function (b) {
    b.addEventListener('click', function () { showCat(b.getAttribute('data-cat')); });
  });

  // 「全部已读」：当前分类的红点全部消失，底部出现提示
  var READ_TEXT = { pm: '聊天消息已全部标为已读', hd: '互动消息已全部标为已读', fw: '服务消息已全部标为已读' };
  var msgTimer = 0;
  function msgToast(text) {
    $('msgToastText').textContent = text;
    var t = $('msgToast');
    t.classList.add('is-show');
    clearTimeout(msgTimer);
    msgTimer = setTimeout(function () { t.classList.remove('is-show'); }, 150 + 2000);
  }
  function catBadge(cat) { return document.querySelector('#page-msg .msg-cat[data-cat="' + cat + '"] .badge'); }
  $('msgRead').addEventListener('click', function () {
    var pane = document.querySelector('#page-msg .msg-pane[data-pane="' + msgCat + '"]');
    each(pane.querySelectorAll('.badge'), function (b) { b.classList.add('is-read'); });
    catBadge(msgCat).classList.add('is-read');
    msgToast(READ_TEXT[msgCat]);
  });
  $('msgPm').addEventListener('click', function (e) {
    var row = e.target.closest('.chat');
    if (!row) return;
    var b = row.querySelector('.badge');
    if (b) b.classList.add('is-read');
    if (!$('msgPm').querySelector('.badge:not(.is-read)')) catBadge('pm').classList.add('is-read');
    NN.toast('聊天页演示版暂未开放');
  });
  NN.initTabs($('msgHdTabs'), function (key) {
    $('msgHdList').style.display = key === 'cmt' ? '' : 'none';
    $('msgHdEmpty').classList.toggle('is-on', key !== 'cmt');
  });
  NN.initTabs($('msgFwTabs'), function (key) {
    var n = 0;
    each($('msgFwList').querySelectorAll('.svc'), function (s) {
      var show = key === 'all' || s.getAttribute('data-kind') === key;
      s.classList.toggle('is-hidden', !show);
      if (show) n++;
    });
    $('msgFwEmpty').classList.toggle('is-on', !n);
    showCat('fw');
  });
  NN.hooks.msg = { enter: function () { showCat('pm'); } };
  showCat('pm');

  /* ---------- 3. 选择城市 ---------- */
  var city = '上海';
  var DIRECT = { '北京市': '北京', '天津市': '天津', '上海市': '上海', '重庆市': '重庆', '香港特别行政区': '香港', '澳门特别行政区': '澳门' };
  var PROVINCES = [
    ['北京市'], ['天津市'],
    ['河北省', '石家庄 唐山 秦皇岛 邯郸 邢台 保定 张家口 承德 沧州 廊坊 衡水'],
    ['山西省', '太原 大同 阳泉 长治 晋城 朔州 晋中 运城 忻州 临汾 吕梁'],
    ['内蒙古自治区', '呼和浩特 包头 乌海 赤峰 通辽 鄂尔多斯 呼伦贝尔 巴彦淖尔 乌兰察布'],
    ['辽宁省', '沈阳 大连 鞍山 抚顺 本溪 丹东 锦州 营口 阜新 辽阳 盘锦 铁岭 朝阳 葫芦岛'],
    ['吉林省', '长春 吉林 四平 辽源 通化 白山 松原 白城'],
    ['黑龙江省', '哈尔滨 齐齐哈尔 鸡西 鹤岗 双鸭山 大庆 伊春 佳木斯 七台河 牡丹江 黑河 绥化'],
    ['上海市'],
    ['江苏省', '南京 无锡 徐州 常州 苏州 南通 连云港 淮安 盐城 扬州 镇江 泰州 宿迁'],
    ['浙江省', '杭州 宁波 温州 嘉兴 湖州 绍兴 金华 衢州 舟山 台州 丽水'],
    ['安徽省', '合肥 芜湖 蚌埠 淮南 马鞍山 淮北 铜陵 安庆 黄山 滁州 阜阳 宿州 六安 亳州 池州 宣城'],
    ['福建省', '福州 厦门 莆田 三明 泉州 漳州 南平 龙岩 宁德'],
    ['江西省', '南昌 景德镇 萍乡 九江 新余 鹰潭 赣州 吉安 宜春 抚州 上饶'],
    ['山东省', '济南 青岛 淄博 枣庄 东营 烟台 潍坊 济宁 泰安 威海 日照 临沂 德州 聊城 滨州 菏泽'],
    ['河南省', '郑州 开封 洛阳 平顶山 安阳 鹤壁 新乡 焦作 濮阳 许昌 漯河 三门峡 南阳 商丘 信阳 周口 驻马店'],
    ['湖北省', '武汉 黄石 十堰 宜昌 襄阳 鄂州 荆门 孝感 荆州 黄冈 咸宁 随州'],
    ['湖南省', '长沙 株洲 湘潭 衡阳 邵阳 岳阳 常德 张家界 益阳 郴州 永州 怀化 娄底'],
    ['广东省', '广州 韶关 深圳 珠海 汕头 佛山 江门 湛江 茂名 肇庆 惠州 梅州 汕尾 河源 阳江 清远 东莞 中山 潮州 揭阳 云浮'],
    ['广西壮族自治区', '南宁 柳州 桂林 梧州 北海 防城港 钦州 贵港 玉林 百色 贺州 河池 来宾 崇左'],
    ['海南省', '海口 三亚 三沙 儋州'],
    ['重庆市'],
    ['四川省', '成都 自贡 攀枝花 泸州 德阳 绵阳 广元 遂宁 内江 乐山 南充 眉山 宜宾 广安 达州 雅安 巴中 资阳'],
    ['贵州省', '贵阳 六盘水 遵义 安顺 毕节 铜仁'],
    ['云南省', '昆明 曲靖 玉溪 保山 昭通 丽江 普洱 临沧'],
    ['西藏自治区', '拉萨 日喀则 昌都 林芝 山南 那曲'],
    ['陕西省', '西安 铜川 宝鸡 咸阳 渭南 延安 汉中 榆林 安康 商洛'],
    ['甘肃省', '兰州 嘉峪关 金昌 白银 天水 武威 张掖 平凉 酒泉 庆阳 定西 陇南'],
    ['青海省', '西宁 海东'],
    ['宁夏回族自治区', '银川 石嘴山 吴忠 固原 中卫'],
    ['新疆维吾尔自治区', '乌鲁木齐 克拉玛依 吐鲁番 哈密'],
    ['台湾省', '台北 新北 桃园 台中 台南 高雄'],
    ['香港特别行政区'], ['澳门特别行政区']
  ];
  var province = PROVINCES[18];
  var CHEV = '<img class="c" src="assets/icons/chev-16-g9.svg" alt="">';

  $('provList').innerHTML = PROVINCES.map(function (p, i) {
    return '<button class="plist-row" data-prov="' + i + '"><span class="n">' + p[0] + '</span>' + CHEV + '</button>';
  }).join('');

  function cityRow(name) {
    return '<button class="plist-row" data-pick="' + name + '"><span class="n">' + name + (DIRECT[name + '市'] || /香港|澳门/.test(name) ? '' : '市') + '</span>' +
      (name === city ? '<span class="ok">当前</span>' : '') + '</button>';
  }
  function paintChips() {
    each(document.querySelectorAll('#page-city .cchip'), function (c) { c.classList.toggle('is-on', c.getAttribute('data-city') === city); });
  }
  function layoutCityWidgets() {
    each(document.querySelectorAll('.city'), function (w) {
      var n = w.querySelector('.name'), a = w.querySelector('.arrow');
      if (!n || !a) return;
      n.textContent = city;
      a.style.left = Math.max(32, n.offsetWidth + 4) + 'px';
    });
  }
  function pickCity(name, from) {
    city = name;
    paintChips();
    layoutCityWidgets();
    // 先让选中态亮一下，再返回
    setTimeout(function () { NN.leave('city'); }, NN.reduced() ? 0 : 160);
  }
  $('page-city').addEventListener('click', function (e) {
    var chip = e.target.closest('.cchip');
    if (chip) { pickCity(chip.getAttribute('data-city')); return; }
    var p = e.target.closest('[data-prov]');
    if (p) {
      var prov = PROVINCES[+p.getAttribute('data-prov')];
      if (!prov[1]) { pickCity(DIRECT[prov[0]] || prov[0]); return; }
      province = prov;
      NN.go('province');
      return;
    }
    var r = e.target.closest('[data-pick]');
    if (r) pickCity(r.getAttribute('data-pick'));
  });
  $('cityLocate').addEventListener('click', function () {
    NN.toast('已重新定位：上海');
    if (city !== '上海') { city = '上海'; paintChips(); layoutCityWidgets(); }
  });

  // 搜索城市：输入就筛选
  var ALL_CITIES = [];
  PROVINCES.forEach(function (p) {
    if (p[1]) ALL_CITIES = ALL_CITIES.concat(p[1].split(' '));
    else ALL_CITIES.push(DIRECT[p[0]]);
  });
  $('citySearch').addEventListener('input', function () {
    var q = this.value.trim().replace(/市$/, '');
    var res = $('cityResults');
    if (!q) {
      res.style.display = 'none';
      $('cityMain').style.display = '';
      $('cityContent').style.height = '2357px';
      return;
    }
    var hit = ALL_CITIES.filter(function (c) { return c.indexOf(q) >= 0; });
    res.innerHTML = hit.length ? '<div class="plist" style="position:relative">' + hit.map(cityRow).join('') + '</div>' :
      '<p class="plist-empty">没有找到「' + q.replace(/[<>&"]/g, '') + '」相关的城市</p>';
    res.style.display = '';
    $('cityMain').style.display = 'none';
    $('cityContent').style.height = Math.max(812, 144 + res.offsetHeight + 40) + 'px';
  });
  NN.hooks.city = {
    enter: function () {
      $('citySearch').value = '';
      $('cityResults').style.display = 'none';
      $('cityMain').style.display = '';
      $('cityContent').style.height = '2357px';
      paintChips();
    }
  };
  NN.hooks.province = {
    enter: function () {
      $('pvTitle').textContent = province[0];
      $('pvList').innerHTML = province[1].split(' ').map(cityRow).join('');
      $('pvContent').style.height = Math.max(812, 100 + province[1].split(' ').length * 56 + 40) + 'px';
    }
  };
  $('pvList').addEventListener('click', function (e) {
    var r = e.target.closest('[data-pick]');
    if (r) pickCity(r.getAttribute('data-pick'));
  });

  /* ---------- 4. 全部行程 ---------- */
  var TRIPS = [
    { name: '浦发银行东方体育中心', dist: '1.22km', date: '12.04 周四', time: '19:00-21:00', img: 'assets/img/trip-1.jpg' },
    { name: '三林体育场', dist: '2.80km', date: '12.06 周日', time: '15:00-17:00', img: 'assets/img/trip-2.jpg' },
    { name: '源深体育中心', dist: '4.50km', date: '12.09 周三', time: '20:00-22:00', img: 'assets/img/trip-3.jpg' },
    { name: '世纪公园网球场', dist: '6.10km', date: '11.21 周六', time: '09:00-11:00', img: 'assets/img/trip-2.jpg', ended: true },
    { name: '前滩体育公园', dist: '3.30km', date: '11.15 周日', time: '18:00-20:00', img: 'assets/img/trip-1.jpg', ended: true }
  ];
  // 订场成功后，新订单出现在「即将开始」最上面
  NN.addTrip = function (t) { t.isNew = true; TRIPS.unshift(t); };

  var seg = 'all';
  var SEG_I = { all: 0, up: 1, end: 2 };
  var tpList = $('tpList');
  function tripHTML(t) {
    return '<div class="trip' + (t.ended ? ' is-ended' : '') + (t.isNew ? ' is-new' : '') + '" data-toast="行程详情演示版暂未开放">' +
      '<div class="bg"><img src="' + t.img + '" alt=""></div><p class="name">' + t.name + '</p><p class="dist">' + t.dist + '</p>' +
      '<p class="chip date">' + t.date + '</p><p class="chip time">' + t.time + '</p>' +
      '<span class="qr tap" data-toast="入场码演示版暂未开放"><img class="qbg" src="assets/icons/qr-btn-bg.svg" alt=""><img class="qg" src="assets/icons/qr-glyph.svg" alt=""></span></div>';
  }
  function renderTrips() {
    var up = TRIPS.filter(function (t) { return !t.ended; });
    var end = TRIPS.filter(function (t) { return t.ended; });
    var h = '';
    if (seg !== 'end' && up.length) h += '<p class="tp-h">即将开始</p>' + up.map(tripHTML).join('');
    if (seg !== 'up' && end.length) h += '<p class="tp-h' + (seg === 'all' ? ' end' : '') + '">已结束</p>' + end.map(tripHTML).join('');
    tpList.innerHTML = h;
    TRIPS.forEach(function (t) { t.isNew = false; });
    $('tpContent').style.height = Math.max(812, 153 + tpList.offsetHeight + 24) + 'px';
  }
  function setSeg(key, animate) {
    seg = key;
    each(document.querySelectorAll('#tpSeg button'), function (b) { b.classList.toggle('is-on', b.getAttribute('data-seg') === key); });
    document.querySelector('#tpSeg .seg-pill').style.transform = 'translate3d(' + (SEG_I[key] * 111.67) + 'px,0,0)';
    if (!animate) { renderTrips(); return; }
    tpList.classList.add('is-fading');
    setTimeout(function () { renderTrips(); tpList.classList.remove('is-fading'); }, 180);
  }
  each(document.querySelectorAll('#tpSeg button'), function (b) {
    b.addEventListener('click', function () { if (b.getAttribute('data-seg') !== seg) setSeg(b.getAttribute('data-seg'), true); });
  });
  NN.hooks.trips = { enter: function () { setSeg('all', false); } };
  renderTrips();
})();

/* =========================================================
   细节动效：笔记点赞、社牛 / 聚牛首次进入的骨架屏
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;

  // 1. 点赞：点赞按钮自己处理，不触发整张卡片的点击
  document.getElementById('app').addEventListener('click', function (e) {
    var like = e.target.closest('.note .like');
    if (!like) return;
    e.preventDefault();
    e.stopPropagation();
    var num = like.querySelector('span');
    var img = like.querySelector('img');
    var on = !like.classList.contains('is-liked');
    like.classList.toggle('is-liked', on);
    img.src = 'assets/icons/' + (on ? 'like-16-on' : 'like-16') + '.svg';
    num.textContent = (parseInt(num.textContent, 10) || 0) + (on ? 1 : -1);
    if (on) NN.pop(img);
  }, true);

  // 2. 骨架屏：第一次进入社牛、聚牛时，先显示占位色块，内容准备好后淡入
  function blocks(list) {
    return list.map(function (b) {
      return '<i style="left:' + b[0] + 'px;top:' + b[1] + 'px;width:' + b[2] + 'px;height:' + b[3] + 'px' + (b[4] ? ';border-radius:' + b[4] : '') + '"></i>';
    }).join('');
  }
  function noteSkel(x, y) {
    return [[x, y, 165, 200, '12px 12px 0 0'], [x + 7, y + 210, 150, 14], [x + 7, y + 230, 96, 14], [x, y + 258, 25, 25, '50%'], [x + 31, y + 263, 60, 12]];
  }
  function actSkel(y) {
    return [[0, y, 343, 170, '20px'], [12, y + 12, 114, 146, '12px'], [138, y + 16, 150, 18], [138, y + 42, 110, 12], [138, y + 74, 170, 12], [138, y + 94, 120, 12], [138, y + 126, 80, 12], [279, y + 122, 52, 32, '999px']];
  }
  var SKEL = {
    shequ: { sel: '.shequ-notes', top: 147, html: function () { return blocks([].concat(noteSkel(0, 0), noteSkel(178, 0), noteSkel(0, 298), noteSkel(178, 298))); } },
    juniu: { sel: '.feed', top: 260, html: function () { return blocks([].concat(actSkel(0), actSkel(182), actSkel(364))); } }
  };
  var seen = {};
  function showSkeleton(name) {
    if (seen[name]) return;
    seen[name] = true;
    var page = NN.pages[name];
    var cfg = SKEL[name];
    var content = page.querySelector('.content');
    var sk = document.createElement('div');
    sk.className = 'skel';
    sk.style.top = cfg.top + 'px';
    sk.style.width = '343px';
    sk.innerHTML = cfg.html();
    // 第一块（聚牛的卡片底板）用白色，跟真实卡片一致
    if (name === 'juniu') Array.prototype.forEach.call(sk.children, function (i, k) { if (k % 8 === 0) { i.style.background = '#fff'; i.style.boxShadow = '0 3px 8px rgba(0,0,0,0.08)'; } });
    content.appendChild(sk);
    content.classList.add('is-loading');
    setTimeout(function () {
      content.classList.remove('is-loading');
      sk.classList.add('is-out');
      setTimeout(function () { sk.remove(); }, 220);
    }, 700);
  }
  NN.hooks.shequ = { show: function () { showSkeleton('shequ'); } };
  NN.hooks.juniu = { show: function () { showSkeleton('juniu'); } };
})();
