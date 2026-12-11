/* =========================================================
   New友：球友资料、更多操作、举报、不再推荐、邀请一起运动、球友会话
   （人员数据和卡片操作在 newyou.js 里，通过 NN.ny 共用）
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, ny = NN.ny;
  var $ = function (id) { return document.getElementById(id); };
  var EASE_OUT = NN.EASE_OUT;

  // 勾号一笔画出来（成功页，页面滑入后再画）
  function drawCheck(pageId) {
    if (NN.reduced()) return;
    var path = document.querySelector('#' + pageId + ' .st-check path');
    if (path && path.animate) path.animate([{ strokeDashoffset: 37 }, { strokeDashoffset: 0 }], { duration: 380, delay: 220, easing: EASE_OUT, fill: 'backwards' });
  }

  /* ---------- 球友资料 ---------- */
  var npPh = $('npPh');
  // 「修改new友资料」右上角的预览：用自己的资料打开这一页，看看别人看到的样子
  var npPage = $('page-nyprofile');
  var npCommonLab = npPage.querySelector('.np-common .lab'), npIntroLab = npPage.querySelector('.np-intro .lab');
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function setSelfMode(on) {
    npPage.classList.toggle('is-self', on);
    [npPage.querySelector('.np-more'), $('npPass'), $('npLike')].forEach(function (el) { el.style.display = on ? 'none' : ''; });
    npPage.querySelector('.np-title').textContent = on ? '资料预览' : '球友资料';
    npCommonLab.textContent = on ? '个人标签' : '你们的共同点';
    npIntroLab.textContent = on ? '兴趣' : '自我介绍';
    npPage.querySelector('.np-common').style.display = '';
    npPage.querySelector('.np-intro').style.display = '';
  }
  function renderSelf(me) {
    $('npBg').src = me.photos[0];
    npPh.innerHTML = '<div class="ph">' + me.photos.map(function (src, k) {
      return '<img' + (k === 0 ? ' class="is-on"' : '') + ' src="' + esc(src) + '" alt="' + (k === 0 ? esc(me.name) : '') + '" draggable="false">';
    }).join('') + '</div><div class="pbar">' + me.photos.map(function (s, k) { return '<i' + (k === 0 ? ' class="is-on"' : '') + '></i>'; }).join('') + '</div>';
    ny.setPhoto(npPh, 0);
    $('npName').textContent = me.name + (me.age ? ' · ' + me.age : '');
    $('npActive').textContent = '今天活跃';
    $('npSum').textContent = me.sum;
    $('npCommon').innerHTML = me.tags.map(function (c) { return '<span class="np-chip"><img src="assets/icons/ny-spark.svg" alt="">' + esc(c) + '</span>'; }).join('');
    npPage.querySelector('.np-common').style.display = me.tags.length ? '' : 'none';
    $('npIntro').textContent = me.interests.join('、');
    npPage.querySelector('.np-intro').style.display = me.interests.length ? '' : 'none';
    $('npTime').innerHTML = me.time;
    $('npArea').innerHTML = me.area;
    var gone = $('npGone');
    gone.classList.remove('is-on');
    gone.setAttribute('aria-hidden', 'true');
    NN.setStatusBar('nyprofile', 'light');
    $('npScroll').scrollTop = 0;
  }
  NN.hooks.nyprofile = {
    enter: function () {
      setSelfMode(!!ny.self);
      if (ny.self) { renderSelf(ny.self); return; }
      var p = ny.cur;
      if (!p) return;
      $('npBg').src = 'assets/img/' + p.img + '-bg.jpg';
      npPh.innerHTML = ny.photosHTML(p);
      ny.setPhoto(npPh, ny.photo || 0);
      $('npName').textContent = p.name + ' · ' + p.age;
      $('npActive').textContent = p.active;
      $('npSum').textContent = p.sport + ' / ' + p.loc;
      $('npCommon').innerHTML = p.commons.map(function (c) { return '<span class="np-chip"><img src="assets/icons/ny-spark.svg" alt="">' + c + '</span>'; }).join('');
      $('npIntro').textContent = p.bio;
      $('npTime').innerHTML = p.time;
      $('npArea').innerHTML = p.area;
      // 资料失效：白底提示页，状态栏跟着变黑字
      var gone = $('npGone');
      gone.classList.toggle('is-on', !!p.gone);
      gone.setAttribute('aria-hidden', p.gone ? 'false' : 'true');
      NN.setStatusBar('nyprofile', p.gone ? 'dark' : 'light');
    }
  };
  npPh.addEventListener('click', function (e) {
    var r = npPh.getBoundingClientRect(), rel = (e.clientX - r.left) / r.width;
    if (rel < 0.3) ny.stepPhoto(npPh, -1);
    else if (rel > 0.7) ny.stepPhoto(npPh, 1);
    ny.photo = npPh._k || 0;
  });
  /* ---------- 球友资料 · 从推荐卡片浮起 ----------
     点开：卡片离开原位，往下沉一点并向后倾倒（上边远、下边近），后面的推荐页缩小变暗。
     往上滑：前 LIFT_T 的距离里卡片跟着手慢慢立正；之后就是普通滚动，看完整照片和资料。
     收起：点右上角 ✕、点卡片上方的暗处、在顶部往下拉，卡片回到推荐页原来的位置。 */
  var npScroll = $('npScroll'), npCard = npPage.querySelector('.np-card'), npIn = npPage.querySelector('.np-in');
  var npDim = $('npDim'), npHint = $('npHint'), npX = $('npX');
  var LIFT_T = 150, LIFT_A = 20, LIFT_S = 0.94;        // 下沉距离、倾倒角度、倾倒时的缩放
  var EASE_DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)';  // 像 iOS 抽屉的曲线
  var DECK_TOP = 108;                                  // 推荐卡片在页面里的上边位置（.ny-deck top）
  var liftT = 0, lifted = false;
  function tilt(p, y) {
    var k = 1 - p;
    return 'translate3d(0,' + (y || 0).toFixed(1) + 'px,0) perspective(1000px) rotateX(' + (LIFT_A * k).toFixed(2) + 'deg) scale(' + (1 - (1 - LIFT_S) * k).toFixed(4) + ')';
  }
  function progress() { return liftT ? Math.max(0, Math.min(1, npScroll.scrollTop / liftT)) : 1; }
  function paintTilt() {
    if (!lifted) return;
    var p = progress();
    if (liftT) npCard.style.transform = tilt(p);
    npHint.style.opacity = Math.max(0, 1 - p * 2).toFixed(3);
    // 跳过 / 想认识：卡片倒着时先藏起来（不挡名字），立起来的过程中出现
    var b = Math.max(0, Math.min(1, (p - 0.2) / 0.6));
    [$('npPass'), $('npLike')].forEach(function (el) {
      el.style.opacity = b.toFixed(3);
      el.style.pointerEvents = b < 0.5 ? 'none' : '';
    });
  }
  npScroll.addEventListener('scroll', paintTilt, { passive: true });
  // 卡片「之后」的内容（名字以下）：打开时淡入，收起时淡出，和推荐卡片上的文字交接
  function rest() { return Array.prototype.filter.call(npIn.children, function (el) { return !el.classList.contains('np-ph'); }); }
  function fadeEach(els, from, to, dur, delay, fill) {
    return els.map(function (el) { return el.animate([{ opacity: from }, { opacity: to }], { duration: dur, delay: delay || 0, easing: EASE_OUT, fill: fill || 'backwards' }); });
  }
  NN.lift = {
    open: function (pg, under) {
      var reduce = NN.reduced();
      var card = ny.liftCard;
      liftT = reduce ? 0 : LIFT_T;
      lifted = true;
      var ph = parseFloat(getComputedStyle($('page-newyou')).getPropertyValue('--ny-ph')) || 318;
      pg.style.setProperty('--np-ph', ph + 'px');
      pg.style.setProperty('--lift-t', liftT + 'px');
      npScroll.scrollTop = 0;
      document.getElementById('app').classList.add('is-lift-bg');
      if (card) { ny.setPhoto(npPh, card._k || 0); card.style.visibility = 'hidden'; }
      npCard.style.transform = liftT ? tilt(0) : '';
      paintTilt();
      under.style.transformOrigin = '50% 40%';
      under.style.borderRadius = '24px';
      under.style.transform = reduce ? '' : 'scale(0.94)';
      var btns = liftT ? [npX] : [$('npPass'), $('npLike'), npX];
      if (reduce) {
        return [npDim, npCard, npHint].concat(btns).map(function (el) { return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: EASE_OUT }); });
      }
      // 卡片在推荐页上的位置 → 浮起后的位置：先完全对齐原卡片，再往下沉、向后倒
      var y0 = DECK_TOP - (102 + liftT);
      return [
        npCard.animate([{ transform: tilt(1, y0) }, { transform: tilt(0) }], { duration: 520, easing: EASE_DRAWER }),
        under.animate([{ transform: 'scale(1)', borderRadius: '0px' }, { transform: 'scale(0.94)', borderRadius: '24px' }], { duration: 520, easing: EASE_DRAWER }),
        npDim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: EASE_OUT }),
        npHint.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 260, easing: EASE_OUT, fill: 'backwards' })
      ].concat(fadeEach(rest(), 0, 1, 220, 60), fadeEach(btns, 0, 1, 220, 120));
    },
    close: function (pg, under) {
      var reduce = NN.reduced();
      var card = ny.liftCard;
      if (card) {
        ny.setPhoto(card, npPh._k || 0);
        // 浮起的卡片回到原位时，原卡片再露出来（不然中途会看到两张）
        setTimeout(function () { if (ny.liftCard === card || !ny.liftCard) card.style.visibility = ''; }, reduce ? 0 : 290);
      }
      var btns = [$('npPass'), $('npLike'), npX].filter(function (el) { return el.style.opacity !== '0' && el.style.opacity !== '0.000'; });
      under.style.transform = '';
      under.style.borderRadius = '';
      if (reduce) {
        return [npDim, npCard, npHint].concat(btns).map(function (el) { return el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: EASE_OUT, fill: 'forwards' }); });
      }
      // 回到推荐页原来的位置：下面多出来的资料部分裁掉，最后淡出，露出原卡片
      var st = npScroll.scrollTop;
      var y = DECK_TOP - (102 + liftT - st);
      var deckH = card ? card.offsetHeight : 0;
      var cut = Math.max(0, npCard.offsetHeight - deckH);
      var from = npCard.style.transform || tilt(1);
      return [
        npCard.animate([
          { transform: from, clipPath: 'inset(0px 0px 0px 0px round 20px)', opacity: 1 },
          { transform: tilt(1, y), clipPath: 'inset(0px 0px ' + cut + 'px 0px round 20px)', opacity: 1, offset: 0.7 },
          { transform: tilt(1, y), clipPath: 'inset(0px 0px ' + cut + 'px 0px round 20px)', opacity: 0 }
        ], { duration: 420, easing: EASE_OUT, fill: 'forwards' }),
        under.animate([{ transform: 'scale(0.94)', borderRadius: '24px' }, { transform: 'scale(1)', borderRadius: '0px' }], { duration: 360, easing: EASE_DRAWER }),
        npDim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: EASE_OUT, fill: 'forwards' }),
        npHint.animate([{ opacity: npHint.style.opacity || 1 }, { opacity: 0 }], { duration: 120, easing: EASE_OUT, fill: 'forwards' })
      ].concat(fadeEach(rest(), 1, 0, 200, 0, 'forwards'), btns.map(function (el) {
        return el.animate([{ opacity: el.style.opacity || 1 }, { opacity: 0 }], { duration: 200, easing: EASE_OUT, fill: 'forwards' });
      }));
    },
    // 收尾：浮起相关的样式全部还原（正常收起、或举报 / 不再推荐后直接回到推荐页时都会走这里）
    reset: function (pg, under) {
      lifted = false;
      liftT = 0;
      pg.classList.remove('is-lift');
      pg.style.removeProperty('--np-ph');
      pg.style.removeProperty('--lift-t');
      npCard.style.transform = '';
      npHint.style.opacity = '';
      [$('npPass'), $('npLike')].forEach(function (el) { el.style.opacity = ''; el.style.pointerEvents = ''; });
      [npCard, npDim, npHint, npX, $('npPass'), $('npLike')].concat(rest()).forEach(function (el) {
        if (el.getAnimations) el.getAnimations().forEach(function (a) { a.cancel(); });
      });
      if (under) { under.style.transform = ''; under.style.borderRadius = ''; under.style.transformOrigin = ''; }
      document.getElementById('app').classList.remove('is-lift-bg');
      if (ny.liftCard) ny.liftCard.style.visibility = '';
      ny.liftCard = null;
    }
  };
  npX.addEventListener('click', function () { ny.photo = npPh._k || 0; NN.back(); });
  $('npPad').addEventListener('click', function () { if (lifted) { ny.photo = npPh._k || 0; NN.back(); } });
  npDim.addEventListener('click', function () { if (lifted) NN.back(); });
  // 在最顶上继续往下拉，松手就收起
  var pullY = null, pullD = 0;
  npScroll.addEventListener('touchstart', function (e) {
    pullY = lifted && npScroll.scrollTop <= 0 ? e.touches[0].clientY : null;
    pullD = 0;
  }, { passive: true });
  npScroll.addEventListener('touchmove', function (e) {
    if (pullY === null) return;
    if (npScroll.scrollTop > 0) { pullY = null; return; }
    pullD = (e.touches[0].clientY - pullY) / NN.scale();
  }, { passive: true });
  npScroll.addEventListener('touchend', function () {
    if (pullY !== null && pullD > 80 && lifted && NN.current() === 'nyprofile') { ny.photo = npPh._k || 0; NN.back(); }
    pullY = null;
  });

  // ✕ / ♥：回到推荐页，卡片随即飞出
  function backWith(action) { ny.photo = npPh._k || 0; ny.pending = action; NN.back(); }
  $('npPass').addEventListener('click', function () { backWith('pass'); });
  $('npLike').addEventListener('click', function () { backWith('like'); });
  $('npNext').addEventListener('click', function () { backWith('pass'); });

  /* ---------- 举报资料 ---------- */
  var nrOpts = $('nrOpts'), nrSubmit = $('nrSubmit');
  NN.hooks.nyreport = {
    enter: function () {
      Array.prototype.forEach.call(nrOpts.children, function (b) { b.classList.remove('is-on'); });
      nrSubmit.classList.remove('is-on');
      nrSubmit.setAttribute('aria-disabled', 'true');
    }
  };
  nrOpts.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    Array.prototype.forEach.call(nrOpts.children, function (c) { c.classList.toggle('is-on', c === b); });
    nrSubmit.classList.add('is-on');
    nrSubmit.setAttribute('aria-disabled', 'false');
  });
  nrSubmit.addEventListener('click', function () {
    if (!nrSubmit.classList.contains('is-on')) { NN.toast('请先选择举报原因'); return; }
    NN.go('nyreported', 'replace');
  });

  /* ---------- 举报成功 ---------- */
  function afterReport() { ny.pending = 'report'; NN.leave('nyprofile'); }
  $('nrDone').addEventListener('click', afterReport);
  $('nrBack').addEventListener('click', afterReport);
  NN.hooks.nyreported = { enter: function () { drawCheck('page-nyreported'); } };

  /* ---------- 不再推荐 ---------- */
  NN.hooks.nyblock = { enter: function () { if (ny.cur) $('nbTitle').textContent = '不再向你推荐' + ny.cur.name; } };
  $('nbOk').addEventListener('click', function () { ny.pending = 'block'; NN.leave('nyprofile'); });

  /* ---------- 邀请一起运动 ---------- */
  var niActs = $('niActs'), niMsg = $('niMsg'), niCount = $('niCount');
  var DEFAULT_ACTS = ny.people[0].acts, DEFAULT_WORDS = ny.people[0].words;
  var actSel = 0, wordIdx = 0;
  function acts(p) { return (p && p.acts) || DEFAULT_ACTS; }
  function words(p) { return (p && p.words) || DEFAULT_WORDS; }
  function count() {
    niCount.textContent = Array.from(niMsg.value).length + '/60';
    niMsg.style.height = 'auto';
    niMsg.style.height = niMsg.scrollHeight + 'px';
  }
  NN.hooks.nyinvite = {
    enter: function () {
      var p = ny.chat || ny.people[0];
      $('niBig').textContent = '和' + p.name + '，一起出发';
      actSel = 0;
      niActs.innerHTML = acts(p).map(function (a, k) {
        return '<button class="ni-act tap' + (k === 0 ? ' is-on' : '') + '" data-i="' + k + '">' +
          '<img class="cv" src="assets/img/' + a[2] + '.jpg" alt=""><span class="t">' + a[0] + '</span><span class="s">' + a[1] + '</span>' +
          '<span class="rd"><img src="assets/icons/ny-radio-on.svg" alt=""></span></button>';
      }).join('');
      wordIdx = 0;
      niMsg.value = words(p)[0];
      requestAnimationFrame(count);
    }
  };
  niActs.addEventListener('click', function (e) {
    var b = e.target.closest('.ni-act');
    if (!b) return;
    actSel = Number(b.getAttribute('data-i'));
    Array.prototype.forEach.call(niActs.children, function (c) { c.classList.toggle('is-on', c === b); });
  });
  niMsg.addEventListener('input', count);
  $('niSwap').addEventListener('click', function () {
    var w = words(ny.chat);
    wordIdx = (wordIdx + 1) % w.length;
    niMsg.value = w[wordIdx];
    count();
  });
  $('niSend').addEventListener('click', function () {
    var p = ny.chat || ny.people[0];
    var a = acts(p)[actSel];
    p.msgs = p.msgs || [];
    p.msgs.push({ me: true, invite: a, text: niMsg.value.trim() || words(p)[0], fresh: true });
    NN.go('nysent', 'replace');
  });

  /* ---------- 运动邀请已发送 ---------- */
  NN.hooks.nysent = { enter: function () { drawCheck('page-nysent'); } };
  $('nsChat').addEventListener('click', function () {
    if (ny.inviteFrom === 'chat') NN.back();            // 从会话来的：直接退回会话
    else NN.go('nychat', 'replace');                     // 从匹配弹窗来的：换成会话页
  });

  /* ---------- 球友会话 ---------- */
  var ncList = $('ncList'), ncMsgs = $('ncMsgs'), ncChips = $('ncChips'), ncOpen = $('ncOpen');
  var replyTimer = 0;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function msgHTML(p, m) {
    if (m.typing) return '<div class="nc-row nc-in" data-typing><img class="nc-av" src="assets/img/' + p.img + '-av.jpg" alt=""><div class="nc-bub nc-typing"><i></i><i></i><i></i></div></div>';
    if (m.invite) {
      return '<div class="nc-row me' + (m.fresh ? ' nc-in' : '') + '"><div class="nc-inv">' +
        '<span class="tag">运动邀请</span>' +
        '<div class="b"><img src="assets/img/' + m.invite[2] + '.jpg" alt=""><p class="t">' + m.invite[0] + '</p><p class="s">' + m.invite[1] + '</p></div>' +
        '<p class="m">' + esc(m.text) + '</p><p class="f">已发送 · 等待对方回应</p></div></div>';
    }
    return '<div class="nc-row' + (m.me ? ' me' : '') + (m.fresh ? ' nc-in' : '') + '">' +
      (m.me ? '' : '<img class="nc-av" src="assets/img/' + p.img + '-av.jpg" alt="">') +
      '<p class="nc-bub">' + esc(m.text) + '</p></div>';
  }
  function toBottom(smooth) {
    var top = ncList.scrollHeight;
    if (smooth && !NN.reduced() && ncList.scrollTo) ncList.scrollTo({ top: top, behavior: 'smooth' });
    else ncList.scrollTop = top;
  }
  function renderChat() {
    var p = ny.chat;
    if (!p) return;
    clearTimeout(replyTimer);
    $('ncDesc').textContent = '你们已互相匹配，' + p.commons[0] + '。';
    p.msgs = p.msgs || [];
    p.used = p.used || {};
    ncMsgs.innerHTML = p.msgs.map(function (m) { var h = msgHTML(p, m); m.fresh = false; return h; }).join('');
    var ops = p.openers || [];
    ncChips.innerHTML = ops.map(function (o, k) { return p.used[k] ? '' : '<button class="tap" data-i="' + k + '">' + o[0] + '</button>'; }).join('');
    ncChips.scrollLeft = 0;
    ncOpen.style.display = ncChips.children.length ? '' : 'none';
    toBottom(false);
    if (p.pendingReply) reply(p);
  }
  function append(p, m) {
    p.msgs.push(m);
    ncMsgs.insertAdjacentHTML('beforeend', msgHTML(p, m));
    m.fresh = false;
    toBottom(true);
  }
  // 对方「正在输入…」一会儿，再回一句
  function reply(p) {
    var text = p.pendingReply;
    if (!ncMsgs.querySelector('[data-typing]')) {
      ncMsgs.insertAdjacentHTML('beforeend', msgHTML(p, { typing: true }));
      toBottom(true);
    }
    replyTimer = setTimeout(function () {
      var t = ncMsgs.querySelector('[data-typing]');
      if (t) t.remove();
      p.pendingReply = null;
      append(p, { text: text, fresh: true });
    }, 1300);
  }
  ncChips.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    var p = ny.chat;
    if (!b || !p || p.pendingReply) return;
    var k = Number(b.getAttribute('data-i')), o = p.openers[k];
    p.used[k] = true;
    b.classList.add('is-used');
    setTimeout(function () {
      b.remove();
      if (!ncChips.children.length) ncOpen.style.display = 'none';
    }, 200);
    append(p, { me: true, text: o[0], fresh: true });
    p.pendingReply = o[1];
    setTimeout(function () { if (NN.current() === 'nychat' && ny.chat === p) reply(p); }, 500);
  });
  $('ncInvite').addEventListener('click', function () { ny.inviteFrom = 'chat'; NN.go('nyinvite'); });
  NN.hooks.nychat = { enter: renderChat, resume: renderChat };
})();
