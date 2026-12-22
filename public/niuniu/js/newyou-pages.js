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
    if (NN.msg) NN.msg.friend(p);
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
  function renderChat(mode) {
    var p = ny.chat;
    if (!p) return;
    clearTimeout(replyTimer);
    $('ncDesc').textContent = '你们已互相匹配，' + p.commons[0] + '。';
    p.msgs = p.msgs || [];
    p.used = p.used || {};
    if (mode === 'enter' && NN.msg) NN.msg.friend(p);          // 开始聊了，就出现在「消息」列表里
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
    if (NN.msg) NN.msg.friend(p);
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
  NN.hooks.nychat = { enter: function () { renderChat('enter'); }, resume: function () { renderChat('back'); } };
})();
