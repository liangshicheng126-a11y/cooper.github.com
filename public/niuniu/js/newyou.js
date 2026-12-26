/* =========================================================
   New友：推荐卡片
   - 手指按住卡片可以拖动，卡片跟着手指走并轻微倾斜
   - 拖得够远或甩得够快就飞出去（右边 = 想认识，左边 = 跳过），否则弹回原位
   - 点照片左右两侧切换照片；点照片中部、点信息区、点箭头或往上滑，卡片原地往下展开完整资料
   - 互相想认识时弹出匹配成功：两个头像靠拢、爱心弹出
   - 筛选弹层、首次加载、今天的搭子都见过啦、筛选无结果、6 步新手引导
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var $ = function (id) { return document.getElementById(id); };
  var page = $('page-newyou');

  var EASE_OUT = NN.EASE_OUT;
  var EASE_SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';   // 回弹：略微冲过头再回来
  var FLY = 520, DUR_FLY = 280, DUR_BACK = 360;
  var ICON_X = '<svg class="i-x" viewBox="0 0 10 10" fill="none"><path d="M2.5 2.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  /* ---------- 1. 数据 ---------- */
  var PEOPLE = [
    {
      name: '小林', age: 24, img: 'ny-xiaolin', photos: ['ny-xiaolin', 'note-tennis', 'act-run', 'banner-1'],
      loc: '约 2 km · 黄浦区', bio: '想找固定运动搭子，也欢迎认识新朋友。', tags: ['跑步 · 进阶', '周末可约', '一起进步'],
      common: '你们都常去黄浦滨江', commons: ['都常去黄浦滨江', '都喜欢周末上午运动'], active: '今天活跃',
      sport: '跑步', times: ['周末', '晚间'], dist: 2, purpose: '运动搭子', level: '进阶',
      time: '跑步 · 每周 2–3 次<br>周末可约 · 运动搭子', area: '黄浦区 · 附近运动场<br>一起慢慢练，也一起认真进步。',
      openers: [['周末一般几点跑？', '一般周六早上 7 点半，滨江那段风景最好～'], ['你的配速大概多少？', '轻松跑 6 分左右，慢慢来不着急～'], ['这周六一起跑 5 km？', '好呀！周六 7:30 黄浦滨江见？']],
      acts: [['周末轻松网球局', '周六 10:00–12:00 · 友邻运动场', 'act-tennis'], ['滨江晨跑 5 km', '周日 07:30 · 黄浦滨江', 'ny-xiaolin'], ['周三夜跑约练', '周三 19:30 · 徐汇滨江跑道', 'act-run']],
      words: ['周末一起打球吗？期待和你成为固定搭子。', '这周末一起去滨江跑步吧，慢慢跑也没关系～', '找到合拍的搭子不容易，一起动起来吧！'],
      match: true
    },
    {
      name: '阿凯', age: 26, img: 'ny-akai', photos: ['ny-akai', 'note-hoop', 'venue-xingyue'],
      loc: '约 4 km · 静安区', bio: '下班后的快乐，是球场上刚好的默契。', tags: ['篮球 · 高手', '周末可约', '一起进步'],
      common: '你们都常去静安体育中心', commons: ['都常去静安体育中心', '都喜欢下班后运动'], active: '3 小时前活跃',
      sport: '篮球', times: ['周末', '晚间'], dist: 4, purpose: '运动搭子', level: '高手',
      time: '篮球 · 每周 3 次<br>工作日晚间 · 周末可约', area: '静安区 · 静安体育中心<br>半场斗牛、全场都可以。'
    },
    {
      name: '安安', age: 25, img: 'ny-anan', photos: ['ny-anan', 'act-badminton', 'vd-hero'],
      loc: '约 5 km · 普陀区', bio: '新手进步中，期待一起解锁更多运动。', tags: ['羽毛球 · 新手', '周末可约'],
      common: '你们都在找周末固定搭子', commons: ['都在找周末固定搭子', '都想提高羽毛球水平'], active: '今天活跃',
      sport: '羽毛球', times: ['周末'], dist: 5, purpose: '拓展社交', level: '新手',
      time: '羽毛球 · 每周 1–2 次<br>周末可约 · 拓展社交', area: '普陀区 · 妞妞羽毛球馆<br>刚入门，想找能一起练的朋友。',
      openers: [['你常去哪个羽毛球馆？', '妞妞羽毛球馆！离家近，场地也新～'], ['一般打单打还是双打？', '双打比较多，单打跑不动哈哈'], ['这周末一起打一场？', '好呀，周日上午可以吗？']],
      acts: [['周末羽毛球双打局', '周六 14:00–16:00 · 妞妞羽毛球馆', 'act-badminton'], ['新手羽毛球练习', '周日 10:00 · 源深体育中心', 'vd-hero'], ['周三晚间约球', '周三 19:30 · 妞妞羽毛球馆', 'venue-niuniu']],
      words: ['周末一起打羽毛球吗？期待和你成为固定搭子。', '新手也没关系，我们一起慢慢练～', '这周末有空吗？一起出出汗吧！'],
      match: true
    },
    {
      name: '小雨', age: 28, img: 'ny-xiaoyu', photos: ['ny-xiaoyu', 'act-tennis'],
      loc: '约 8 km · 杨浦区', bio: '认真练球，也认真享受每一个好天气。', tags: ['网球 · 进阶', '周末可约', '一起进步'],
      common: '你们都参加过牛牛网球局', commons: ['都参加过牛牛网球局', '都喜欢晴天户外运动'], active: '昨天活跃',
      sport: '网球', times: ['周末', '工作日'], dist: 8, purpose: '参赛伙伴', level: '进阶',
      time: '网球 · 每周 2 次<br>周末可约 · 参赛伙伴', area: '杨浦区 · 江湾体育场<br>想找一起备赛的双打搭档。',
      gone: true        // 演示「资料失效」：打开她的完整资料会显示「这位搭子暂时离开了」
    }
  ];
  // 筛选时计算「查看 N 位搭子」用：上面 4 位 + 附近另外 19 位（只有条件，不展示卡片）
  var POOL = PEOPLE.concat([
    ['跑步', '周末', 3, '运动搭子', '新手'], ['跑步', '工作日,晚间', 6, '运动搭子', '进阶'], ['篮球', '晚间', 2, '拓展社交', '进阶'],
    ['篮球', '周末', 7, '参赛伙伴', '高手'], ['网球', '周末', 4, '运动搭子', '进阶'], ['网球', '工作日', 9, '拓展社交', '新手'],
    ['羽毛球', '周末', 6, '运动搭子', '进阶'], ['羽毛球', '工作日,晚间', 2, '拓展社交', '新手'], ['羽毛球', '晚间', 9, '参赛伙伴', '高手'],
    ['游泳', '周末', 3, '运动搭子', '新手'], ['游泳', '工作日', 5, '拓展社交', '进阶'], ['足球', '周末', 8, '参赛伙伴', '进阶'],
    ['足球', '晚间', 4, '运动搭子', '高手'], ['跑步', '周末', 10, '拓展社交', '进阶'], ['篮球', '工作日', 5, '运动搭子', '新手'],
    ['网球', '晚间', 2, '运动搭子', '进阶'], ['跑步', '晚间', 1, '运动搭子', '进阶'], ['羽毛球', '周末', 8, '运动搭子', '新手'],
    ['乒乓球', '周末', 3, '拓展社交', '进阶']
  ].map(function (a) { return { sport: a[0], times: a[1].split(','), dist: a[2], purpose: a[3], level: a[4] }; }));

  function emptyF() { return { sport: [], time: [], dist: 0, purpose: '', level: '' }; }
  function cloneF(f) { return { sport: f.sport.slice(), time: f.time.slice(), dist: f.dist, purpose: f.purpose, level: f.level }; }
  function isActive(f) { return !!(f.sport.length || f.time.length || f.dist || f.purpose || f.level); }
  function fits(p, f) {
    if (f.sport.length && f.sport.indexOf(p.sport) < 0) return false;
    if (f.time.length && !p.times.some(function (t) { return f.time.indexOf(t) >= 0; })) return false;
    if (f.dist && p.dist > f.dist) return false;
    if (f.purpose && p.purpose !== f.purpose) return false;
    if (f.level && p.level !== f.level) return false;
    return true;
  }
  function poolCount(f) { return POOL.filter(function (p) { return !p.blocked && fits(p, f); }).length; }

  var F = emptyF();          // 当前生效的筛选条件
  var list = [];             // 当前推荐队列
  var idx = 0;               // 最上面那张是队列里第几个
  var done = [];             // 已经划走的（用于撤回）：{ i, dir }
  var busy = false;
  var guideSeen = false;     // 新手引导看过一次后，本次打开网页内不再出现
  var hintDone = false;      // 打开过一次完整资料后，不再显示卡片下方的提示

  // 给其他 New友 页面共用
  var ny = NN.ny = { people: PEOPLE, cur: null, chat: null, photo: 0, pending: null, inviteFrom: '' };

  /* ---------- 2. 照片：多张叠放，点左右两侧切换 ---------- */
  function photosHTML(p) {
    return '<div class="ph">' + p.photos.map(function (src, k) {
      return '<img' + (k === 0 ? ' class="is-on"' : '') + ' src="assets/img/' + src + '.jpg" alt="' + (k === 0 ? p.name : '') + '" draggable="false">';
    }).join('') + '</div><div class="pbar">' + p.photos.map(function (s, k) { return '<i' + (k === 0 ? ' class="is-on"' : '') + '></i>'; }).join('') + '</div>';
  }
  function setPhoto(root, k) {
    var imgs = root.querySelectorAll('.ph img'), bars = root.querySelectorAll('.pbar i');
    k = Math.max(0, Math.min(imgs.length - 1, k));
    Array.prototype.forEach.call(imgs, function (im, j) { im.classList.toggle('is-on', j === k); });
    Array.prototype.forEach.call(bars, function (b, j) { b.classList.toggle('is-on', j === k); });
    root._k = k;
  }
  // 到头了：照片轻轻顶一下，告诉你没有更多了
  function nudge(el, d) {
    if (!el.animate || NN.reduced()) return;
    el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(' + (d * 6) + 'px)' }, { transform: 'translateX(0)' }], { duration: 220, easing: EASE_OUT });
  }
  function stepPhoto(root, d) {
    var n = root.querySelectorAll('.ph img').length, k = (root._k || 0) + d;
    if (k < 0 || k >= n) { nudge(root.querySelector('.ph'), d); return; }
    setPhoto(root, k);
  }
  ny.photosHTML = photosHTML;
  ny.setPhoto = setPhoto;
  ny.stepPhoto = stepPhoto;

  /* ---------- 3. 卡片 ---------- */
  var deck = $('nyDeck');
  var btnPass = $('nyPass'), btnLike = $('nyLike'), btnUndo = $('nyUndo');

  function cardEl(p) {
    var el = document.createElement('div');
    el.className = 'ny-card';
    el.innerHTML = '<div class="in">' + photosHTML(p) +
      '<p class="common"><img src="assets/icons/ny-spark.svg" alt="">' + p.common + '</p>' +
      '<p class="nm">' + p.name + ' · ' + p.age + '</p><p class="loc">' + p.loc + '</p>' +
      '<p class="bio">' + p.bio + '</p>' +
      '<div class="tags">' + p.tags.map(function (t, k) { return '<span' + (k === 0 ? ' class="lv"' : '') + '>' + t + '</span>'; }).join('') + '</div>' +
      '<span class="more" role="button" aria-label="展开资料"><img src="assets/icons/ny-chev.svg" alt=""></span>' +
      detHTML(p) + '</div>';
    el._p = p;
    el._k = 0;
    return el;
  }

  // 展开后接在卡片下面的完整资料（和「球友资料」页同样的内容）
  function detHTML(p) {
    if (p.gone || !p.commons) return '';
    return '<div class="ny-det">' +
      '<div class="np-box np-common"><p class="lab">你们的共同点</p><div class="chips">' +
        p.commons.map(function (c) { return '<span class="np-chip"><img src="assets/icons/ny-spark.svg" alt="">' + c + '</span>'; }).join('') + '</div></div>' +
      '<div class="np-box np-info"><img src="assets/icons/ny-ic-cal.svg" alt=""><p class="t">运动与时间</p><p class="d">' + p.time + '</p></div>' +
      '<div class="np-box np-info"><img src="assets/icons/ny-ic-pin.svg" alt=""><p class="t">常去的运动区域</p><p class="d">' + p.area + '</p></div>' +
      '<button class="ny-det-more tap" type="button">举报或不再推荐</button></div>';
  }

  // 背景：当前这个人的照片，高斯模糊；换人时淡入淡出
  var bgA = $('nyBgA'), bgB = $('nyBgB');
  function setBg(p) {
    if (!p) return;
    var src = 'assets/img/' + p.img + '-bg.jpg';
    var on = bgA.classList.contains('is-off') ? bgB : bgA;
    var off = on === bgA ? bgB : bgA;
    if (on.getAttribute('src') === src) return;
    off.src = src;
    off.classList.remove('is-off');
    on.classList.add('is-off');
  }

  function top() { return deck.querySelector('.ny-card.is-top'); }
  function next() { return deck.querySelector('.ny-card:not(.is-top):not(.is-gone)'); }
  function syncButtons() {
    btnPass.disabled = btnLike.disabled = !list[idx];
    btnUndo.disabled = !done.length;
  }

  function buildList() {
    list = PEOPLE.filter(function (p) { return !p.blocked && fits(p, F); });
    idx = 0;
    done = [];
  }
  function render() {
    deck.innerHTML = '';
    page.classList.remove('is-open-card');
    var a = list[idx], b = list[idx + 1];
    if (b) deck.appendChild(cardEl(b));
    if (a) { var t = cardEl(a); t.classList.add('is-top'); deck.appendChild(t); bind(t); }
    setBg(a);
    syncButtons();
    page.classList.toggle('show-hint', !hintDone && !!a);
  }

  // 下面那张卡片接上来：放大到正常大小、内容淡入；再在它下面补一张新的
  // remove = true：当前这位从队列里拿掉（不再推荐 / 举报），撤回也不会回来
  function promote(remove) {
    var n = next();
    if (remove) list.splice(idx, 1); else idx++;
    if (n) {
      n.classList.add('is-promote', 'is-top');
      n.style.transform = '';
      var nin = n.querySelector('.in');
      nin.style.transition = ''; nin.style.opacity = '';
      bind(n);
      setTimeout(function () { n.classList.remove('is-promote'); }, 300);
    }
    var c = list[idx + 1];
    if (c) {
      var el = cardEl(c);
      el.style.opacity = '0';
      deck.insertBefore(el, deck.firstChild);
      requestAnimationFrame(function () { el.style.transition = 'opacity 240ms ' + EASE_OUT; el.style.opacity = ''; });
    }
    setBg(list[idx]);
    syncButtons();
  }

  // 拖动时：下面那张跟着放大，对应的按钮跟着变大
  function feedback(dx) {
    var p = Math.min(Math.abs(dx) / 140, 1);
    var n = next();
    if (n) {
      n.style.transform = 'translate3d(0,' + (6 * (1 - p)).toFixed(2) + 'px,0) scaleX(' + (0.93 + 0.07 * p).toFixed(4) + ')';
      // 上面那张移开多少，下面那张的照片和文字就显出来多少（跟手，不加过渡）
      var inn = n.querySelector('.in');
      inn.style.transition = 'none';
      inn.style.opacity = Math.min(1, p * 1.25).toFixed(3);
    }
    btnLike.style.transform = dx > 0 ? 'scale(' + (1 + 0.12 * p).toFixed(3) + ')' : '';
    btnPass.style.transform = dx < 0 ? 'scale(' + (1 + 0.12 * p).toFixed(3) + ')' : '';
  }
  function resetFeedback(animate) {
    var n = next();
    if (n) { var inn = n.querySelector('.in'); inn.style.transition = ''; inn.style.opacity = ''; }   // 弹回时内容淡出
    [n, btnLike, btnPass].forEach(function (el) {
      if (!el) return;
      if (animate && el.animate && el.style.transform) {
        var from = el.style.transform;
        el.style.transform = '';
        el.animate([{ transform: from }, { transform: el === n ? 'translate3d(0,6px,0) scaleX(0.93)' : 'none' }], { duration: DUR_BACK, easing: EASE_OUT });
      } else el.style.transform = '';
    });
  }

  // 甩出去
  function fly(card, dir, from, remove) {
    busy = true;
    var x0 = from ? from.x : 0, y0 = from ? from.y : 0, r0 = from ? from.r : 0;
    var vy = from ? from.vy : 0;
    var endY = y0 + Math.max(-160, Math.min(160, vy * 180)) + 40;
    var p = list[idx];
    if (!remove) done.push({ i: idx, dir: dir });
    feedback(dir * 140);
    var a = card.animate([
      { transform: 'translate3d(' + x0 + 'px,' + y0 + 'px,0) rotate(' + r0 + 'deg)' },
      { transform: 'translate3d(' + (dir * FLY) + 'px,' + endY + 'px,0) rotate(' + (dir * 24) + 'deg)', opacity: 0.6 }
    ], { duration: NN.reduced() ? 160 : DUR_FLY, easing: EASE_OUT, fill: 'forwards' });
    card.classList.remove('is-top');
    card.classList.add('is-gone');
    page.classList.remove('is-open-card');
    btnLike.style.transform = btnPass.style.transform = '';
    promote(remove);
    a.onfinish = function () {
      card.remove();
      busy = false;
      syncButtons();
      // 匹配成功时先看弹窗，关掉弹窗后再出空状态
      if (dir > 0 && p.match) { p.matched = true; setTimeout(function () { showMatch(p); }, 120); }
      else if (!list[idx]) showEmpty();
    };
  }

  function openProfile(card) {
    ny.self = null;
    ny.cur = card._p;
    ny.photo = card._k || 0;
    if (!hintDone) { hintDone = true; page.classList.remove('show-hint'); }
    NN.go('nyprofile');
  }

  /* 原地展开 / 收回：卡片高度在原来大小和「到底部」之间变化，照片始终在最上面 */
  var DUR_OPEN = 360;
  function openH() { return Math.max(ph + 154, (page.clientHeight || 812) - 108 - 14); }
  function expand(card) {
    if (card._p.gone) { openProfile(card); return; }      // 资料失效那位：还是整页提示「暂时离开了」
    if (card.classList.contains('is-open')) return;
    ny.self = null; ny.cur = card._p;
    if (!hintDone) { hintDone = true; page.classList.remove('show-hint'); }
    var h0 = card.offsetHeight, h1 = openH();
    page.style.setProperty('--ny-open-h', h1 + 'px');
    card.classList.add('is-open');
    card._openAt = performance.now();
    page.classList.add('is-open-card');
    if (card.animate && !NN.reduced()) card.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: DUR_OPEN, easing: EASE_OUT });
  }
  function collapse(card) {
    if (!card || !card.classList.contains('is-open')) return;
    var inn = card.querySelector('.in');
    var shrink = function () {
      var h0 = card.offsetHeight;
      card.classList.remove('is-open');
      page.classList.remove('is-open-card');
      var h1 = card.offsetHeight;
      if (card.animate && !NN.reduced()) card.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 300, easing: EASE_OUT });
    };
    // 先滑回顶部再收起，不然收起时资料会突然跳走
    if (inn.scrollTop > 2 && !NN.reduced() && inn.scrollTo) {
      inn.scrollTo({ top: 0, behavior: 'smooth' });
      var t0 = performance.now();
      (function wait() {
        if (inn.scrollTop <= 1 || performance.now() - t0 > 450) { inn.scrollTop = 0; shrink(); return; }
        requestAnimationFrame(wait);
      })();
    } else { inn.scrollTop = 0; shrink(); }
  }
  function isOpen() { var t = top(); return !!(t && t.classList.contains('is-open')); }

  // 只是点了一下：照片左右 30% 切换照片，其余位置原地展开完整资料
  function tapCard(card, e) {
    var r = card.getBoundingClientRect(), s = NN.scale();
    var x = (e.clientX - r.left) / s, y = (e.clientY - r.top) / s;
    if (y >= 12 && y <= 12 + ph && x >= 12 && x <= 331) {
      var rel = (x - 12) / 319;
      if (rel < 0.3) { stepPhoto(card, -1); return; }
      if (rel > 0.7) { stepPhoto(card, 1); return; }
    }
    expand(card);
  }

  // 拖动
  function bind(card) {
    var down = false, sx = 0, sy = 0, dx = 0, dy = 0, lx = 0, lt = 0, ly = 0, vx = 0, vy = 0, moved = false, pid = null;
    // 展开后：卡片里正常上下滑动；点照片两侧换照片，点箭头收回，「举报或不再推荐」进更多操作
    var inn = card.querySelector('.in'), pullY = null, pullD = 0;
    card.addEventListener('click', function (e) {
      if (!card.classList.contains('is-open') || busy) return;
      if (performance.now() - (card._openAt || 0) < 400) return;   // 刚展开那一下的点击不算
      if (e.target.closest('.more')) { collapse(card); return; }
      if (e.target.closest('.ny-det-more')) { ny.cur = card._p; ny.photo = card._k || 0; NN.go('nymore'); return; }
      var ph_ = e.target.closest('.ph');
      if (ph_) {
        var r = ph_.getBoundingClientRect(), rel = (e.clientX - r.left) / r.width;
        if (rel < 0.3) stepPhoto(card, -1); else if (rel > 0.7) stepPhoto(card, 1);
      }
    });
    // 在最顶上继续往下拉，松手就收回
    inn.addEventListener('touchstart', function (e) {
      pullY = card.classList.contains('is-open') && inn.scrollTop <= 0 ? e.touches[0].clientY : null; pullD = 0;
    }, { passive: true });
    inn.addEventListener('touchmove', function (e) {
      if (pullY === null) return;
      if (inn.scrollTop > 0) { pullY = null; return; }
      pullD = (e.touches[0].clientY - pullY) / NN.scale();
    }, { passive: true });
    inn.addEventListener('touchend', function () { if (pullY !== null && pullD > 70) collapse(card); pullY = null; });
    card.addEventListener('pointerdown', function (e) {
      if (busy || !card.classList.contains('is-top') || card.classList.contains('is-open')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down = true; moved = false; pid = e.pointerId;
      sx = lx = e.clientX; sy = ly = e.clientY; lt = performance.now(); dx = dy = vx = vy = 0;
      try { card.setPointerCapture(pid); } catch (err) { /* 忽略 */ }
      card.getAnimations && card.getAnimations().forEach(function (an) { an.cancel(); });
    });
    card.addEventListener('pointermove', function (e) {
      if (!down || e.pointerId !== pid) return;
      var s = NN.scale();
      dx = (e.clientX - sx) / s;
      dy = (e.clientY - sy) / s;
      if (!moved && Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      var now = performance.now(), dt = Math.max(1, now - lt);
      vx = ((e.clientX - lx) / s) / dt;
      vy = ((e.clientY - ly) / s) / dt;
      lx = e.clientX; ly = e.clientY; lt = now;
      card.style.transform = 'translate3d(' + dx + 'px,' + (dy * 0.6) + 'px,0) rotate(' + (dx / 18) + 'deg)';
      feedback(dx);
    });
    function springBack() {
      var cur = card.style.transform;
      card.style.transform = '';
      if (card.animate && !NN.reduced()) card.animate([{ transform: cur }, { transform: 'none' }], { duration: DUR_BACK, easing: EASE_SPRING });
      resetFeedback(true);
    }
    function up(e) {
      if (!down) return;
      down = false;
      if (!moved) {
        card.style.transform = '';
        if (e.type === 'pointerup') tapCard(card, e);
        return;
      }
      NN.suppressNextClick();
      // 往上滑：查看完整资料
      if (dy < -70 && Math.abs(dx) < 60) { springBack(); expand(card); return; }
      var dir = dx > 0 ? 1 : -1;
      if (Math.abs(dx) > 110 || Math.abs(vx) > 0.5 && Math.sign(vx) === dir) {
        var from = { x: dx, y: dy * 0.6, r: dx / 18, vy: vy };
        card.style.transform = '';
        fly(card, dir, from);
        return;
      }
      springBack();      // 没过线：弹回原位（略带回弹）
    }
    card.addEventListener('pointerup', up);
    card.addEventListener('pointercancel', up);
  }

  btnPass.addEventListener('click', function () { var t = top(); if (t && !busy) fly(t, -1); });
  btnLike.addEventListener('click', function () { var t = top(); if (t && !busy) fly(t, 1); });

  // 撤回：上一个人从刚才飞走的方向回来
  btnUndo.addEventListener('click', function () {
    if (busy || !done.length) return;
    var last = done.pop();
    busy = true;
    var cur = top();
    var n = next();
    if (n) n.remove();                      // 原来垫在下面的那张不需要了
    if (cur) {
      cur.classList.add('is-promote');
      cur.classList.remove('is-top');
      cur.style.transform = '';
    }
    idx = last.i;
    var el = cardEl(list[idx]);
    el.classList.add('is-top');
    deck.appendChild(el);
    bind(el);
    setBg(list[idx]);
    showState('');
    syncButtons();
    var a = el.animate([
      { transform: 'translate3d(' + (last.dir * FLY) + 'px,40px,0) rotate(' + (last.dir * 24) + 'deg)', opacity: 0.6 },
      { transform: 'none', opacity: 1 }
    ], { duration: NN.reduced() ? 160 : 320, easing: EASE_OUT });
    a.onfinish = function () {
      busy = false;
      if (cur) cur.classList.remove('is-promote');
      syncButtons();
    };
  });

  /* ---------- 4. 小屏适配：照片高度 290–420 ---------- */
  var ph = 420;
  function fit() {
    var H = page.clientHeight || 812;
    ph = Math.max(290, Math.min(420, H - 392));
    page.style.setProperty('--ny-ph', ph + 'px');
    page.classList.toggle('is-short', ph < 400);
  }
  window.addEventListener('resize', fit);

  /* ---------- 5. 白底状态：首次加载 / 今天的搭子都见过啦 / 筛选无结果 ---------- */
  var state = $('nyState'), stTimer = 0, loadTimer = 0;
  function fillEmpty(kind) {
    var no = kind === 'noresult';
    $('nyStIcon').src = 'assets/icons/' + (no ? 'ny-st-filter' : 'ny-st-spark') + '.svg';
    $('nyStTitle').textContent = no ? '暂时没有合适的搭子' : '今天的搭子都见过啦';
    $('nyStDesc').innerHTML = no ? '试试放宽距离或更换运动类别，<br>让更多热爱有机会相遇。' : '扩大一点范围，也许下一位合拍的朋友<br>就在附近等你。';
    $('nyStB1').textContent = no ? '放宽筛选条件' : '调整筛选';
    var chips = [];
    F.sport.forEach(function (v) { chips.push(['sport', v, v]); });
    if (F.dist) chips.push(['dist', F.dist, F.dist + ' km 内']);
    F.time.forEach(function (v) { chips.push(['time', v, v]); });
    if (F.purpose) chips.push(['purpose', F.purpose, F.purpose]);
    if (F.level) chips.push(['level', F.level, F.level]);
    $('nyStChips').innerHTML = chips.map(function (c) {
      return '<button data-k="' + c[0] + '" data-v="' + c[1] + '" aria-label="去掉' + c[2] + '">' + c[2] + ICON_X + '</button>';
    }).join('');
  }
  function showEmpty() { showState(poolCount(F) ? 'nomore' : 'noresult'); }
  function showState(kind, instant) {
    clearTimeout(stTimer);
    if (kind) {
      if (kind !== 'load') fillEmpty(kind);
      state.setAttribute('data-kind', kind);
      state.setAttribute('aria-hidden', 'false');
      if (instant) { state.classList.add('no-anim'); void state.offsetWidth; }
      state.classList.add('is-on');
      if (instant) requestAnimationFrame(function () { state.classList.remove('no-anim'); });
      NN.setStatusBar('newyou', 'dark');
    } else {
      if (!state.classList.contains('is-on')) return;
      state.classList.remove('is-on');
      state.setAttribute('aria-hidden', 'true');
      NN.setStatusBar('newyou', 'light');
      stTimer = setTimeout(function () { state.setAttribute('data-kind', ''); }, 260);
    }
  }
  // 重新找一轮：先显示加载骨架，再出卡片或对应的空状态
  function load(instant, after) {
    showState('load', instant);
    clearTimeout(loadTimer);
    loadTimer = setTimeout(function () {
      buildList();
      render();
      if (list.length) showState('');
      else showEmpty();
      if (after) after();
    }, NN.reduced() ? 400 : 900);
  }
  $('nyStB1').addEventListener('click', function () { NN.openSheet('nyfilter'); });
  $('nyStB2').addEventListener('click', function () { NN.go('niuniu:act', 'tab'); });
  // 筛选无结果：点条件上的 ✕ 去掉这一项，重新找
  $('nyStChips').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var k = b.getAttribute('data-k'), v = b.getAttribute('data-v');
    if (k === 'sport' || k === 'time') F[k] = F[k].filter(function (x) { return x !== v; });
    else if (k === 'dist') F.dist = 0;
    else F[k] = '';
    updateFilterIcon();
    load();
  });

  /* ---------- 6. 筛选弹层 ---------- */
  var draft = emptyF();
  var nfBody = $('nfBody'), nfOk = $('nfOk'), nfMore = $('nfMore');
  var EXTRA = ['乒乓球', '排球', '飞盘', '匹克球'];
  function updateFilterIcon() {
    $('nyFilterIcon').src = 'assets/icons/' + (isActive(F) ? 'ny-filter-on' : 'ny-filter') + '.svg';
  }
  function paintFilter() {
    Array.prototype.forEach.call(nfBody.querySelectorAll('.nf-grid'), function (g) {
      var key = g.getAttribute('data-key');
      Array.prototype.forEach.call(g.querySelectorAll('button[data-v]'), function (b) {
        var v = b.getAttribute('data-v'), on;
        if (key === 'sport' || key === 'time') on = v === '' ? !draft[key].length : draft[key].indexOf(v) >= 0;
        else if (key === 'dist') on = Number(v) === draft.dist;
        else on = v === draft[key];
        b.classList.toggle('is-on', on);
      });
    });
    nfOk.textContent = '查看 ' + poolCount(draft) + ' 位搭子';
  }
  function setMore(open) {
    nfMore.parentNode.classList.toggle('is-more', open);
    nfMore.firstChild.nodeValue = open ? '收起' : '更多';
  }
  nfBody.addEventListener('click', function (e) {
    var b = e.target.closest('.nf-grid button');
    if (!b) return;
    if (b === nfMore) { setMore(!nfMore.parentNode.classList.contains('is-more')); return; }
    var g = b.parentNode, key = g.getAttribute('data-key'), v = b.getAttribute('data-v');
    if (key === 'sport' || key === 'time') {          // 可多选：「不限」和具体选项互斥
      if (v === '') draft[key] = [];
      else {
        var i = draft[key].indexOf(v);
        if (i >= 0) draft[key].splice(i, 1); else draft[key].push(v);
      }
    } else if (key === 'dist') draft.dist = Number(v);
    else draft[key] = v;
    paintFilter();
  });
  $('nfReset').addEventListener('click', function () { draft = emptyF(); paintFilter(); });
  nfOk.addEventListener('click', function () {
    F = cloneF(draft);
    NN.closeSheet(true);
    updateFilterIcon();
    hideMatch();
    load();
  });
  NN.hooks['sheet-nyfilter'] = {
    enter: function () {
      draft = cloneF(F);
      setMore(F.sport.some(function (s) { return EXTRA.indexOf(s) >= 0; }));
      paintFilter();
      $('nfBody').scrollTop = 0;
    }
  };

  /* ---------- 7. 新手引导（6 步） ---------- */
  var guide = $('nyGuide'), spot = $('gSpot'), tip = $('gTip'), arr = $('gArr');
  var gi = 0;
  var GUIDE = [
    { t: '右滑，表示想认识 TA', d: '也可以点下方 ♥。双方都想认识，就能成为新搭子。' },
    { t: '左滑，看看下一位', d: '也可以点下方 ' + ICON_X + '。跳过不会通知对方。' },
    { t: '点照片左右两侧，切换照片', d: '点右侧看下一张，点左侧回上一张，顶部进度条显示当前是第几张。' },
    { t: '点这里查看完整资料', d: '运动经历、常去场地和你们的共同点都在这里。' },
    { t: '这是你的交友名片', d: '在资料页中完善信息，会为你推荐更合拍的搭子。' },
    { t: '按条件找搭子', d: '按运动、时间、距离和水平筛选。首次匹配前需完成实名认证，信息仅用于身份核验。', last: true }
  ];
  // 每一步：高亮区域 [左, 上, 宽, 高, 圆角]、气泡位置 [左, 上]、气泡小三角 [朝向, 距气泡左边]
  function geo(i) {
    if (i <= 2) return { s: [21, 113, 333, ph + 14, 25], tip: [40, ph + 140], arr: ['up', 139] };
    if (i === 3) return { s: [306, ph + 199, 50, 50, 25], tip: [60, ph + 32], arr: ['down', 255] };
    if (i === 4) return { s: [184, 43, 46, 46, 23], tip: [24, 102], arr: ['up', 174] };
    return { s: [224, 43, 46, 46, 23], tip: [24, 102], arr: ['up', 214] };
  }
  function setTip(g, st) {
    $('gT').textContent = st.t;
    $('gD').innerHTML = st.d;
    $('gN').textContent = (gi + 1) + ' / 6';
    $('gSkip').hidden = !!st.last;
    $('gNext').textContent = st.last ? '开始认识新朋友' : '下一步';
    tip.style.left = g.tip[0] + 'px';
    tip.style.top = g.tip[1] + 'px';
    arr.classList.toggle('is-down', g.arr[0] === 'down');
    arr.style.left = g.arr[1] + 'px';
  }
  function paintGuide(first) {
    var g = geo(gi), st = GUIDE[gi];
    guide.setAttribute('data-step', String(gi + 1));
    guide.classList.toggle('no-trans', !!first);
    spot.style.left = g.s[0] + 'px';
    spot.style.top = g.s[1] + 'px';
    spot.style.width = g.s[2] + 'px';
    spot.style.height = g.s[3] + 'px';
    spot.style.borderRadius = g.s[4] + 'px';
    $('gSwipe').style.top = (120 + Math.round(ph * 0.614) - 32) + 'px';
    if (first || NN.reduced() || !tip.animate) { setTip(g, st); return; }
    // 气泡：先淡出，换好内容和位置再淡入（略微上浮）
    var out = tip.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: EASE_OUT, fill: 'forwards' });
    out.onfinish = function () {
      setTip(g, st);
      tip.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE_OUT });
      out.cancel();
    };
  }
  function startGuide() {
    if (guideSeen || !top() || NN.current() !== 'newyou') return;
    gi = 0;
    paintGuide(true);
    guide.classList.add('is-on');
    guide.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(function () { guide.classList.remove('no-trans'); });
  }
  function endGuide(silent) {
    if (!silent) guideSeen = true;
    guide.classList.remove('is-on');
    guide.setAttribute('aria-hidden', 'true');
  }
  function guideNext() {
    if (GUIDE[gi].last) { endGuide(); return; }
    gi++;
    paintGuide(false);
  }
  $('gNext').addEventListener('click', guideNext);
  spot.addEventListener('click', guideNext);
  $('gSkip').addEventListener('click', function () { endGuide(); });
  $('gZoneL').addEventListener('click', function () { var t = top(); if (t) stepPhoto(t, -1); });
  $('gZoneR').addEventListener('click', function () { var t = top(); if (t) stepPhoto(t, 1); });

  /* ---------- 8. 匹配成功 ---------- */
  var match = $('nyMatch'), matchP = null;
  function showMatch(p) {
    if (NN.current() !== 'newyou') { if (!list[idx]) showEmpty(); return; }
    matchP = p;
    $('nyMatchAv').src = 'assets/img/' + p.img + '-av.jpg';
    $('nyMatchText').innerHTML = '你和' + p.name + '都想认识彼此<br>从一句问候，开始下一场运动。';
    match.classList.add('is-on');
    match.setAttribute('aria-hidden', 'false');
    if (NN.reduced()) return;
    var a1 = match.querySelector('.a1'), a2 = match.querySelector('.a2'), heart = match.querySelector('.heart');
    a1.animate([{ transform: 'translateX(-40px) scale(0.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: 120, easing: EASE_SPRING, fill: 'backwards' });
    a2.animate([{ transform: 'translateX(40px) scale(0.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: 120, easing: EASE_SPRING, fill: 'backwards' });
    heart.animate([{ transform: 'scale(0.5)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 440, delay: 420, easing: EASE_OUT, fill: 'backwards' });
  }
  function hideMatch() {
    var was = match.classList.contains('is-on');
    match.classList.remove('is-on');
    match.setAttribute('aria-hidden', 'true');
    if (was && !list[idx]) showEmpty();
  }
  $('nyMatchX').addEventListener('click', hideMatch);
  $('nyMatchMask').addEventListener('click', hideMatch);
  $('nyChat').addEventListener('click', function () { hideMatch(); ny.chat = matchP; NN.go('nychat'); });
  $('nyPlay').addEventListener('click', function () { hideMatch(); ny.chat = matchP; ny.inviteFrom = 'match'; NN.go('nyinvite'); });

  /* ---------- 9. 从资料页等回来后，把那边的操作落到卡片上 ---------- */
  function runPending() {
    var a = ny.pending, t = top();
    ny.pending = null;
    if (!t || t._p !== ny.cur) return;
    setPhoto(t, ny.photo || 0);
    if (!a || busy) return;
    if (a === 'pass') fly(t, -1);
    else if (a === 'like') fly(t, 1);
    else if (a === 'block' || a === 'report') {
      ny.cur.blocked = true;
      fly(t, -1, null, true);
      if (a === 'block') NN.toast('已不再推荐' + ny.cur.name);
    }
  }

  NN.hooks.newyou = {
    enter: function () {
      fit();
      hideMatch();
      endGuide(true);
      load(true, function () { setTimeout(startGuide, 360); });
    },
    resume: function () { setTimeout(runPending, NN.reduced() ? 0 : 200); }
  };

  fit();
  buildList();
  render();
})();
