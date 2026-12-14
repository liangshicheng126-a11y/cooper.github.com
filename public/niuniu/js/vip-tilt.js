/* =========================================================
   「我的」页 · VIP 会员卡 3D 倾斜（2026-12-14）
   - 整张外层卡 #vipCard（绿色区 + 白色订单条）一起倾斜，左右最大约 ±14°
   - 只跟随手机陀螺仪（2026-12-14 去掉了手指 / 鼠标跟随）
   - 跟随用 requestAnimationFrame + lerp；离开本页回到正面
   - 卡片上的点击、页面滚动都不受影响
   - iOS 陀螺仪授权：第一次点卡片上非按钮的地方时请求，不加可见按钮
   - 系统开启「减弱动态效果」时卡片静止
   ========================================================= */
(function () {
  'use strict';

  var card = document.getElementById('vipCard');
  if (!card) return;
  var wrap = card.parentNode;
  var page = document.getElementById('page-mine');
  var glare = card.querySelector('.vip-glare');
  var shadow = wrap.querySelector('.vip-shadow');
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 参数 ---------- */
  var MAX_Y = 14;          // 左右（rotateY）最大角度
  var MAX_X = 7;           // 上下（rotateX）最大角度
  var GYRO_GAIN = 1.2;     // 手机倾斜约 12° ≈ 卡片满角度 14°（幅度放大）
  var GYRO_SMOOTH = 0.15;  // 陀螺仪低通滤波系数（越小越稳）
  var RECENTER = 0.004;    // 零点缓慢跟随：换个姿势拿手机，几秒后自动回正
  var FOLLOW_MS = 90;      // lerp 跟随的时间常数

  /* ---------- 状态 ---------- */
  var rx = 0, ry = 0, vx = 0, vy = 0;      // 当前角度（deg）与速度（deg/s）
  var gX = 0, gY = 0, gyroLive = false;    // 陀螺仪目标（已滤波）
  var raf = 0, last = 0;

  function clamp(v, m) { return v < -m ? -m : v > m ? m : v; }
  function reduced() { return reduceMQ.matches; }
  function visible() { return !document.hidden && (!page || page.classList.contains('is-visible')); }
  function target() { return gyroLive ? [gX, gY] : [0, 0]; }

  /* ---------- 渲染：只改 transform / opacity ---------- */
  function render() {
    card.style.transform = (rx || ry) ? 'rotateX(' + rx.toFixed(3) + 'deg) rotateY(' + ry.toFixed(3) + 'deg)' : '';
    var mag = Math.min(1, Math.sqrt((ry / MAX_Y) * (ry / MAX_Y) + (rx / MAX_X) * (rx / MAX_X)));
    if (glare) {
      glare.style.opacity = mag.toFixed(3);
      glare.style.transform = 'translate3d(' + (-ry / MAX_Y * 28).toFixed(2) + '%,' + (rx / MAX_X * 12).toFixed(2) + '%,0)';
    }
    if (shadow) {
      shadow.style.opacity = (mag * 0.9).toFixed(3);
      shadow.style.transform = 'translate3d(' + (ry * 0.7).toFixed(2) + 'px,' + (-rx * 0.9).toFixed(2) + 'px,0)';
    }
  }

  function reset() {
    rx = ry = vx = vy = 0; last = 0;
    render();
    card.classList.remove('is-tilting');
  }

  function frame(now) {
    raf = 0;
    if (reduced() || !visible()) { reset(); return; }
    var dt = last ? Math.min(32, now - last) : 16; last = now;
    var s = dt / 1000, t = target();
    var a = 1 - Math.exp(-dt / FOLLOW_MS);
    var nx = rx + (t[0] - rx) * a, ny = ry + (t[1] - ry) * a;
    vx = (nx - rx) / s; vy = (ny - ry) / s; rx = nx; ry = ny;
    if (!gyroLive && Math.abs(rx) < 0.02 && Math.abs(ry) < 0.02) { reset(); return; }
    render();
    raf = requestAnimationFrame(frame);
  }

  function wake() {
    if (raf || reduced() || !visible()) return;
    card.classList.add('is-tilting');
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  /* ---------- 陀螺仪 ---------- */
  var gotData = false, base = null, fb = 0, fg = 0;
  function onOrient(e) {
    if (e.beta == null || e.gamma == null) return;
    gotData = true;
    if (reduced()) return;
    var ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    if (!visible() || Math.abs(ang) === 90) { base = null; gyroLive = false; return; }   // 离开本页或横屏：下次回来重新校准
    var b = e.beta, g = e.gamma;
    if (!base) { base = { b: b, g: g }; fb = 0; fg = 0; }   // 以打开页面时的姿态为零点
    var db = b - base.b, dg = g - base.g;
    if (dg > 90) dg -= 180; else if (dg < -90) dg += 180;    // gamma 在 ±90° 处会跳变
    fb += (db - fb) * GYRO_SMOOTH;
    fg += (dg - fg) * GYRO_SMOOTH;
    base.b += db * RECENTER; base.g += dg * RECENTER;
    gY = clamp(fg * GYRO_GAIN, MAX_Y);    // 手机右边往下，卡片右边往里
    gX = clamp(-fb * GYRO_GAIN, MAX_X);   // 手机上边往前，卡片上边往前
    gyroLive = true;
    wake();
  }

  var DO = window.DeviceOrientationEvent;
  if (DO) {
    window.addEventListener('deviceorientation', onOrient);   // 安卓等不需要授权，直接就有数据

    /* iOS 需要授权：第一次点卡片上非按钮的地方时请求（必须在点击里调用）。
       已经有数据、或本次已拒绝，就不再请求。 */
    if (typeof DO.requestPermission === 'function') {
      var asking = false, denied = false;
      card.addEventListener('click', function (e) {
        if (gotData || denied || asking || reduced()) return;
        if (e.target.closest('a, button, [role="button"], .tap')) return;   // 会员中心、订单等按钮照常跳转，不弹授权
        asking = true;
        DO.requestPermission().then(function (state) {
          asking = false;
          if (state !== 'granted') denied = true;
        }).catch(function () { asking = false; });
      });
    }
  }

  /* ---------- 减弱动态效果 ---------- */
  function onReduce() { if (reduced()) { if (raf) cancelAnimationFrame(raf); raf = 0; reset(); } }
  if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', onReduce);
  else if (reduceMQ.addListener) reduceMQ.addListener(onReduce);
})();
