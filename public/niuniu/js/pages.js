/* =========================================================
   首页能点进去的页面：搜索、消息、选择城市、全部行程、我的二维码
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var $ = function (id) { return document.getElementById(id); };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };

  /* ---------- 1. 搜索：按运动、地点、名称真的去匹配 ---------- */
  var srInput = $('srInput');
  var srTab = 'venue';
  var SR_NAME = { venue: '场地', note: '笔记', act: '活动/赛事' };
  var SPORTS = ['羽毛球', '乒乓球', '匹克球', '高尔夫', '篮球', '足球', '网球', '排球', '飞盘', '滑雪', '跑步', '骑行', '瑜伽', '徒步'];
  var COMMON = /附近|场馆|球馆|球场|场地|体育场|体育馆|运动场|活动|赛事|比赛|组局|订场|预约|运动|周边|上海|[馆场的\s]/g;   // 说的是「类型」而不是「哪一家」的词

  /* 「浦东足球场」拆成 运动=足球、地点或名称=浦东；两样都对得上才算 */
  function parse(q) {
    var sports = [], rest = q;
    SPORTS.forEach(function (s) {
      var short = s.replace(/球$/, '');
      if (rest.indexOf(s) >= 0) { sports.push(s); rest = rest.split(s).join(''); }
      else if (short.length > 1 && rest.indexOf(short) >= 0) { sports.push(s); rest = rest.split(short).join(''); }
      else if (s === '跑步' && /夜跑|晨跑|慢跑|跑团/.test(rest)) { sports.push(s); rest = rest.replace(/夜跑|晨跑|慢跑|跑团/g, ''); }
    });
    return { sports: sports, words: rest.replace(COMMON, ' ').trim().split(/\s+/).filter(Boolean) };
  }
  function hit(q, sports, text) {
    if (!q) return true;
    if (text.indexOf(q) >= 0) return true;
    var p = parse(q);
    if (p.sports.length && !p.sports.some(function (s) { return sports.indexOf(s) >= 0; })) return false;
    return p.words.every(function (w) { return text.indexOf(w) >= 0; });
  }
  function near(a, b) { return a.dist - b.dist; }
  function findVenues(q) {
    return NN.booking.VENUES.filter(function (v) { return hit(q, v.sports, v.name + v.addr + v.area + v.sports.join('')); }).sort(near);
  }
  function findActs(q) {
    return NN.juniu.items.filter(function (it) { return NN.juniu.phase(it) !== 'over' && hit(q, [it.sport], it.title + it.place + it.org + it.sport); });
  }

  function srShow(name) {
    each(document.querySelectorAll('#page-search .sr-pane'), function (p) {
      p.classList.toggle('is-on', p.getAttribute('data-pane') === name);
    });
    var pane = document.querySelector('#page-search [data-pane="' + name + '"]');
    var h = name === 'empty' ? 740 : 214 + pane.offsetHeight + 24;
    $('srContent').style.height = Math.max(812, h) + 'px';
  }
  function srUpdate() {
    var q = srInput.value.trim(), B = NN.booking, n = 0;
    $('srClear').classList.toggle('is-hidden', !srInput.value);
    if (srTab === 'note') n = NN.notes ? NN.notes.search(q) : 0;
    else if (srTab === 'venue') {
      var rows = findVenues(q), more = rows.length ? B.VENUES.filter(function (v) { return rows.indexOf(v) < 0; }).sort(near) : [];
      n = rows.length;
      $('srVenues').innerHTML = rows.map(B.cardHTML).join('') + (more.length ? '<p class="sr-more">附近其他场馆</p>' + more.map(B.cardHTML).join('') : '');
    } else {
      var acts = findActs(q);
      n = acts.length;
      $('srActs').innerHTML = acts.map(NN.juniu.card).join('');
    }
    if (n) { srShow(srTab); return; }
    $('srEmptyText').textContent = '没有找到和「' + q + '」相关的' + SR_NAME[srTab];
    $('srReco').innerHTML = B.cardHTML(B.VENUES.slice().sort(near)[0]);
    srShow('empty');
  }
  var srTabs = NN.initTabs($('srTabs'), function (key) { srTab = key; srUpdate(); });
  function doSearch() {
    var q = srInput.value.trim();
    if (!q) { NN.toast('请输入要搜索的内容'); return; }
    srInput.blur();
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
    srTab = 'venue';
    srTabs.select('venue');
    srUpdate();
  });
  NN.hooks.search = {
    enter: srUpdate,
    resume: srUpdate
  };

  /* ---------- 2. 消息：已移到 msg.js ---------- */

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
  NN.city = { get: function () { return city; }, set: function (name) { city = name; paintChips(); layoutCityWidgets(); } };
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

  /* ---------- 4. 我的行程（首页卡片 + 全部行程）：都从「订单中心」取，按时间先后排 ---------- */
  var C = NN.clock, ST = NN.store;
  function km(o) { return o.km ? o.km + 'km' : ''; }
  function leftText(o) {
    var n = C.diff(o.date);
    return n > 0 ? '距离活动还剩 ' + n + ' 天' : C.past(o.date, o.s) ? '正在进行' : '今天 ' + o.s + ' 开始';
  }
  // 进度条：离得越近，吉祥物越靠右（两端点之间满格 204，最多到 150，给右边的距离文字留位置）
  function fill(o) { return Math.round(Math.max(24, Math.min(150, 188 - 13.4 * (o.km || 0)))); }
  function homeCard(o) {
    return '<div class="trip-card tap" data-trip="' + o.id + '" role="button" tabindex="0" aria-label="' + o.name + '，' + C.day(o.date) + ' ' + o.s + '" style="--fill:' + fill(o) + 'px">' +
      '<div class="tc-bg"><img' + (o.card ? ' class="tc-crop"' : '') + ' src="' + (o.card || o.img) + '" alt="" decoding="async"></div>' +
      '<img class="tc-deco" src="assets/icons/trip-x-deco.svg" alt="">' +
      '<p class="tc-chip date">' + C.day(o.date) + '</p><p class="tc-chip time">' + o.s + '-' + o.e + '</p>' +
      '<p class="tc-name">' + o.name + '</p>' +
      '<span class="tc-qr tap" data-code="' + o.id + '" role="button" aria-label="入场码"><img class="ring" src="assets/icons/trip-qr-btn.svg" alt=""><img class="glyph" src="assets/icons/trip-qr-glyph.svg" alt=""></span>' +
      '<img class="tc-track" src="assets/icons/trip-track.svg" alt=""><i class="tc-fill"></i><p class="tc-dist">' + km(o) + '</p>' +
      '<span class="tc-pin"><img class="tip" src="assets/icons/trip-pin-tip.svg" alt=""><img class="head" src="assets/img/trip-mascot.png" alt=""></span>' +
      '<p class="tc-count">' + leftText(o) + '</p></div>';
  }
  var homeCar = document.querySelector('.trip-carousel'), homeHTML = '';
  function renderHomeTrips() {
    var up = ST.trips().up.slice(0, 5);                          // 首页最多 5 张，其余点「全部」看
    var h = up.map(homeCard).join('') || '<button class="trip-card is-none" data-go="book"><b>还没有行程</b><span>订一片场地，约上朋友一起动起来</span></button>';
    if (h === homeHTML) return;
    homeHTML = h;
    homeCar.querySelector('.carousel-track').innerHTML = h;
    $('trip-dots').innerHTML = up.length > 1 ? up.map(function () { return '<i class="dot"><b></b></i>'; }).join('') : '';
    if (homeCar._carousel) homeCar._carousel.goTo(0);
  }
  renderHomeTrips();
  ST.on(renderHomeTrips);

  var seg = 'all';
  var SEG_I = { all: 0, up: 1, end: 2 };
  var tpList = $('tpList');
  function tripHTML(o) {
    var ended = o.st !== 'use';
    return '<div class="trip' + (ended ? ' is-ended' : '') + (o.fresh ? ' is-new' : '') + '" data-trip="' + o.id + '" role="button" tabindex="0">' +
      '<div class="bg"><img loading="lazy" src="' + o.img + '" alt="" decoding="async"></div><p class="name">' + o.name + '</p><p class="dist">' + km(o) + '</p>' +
      '<p class="chip date">' + C.day(o.date) + '</p><p class="chip time">' + o.s + '-' + o.e + '</p>' +
      (ended ? '' : '<span class="qr tap" data-code="' + o.id + '" role="button" aria-label="入场码"><img class="qbg" src="assets/icons/qr-btn-bg.svg" alt=""><img class="qg" src="assets/icons/qr-glyph.svg" alt=""></span>') + '</div>';
  }
  function renderTrips() {
    var t = ST.trips(), up = t.up, end = t.end;
    var h = '';
    if (seg !== 'end' && up.length) h += '<p class="tp-h">即将开始</p>' + up.map(tripHTML).join('');
    if (seg !== 'up' && end.length) h += '<p class="tp-h' + (seg === 'all' ? ' end' : '') + '">已结束</p>' + end.map(tripHTML).join('');
    tpList.innerHTML = h || '<p class="tp-none">这里还没有行程</p>';
    up.forEach(function (o) { o.fresh = false; });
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
  NN.hooks.trips = { enter: function () { setSeg('all', false); }, resume: renderTrips };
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
    if (like.closest('[data-note-id]') && NN.notes) return;
    e.preventDefault();
    e.stopPropagation();
    var num = like.querySelector('span');
    var img = like.querySelector('img');
    var on = !like.classList.contains('is-liked');
    like.classList.toggle('is-liked', on);
    img.src = 'assets/icons/' + (on ? 'heart-16-on' : 'heart-16') + '.svg';
    num.textContent = (parseInt(num.textContent, 10) || 0) + (on ? 1 : -1);
    if (on) NN.pop(img);
  }, true);

  // 2. 骨架屏：第一次进入社牛时，先显示占位色块，内容准备好后淡入
  //    聚牛的活动卡片是写死在页面里的静态内容，不需要等，进来直接显示（不再有骨架屏）
  function blocks(list) {
    return list.map(function (b) {
      return '<i style="left:' + b[0] + 'px;top:' + b[1] + 'px;width:' + b[2] + 'px;height:' + b[3] + 'px' + (b[4] ? ';border-radius:' + b[4] : '') + '"></i>';
    }).join('');
  }
  function noteSkel(x, y) {
    return [[x, y, 165, 200, '12px 12px 0 0'], [x + 7, y + 210, 150, 14], [x + 7, y + 230, 96, 14], [x, y + 258, 25, 25, '50%'], [x + 31, y + 263, 60, 12]];
  }
  var SKEL = {
    shequ: { sel: '.shequ-notes', top: 155, html: function () { return blocks([].concat(noteSkel(0, 0), noteSkel(178, 0), noteSkel(0, 298), noteSkel(178, 298))); } }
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
    content.appendChild(sk);
    content.classList.add('is-loading');
    setTimeout(function () {
      content.classList.remove('is-loading');
      sk.classList.add('is-out');
      setTimeout(function () { sk.remove(); }, 220);
    }, 700);
  }
  // 骨架屏只在第一次打开时出现，之后来回切换直接显示内容
  var skelShown = {};
  function firstSkeleton(name) { if (skelShown[name]) return; skelShown[name] = true; showSkeleton(name); }
  NN.hooks.shequ = { show: function () { firstSkeleton('shequ'); } };
})();
