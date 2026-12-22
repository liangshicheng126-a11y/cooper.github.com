/* =========================================================
   首页顶部海报：弯曲流动带
   - 一条横贯屏幕的海报带，匀速从右往左流动，首尾相接；中间平整，左右两边朝人弯过来，像一条弧形丝带
   - 海报保持原来的 284×144：屏幕中间一段完全不变形，只在靠近左右边缘时弯起来
   - 手指按住就停，松开继续；可以左右拖，松手后带一点惯性再回到匀速；上下滑动页面不受影响
   - 弯曲由显卡在一张画布上逐像素算出来（WebGL），边缘圆滑、没有接缝；浏览器不支持 WebGL 时改用普通画布一列一列地画，样子一样
   - 每帧不触发重新排版
   坐标都是 375 宽的设计稿单位（整页另外按屏幕宽度缩放）
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 可以调的数值 ---------- */
  var SECONDS_PER_POSTER = 7;   // 几秒推进一张：越大越慢
  var CARD_W = 284;             // 海报宽、高、圆角：和原来的轮播一样，不改（同 style.css 里 .banner）
  var CARD_H = 144;
  var RADIUS = 16;
  var GAP = 12;                 // 海报间距
  var FLAT = 0.67;              // 屏幕中间这一段完全不变形（0 是正中，1 是屏幕边缘）：居中的海报和标题保持横平竖直
  var BEND = 0.11;              // 屏幕边缘处高出多少：过了 FLAT 才平滑地弯起来，到边缘时高 11%
  var FADE_FROM = -1.6;         // 海报中心越过这里开始整张变淡
  var FADE_TO = -1.78;          // 到这里完全看不见（此时整张刚好滑出左边）
  var RELEASE_TAU = 0.4;        // 松手后，从手速回到匀速用的时间（秒）
  var FLING_MAX = 1400;         // 惯性最快多少（每秒走的距离）
  var HOLD_MS = 350;            // 按住超过这么久算「按住暂停」，松开时不当成点击

  var root = document.getElementById('posterRibbon');
  if (!root) return;
  var NN = window.NN;
  var items = Array.prototype.slice.call(root.querySelectorAll('.ribbon-item'));
  var page = root.closest('.page');
  var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  var N = items.length, PITCH = CARD_W + GAP, LOOP = N * PITCH;
  var BOX_W = 375, BOX_H = 180, TOP = 18;                   // 海报区的宽、高，海报离它上边多远（同 style.css 里 .poster-ribbon / .ribbon-item）
  var MID = BOX_W / 2, HALF = CARD_W / 2;
  var AUTO = PITCH / SECONDS_PER_POSTER;                    // 匀速：每秒走的距离
  function scale() { return NN && NN.scale ? NN.scale() : 1; }   // 整页按屏幕宽度放大了多少

  var pos = 0;                  // 已经流过的距离，对一整圈取余
  var vel = 0;                  // 当前速度
  var raf = 0, last = 0;
  var onScreen = true;

  /* ---------- 弯曲的画布 ----------
     先把每张海报（图片 + 文字，样式都从页面上读）按屏幕精度画成一张图，再交给显卡：
     屏幕上每个点按自己的横坐标算出「这里该放大多少」，去图上取对应的颜色。中间一段放大倍数是 1，和原来的海报一模一样 */
  var PAD = 2;                                              // 图四周留 2 个像素的透明边，让弯起来的边缘平滑
  var canvas = document.createElement('canvas');
  canvas.className = 'ribbon-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  root.insertBefore(canvas, root.querySelector('.ribbon-fade'));
  var gl = null, flat2d = null, loc = null, tex = [], K = 0, topPx = 0, ready = false;

  var VERT = 'attribute vec2 p;uniform vec2 span;uniform vec2 box;varying vec2 at;' +
    'void main(){at=vec2(mix(span.x,span.y,p.x),p.y*box.y);gl_Position=vec4(at.x/box.x*2.-1.,1.-p.y*2.,0.,1.);}';
  var FRAG = 'precision highp float;varying vec2 at;uniform sampler2D img;uniform vec2 box;uniform vec4 card;uniform vec2 bend;uniform float alpha;' +
    'void main(){float e=min(1.3,(abs(at.x/box.x*2.-1.)-bend.x)/(1.-bend.x));float f=e>0.?1.+bend.y*e*e:1.;' +
    'float mid=card.y+card.w*.5;vec2 q=vec2(at.x-card.x,(at.y-mid)/f+card.w*.5);' +
    'vec2 pad=vec2(' + PAD + '.);vec2 uv=(q+pad)/(ceil(card.zw)+2.*pad);' +
    'gl_FragColor=(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)?vec4(0.):texture2D(img,uv)*alpha;}';

  function startGL() {
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) { flat2d = canvas.getContext('2d'); K = 0; return !!flat2d; }
    var prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (d) {
      var sh = gl.createShader(d[0]); gl.shaderSource(sh, d[1]); gl.compileShader(sh); gl.attachShader(prog, sh);
    });
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    loc = {};
    ['span', 'box', 'card', 'bend', 'alpha'].forEach(function (n) { loc[n] = gl.getUniformLocation(prog, n); });
    tex = items.map(function () { return gl.createTexture(); });
    K = 0;
    return true;
  }

  // 把一张海报画成图：底色、图片、文字的位置和字体都从页面上那张海报读，改文案或换图不用改这里
  function paintCard(card) {
    var c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.ceil(CARD_W * K) + PAD * 2; c.height = Math.ceil(CARD_H * K) + PAD * 2;
    g.translate(PAD, PAD); g.scale(K, K);
    g.beginPath();
    g.moveTo(RADIUS, 0);
    g.arcTo(CARD_W, 0, CARD_W, CARD_H, RADIUS); g.arcTo(CARD_W, CARD_H, 0, CARD_H, RADIUS);
    g.arcTo(0, CARD_H, 0, 0, RADIUS); g.arcTo(0, 0, CARD_W, 0, RADIUS);
    g.closePath();
    g.fillStyle = getComputedStyle(card).backgroundColor;
    g.fill();
    g.clip();
    var im = card.querySelector('img');
    if (im && im.naturalWidth) {                            // 和 object-fit: cover 一样铺满
      var r = Math.max(CARD_W / im.naturalWidth, CARD_H / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r;
      g.imageSmoothingQuality = 'high';
      g.drawImage(im, (CARD_W - w) / 2, (CARD_H - h) / 2, w, h);
    }
    Array.prototype.forEach.call(card.querySelectorAll('p'), function (p) {
      var st = getComputedStyle(p), lh = parseFloat(st.lineHeight);
      g.font = st.fontWeight + ' ' + st.fontSize + ' ' + st.fontFamily;
      g.fillStyle = st.color;
      g.textBaseline = 'alphabetic';
      var m = g.measureText('字'), up = m.fontBoundingBoxAscent, dn = m.fontBoundingBoxDescent;
      if (!(up > 0)) { up = parseFloat(st.fontSize) * 0.88; dn = parseFloat(st.fontSize) * 0.12; }
      p.textContent.split('\n').forEach(function (line, i) {
        g.fillText(line, parseFloat(st.left), parseFloat(st.top) + i * lh + (lh - Math.round(up) - Math.round(dn)) / 2 + Math.round(up));
      });
    });
    return c;
  }

  // 画布和屏幕像素一一对应；屏幕宽度变了（旋转、换窗口大小）就重画
  function fit() {
    if (!flat2d && (!gl || gl.isContextLost())) return;
    var dpr = Math.min(3, window.devicePixelRatio || 1), k = scale() * dpr;
    if (Math.abs(k - K) < 0.0001) return;
    K = k;
    var y = root.getBoundingClientRect().top * dpr, off = Math.ceil(y) - y;   // 让画布的第一行落在整数像素上，文字才不发虚
    canvas.width = Math.round(BOX_W * K); canvas.height = Math.round(BOX_H * K);
    canvas.style.top = off / K + 'px';
    canvas.style.width = canvas.width / K + 'px'; canvas.style.height = canvas.height / K + 'px';
    topPx = Math.round(TOP * K - off);
    if (flat2d) { tex = items.map(function (item) { return paintCard(item.querySelector('.banner')); }); return; }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(loc.box, canvas.width, canvas.height);
    gl.uniform2f(loc.bend, FLAT, BEND);
    items.forEach(function (item, i) {
      gl.bindTexture(gl.TEXTURE_2D, tex[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paintCard(item.querySelector('.banner')));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    });
  }

  // 图片和字体都到齐了才换成画布；在那之前显示的是页面上的普通海报，位置一样，看不出切换
  function prepare() {
    if (!startGL()) return;
    var waits = items.map(function (item) {
      var im = item.querySelector('img');
      return !im || im.complete ? null : new Promise(function (ok) { im.addEventListener('load', ok); im.addEventListener('error', ok); });
    });
    if (document.fonts && document.fonts.load) items.forEach(function (item) {
      Array.prototype.forEach.call(item.querySelectorAll('p'), function (p) {
        var st = getComputedStyle(p);
        waits.push(document.fonts.load(st.fontWeight + ' ' + st.fontSize + ' ' + st.fontFamily, p.textContent).catch(function () {}));
      });
    });
    Promise.all(waits).then(function () {
      if (!flat2d && (!gl || gl.isContextLost())) return;
      ready = true;
      fit(); render();
      root.classList.add('is-gl');
    });
  }
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; root.classList.remove('is-gl'); });
  canvas.addEventListener('webglcontextrestored', prepare);

  /* ---------- 画一帧 ---------- */
  function clear() {
    if (flat2d) flat2d.clearRect(0, 0, canvas.width, canvas.height);
    else { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  }
  function drawGL(i, x, o) {
    gl.bindTexture(gl.TEXTURE_2D, tex[i]);
    gl.uniform2f(loc.span, x * K - PAD, (x + CARD_W) * K + PAD);
    gl.uniform4f(loc.card, x * K, topPx, CARD_W * K, CARD_H * K);
    gl.uniform1f(loc.alpha, o);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // 没有 WebGL 时：中间平整的一段整块画，两边弯的部分每 2 个像素一列，各自按那里的高度拉长
  function draw2D(i, x, o) {
    var W = canvas.width, H = canvas.height, m = W / 2, mid = topPx + CARD_H * K / 2;
    var f0 = Math.ceil(m * (1 - FLAT)), f1 = Math.floor(m * (1 + FLAT)), left = x * K - PAD, right = (x + CARD_W) * K + PAD;
    function strip(a, b, f) {
      if (b <= left || a >= right) return;
      flat2d.save();
      flat2d.beginPath(); flat2d.rect(a, 0, b - a, H); flat2d.clip();
      flat2d.setTransform(1, 0, 0, f, 0, mid * (1 - f));
      flat2d.drawImage(tex[i], left, topPx - PAD);
      flat2d.restore();
    }
    function tall(c) { var e = (Math.abs(c / m - 1) - FLAT) / (1 - FLAT); return e > 0 ? 1 + BEND * e * e : 1; }
    flat2d.globalAlpha = o;
    strip(f0, f1, 1);
    for (var a = f0; a > 0; a -= 2) strip(Math.max(0, a - 2), a, tall(a - 1));
    for (var b = f1; b < W; b += 2) strip(b, Math.min(W, b + 2), tall(b + 1));
  }

  function render() {
    if (ready) clear();
    for (var i = 0; i < N; i++) {
      var d = (i * PITCH - pos) % LOOP;                     // 离屏幕中心多远；绕圈，首尾无缝
      if (d < -LOOP / 2) d += LOOP; else if (d >= LOOP / 2) d -= LOOP;
      var item = items[i], show = Math.abs(d) < MID + HALF + 2;
      if (item._show !== show) { item._show = show; item.style.visibility = show ? 'visible' : 'hidden'; }
      if (!show) continue;
      var x = MID + d - HALF, t = d / MID;
      var o = t > FADE_FROM ? 1 : Math.max(0, (t - FADE_TO) / (FADE_FROM - FADE_TO));
      item.style.transform = 'translate3d(' + x.toFixed(3) + 'px,0,0)';   // 页面上的那张跟着走：负责点击和读屏，画布没准备好时直接显示它
      if (item._o !== o) { item._o = o; item.style.setProperty('--fade', o.toFixed(3)); }
      if (ready) (flat2d ? draw2D : drawGL)(i, x, o);
    }
  }

  /* ---------- 流动 ---------- */
  function canRun() { return onScreen && !document.hidden && (!page || page.classList.contains('is-visible')) && !reduceMQ.matches && !down; }
  function frame(now) {
    raf = 0;
    if (!canRun()) return;
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;   // 卡一下或刚切回来时不会突然跳一大截
    vel = AUTO + (vel - AUTO) * Math.exp(-dt / RELEASE_TAU);
    pos = (pos + vel * dt) % LOOP;
    render();
    raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (raf || !canRun()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function rest() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function sync() { if (canRun()) wake(); else rest(); if (!raf && onScreen && !document.hidden) render(); }

  /* ---------- 手指 ---------- */
  var down = false, decided = false, pid = null;
  var startX = 0, startY = 0, startPos = 0, downAt = 0, trail = [];

  root.addEventListener('pointerdown', function (e) {
    if (down || (e.pointerType === 'mouse' && e.button !== 0)) return;
    down = true; decided = false; pid = e.pointerId;
    startX = e.clientX; startY = e.clientY; startPos = pos; downAt = performance.now();
    trail = [{ x: e.clientX, t: downAt }];
    vel = 0;
    rest();
  });
  window.addEventListener('pointermove', function (e) {
    if (!down || e.pointerId !== pid) return;
    var dx = (e.clientX - startX) / scale(), dy = (e.clientY - startY) / scale();
    if (!decided) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) >= Math.abs(dx)) { release(); return; }        // 上下滑：交还给页面，海报继续流
      decided = true;
      startX = e.clientX; dx = 0;                                     // 从认定横拖的这一刻起跟手，不会先跳 6px
      try { root.setPointerCapture(pid); } catch (err) { /* 忽略 */ }
      root.classList.add('is-dragging');
    }
    var now = performance.now();
    trail.push({ x: e.clientX, t: now });
    while (trail.length > 2 && now - trail[0].t > 90) trail.shift();
    pos = (startPos - dx) % LOOP;
    render();
  });
  function release() {
    down = false; pid = null;
    root.classList.remove('is-dragging');
    if (reduceMQ.matches) settle();
    sync();
  }
  function end(e) {
    if (!down || e.pointerId !== pid) return;
    var now = performance.now();
    if (decided) {
      var a = trail[0], b = trail[trail.length - 1];
      if (now - b.t < 60 && b.t > a.t) vel = Math.max(-FLING_MAX, Math.min(FLING_MAX, -(b.x - a.x) / scale() / (b.t - a.t) * 1000));
      if (NN && NN.suppressNextClick) NN.suppressNextClick();         // 拖完不误触跳转
    } else if (e.type === 'pointerup' && now - downAt > HOLD_MS) {
      if (NN && NN.suppressNextClick) NN.suppressNextClick();         // 按住只是想停下来看，不算点击
    }
    release();
  }
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  /* 系统开了「减少动态效果」：不流动，停在一张居中的海报上；仍然可以自己拖，松手停到最近的一张 */
  function settle() { pos = Math.round(pos / PITCH) * PITCH % LOOP; render(); }

  /* ---------- 什么时候停下来省电：切到后台、换到别的页面、海报滚出屏幕 ---------- */
  document.addEventListener('visibilitychange', sync);
  if (page && window.MutationObserver) new MutationObserver(sync).observe(page, { attributes: true, attributeFilter: ['class'] });
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { onScreen = es[es.length - 1].isIntersecting; sync(); }).observe(root);
  function onReduce() { if (reduceMQ.matches) { rest(); vel = 0; settle(); } sync(); }
  if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', onReduce); else if (reduceMQ.addListener) reduceMQ.addListener(onReduce);
  window.addEventListener('resize', function () { fit(); render(); });

  render();
  prepare();
  sync();

  if (NN) NN.posterRibbon = {
    at: function (v) { if (v !== undefined) { pos = v; render(); } return pos; },
    running: function () { return !!raf; }
  };
})();
