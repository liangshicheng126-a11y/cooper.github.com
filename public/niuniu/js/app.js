/* =========================================================
   牛牛运动 · 小程序前端演示 —— 核心：适配、路由、转场、弹层
   - 底部胶囊导航（首页 / 牛牛 / 消息 / 我的）：页面顺着方向淡入轻移 360ms，选中块弹簧滑动，进出地图 420ms
   - 二级页面：从右侧推入 / 向右退出 240ms（规范「页面进入」曲线）
   - 底部弹层：从底部滑出 260ms + 半透明遮罩，点遮罩关闭
   - 动效时长、曲线全部来自设计规范「05 图标 · 触控 · 动效」
   ========================================================= */
(function () {
  'use strict';

  var html = document.documentElement;
  var app = document.getElementById('app');
  var tabbar = document.getElementById('tabbar');
  var toastEl = document.getElementById('toast');
  var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  var EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  var EASE_STD = 'cubic-bezier(0.2, 0, 0, 1)';
  var DUR_TAB = 180;        // 减少动态效果时的短淡入淡出
  var DUR_PAGE = 240;       // 二级页面推入 / 退出
  var PARALLAX = -112.5;    // 被盖住的页面同时左移 30%
  var TAB_SHIFT = 28;      // 底部导航切换时页面横移的距离
  var TAB_INDEX = { home: 0, niuniu: 1, map: 2, msg: 3, mine: 4 };
  var DEFAULT_TOAST = '演示版暂未开放';

  var NN = window.NN = {
    EASE_OUT: EASE_OUT,
    EASE_STD: EASE_STD,
    hooks: {},
    reduced: function () { return reduceMQ.matches; }
  };

  html.classList.add('no-anim');

  /* ---------- 1. 适配：电脑上显示手机外壳，手机上全屏 ---------- */
  var scale = 1;
  var SB_HIDE = window.__nnHide || 44; // 手机上整个画面往上藏多少：平时 44（假状态栏），微信里 34（index.html 开头的脚本定）
  var visual = window.visualViewport;
  var iphoneBrowser = /iPhone|iPod/i.test(navigator.userAgent) &&
    !navigator.standalone && !window.matchMedia('(display-mode: standalone)').matches;
  var documentPage = null;
  if (iphoneBrowser && 'scrollRestoration' in history) history.scrollRestoration = 'manual';

  function documentScrollAllowed() {
    return iphoneBrowser && html.getAttribute('data-mode') === 'full' &&
      window.CSS && CSS.supports('zoom', '1');
  }

  // 主页面用浏览器滚动，二级页面及转场继续使用原有的内部滚动。
  // 切换时把滚动位置带过去，返回上一页仍停留在离开时的位置。
  function leaveDocumentScroll() {
    if (!documentPage) return;
    var page = documentPage;
    var top = Math.max(0, window.scrollY / scale);
    page._docTop = null;
    documentPage = null;
    html.removeAttribute('data-document-scroll');
    page.classList.remove('is-document-scroll');
    jumpTo(0);
    page.querySelector('.scroll').scrollTop = top;
  }

  function enterDocumentScroll() {
    if (documentPage || !documentScrollAllowed() || KIND[current] !== 'tab') return;
    var page = pages[current];
    var scroll = page.querySelector('.scroll');
    var top = page._docTop != null ? page._docTop : scroll.scrollTop;
    page._docTop = null;
    documentPage = page;
    page.classList.add('is-document-scroll');
    html.setAttribute('data-document-scroll', '');
    jumpTo(top * scale);
    page.querySelector('.fixed-top').classList.toggle('is-scrolled', top > 1);
  }

  NN.pageScrollTop = function (scroll, top) {
    if (documentPage && scroll === documentPage.querySelector('.scroll')) {
      if (top === undefined) return Math.max(0, window.scrollY / scale);
      jumpTo(top * scale);
    } else {
      if (top === undefined) return scroll.scrollTop;
      scroll.scrollTop = top;
    }
  };

  // 程序自己跳到某个滚动位置（不是手指滑的）：同时更新 navY，免得被当成「正在往上 / 往下滑」
  function jumpTo(y) {
    window.scrollTo(0, y);
    navY = Math.max(0, window.scrollY);
  }

  /* iPhone Safari：往下滑时底部工具栏收起、往上滑又展开，可视高度跟着变。底部导航要停在「工具栏展开时」的位置不动，
     所以把展开时的可视高度记下来写进 --nav-h，样式里从屏幕顶端往下量（css/style.css 的 html.nav-steady）。
     以前是「量到更矮的就记住，再也不改大」，只要有一瞬间量得偏矮（页面打开时被放大了一点、键盘或切换 App 的过渡），
     导航就一直停得偏高，刷新才好。现在改成：
     - 高度停稳了（约 0.4 秒没再变）才算数；正在打字、页面被放大、在后台、横着拿时量到的都不算；
     - 往上滑、可视高度变矮并停稳 = 工具栏刚展开，这时量到的最准，以它为准并存在手机里，下次打开直接用；
     - 没有往下滑，可视高度却变高了 = 之前记矮了，马上改回来；往下滑变高的是工具栏收起，不理它；
     - 可视高度真的一直比记下的矮，导航先跟着上移，免得被挡住，但不记住，恢复了就回原位。
     只给 Safari 用；微信没有这条工具栏，别的浏览器工具栏在上面，都保持原来的定位。 */
  var steadySafari = iphoneBrowser && /Version\/[\d.]+ Mobile\/\w+ Safari\//.test(navigator.userAgent);
  var navFit = html.classList.contains('native-fit');                    // ?native=1 测试模式：页面宽 375，由浏览器放大
  var navW = navFit ? 375 : Math.min(screen.width, screen.height);        // 竖着拿时页面应有的宽度
  var navZoom = navFit ? Math.min(screen.width, screen.height) / 375 : 1; // 没有被手指放大时的缩放
  var navKey = 'niuniu.nav.v1.' + screen.width + 'x' + screen.height + (navFit ? 'n' : '');
  var navH = 0;        // 现在用的高度（写进 --nav-h）
  var navOpen = 0;     // 记下的「工具栏展开时」可视高度
  var navSure = false; // navOpen 是不是在工具栏展开的那一刻量到的
  var navFold = 0;     // 工具栏收起时的可视高度
  var navLast = 0;     // 上一次停稳时量到的高度
  var navSeen = 0, navAt = 0, navTimer = 0, navSaved = '';
  var navY = 0, navDir = 0, navDown = false, navTouched = false;

  function navOk(h) { return h > 0 && h < screen.height && (h / navW) / (screen.height / screen.width) > 0.7; }
  function readNav() {   // 量现在的可视高度；这会儿量不准就返回 0
    var el = document.activeElement;
    if (document.hidden || Math.abs(window.innerWidth - navW) > 1) return 0;
    if (visual && Math.abs(visual.scale - navZoom) > 0.002) return 0;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return 0;
    var h = visual ? visual.height : 0;
    if (window.innerHeight > h + 2) h = window.innerHeight;   // 键盘收起后 visual.height 有时会一直少一截，以 innerHeight 为准
    return navOk(h) ? h : 0;
  }
  // 浏览器自己报的工具栏展开 / 收起高度（100svh / 100lvh）；两个一样说明这台手机上报得不准，返回 null
  function unitHeights() {
    var h = ['svh', 'lvh'].map(function (unit) {
      var d = document.createElement('div');
      d.style.cssText = 'position:absolute;left:0;top:0;width:0;visibility:hidden;height:100' + unit;
      document.body.appendChild(d);
      var v = d.getBoundingClientRect().height;
      document.body.removeChild(d);
      return v;
    });
    return h[1] > h[0] + 8 ? { open: h[0], fold: h[1] } : null;
  }
  function saveNav() {
    var text = JSON.stringify({ open: navOpen, fold: navFold });
    if (text === navSaved) return;
    navSaved = text;
    try { localStorage.setItem(navKey, text); } catch (e) { /* 无痕模式等存不了就算了 */ }
  }
  function loadNav() {
    try {
      var o = JSON.parse(localStorage.getItem(navKey));
      if (o && navOk(o.open)) { navOpen = o.open; navFold = navOk(o.fold) ? o.fold : 0; navSure = true; }
    } catch (e) { /* 忽略 */ }
  }
  function paintNav() {
    var h = navLast ? Math.min(navOpen, navLast) : navOpen;
    if (!h || h === navH) return;
    // 停在页面最底时换高度，页脚留白会跟着变，要继续停在最底
    var end = navH && documentPage && window.scrollY > 0 && window.scrollY + window.innerHeight >= html.scrollHeight - 2;
    navH = h;
    html.style.setProperty('--nav-h', navH + 'px');
    if (end) jumpTo(html.scrollHeight);
  }
  function settleNav(h) {   // h 已经停稳
    var opened = navDir < 0 && navLast - h >= 20;   // 往上滑，变矮了一截：工具栏刚展开
    if (opened || !navOpen) {
      navOpen = h;
      navSure = opened;
      if (opened && !navFold) navFold = navLast;
    } else if (h > navOpen + 1) {
      var told = navSure ? null : unitHeights();
      if (told && Math.abs(h - told.fold) > 2) told = null;
      if (navDown && navDir > 0) {   // 往下滑变高：工具栏收起了
        navFold = h;
        // 还没等到过一次「刚展开」，记下的可能偏矮：浏览器报的收起高度和量到的对得上，就信它报的展开高度
        if (told && told.open > navOpen + 8) navOpen = told.open;
      } else if (!navDown && !told && Math.abs(h - navFold) > 2) {   // 没往下滑却变高，又不是收起时的高度：之前记矮了
        navOpen = h;
        navSure = false;
      }
    } else if (h < navOpen - 1 && !navSure && !navTouched) {
      navOpen = h;
    }
    navLast = h;
    navDir = 0;
    navDown = false;
    if (navSure) saveNav();
    paintNav();
  }
  function tickNav() {
    navTimer = 0;
    var rest = navAt + 250 - performance.now();
    if (rest > 0) { navTimer = setTimeout(tickNav, rest); return; }
    var h = readNav();
    if (h && h === navSeen) { if (h !== navLast || navDir) settleNav(h); return; }
    navSeen = h;
    if (h) navTimer = setTimeout(tickNav, 120);   // 隔一会儿再量一次，两次一样才算停稳
  }
  function checkNav() {
    if (!steadySafari) return;
    navAt = performance.now();
    if (!navTimer) navTimer = setTimeout(tickNav, 250);
  }
  function holdTabbar(vw, vh) {
    if (!steadySafari) return;
    if (vw <= 500 && !navOpen) {   // 第一次：有存过的就用存的，没有就先用现在量到的（被放大时换算回来）
      loadNav();
      if (!navOpen) {
        var h = readNav() || vh * (visual ? visual.scale : 1) / navZoom;
        if (navOk(h)) navOpen = h;
      }
    }
    paintNav();
    html.classList.toggle('nav-steady', vw <= 500 && !!navH);
    checkNav();
  }
  if (steadySafari) {
    window.addEventListener('touchstart', function () { navTouched = true; }, { capture: true, passive: true });
    window.addEventListener('scroll', function () {
      var y = Math.max(0, window.scrollY), d = y - navY;
      navY = y;
      if (!d || !documentPage) return;
      navDir = d;
      if (d > 0) navDown = true;
      checkNav();
    }, { passive: true });
    ['touchend', 'focusout', 'pageshow', 'orientationchange'].forEach(function (type) {
      window.addEventListener(type, checkNav, { passive: true });
    });
    document.addEventListener('visibilitychange', checkNav);
  }

  var lastVh = 0;
  function layout() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var H;
    if (vw <= 500 && visual && visual.height > 0) vh = visual.height;
    if (vw > 500) leaveDocumentScroll();
    // 停在页面最底时工具栏收起：页脚留白会跟着加高（见 .tab-foot），加高后要继续停在最底，页脚才不会被导航压住
    var keepEnd = navH && documentPage && vh > lastVh && window.scrollY > 0 &&
      window.scrollY + window.innerHeight >= html.scrollHeight - 2;
    lastVh = vh;
    if (vw <= 500) {
      html.setAttribute('data-mode', 'full');
      scale = vw / 375;
      H = vh / scale + SB_HIDE; // 上移藏掉的假状态栏高度补回来，底部不被裁
    } else {
      html.setAttribute('data-mode', 'frame');
      H = 812;
      scale = Math.min(1, (vh - 40) / (812 + 24), (vw - 40) / (375 + 24));
    }
    html.style.setProperty('--visible-height', vh + 'px');
    html.style.setProperty('--s', String(scale));
    html.style.setProperty('--H', H + 'px');
    holdTabbar(vw, vh);
    if (keepEnd) jumpTo(html.scrollHeight);
  }
  layout();
  window.addEventListener('resize', function () {
    layout();
    if (!active) enterDocumentScroll();
  });
  if (visual) visual.addEventListener('resize', layout);
  NN.scale = function () { return scale; };

  /* 手机上：让 Safari 顶部（状态栏）和底部（地址栏后面）的颜色跟着当前页面走，
     看起来像页面一直铺到屏幕边上，而不是上下各被切掉一块 */
  var tintEl = document.createElement('div');
  tintEl.className = 'sb-tint';
  tintEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tintEl);
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  function solidBg(x, y) {
    var list = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el === tintEl) continue;
      if (el === document.body || el === html) break;
      var c = getComputedStyle(el).backgroundColor;
      var m = c && c.match(/rgba?\(([^)]+)\)/);
      if (!m) continue;
      var parts = m[1].split(',');
      var a = parts.length > 3 ? parseFloat(parts[3]) : 1;
      if (a >= 0.95) return c;
    }
    return '';
  }
  /* 底部导航的 5 个主页面：顶部 / 底部颜色直接用预设值，不去页面上探测（探测会强制整页重算样式）。
     牛牛顶部是品牌绿渐变，「我的」是浅绿渐变，消息是白底，地图顶部是白色搜索栏 */
  var TINT_PRESET = {
    home:  ['#cff434', '#fafafa'],
    niuniu: ['#cff434', '#fafafa'],
    msg:   ['#ffffff', '#ffffff'],
    mine:  ['#f6ffd0', '#fafafa'],
    map:   ['#ffffff', '#ffffff']
  };
  var tintTop = '', tintBottom = '';
  function paintTint(top, bottom) {
    // 颜色没变就不写，避免无谓的重绘
    if (top !== tintTop) {
      tintTop = top;
      // 只改颜色，保留 CSS 的背景裁切；旧版 Safari 和其他浏览器使用主题色作为补充。
      tintEl.style.backgroundColor = top;
      if (themeMeta) themeMeta.setAttribute('content', top);
    }
    if (bottom !== tintBottom) { tintBottom = bottom; document.body.style.backgroundColor = bottom; html.style.backgroundColor = bottom; }
  }
  var tintRaf = 0;
  function updateTint() {
    tintRaf = 0;
    if (html.getAttribute('data-mode') !== 'full') return;
    var preset = TINT_PRESET[current];
    if (preset) { paintTint(preset[0], preset[1]); return; }
    // 二级页面：只在换页 / 状态栏切换（各页面自己在滚过阈值时才切一次）后取一次色，滚动中不取
    // 转场进行中先不取色（取色会强制整页重新计算，正好卡在动画里），转场结束后再取
    if (active) { NN.updateTint(120); return; }
    var x = window.innerWidth / 2;
    var top = solidBg(x, 3);
    if (!top) { var pg=document.querySelector('.page.is-visible'); top = pg && pg.querySelector('.grad-lime,.grad-lime-head') ? '#cff434' : pg && pg.querySelector('.grad-soft,.grad-soft-head') ? '#f6ffd0' : '#fafafa'; }
    var bottom = solidBg(x, window.innerHeight - 3) || '#fafafa';
    paintTint(top, bottom);
  }
  NN.updateTint = function (delay) {
    if (delay) { setTimeout(NN.updateTint, delay); return; }
    if (!tintRaf) tintRaf = requestAnimationFrame(updateTint);
  };
  // 不再监听滚动取色：滚动时颜色不变；照片顶部的页面滚过阈值时会调用 NN.setStatusBar，那时取一次
  window.addEventListener('resize', function () { NN.updateTint(); });
  window.addEventListener('load', function () { NN.updateTint(); });

  /* ---------- 2. Toast（规范：淡入 150ms，停留 2 秒后淡出） ---------- */
  var toastTimer = 0;
  // icon = 'ok' 时文字前面带一个绿色勾（例如「会话已删除」）
  function toast(msg, icon) {
    toastEl.textContent = msg || DEFAULT_TOAST;
    toastEl.classList.toggle('has-icon', icon === 'ok');
    if (icon === 'ok') {
      var im = document.createElement('img');
      im.src = 'assets/icons/m-toast-ok.svg';
      im.alt = '';
      toastEl.insertBefore(im, toastEl.firstChild);
    }
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-show'); }, 150 + 2000);
  }
  NN.toast = toast;

  /* ---------- 3. 页面登记 ---------- */
  var pages = {};
  var KIND = {};
  var PARENT = {};
  Array.prototype.forEach.call(document.querySelectorAll('.page'), function (p) {
    var name = p.getAttribute('data-page');
    pages[name] = p;
    KIND[name] = name === 'map' ? 'map' : (name in TAB_INDEX ? 'tab' : 'sub');
    if (p.hasAttribute('data-parent')) PARENT[name] = p.getAttribute('data-parent');
  });
  NN.pages = pages;

  // 主页面的滚动内容经过顶部边缘时才显示渐变模糊。
  ['home', 'niuniu', 'msg', 'mine'].forEach(function (name) {
    var scroll = pages[name].querySelector('.scroll');
    var head = pages[name].querySelector('.fixed-top');
    function syncEdge() { head.classList.toggle('is-scrolled', NN.pageScrollTop(scroll) > 1); }
    window.addEventListener('scroll', function () {
      if (documentPage === pages[name]) syncEdge();
    }, { passive: true });
    scroll.addEventListener('scroll', syncEdge, { passive: true });
    syncEdge();
  });

  var current = null;
  var stack = [];
  var navMode = null;

  function hook(name, type, arg) {
    var h = NN.hooks[name];
    if (h && typeof h[type] === 'function') h[type](arg);
  }

  /* 状态栏 / 微信胶囊颜色：照片顶部的页面用白色 */
  var sbTimer = 0;
  function pageStatusBar(name) {
    var p = pages[name];
    return (p && p.getAttribute('data-sb-now')) || (p && p.getAttribute('data-sb')) || 'dark';
  }
  function applyStatusBar(theme) {
    app.setAttribute('data-sb', theme);
    NN.updateTint(); NN.updateTint(500); // 换页时，等动画结束再取一次颜色
  }
  NN.setStatusBar = function (name, theme) {
    var p = pages[name];
    if (!p) return;
    p.setAttribute('data-sb-now', theme);
    if (current === name) applyStatusBar(theme);
  };

  /* ---------- 4. 底部导航 ---------- */
  /* 选中块滑动：参考 Claude Duet 的导航栏，用弹簧算出每一帧，
     跑得快时块会被「拉长」一点，到站时轻轻回弹；中途再点别的标签，会从当前位置接着滑。 */
  var capsule = tabbar.querySelector('.tab-capsule');
  var CAP_X = { home: 0, niuniu: 44, msg: 186, mine: 230 }; // 按横向胶囊的左边位置计算
  var CAP_MAX = CAP_X.mine;
  var CAP_WIDTH = 74;
  var SPRING_K = 420, SPRING_ZETA = 0.72;     // 弹簧硬度、阻尼（0.72：到站轻轻回弹一下）
  var cap = { x: 0, anim: null, frames: null, dur: 0 };
  function capPose(x, v) {
    var sx = 1 + Math.min(0.28, Math.abs(v) * 0.00013);   // 越快越长
    var sy;
    if (x < 0 || x > CAP_MAX) {                            // 撞到两头：不出界，改成轻轻压扁
      var over = x < 0 ? -x : x - CAP_MAX;
      x = x < 0 ? 0 : CAP_MAX;
      sx = Math.max(0.9, 1 - over / CAP_WIDTH); sy = 1 + over / 120;
    } else {
      // 加宽的胶囊拉长时也保持在白色导航内部。
      sx = Math.min(sx, 1 + 2 * Math.min(x, CAP_MAX - x) / CAP_WIDTH);
      sy = 1 - (sx - 1) * 0.35;
    }
    return { transform: 'translate3d(' + x.toFixed(2) + 'px,0,0) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')' };
  }
  function capNow() {
    // 正在滑动时，取当前这一帧的位置和速度
    if (cap.anim && cap.frames && cap.anim.playState === 'running') {
      var t = (cap.anim.currentTime || 0) / 1000;
      var f = cap.frames[Math.min(cap.frames.length - 1, Math.round(t * 60))];
      return { x: f.x, v: f.v };
    }
    return { x: cap.x, v: 0 };
  }
  function moveCapsule(toX, animateIt) {
    var from = capNow();
    if (cap.anim) { cap.anim.onfinish = null; cap.anim.cancel(); cap.anim = null; }
    cap.x = toX;
    tabbar.style.setProperty('--cx', toX + 'px');
    var canAnimate = animateIt && typeof capsule.animate === 'function' &&
      !html.classList.contains('no-anim') && !tabbar.classList.contains('is-covered') &&
      Math.abs(from.x - toX) > 0.5;
    tabbar.style.setProperty('--arrive-delay', '0ms');
    if (!canAnimate) return;
    if (reduceMQ.matches) {
      // 减少动态效果：不滑动，在新位置淡入
      cap.frames = null;
      cap.anim = capsule.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR_TAB, easing: EASE_OUT });
      return;
    }
    // 弹簧逐帧计算（每秒 60 帧）
    var c = 2 * SPRING_ZETA * Math.sqrt(SPRING_K);
    var x = from.x, v = from.v, dt = 1 / 240, frames = [], arrive = 0, dist = toX - from.x;
    for (var i = 0; i <= 240 * 1.2; i++) {
      if (i % 4 === 0) {
        frames.push({ x: x, v: v });
        if (!arrive && Math.abs(x - from.x) >= Math.abs(dist) * 0.7) arrive = i * dt;
        if (Math.abs(x - toX) < 0.25 && Math.abs(v) < 8) break;
      }
      var a = -SPRING_K * (x - toX) - c * v;
      v += a * dt; x += v * dt;
    }
    frames.push({ x: toX, v: 0 });
    // 图标、文字跟着块「到站」再变白、左移，节奏和滑动对齐
    tabbar.style.setProperty('--arrive-delay', Math.max(0, Math.round(arrive * 1000) - 60) + 'ms');
    cap.frames = frames;
    var dur = (frames.length - 1) * 1000 / 60;
    cap.anim = capsule.animate(frames.map(function (f) { return capPose(f.x, f.v); }), { duration: dur, easing: 'linear' });
    cap.anim.onfinish = function () { cap.anim = null; };
  }
  function setTabbar(name, mapMove) {
    tabbar.classList.toggle('is-map-move', !!mapMove);
    tabbar.setAttribute('data-active', name);
    tabbar.setAttribute('data-center', name === 'niuniu' ? 'publish' : 'map');     // 牛牛页中间是「+」发布，其他页是地图
    tabbar.querySelector('.tab-center').setAttribute('aria-label', name === 'niuniu' ? '发布' : '地图');
    if (name !== 'map') moveCapsule(CAP_X[name], !mapMove);
    Array.prototype.forEach.call(tabbar.querySelectorAll('.tab'), function (t) {
      t.classList.toggle('is-active', name !== 'map' && t.getAttribute('data-tab') === name);
    });
    tabbar.classList.toggle('is-hidden', name === 'map');
  }

  /* ---------- 5. 转场（可被打断：新的跳转会让上一段立刻走完） ---------- */
  var active = null;
  function endTransition() {
    var t = active;
    if (!t) return;
    active = null;
    t.anims.forEach(function (a) { a.onfinish = null; try { a.cancel(); } catch (e) { /* 忽略 */ } });
    t.done();
  }
  function run(anims, done) {
    var t = { anims: anims.filter(Boolean), done: done };
    active = t;
    var left = t.anims.length;
    if (!left) { endTransition(); return; }
    t.anims.forEach(function (a) {
      a.onfinish = function () { if (--left === 0 && active === t) endTransition(); };
    });
  }
  function animate(el, frames, dur, ease) {
    if (!el || typeof el.animate !== 'function') return null;
    return el.animate(frames, { duration: dur, easing: ease });
  }
  var X = function (v) { return { transform: 'translate3d(' + v + 'px,0,0)' }; };
  // 动画先停在第 0 帧，等浏览器把新页面排好版、画出来（两帧）再播放。
  // 进页面那一帧的重活（生成内容、排版、绘制图片和阴影）就不会让动画跳帧，iPhone Safari 上尤其明显。
  // 还会先把要露出来的页面里、屏幕范围内的图片解码好再开始动（最多等 150ms）：
  // iPhone Safari 会把藏起来的页面的图片解码数据丢掉，图片用的是异步解码，直接动的话会先空白一下再出图，看起来就是「闪一下」
  function warmImages(list) {
    var jobs = [];
    var vw = window.innerWidth, vh = window.innerHeight;
    list.forEach(function (p) {
      if (!p) return;
      Array.prototype.forEach.call(p.getElementsByTagName('img'), function (im) {
        if (!im.complete || !im.naturalWidth || typeof im.decode !== 'function') return;
        var r = im.getBoundingClientRect();
        if (!r.width || r.bottom < 0 || r.top > vh || r.right < -vw || r.left > vw * 2) return;
        jobs.push(im.decode().catch(function () { /* 忽略 */ }));
      });
    });
    if (!jobs.length) return null;
    return Promise.race([Promise.all(jobs), new Promise(function (res) { setTimeout(res, 150); })]);
  }
  NN.playAfterPaint = playAfterPaint;   // 牛牛页三栏切换也这样起步
  function playAfterPaint(anims, warm) {
    var list = anims.filter(Boolean);
    list.forEach(function (a) { try { a.pause(); } catch (e) { /* 忽略 */ } });
    var go = function () { list.forEach(function (a) { if (a.playState === 'paused') a.play(); }); };
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        var w = warm ? warmImages(warm) : null;
        if (w) w.then(go); else go();
      });
    });
    return anims;
  }

  function resetScroll(el) {
    el._nnScroll = null;
    Array.prototype.forEach.call(el.querySelectorAll('.scroll'), function (s) { s.scrollTop = 0; s.scrollLeft = 0; });
  }
  /* 不在屏幕上的页面会被 CSS 跳过渲染（content-visibility: hidden），省掉 80 多个页面的排版和绘制。
     保险起见：藏起来前记下滚动位置，再显示时如果浏览器没保留，就恢复回去 */
  function hidePage(p) {
    if (!p.classList.contains('is-visible')) return;
    var list = p.querySelectorAll('.scroll'), saved = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].scrollTop || list[i].scrollLeft) (saved || (saved = [])).push([list[i], list[i].scrollTop, list[i].scrollLeft]);
    }
    p._nnScroll = saved;
    p.classList.remove('is-visible');
  }
  function showPage(p) {
    p.classList.add('is-visible');
    if (p.classList.contains('is-under')) { p.classList.remove('is-under'); p.removeAttribute('inert'); }
    var saved = p._nnScroll;
    p._nnScroll = null;
    if (saved) saved.forEach(function (r) {
      if (r[0].scrollTop !== r[1]) r[0].scrollTop = r[1];
      if (r[0].scrollLeft !== r[2]) r[0].scrollLeft = r[2];
    });
    // 上次是在整页滚动下离开的（docFadeSwap），位置记在 _docTop；这次不是整页滚动时显示，就还给内部滚动区
    if (p._docTop != null && !html.hasAttribute('data-document-scroll')) {
      var sc = p.querySelector('.scroll');
      if (sc) sc.scrollTop = p._docTop;
      p._docTop = null;
    }
  }

  /* 「垫底页」：当前二级页面下面、点返回就会回到的那一页，一直保持渲染（被当前页盖住，看不见也点不到）。
     以前它和别的页面一样被跳过渲染，返回时要临时重新排版、绘制、解码图片，iPhone Safari 上会白一下 / 闪一下。
     只留一层（返回目标），其余页面照旧跳过渲染，省内存 */
  function syncUnder() {
    var u = (KIND[current] === 'sub' && stack.length > 1) ? stack[stack.length - 2] : null;
    if (u === current || !pages[u]) u = null;
    for (var n in pages) {
      var p = pages[n], on = n === u && !p.classList.contains('is-visible');
      if (p.classList.contains('is-under') === on) continue;
      p.classList.toggle('is-under', on);
      if (on) p.setAttribute('inert', ''); else p.removeAttribute('inert');
    }
    // 垫底页是底部导航的主页面时，导航也留着（它本来就被二级页面盖住）
    if (KIND[current] === 'sub') tabbar.classList.toggle('is-covered', !(u && KIND[u] !== 'sub'));
    enterDocumentScroll();
  }

  // 底部导航之间、进出地图：淡入淡出（沿用第一版）
  function fadeSwap(from, to, animate_) {
    var next = pages[to];
    var prev = from ? pages[from] : null;
    var mapMove = from === 'map' || to === 'map';
    for (var k in pages) pages[k].style.zIndex = '';
    if (prev) prev.style.zIndex = '1';
    next.style.zIndex = '2';
    showPage(next);
    if (KIND[to] !== 'sub') {
      tabbar.classList.remove('is-covered');
      setTabbar(to, mapMove);
    }
    applyStatusBar(pageStatusBar(to));
    var hideOthers = function () {
      for (var n in pages) if (n !== to) hidePage(pages[n]);
      syncUnder();
    };
    if (!animate_ || !prev) { hideOthers(); return; }
    var duration = reduceMQ.matches ? DUR_TAB : (parseFloat(getComputedStyle(html).getPropertyValue(mapMove ? '--dur-map' : '--dur-nav')) || 360);
    // 底部导航之间切换：新页面顺着选中块滑动的方向轻轻移入（往右点就从右边进来），旧页面反方向退一点
    var dir = (!reduceMQ.matches && !mapMove && KIND[from] === 'tab' && KIND[to] === 'tab') ? (TAB_INDEX[to] > TAB_INDEX[from] ? 1 : -1) : 0;
    if (dir) {
      run(playAfterPaint([
        animate(next, [{ opacity: 0, transform: 'translate3d(' + (dir * TAB_SHIFT) + 'px,0,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }], duration, EASE_OUT),
        animate(prev, [X(0), X(-dir * TAB_SHIFT / 2)], duration, EASE_OUT)
      ]), hideOthers);
      return;
    }
    run(playAfterPaint([animate(next, [{ opacity: 0 }, { opacity: 1 }], duration, EASE_OUT)]), hideOthers);
  }

  /* iPhone 浏览器里主页面之间切换：全程保持整页滚动。
     以前切换时先退回内部滚动、动画结束再切回整页滚动，动画期间页面只画到 Safari 工具栏上沿，
     工具栏后面那一块要等动画结束才出现（晚一步）。现在：旧页面原样「钉」在屏幕上（position: fixed，保持当前滚动位置）淡出，
     新页面直接成为整页滚动的页面，从一开始就铺到工具栏后面。 */
  function savedTop(p) {
    if (p._docTop != null) return p._docTop;
    var sc = p.querySelector('.scroll');
    if (p._nnScroll) for (var i = 0; i < p._nnScroll.length; i++) if (p._nnScroll[i][0] === sc) return p._nnScroll[i][1];
    return sc ? sc.scrollTop : 0;
  }
  /* 某个主页面滑到了哪里；传 y 就改到那里。页面藏着时，改的是它下次显示出来的位置（牛牛页三栏各记各的，见 js/niuniu.js） */
  NN.pageTop = function (name, y) {
    var p = pages[name], sc = p.querySelector('.scroll');
    if (name === current || p === documentPage) return NN.pageScrollTop(sc, y);
    if (y === undefined) return savedTop(p);
    p._docTop = null;
    p._nnScroll = y ? [[sc, y, 0]] : null;
    sc.scrollTop = y;
  };
  function docFadeSwap(from, to) {
    var prev = pages[from], next = pages[to];
    var yPrev = Math.max(0, window.scrollY / scale);
    var yNext = savedTop(next);
    next._docTop = null;
    var prevHead = prev.querySelector('.fixed-top'), nextHead = next.querySelector('.fixed-top');
    for (var k in pages) pages[k].style.zIndex = '';
    prev.style.zIndex = '1';
    next.style.zIndex = '2';
    // 旧页面：钉在屏幕上，看起来和离开前一样；顶部栏放回屏幕顶端
    prev._docTop = yPrev;
    prev.classList.add('is-doc-leaving');
    prev.classList.remove('is-document-scroll');
    prev.style.top = (-SB_HIDE - yPrev) + 'px';
    if (prevHead) prevHead.style.top = yPrev + 'px';
    // 新页面：直接成为整页滚动的页面，滚回它上次的位置
    showPage(next);
    next.classList.add('is-document-scroll');
    documentPage = next;
    jumpTo(yNext * scale);
    if (nextHead) nextHead.classList.toggle('is-scrolled', yNext > 1);
    tabbar.classList.remove('is-covered');
    setTabbar(to, false);
    applyStatusBar(pageStatusBar(to));
    var done = function () {
      prev.classList.remove('is-doc-leaving');
      prev.style.top = '';
      if (prevHead) prevHead.style.top = '';
      if (nextHead) nextHead.style.top = '';
      for (var n in pages) if (n !== to) hidePage(pages[n]);
      syncUnder();
    };
    var duration = reduceMQ.matches ? DUR_TAB : (parseFloat(getComputedStyle(html).getPropertyValue('--dur-nav')) || 360);
    var dir = reduceMQ.matches ? 0 : (TAB_INDEX[to] > TAB_INDEX[from] ? 1 : -1);
    if (dir) {
      // 动画里新页面带位移，位移期间它的固定顶部栏会跟着页面走，这里先把顶部栏放到对应位置，保持在屏幕顶端
      if (nextHead) nextHead.style.top = yNext + 'px';
      run(playAfterPaint([
        animate(next, [{ opacity: 0, transform: 'translate3d(' + (dir * TAB_SHIFT) + 'px,0,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }], duration, EASE_OUT),
        animate(prev, [X(0), X(-dir * TAB_SHIFT / 2)], duration, EASE_OUT)
      ]), done);
      return;
    }
    run(playAfterPaint([animate(next, [{ opacity: 0 }, { opacity: 1 }], duration, EASE_OUT)]), done);
  }

  // 推入：新页面从右侧滑入，旧页面（和底部导航）左移 30%
  function slideIn(from, to) {
    var next = pages[to];
    var prev = pages[from];
    var fromTab = KIND[from] === 'tab';
    for (var k in pages) pages[k].style.zIndex = '';
    prev.style.zIndex = KIND[from] === 'sub' ? '44' : '1';
    next.style.zIndex = '45';
    showPage(next);
    next.classList.add('is-moving');
    clearTimeout(sbTimer);
    var reduce = reduceMQ.matches;
    sbTimer = setTimeout(function () { applyStatusBar(pageStatusBar(to)); }, reduce ? 0 : DUR_PAGE / 2);
    var anims;
    if (reduce) {
      anims = [animate(next, [{ opacity: 0 }, { opacity: 1 }], DUR_TAB, EASE_OUT)];
    } else {
      anims = [
        animate(next, [X(375), X(0)], DUR_PAGE, EASE_STD),
        animate(prev, [X(0), X(PARALLAX)], DUR_PAGE, EASE_STD),
        fromTab ? animate(tabbar, [X(0), X(PARALLAX)], DUR_PAGE, EASE_STD) : null
      ];
    }
    run(playAfterPaint(anims, [next]), function () {
      next.classList.remove('is-moving');
      hidePage(prev);
      prev.style.zIndex = '';
      tabbar.classList.add('is-covered');
      syncUnder();
    });
  }

  // 返回：当前页向右滑出，下面的页面从左侧回到原位
  function slideOut(from, to) {
    var top = pages[from];
    var under = pages[to];
    var toTab = KIND[to] === 'tab';
    for (var k in pages) pages[k].style.zIndex = '';
    top.style.zIndex = '45';
    under.style.zIndex = KIND[to] === 'sub' ? '44' : '1';
    showPage(under);
    top.classList.add('is-moving');
    if (toTab || KIND[to] === 'map') {
      setTabbar(to, false);
      tabbar.classList.remove('is-covered');
    }
    clearTimeout(sbTimer);
    var reduce = reduceMQ.matches;
    sbTimer = setTimeout(function () { applyStatusBar(pageStatusBar(to)); }, reduce ? 0 : DUR_PAGE / 2);
    var anims;
    if (reduce) {
      anims = [animate(top, [{ opacity: 1 }, { opacity: 0 }], DUR_TAB, EASE_OUT)];
    } else {
      anims = [
        animate(top, [X(0), X(375)], DUR_PAGE, EASE_STD),
        animate(under, [X(PARALLAX), X(0)], DUR_PAGE, EASE_STD),
        toTab ? animate(tabbar, [X(PARALLAX), X(0)], DUR_PAGE, EASE_STD) : null
      ];
    }
    run(playAfterPaint(anims, [under]), function () {
      top.classList.remove('is-moving');
      hidePage(top);
      top.style.zIndex = '';
      under.style.zIndex = KIND[to] === 'sub' ? '45' : '';
      hook(from, 'leave');
      syncUnder();
    });
  }

  /* 返回上一页时，各页面会在「恢复显示」时重新渲染一遍（为了拿到最新数据）。
     大多数时候数据根本没变，但以前照样把整块内容删掉重建：图片元素换成新的，要重新加载、解码，
     iPhone Safari 上会先空白一下再出图，就是返回时那一下「闪」（排查时 82 个页面里约 38 个会这样）。
     这里统一处理：只在返回的那一刻，写入的内容和上次一模一样、页面上也没被改过，就跳过不写；
     同一张图片重设同一个地址也跳过。内容真的变了照常更新。带输入框的区域不跳过（输入的文字不在 HTML 里，跳过会留下旧文字） */
  var keepSame = false;
  (function () {
    var hd = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    if (hd && hd.get && hd.set) {
      var tpl = document.createElement('template');
      Object.defineProperty(Element.prototype, 'innerHTML', {
        configurable: true, enumerable: hd.enumerable, get: hd.get,
        set: function (v) {
          var str = String(v);
          if (keepSame && this._nnHTML === str && !this.querySelector('input, textarea, select')) {
            hd.set.call(tpl, str);
            if (hd.get.call(tpl) === hd.get.call(this)) return;   // 和上次写的一样，页面上也没被改过：不动
          }
          hd.set.call(this, str);
          this._nnHTML = str;
        }
      });
    }
    var sd = window.HTMLImageElement && Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    if (sd && sd.get && sd.set) {
      var a = document.createElement('a');
      Object.defineProperty(HTMLImageElement.prototype, 'src', {
        configurable: true, enumerable: sd.enumerable, get: sd.get,
        set: function (v) {
          if (keepSame) { a.href = String(v); if (a.href === sd.get.call(this)) return; }
          sd.set.call(this, v);
        }
      });
    }
  })();
  NN.keepSame = function (fn) {       // 在 fn 里写入的内容和上次一样就不动（消息列表每次切过来也用）
    var was = keepSame;
    keepSame = true;
    try { fn(); } finally { keepSame = was; }
  };
  function hookKeep(name, type, arg) { NN.keepSame(function () { hook(name, type, arg); }); }

  function transition(from, to, mode, animate_) {
    endTransition();
    // 主页面之间切换（且正在整页滚动）：全程保持整页滚动，见 docFadeSwap
    var docSwap = !!documentPage && documentPage === pages[from] && KIND[from] === 'tab' && KIND[to] === 'tab' && animate_;
    if (!docSwap) leaveDocumentScroll();
    fetchImages(to);
    if (NN.closeSheet) NN.closeSheet(true);
    if (NN.hideLoading) NN.hideLoading(true);
    current = to;
    var kt = KIND[to], kf = from ? KIND[from] : null;
    if ((mode === 'push' || mode === 'replace') && kt === 'sub' && from) {
      resetScroll(pages[to]);
      hook(to, 'enter', mode);
      slideIn(from, to);
      if (mode === 'replace') hook(from, 'leave');
    } else if (mode === 'pop' && kf === 'sub') {
      hookKeep(to, 'resume');
      slideOut(from, to);
    } else {
      if (kt === 'sub' && mode !== 'pop') { resetScroll(pages[to]); hook(to, 'enter', 'push'); }
      if (docSwap) docFadeSwap(from, to); else fadeSwap(from, to, animate_);
      if (kt === 'sub') {
        pages[to].style.zIndex = '45';
        tabbar.classList.add('is-covered');
      }
    }
    if (mode === 'pop') hookKeep(to, 'show', mode); else hook(to, 'show', mode);
  }

  /* ---------- 6. 路由：地址栏 # 记录当前页面，浏览器返回键也能用 ---------- */
  /* 页面名后面可以带「:栏」：niuniu:act 就是牛牛页的「活动」栏。
     shequ、juniu 是社牛、聚牛合并前的旧名字：以前存下来的链接（…/#shequ、…/#juniu）照样能打开，落到牛牛里对应的那一栏 */
  var OLD_NAME = { shequ: 'niuniu:feed', juniu: 'niuniu:act' };
  function pageOf(name) { return (OLD_NAME[name] || name || '').split(':')[0]; }
  function land(name) {                 // 带了栏的，先把那一栏切好（从头看起）；返回真正的页面名
    var t = (OLD_NAME[name] || name || '').split(':');
    if (t[1] && t[0] === 'niuniu') NN.niuniu.show(t[1], { top: true });
    return t[0];
  }
  function nameFromHash() {
    var h = location.hash.replace(/^#\/?/, '').split('?')[0], p = pageOf(h);
    if (!pages[p]) return 'home';
    if (p !== h) { land(h); history.replaceState(history.state, '', '#' + p); }   // 旧地址：换成现在的名字
    return p;
  }

  window.addEventListener('hashchange', function () {
    var to = nameFromHash();
    var from = current;
    var mode = navMode;
    navMode = null;
    if (to === from) return;
    if (!mode) {
      var i = stack.lastIndexOf(to);
      mode = (i >= 0 && i < stack.length - 1) ? 'pop' : 'push';
    }
    if (mode === 'push') stack.push(to);
    else if (mode === 'replace') stack[stack.length - 1] = to;
    else if (mode === 'tab') stack = [to];
    else if (mode === 'pop') {
      var j = stack.lastIndexOf(to);
      if (j >= 0) stack.length = j + 1; else stack = [to];
    } else if (mode === 'popReplace') { stack = [to]; mode = 'pop'; }
    transition(from, to, mode, true);
  });

  // 跳转到新页面（记一条历史）
  NN.go = function (name, mode) {
    if (!pages[pageOf(name)]) return;
    name = land(name);
    if (name === current) return;
    navMode = mode || 'push';
    if (navMode === 'push') location.hash = name;
    else location.replace('#' + name);
  };
  /* 图片按需下载：不在首页的大图写了 loading="lazy"。手指按到入口的那一刻就先去取那一页的图，
     首页显示稳定后，再悄悄取几个主页面的，切过去时图已经在了 */
  function fetchImages(name) {
    var p = pages[pageOf(name)];
    if (p) Array.prototype.forEach.call(p.querySelectorAll('img[loading="lazy"]'), function (im) { im.loading = 'eager'; });
  }
  NN.fetchImages = fetchImages;
  app.addEventListener('pointerdown', function (e) {
    var g = e.target.closest('[data-go],.tab[data-tab]');
    if (g) fetchImages(g.getAttribute('data-go') || g.getAttribute('data-tab'));
  }, { capture: true, passive: true });
  window.addEventListener('load', function () {
    setTimeout(function () { ['niuniu', 'msg', 'map', 'mine', 'book'].forEach(fetchImages); }, 1500);
  });
  // 返回上一页
  NN.back = function () {
    if (NN.isSheetOpen && NN.isSheetOpen()) { NN.closeSheet(); return; }
    if (stack.length > 1) { navMode = 'pop'; history.back(); return; }
    var p = PARENT[current] || (KIND[current] === 'map' ? 'home' : null);
    if (p) { navMode = 'popReplace'; location.replace('#' + land(p)); }
  };
  // 一路返回首页
  NN.home = function () {
    if (current === 'home') return;
    if (stack[0] === 'home' && stack.length > 1) { navMode = 'pop'; history.go(-(stack.length - 1)); return; }
    navMode = 'popReplace';
    location.replace('#home');
  };
  // 离开某个页面（连同它上面叠着的页面一起退回去），例如城市选好后回到打开它的那一页
  NN.leave = function (name) {
    var i = stack.lastIndexOf(name);
    if (i > 0) { navMode = 'pop'; history.go(-(stack.length - i)); return; }
    navMode = 'popReplace';
    location.replace('#' + land(PARENT[name] || 'home'));
  };
  NN.current = function () { return current; };
  NN.stackNow = function () { return stack.slice(); };   // 当前的页面历史（俱乐部模块用来「回到某一页」）

  function goTab(name) {
    if (name === current) return;
    if (name === 'map') NN.go('map', 'push');      // 进入地图：记一条历史，方便返回
    else NN.go(name, 'tab');                      // 底部导航之间切换：不叠加历史（和小程序一样）
  }

  /* ---------- 7. 底部弹层 ---------- */
  var mask = document.getElementById('sheetMask');
  var openSheetEl = null;
  // 关着的弹层不占位置（display:none）：它们原本只是滑到屏幕下面再隐藏，iPhone Safari 26 仍会把它们算作
  // 「贴着底边的底栏」，把浏览器底部工具栏那一块涂成实色，页面就到不了屏幕底部。打开前先恢复，滑入动画照常。
  var GONE_DELAY = 320;   // 比收起动画（260ms）稍长
  Array.prototype.forEach.call(document.querySelectorAll('.sheet'), function (s) {
    if (!s.classList.contains('is-open')) s.classList.add('is-gone');
  });
  NN.isSheetOpen = function () { return !!openSheetEl; };
  NN.openSheet = function (id, arg) {
    var el = document.getElementById('sheet-' + id);
    if (!el || openSheetEl === el) return;
    if (openSheetEl) NN.closeSheet(true);
    clearTimeout(el._goneTimer);
    if (el.classList.contains('is-gone')) {
      el.classList.remove('is-gone');
      void el.offsetHeight;   // 先按「收起」状态排一次版，下面加 is-open 时才会从屏幕下方滑上来
    }
    hook('sheet-' + id, 'enter', arg);
    openSheetEl = el;
    mask.classList.add('is-on');
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
  };
  NN.closeSheet = function (silent) {
    var el = openSheetEl;
    if (!el) return;
    openSheetEl = null;
    mask.classList.remove('is-on');
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    clearTimeout(el._goneTimer);
    el._goneTimer = setTimeout(function () {
      if (openSheetEl !== el) el.classList.add('is-gone');
    }, GONE_DELAY);
    if (!silent) hook('sheet-' + el.id.replace(/^sheet-/, ''), 'leave');
  };
  mask.addEventListener('click', function () { NN.closeSheet(); });

  /* ---------- 8. 点击：导航、返回、弹层、选项切换、未开放提示 ---------- */
  var suppressClick = false;
  function suppressNextClick() {
    suppressClick = true;
    setTimeout(function () { suppressClick = false; }, 50);
  }
  NN.suppressNextClick = suppressNextClick;

  // 拖动卡片后松手，不要误触发点击
  app.addEventListener('click', function (e) {
    if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; }
  }, true);

  tabbar.addEventListener('click', function (e) {
    var t = e.target.closest('.tab');
    if (!t) return;
    var name = t.getAttribute('data-tab');
    if (name === 'map' && tabbar.getAttribute('data-center') === 'publish') { NN.publish.choose(); return; }   // 牛牛页的「+」：选要发布什么
    goTab(name);
  });

  app.addEventListener('click', function (e) {
    var el;
    if (e.target.closest('.wx-capsule') && NN.notes && current === 'note') {
      NN.msg.openShare(NN.notes.person(NN.notes.current().authorId).name, { kind: 'note', noteId: NN.notes.current().id });
      return;
    }
    if ((el = e.target.closest('[data-back]'))) { e.preventDefault(); NN.back(); return; }
    if ((el = e.target.closest('[data-home]'))) { e.preventDefault(); NN.home(); return; }
    if ((el = e.target.closest('[data-go]'))) { e.preventDefault(); NN.go(el.getAttribute('data-go')); return; }
    if ((el = e.target.closest('[data-sheet-close]'))) { e.preventDefault(); NN.closeSheet(); return; }
    if ((el = e.target.closest('[data-sheet]'))) { e.preventDefault(); NN.openSheet(el.getAttribute('data-sheet'), el); return; }

    var choice = e.target.closest('[data-choice] > button');
    if (choice) {
      Array.prototype.forEach.call(choice.parentNode.children, function (c) {
        c.classList.toggle('is-on', c === choice);
      });
      return;
    }

    var t = e.target.closest('[data-toast]');
    if (t) {
      e.preventDefault();
      toast(t.getAttribute('data-toast') || DEFAULT_TOAST);
    }
  });

  // iOS 上让 :active 按压态生效
  document.addEventListener('touchstart', function () {}, { passive: true });

  /* ---------- 9. 横滑卡片（规范：卡片横滑 280ms ease-out） ---------- */
  function readTranslateX(el) {
    var t = getComputedStyle(el).transform;
    if (!t || t === 'none') return 0;
    var m = t.match(/matrix(3d)?\(([^)]+)\)/);
    if (!m) return 0;
    var v = m[2].split(',').map(parseFloat);
    return m[1] ? v[12] : v[4];
  }

  function Carousel(root) {
    var track = root.querySelector('.carousel-track');
    var items = track.children;
    var dotsBox = root.getAttribute('data-dots') ? document.getElementById(root.getAttribute('data-dots')) : null;
    var GAP = parseFloat(root.getAttribute('data-gap') || '8');
    var autoplay = parseInt(root.getAttribute('data-autoplay') || '0', 10);
    var self = this;
    var index = 0;
    var x = 0, base = 0;
    var startX = 0, startY = 0, lastX = 0, lastT = 0, vx = 0;
    var pid = null, down = false, decided = false, horizontal = false;
    var timer = 0;

    function step() { return (items[0] ? items[0].offsetWidth : 0) + GAP; }        // 卡片可能由脚本稍后才放进来
    function maxIndex() { return Math.max(0, items.length - 1); }

    /* 拉长指示点（.dots.is-stretch）：当前项是短条；拖动、吸附过程中按卡片的实际位置，
       在相邻两点之间连续过渡宽度和颜色。只写 transform / clip-path / opacity，不触发重排。 */
    var stretch = !!(dotsBox && dotsBox.classList.contains('is-stretch'));
    var DOT = 6, BAR = 16, DOT_GAP = 8;
    var dotsW = 0, follow = 0, followUntil = 0;
    function paintDots(p) {
      var dots = dotsBox.children, n = dots.length;
      if (!n) return;
      if (!dotsW) dotsW = dotsBox.clientWidth || 375;
      p = Math.max(0, Math.min(n - 1, p));
      var i = Math.floor(p), t = p - i;
      var left = (dotsW - ((n - 1) * (DOT + DOT_GAP) + BAR)) / 2;   // 总宽恒定：一个变短多少，相邻的就变长多少
      for (var k = 0; k < n; k++) {
        var on = k === i ? 1 - t : (k === i + 1 ? t : 0);        // 1 = 完全是短条，0 = 普通圆点
        var w = DOT + (BAR - DOT) * on;
        var inset = (BAR - w) / 2;
        var d = dots[k];
        d.style.transform = 'translate3d(' + (left - inset) + 'px,0,0)';
        d.style.clipPath = d.style.webkitClipPath = 'inset(0 ' + inset + 'px round 3px)';
        if (d.firstElementChild) d.firstElementChild.style.opacity = on;
        left += w + DOT_GAP;
      }
    }
    // 吸附动画（CSS 过渡）期间每帧读卡片当前位置，让指示点和卡片走同一条曲线；结束时落到目标位置
    function followFrame() {
      follow = 0;
      if (performance.now() >= followUntil) { paintDots(-x / step()); return; }
      paintDots(-(track.classList.contains('is-snapping') ? readTranslateX(track) : x) / step());
      follow = requestAnimationFrame(followFrame);
    }
    function followSnap() {
      followUntil = performance.now() + (parseFloat(getComputedStyle(track).transitionDuration) || 0) * 1000 + 34;
      if (!follow) follow = requestAnimationFrame(followFrame);
    }

    function setX(v, snap) {
      track.classList.toggle('is-snapping', !!snap);
      track.style.transform = 'translate3d(' + v + 'px,0,0)';
      x = v;
      if (stretch) { if (snap) followSnap(); else paintDots(-v / step()); }
    }
    function goTo(i) {
      if (!items.length) return;
      index = Math.max(0, Math.min(maxIndex(), i));
      setX(-index * step(), true);
      if (dotsBox && !stretch) {
        Array.prototype.forEach.call(dotsBox.children, function (d, k) { d.classList.toggle('is-on', k === index); });
      }
      if (self.onChange) self.onChange(index);
    }
    if (stretch) paintDots(0);
    self.goTo = goTo;
    self.index = function () { return index; };

    // 自动轮播：页面可见、没有按住时，每隔几秒切到下一张；手指按住就暂停
    function visible() { var pg = root.closest('.page'); return !pg || (pg.classList.contains('is-visible') && !document.hidden); }
    function schedule() {
      if (!autoplay || reduceMQ.matches) return;
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (!down && visible()) goTo(index >= maxIndex() ? 0 : index + 1);
        schedule();
      }, autoplay);
    }
    schedule();

    root.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down = true; decided = false; horizontal = false; pid = e.pointerId;
      clearTimeout(timer);
      startX = lastX = e.clientX; startY = e.clientY; lastT = performance.now(); vx = 0;
      base = readTranslateX(track);   // 动画中途按住：从当前位置接着拖
      setX(base, false);
    });

    root.addEventListener('pointermove', function (e) {
      if (!down || e.pointerId !== pid) return;
      var dx = (e.clientX - startX) / scale;
      var dy = (e.clientY - startY) / scale;
      if (!decided) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        decided = true;
        horizontal = Math.abs(dx) > Math.abs(dy);
        if (!horizontal) { down = false; goTo(index); schedule(); return; }
        try { root.setPointerCapture(pid); } catch (err) { /* 忽略 */ }
        root.classList.add('is-dragging');
      }
      var now = performance.now();
      vx = ((e.clientX - lastX) / scale) / Math.max(1, now - lastT);
      lastX = e.clientX; lastT = now;
      var nx = base + dx;
      var min = -maxIndex() * step();
      if (nx > 0) nx = nx * 0.35;                 // 拉到头时有阻尼
      if (nx < min) nx = min + (nx - min) * 0.35;
      setX(nx, false);
    });

    function end() {
      if (!down) return;
      down = false;
      root.classList.remove('is-dragging');
      schedule();
      if (!decided) { goTo(index); return; }
      if (!horizontal) return;
      suppressNextClick();
      var target = Math.round(-x / step());
      if (vx < -0.35) target = Math.max(target, index + 1);
      else if (vx > 0.35) target = Math.min(target, index - 1);
      goTo(target);
    }
    root.addEventListener('pointerup', end);
    root.addEventListener('pointercancel', end);
    window.addEventListener('resize', function () { goTo(index); });
    root._carousel = self;
  }
  NN.Carousel = Carousel;
  Array.prototype.forEach.call(document.querySelectorAll('[data-carousel]'), function (el) { new Carousel(el); });

  /* ---------- 10. 鼠标拖动横向滚动（运动类型、日期条等） ---------- */
  function dragScroll(el) {
    var down = false, moved = false, sx = 0, sl = 0;
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; sx = e.clientX; sl = el.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = (e.clientX - sx) / scale;
      if (Math.abs(dx) > 4) moved = true;
      el.scrollLeft = sl - dx;
    });
    window.addEventListener('pointerup', function () {
      if (down && moved) suppressNextClick();
      down = false;
    });
  }
  NN.dragScroll = dragScroll;
  Array.prototype.forEach.call(document.querySelectorAll('[data-dragscroll]'), dragScroll);

  /* ---------- 10b. 电脑上：鼠标按住上下拖动整页滚动，松手带惯性（手机上仍用手指原生滚动） ---------- */
  function dragScrollY(el) {
    var down = false, decided = false, vertical = false;
    var sx = 0, sy = 0, st = 0, lastY = 0, lastT = 0, v = 0, raf = 0;
    function stopInertia() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    function inertia() {
      if (reduceMQ.matches || Math.abs(v) < 0.05) return;
      var prev = performance.now();
      function step(now) {
        var dt = Math.min(32, now - prev); prev = now;
        var before = el.scrollTop;
        el.scrollTop = before - v * dt;
        v *= Math.pow(0.95, dt / 16);
        if (Math.abs(v) < 0.02 || el.scrollTop === before) { raf = 0; return; }
        raf = requestAnimationFrame(step);
      }
      raf = requestAnimationFrame(step);
    }
    el.addEventListener('pointerdown', function (e) {
      stopInertia();
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (e.target.closest('.wheel, .bars, input, textarea, select')) return;
      down = true; decided = false; vertical = false;
      sx = e.clientX; sy = lastY = e.clientY; st = el.scrollTop; lastT = performance.now(); v = 0;
    });
    el.addEventListener('wheel', stopInertia, { passive: true });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = (e.clientX - sx) / scale, dy = (e.clientY - sy) / scale;
      if (!decided) {
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
        decided = true;
        vertical = Math.abs(dy) >= Math.abs(dx);   // 横着拖交给轮播 / 横向滑动条
        if (!vertical) { down = false; return; }
        el.classList.add('is-dragging-y');
      }
      var now = performance.now();
      var iv = ((e.clientY - lastY) / scale) / Math.max(1, now - lastT);
      v = v * 0.2 + iv * 0.8;
      lastY = e.clientY; lastT = now;
      el.scrollTop = st - dy;
    });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false;
      if (!decided || !vertical) return;
      el.classList.remove('is-dragging-y');
      suppressNextClick();                         // 拖完不误触按钮
      if (performance.now() - lastT > 80) v = 0;   // 停住再松手就不滑
      inertia();
    });
  }
  NN.dragScrollY = dragScrollY;
  Array.prototype.forEach.call(document.querySelectorAll('.scroll'), dragScrollY);

  /* ---------- 11. 页签下划线：和底部导航同一组弹簧（滑动 + 跑快时拉长 + 到站轻轻回弹） ---------- */
  var LINE_STRETCH_K = 0.0006, LINE_STRETCH_MAX = 0.5;   // 越快越长，最多长到 1.5 倍
  function springFrames(x0, v0, x1) {
    var c = 2 * SPRING_ZETA * Math.sqrt(SPRING_K);
    var x = x0, v = v0, dt = 1 / 240, frames = [];
    for (var i = 0; i <= 240 * 1.2; i++) {
      if (i % 4 === 0) {
        frames.push({ x: x, v: v });
        if (Math.abs(x - x1) < 0.25 && Math.abs(v) < 8) break;
      }
      var a = -SPRING_K * (x - x1) - c * v;
      v += a * dt; x += v * dt;
    }
    frames.push({ x: x1, v: 0 });
    return frames;
  }
  NN.springFrames = springFrames;   // 订场页「时长」选中块也用这组弹簧
  /* o.k / o.max：越快拉得越长；o.squash：拉长时顺带变扁的比例；o.bounds()：中心点不出界的范围（撞到两头改成轻轻压扁） */
  function lineMover(line, o) {
    o = o || {};
    var K = o.k || LINE_STRETCH_K, MAX = o.max || LINE_STRETCH_MAX, SQ = o.squash || 0;
    var st = { cx: null, w: 0, anim: null, frames: null, lo: -Infinity, hi: Infinity };
    line.style.transformOrigin = '50% 50%';
    function pose(cx, w, wEnd, v) {
      var sx = 1 + Math.min(MAX, Math.abs(v) * K), sy = 1 - (sx - 1) * SQ;
      if (cx < st.lo || cx > st.hi) {                       // 同底部导航：到头不出界，轻轻压扁
        var over = cx < st.lo ? st.lo - cx : cx - st.hi;
        cx = cx < st.lo ? st.lo : st.hi;
        sx = Math.max(0.9, 1 - over / 60); sy = 1 + over / 120;
      }
      return { transform: 'translate3d(' + (cx - wEnd / 2).toFixed(2) + 'px,0,0) scale(' + (w / wEnd * sx).toFixed(4) + ',' + sy.toFixed(4) + ')' };
    }
    function now() {
      if (st.anim && st.frames && st.anim.playState === 'running') {
        var f = st.frames[Math.min(st.frames.length - 1, Math.round((st.anim.currentTime || 0) / 1000 * 60))];
        return { cx: f.x, w: f.w, v: f.v };
      }
      return { cx: st.cx, w: st.w, v: 0 };
    }
    return function moveTo(cx, w, animate) {
      if (st.cx !== null && Math.abs(st.cx - cx) < 0.5 && Math.abs(st.w - w) < 0.5) return; // 位置没变：不打断正在跑的动画
      var from = now();
      if (st.anim) { st.anim.onfinish = null; st.anim.cancel(); st.anim = null; }
      st.cx = cx; st.w = w;
      if (o.bounds) { var b = o.bounds(); st.lo = b[0]; st.hi = b[1]; }
      line.style.width = w + 'px';
      line.style.transform = pose(cx, w, w, 0).transform;
      if (!animate || from.cx === null || typeof line.animate !== 'function' || html.classList.contains('no-anim')) return;
      if (reduceMQ.matches) {                       // 减少动态效果：不滑动，在新位置淡入
        st.frames = null;
        st.anim = line.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR_TAB, easing: EASE_OUT });
        return;
      }
      var dist = cx - from.cx;
      if (Math.abs(dist) < 0.5) return;
      var frames = springFrames(from.cx, from.v, cx);
      frames.forEach(function (f) { var p = (f.x - from.cx) / dist; f.w = Math.max(1, from.w + (w - from.w) * p); });
      st.frames = frames;
      st.anim = line.animate(frames.map(function (f) { return pose(f.x, f.w, w, f.v); }),
        { duration: (frames.length - 1) * 1000 / 60, easing: 'linear' });
      st.anim.onfinish = function () { st.anim = null; };
    };
  }
  NN.lineMover = lineMover;   // 牛牛「活动」日期条的绿色选中块也用它

  /* root：页签容器；o.on：选中项选择器；o.line：已有的下划线元素（不传就新建）；
     o.w / o.cx / o.top：下划线宽度、中心点、顶部位置；o.auto：页签被点后自动跟过去 */
  NN.tabLine = function (root, o) {
    var line = o.line;
    if (!line) {
      line = document.createElement('i');
      line.className = 'nn-tab-line ' + (o.cls || '');
      line.setAttribute('aria-hidden', 'true');
      if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
      root.appendChild(line);
    }
    var moveTo = lineMover(line), lastUser = 0;
    function relLeft(el) {
      var x = 0;
      while (el && el !== root) { x += el.offsetLeft; el = el.offsetParent; }
      return x;
    }
    function update(animate) {
      if (!root.contains(line)) root.appendChild(line);   // 页签被重新渲染时，把下划线放回去
      var it = root.querySelector(o.on);
      if (!it || !it.offsetWidth) { line.style.visibility = 'hidden'; return; }
      line.style.visibility = '';
      var w = typeof o.w === 'function' ? o.w(it) : (o.w || it.offsetWidth);
      var cx = o.cx ? o.cx(it) : relLeft(it) + it.offsetWidth / 2;
      if (o.top) line.style.top = o.top(it) + 'px';
      if (animate === undefined) animate = performance.now() - lastUser < 600; // 只有用户刚点过才滑
      moveTo(cx, w, animate);
    }
    if (o.auto) {
      // 挂在 window 的捕获阶段：页面里有些点击会在更外层被拦下（stopPropagation），这里最先收到
      var mark = function (e) { if (e.target && e.target.nodeType === 1 && root.contains(e.target)) lastUser = performance.now(); };
      window.addEventListener('click', mark, true);
      window.addEventListener('keydown', mark, true);
      new MutationObserver(function () { update(); })
        .observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-selected'] });
    }
    if (window.ResizeObserver) new ResizeObserver(function () { update(false); }).observe(root);
    update(false);
    return { update: update, line: line };
  };

  /* 俱乐部页的胶囊切换（活动 / 赛事 / 成员 / 审核）：绿色块和底部导航一样弹簧滑过去。
     这些切换栏每点一次整页重画，所以滑块按「页面 + 切换栏」记住上次位置，重画后从那里接着滑。 */
  var segState = {}, segClickAt = 0;
  window.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('.cl-seg')) segClickAt = performance.now();
  }, true);
  NN.segPills = function (container) {
    if (!container || !container.querySelectorAll) return;
    Array.prototype.forEach.call(container.querySelectorAll('.cl-seg'), function (seg) {
      var first = seg.querySelector('button[data-cl]');
      if (!first) return;
      var pg = seg.closest('.page');
      var key = (pg ? pg.id : '') + ':' + first.getAttribute('data-cl');
      var s = segState[key];
      if (!s) {
        var pill = document.createElement('i');
        pill.className = 'cl-seg-pill';
        pill.setAttribute('aria-hidden', 'true');
        s = segState[key] = { pill: pill, seg: null };
        s.move = lineMover(pill, {
          k: 0.00013, max: 0.28, squash: 0.35,
          bounds: function () {
            var bs = s.seg.querySelectorAll('button');
            if (!bs.length) return [-Infinity, Infinity];
            var a = bs[0], z = bs[bs.length - 1];
            return [a.offsetLeft + a.offsetWidth / 2, z.offsetLeft + z.offsetWidth / 2];
          }
        });
      }
      s.seg = seg;
      seg.classList.add('has-pill');
      seg.insertBefore(s.pill, seg.firstChild);   // 放在最底层，文字在上面
      function place(animate) {
        if (s.seg !== seg) return;
        var on = seg.querySelector('button.is-on');
        if (!on || !on.offsetWidth) { s.pill.style.visibility = 'hidden'; return; }
        s.pill.style.visibility = '';
        s.move(on.offsetLeft + on.offsetWidth / 2, on.offsetWidth, animate);
      }
      place(performance.now() - segClickAt < 600);   // 只有刚点过切换栏才滑，进页面时直接到位
      if (s.ro) s.ro.disconnect();                  // 旧的切换栏已经被换掉，不再盯着它
      if (window.ResizeObserver) (s.ro = new ResizeObserver(function () { place(false); })).observe(seg);
    });
  };

  /* 页内 Tab（订场、消息、搜索、赛事等）：下划线弹簧滑到选中项 */
  NN.initTabs = function (root, onChange) {
    var ind = root.querySelector('.tabs-ind');
    var btns = root.querySelectorAll('[data-tab-key]');
    var tl = ind && NN.tabLine(root, {
      line: ind, on: '[data-tab-key].is-on',
      w: parseFloat(ind.getAttribute('data-w') || '28'),
      cx: function (btn) { return btn.offsetLeft + btn.offsetWidth / 2; }
    });
    function select(btn, silent) {
      Array.prototype.forEach.call(btns, function (b) { b.classList.toggle('is-on', b === btn); });
      if (tl) tl.update(!silent);
      if (!silent && onChange) onChange(btn.getAttribute('data-tab-key'), btn);
    }
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () { if (!b.classList.contains('is-on')) select(b); });
    });
    var on = root.querySelector('[data-tab-key].is-on') || btns[0];
    if (on) select(on, true);
    return { select: function (key) { var b = root.querySelector('[data-tab-key="' + key + '"]'); if (b) select(b, true); } };
  };

  /* 其他左右切换的页签：牛牛（发现 / 活动 / 俱乐部）、会员中心、我的钱包、我的卡券、个人主页、地图筛选 */
  (function () {
    function $q(s) { return document.querySelector(s); }
    var g;
    if ((g = $q('#niuTabs'))) NN.tabLine(g, {
      auto: true, on: '[aria-selected="true"]', w: 24, cls: 'is-niu',
      cx: function (t) { var b = t.querySelector('.bar'); return t.offsetLeft + b.offsetLeft + b.offsetWidth / 2; },
      top: function (t) { return t.offsetTop + t.offsetHeight - 6; }
    });
    if ((g = $q('#page-vip .vip-tabs'))) NN.tabLine(g, { auto: true, line: $q('#vipTabLine'), on: '.is-on', w: 28 });
    if ((g = $q('#page-mywallet .my-wallet-tabs'))) NN.tabLine(g, {
      auto: true, on: '.is-on', w: function (t) { return t.offsetWidth - 12; },
      top: function (t) { return t.offsetTop + t.offsetHeight - 3; }
    });
    if ((g = $q('#page-mycards .my-card-tabs'))) NN.tabLine(g, {
      auto: true, on: '.is-on', top: function (t) { return t.offsetTop + t.offsetHeight - 8; }
    });
    if ((g = $q('#page-noteprofile .nt-profile-tabs'))) NN.tabLine(g, {
      auto: true, on: '[aria-selected="true"]', w: 28,
      top: function (t) { return t.offsetTop + t.offsetHeight - (t.closest('.is-searching') ? 6 : 8); }
    });
    if ((g = $q('#mpFilterTabs'))) NN.tabLine(g, {
      auto: true, on: '.is-on', w: 14, cls: 'is-thin', top: function (t) { return t.offsetTop + 45.13; }
    });
  })();

  /* ---------- 12. 收藏星标：点一下变实心，带一下弹跳 ---------- */
  NN.pop = function (el) {
    if (!el || reduceMQ.matches || typeof el.animate !== 'function') return;
    el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(1)' }],
      { duration: 320, easing: EASE_OUT });
  };

  /* ---------- 12b. 关注按钮：品牌色 + 关注 / 取消关注的过渡（所有页面共用一套） ----------
     - 未关注：品牌绿底、深色字、前面一个「+」；已关注：浅灰底、灰字、前面一个「✓」
     - 按下：按钮缩到 0.94（CSS），松手按底部导航同一组弹簧弹回，带一点回弹
     - 关注：「+」转 90° 淡出、「✓」一笔画出来；绿色往中间收拢淡出，露出浅灰底；文字旧字往上、新字从下弹上来
     - 取消关注：反过来，「✓」退回「+」，绿色从中间铺开；文字往下换
     - 宽度变了（如「回关」→「互相关注」）：宽度跟着同一组弹簧变过去
     - 连点：每次都从当前画面接着动，不跳不叠字；减弱动态效果：不缩放、不移动，只淡入淡出
     按钮文字由各页面照常设置（「＋关注」「已关注」「回关」「互相关注」…），这里统一拆成图标 + 文字：
     文字是「已关注」「互相关注」就算已关注，其他算未关注。
     用法：NN.followFx(按钮, function () { 改状态、改文字 }, 现在是否已关注) */
  var FF_ON = { '已关注': 1, '互相关注': 1 };
  var FF_ICON = '<i class="ff-ic" aria-hidden="true"><svg class="p" viewBox="0 0 10 10"><path d="M5 1.2v7.6M1.2 5h7.6"/></svg>' +
    '<svg class="k" viewBox="0 0 10 10"><path pathLength="1" d="M1.6 5.3 4 7.6l4.4-5"/></svg></i>';
  function ffText(b) { var l = b.querySelector('.ff-lab'); return (l ? l.textContent : b.textContent).replace(/^[＋+]\s*/, '').trim(); }
  function ffDecorate(b, text) {
    text = text == null ? ffText(b) : text;
    b.innerHTML = FF_ICON + '<span class="ff-lab"></span>';
    b.lastChild.textContent = text;
    b.setAttribute('data-ff', FF_ON[text] ? 'on' : 'off');
  }
  function ffScan() {
    Array.prototype.forEach.call(app.querySelectorAll('.ff-btn'), function (b) {
      var lab = b.querySelector(':scope > .ff-lab'), ic = b.querySelector(':scope > .ff-ic');
      if (lab && ic && b.childNodes.length <= 3) {          // 已经拆好：只核对状态
        var on = FF_ON[lab.textContent] ? 'on' : 'off';
        if (b.getAttribute('data-ff') !== on && !b.querySelector('.ff-ghost')) b.setAttribute('data-ff', on);
        return;
      }
      ffDecorate(b);
    });
  }
  ffScan();
  if (window.MutationObserver) new MutationObserver(ffScan).observe(app, { childList: true, subtree: true, characterData: true });

  function springAnim(el, prop, from, to, fmt, v0) {   // 复用 springFrames（按百分之一放大，让收尾阈值同样适用）；v0：起始速度（每秒百分之几）
    var frames = springFrames(from * 100, v0 || 0, to * 100);
    return el.animate(frames.map(function (f) { var k = {}; k[prop] = fmt(f.x / 100); return k; }),
      { duration: (frames.length - 1) * 1000 / 60, easing: 'linear' });
  }
  NN.followFx = function (b, apply, on) {
    if (!b) { apply(); return; }
    var st = b._ff || (b._ff = { anims: [] });
    var lab = b.querySelector('.ff-lab'), canAnim = typeof b.animate === 'function' && !html.classList.contains('no-anim');
    // 1. 记下此刻画面上的样子（可能正在上一次动画中途）
    var w0 = parseFloat(getComputedStyle(b).width) || b.offsetWidth;
    var s0 = parseFloat(getComputedStyle(b).scale);
    if (!(s0 > 0)) s0 = 1;
    var oldText = ffText(b), labCs = lab ? getComputedStyle(lab) : null;
    var ghostFrom = labCs ? { transform: labCs.transform === 'none' ? 'translateY(0px)' : labCs.transform, opacity: labCs.opacity } : { transform: 'translateY(0px)', opacity: '1' };
    st.anims.forEach(function (a) { a.cancel(); });
    st.anims = [];
    // 2. 改状态，再拆成图标 + 文字（同一个按钮元素，底色、图标靠 CSS 过渡）
    apply();
    var newText = ffText(b);
    ffDecorate(b, newText);
    if (!canAnim || newText === oldText) return;
    lab = b.querySelector('.ff-lab');
    var ghost = document.createElement('span');
    ghost.className = 'ff-ghost'; ghost.setAttribute('aria-hidden', 'true'); ghost.textContent = oldText;
    ghost.style.left = lab.offsetLeft + 'px'; ghost.style.top = lab.offsetTop + 'px';
    b.appendChild(ghost);
    var D = 8 * (on ? 1 : -1);   // 关注：往上换；取消：往下换
    function track(a) { st.anims.push(a); return a; }
    function dropGhost() { if (ghost.parentNode) ghost.remove(); }
    if (reduceMQ.matches) {
      track(ghost.animate([{ opacity: ghostFrom.opacity }, { opacity: 0 }], { duration: DUR_TAB, easing: EASE_OUT, fill: 'forwards' })).onfinish = dropGhost;
      track(lab.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR_TAB, easing: EASE_OUT }));
      return;
    }
    track(ghost.animate([ghostFrom, { transform: 'translateY(' + (-D) + 'px)', opacity: 0 }],
      { duration: 160, easing: EASE_OUT, fill: 'forwards' })).onfinish = dropGhost;
    var frames = springFrames(D * 100, 0, 0), n = frames.length - 1;
    track(lab.animate(frames.map(function (f, i) {
      return { transform: 'translateY(' + (f.x / 100).toFixed(2) + 'px)', opacity: Math.min(1, i / (n * 0.4)).toFixed(3) };
    }), { duration: n * 1000 / 60, easing: 'linear' }));
    // 整个按钮：从当前缩放弹回 1；关注时带一点冲劲弹过头再回来（更活泼），回弹途中再按下交还给 CSS 的按下缩放
    var sa = track(springAnim(b, 'scale', s0, 1, function (v) { return v.toFixed(4); }, on ? 300 : 0));   // 关注：弹到约 1.03 再回到 1
    if (!st.down) { st.down = true; b.addEventListener('pointerdown', function () { if (st.scale) st.scale.cancel(); }); }
    st.scale = sa;
    var w1 = parseFloat(getComputedStyle(b).width) || b.offsetWidth;
    if (Math.abs(w1 - w0) > 0.5) track(springAnim(b, 'width', w0, w1, function (v) { return v.toFixed(2) + 'px'; }));
  };

  app.addEventListener('click', function (e) {
    var f = e.target.closest('[data-fav]');
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    var on = !f.classList.contains('is-on');
    f.classList.toggle('is-on', on);
    f.setAttribute('aria-pressed', on ? 'true' : 'false');
    NN.pop(f.querySelector('.fav-icon') || f);
    toast(on ? '已收藏' : '已取消收藏');
  }, true);

  /* ---------- 13. 启动 ---------- */
  NN.start = function () {
    var first = nameFromHash();
    stack = [first];
    transition(null, first, 'tab', false);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { html.classList.remove('no-anim'); });
    });
  };
})();
