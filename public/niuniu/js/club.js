/* =========================================================
   俱乐部模块 · 核心：状态、俱乐部广场、俱乐部详情、演示身份切换、通用弹层
   页面之间的跳转、数据修改都只在本次打开期间有效，刷新恢复示例数据
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var D = NN.clubData;
  var A = D.A;
  var app = document.getElementById('app');
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. 状态 ---------- */
  var S = {
    club: 'night',      // 当前查看的俱乐部
    act: 'a1',          // 当前活动
    ev: 'e3',           // 当前赛事
    evTab: 'intro',     // 赛事详情页签
    photo: [0, 0],      // 相册详情：第几组、第几张
    mm: 'm1',           // 主理人正在管理的成员
    cf: null,           // 俱乐部广场筛选条件（见第 4 节 emptyCF）
    juniuTab: 'all'     // 聚牛页：全部 / 俱乐部
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function C() { return D.byId[S.club] || D.clubs[0]; }
  function roleOf(id) { return D.role[id] || 'visitor'; }
  function role() { return roleOf(S.club); }
  function isOwner() { return role() === 'owner'; }
  function isIn() { var r = role(); return r === 'owner' || r === 'member'; }
  function ownerOf(c) { return c.members.filter(function (m) { return m.role === 'owner'; })[0]; }
  function memberCount(c) { return c.members.length + c.extraMembers; }
  function adminCount(c) { return c.members.filter(function (m) { return m.role === 'admin'; }).length + c.hiddenAdmins; }
  function member(c, id) { return c.members.filter(function (m) { return m.id === id; })[0]; }
  function act(id) { var c = C(); return c.acts.filter(function (a) { return a.id === (id || S.act); })[0] || c.acts[0]; }
  function ev(id) { var c = C(); return c.events.filter(function (e) { return e.id === (id || S.ev); })[0] || c.events[0]; }
  function ic(name) { return A + name + '.svg'; }

  /* 活动人数：按分组合计 */
  function actSigned(a) { return a.groups.reduce(function (s, g) { return s + g.signed; }, 0); }
  function actCap(a) { return a.groups.reduce(function (s, g) { return s + g.cap; }, 0); }
  function actFull(a) { return actSigned(a) >= actCap(a); }
  /* 活动状态：报名人数满了自动显示「已满员」，有人退出又回到「报名中」 */
  function actStatus(a) {
    if (a.status === 'draft' || a.status === 'ended' || a.status === 'soon') return a.status;
    return actFull(a) ? 'full' : 'open';
  }
  function evStatus(e) {
    if (e.status === 'open' && e.signed >= e.cap) return 'open';   // 满员仍在报名期，可以候补
    return e.status;
  }
  function priceText(p, unit) { return p ? '¥' + p + ' / ' + (unit || '人') : '免费'; }

  /* ---------- 2. 页面登记：每个页面一个渲染函数，进入、返回时重新渲染 ---------- */
  var R = {};
  /* 数据版本号：任何操作改了数据就 +1。返回上一页时，如果数据没变就不重新渲染（避免转场开始时整页重画） */
  var ver = 0, drawn = {};
  function bump() { ver++; }
  var drawnKey = {};
  function reg(name, fn, extra, keyFn) {
    R[name] = function (mode) { fn(mode); drawn[name] = ver; if (keyFn) drawnKey[name] = keyFn(); };
    var h = { show: function (mode) {
      if (drawn[name] === ver && (mode === 'pop' || (keyFn && drawnKey[name] === keyFn()))) return;
      R[name](mode);
    } };
    if (extra) for (var k in extra) h[k] = extra[k];
    NN.hooks[name] = h;
  }
  /* 照片顶部页面：进入时只把标题栏复位成「透明 + 白色状态栏」，不立刻切状态栏（由转场在中途统一切），省掉转场第一帧的重算 */
  function resetPhotoHead(page, headId) {
    var head = el(headId);
    if (head) head.classList.remove('is-solid');
    NN.pages[page].setAttribute('data-sb-now', 'light');
  }
  function rerender() { var cur = NN.current(); if (R[cur]) R[cur]('refresh'); }
  function el(id) { return document.getElementById(id); }
  /* 写入一块内容：和上次写的一模一样、页面上也没被改过，就什么都不做。
     返回上一页时各页面会重新渲染一次，以前每次都把整块删掉重建，图片要重新解码，iPhone 上会先空白一下（跳闪） */
  function setHTML(id, html) {
    var e = el(id);
    if (!e) return e;
    if (e._nnHTML === html && e._nnOut === e.innerHTML) return e;
    e.innerHTML = html;
    if (NN.segPills) NN.segPills(e);
    e._nnHTML = html; e._nnOut = e.innerHTML;
    return e;
  }

  /* 所有俱乐部页面（点微信胶囊「···」打开演示身份切换） */
  var CLUB_PAGES = { club: 1, clacts: 1, clact: 1, clevents: 1, clevent: 1, clmembers: 1, clalbum: 1, clphoto: 1, clchat: 1, clmine: 1, clapplied: 1, clpublic: 1, clremoved: 1, clmanage: 1, clmore: 1, clmm: 1, clmember: 1, clreview: 1, clinfo: 1, clnotify: 1 };
  var OWNER_ONLY = { clmanage: 1, clmore: 1, clmm: 1, clmember: 1, clreview: 1, clinfo: 1, clnotify: 1 };
  var MEMBER_ONLY = { clchat: 1, clmine: 1, clmembers: 1, clalbum: 1, clphoto: 1 };

  /* 回到历史里的某一页（连同它上面的页面一起退掉）；历史里没有就按 mode 打开 */
  function backTo(name, mode) {
    var st = NN.stackNow ? NN.stackNow() : [];
    var i = st.lastIndexOf(name);
    if (NN.current() === name) { if (R[name]) R[name]('refresh'); return; }
    if (i >= 0 && i < st.length - 1) { NN.leave(st[i + 1]); return; }
    NN.go(name, mode || 'push');
  }

  /* 打开某个俱乐部的详情页 */
  function openClub(id) {
    var c = D.byId[id];
    if (!c || c.dissolved) { NN.toast('该俱乐部已解散'); return; }
    S.club = id;
    S.clubBack = null;
    if (NN.current() === 'club') { R.club(); return; }
    NN.go('club');
  }

  /* ---------- 3. 通用组件 ---------- */
  function btn(label, cls, action, attrs) {
    return '<button class="cl-btn ' + (cls || '') + '"' + (action ? ' data-cl="' + action + '"' : '') + (attrs || '') + '>' + label + '</button>';
  }
  function statusPill(st, extra) {
    return '<span class="cl-pill st-' + st + (extra ? ' ' + extra : '') + '">' + D.STATUS[st] + '</span>';
  }
  function visPill(vis) {
    return vis === 'pri'
      ? '<span class="cl-pill v-pri"><img decoding="async" src="' + ic('lock-9') + '" alt="">私密</span>'
      : '<span class="cl-pill v-pub"><img decoding="async" src="' + ic('globe-9') + '" alt="">公开</span>';
  }

  /* 选项弹层：单选点一下就生效；多选点「确定」 */
  var optCfg = null;
  function optSheet(cfg) {
    optCfg = cfg;
    cfg.sel = cfg.multi ? (cfg.value || []).slice() : cfg.value;
    paintOpts();
    NN.openSheet('clopts');
  }
  function paintOpts() {
    var cfg = optCfg;
    el('clOptsTitle').textContent = cfg.title;
    var sub = el('clOptsSub');
    sub.textContent = cfg.sub || '';
    sub.hidden = !cfg.sub;
    setHTML('clOptsList', cfg.options.map(function (o) {
      var on = cfg.multi ? cfg.sel.indexOf(o.key) >= 0 : cfg.sel === o.key;
      return '<button class="cl-opt' + (on ? ' is-on' : '') + (cfg.multi ? ' is-multi' : '') + '" data-cl="opt" data-id="' + esc(o.key) + '" role="' + (cfg.multi ? 'checkbox' : 'radio') + '" aria-checked="' + on + '">' +
        '<span class="tx"><b>' + esc(o.label) + '</b>' + (o.desc ? '<span>' + esc(o.desc) + '</span>' : '') + '</span><i class="ck"></i></button>';
    }).join(''));
    el('clOptsOps').hidden = !cfg.multi;
  }
  function pickOpt(key) {
    var cfg = optCfg;
    if (!cfg) return;
    if (cfg.multi) {
      var i = cfg.sel.indexOf(key);
      if (i >= 0) cfg.sel.splice(i, 1);
      else if (!cfg.max || cfg.sel.length < cfg.max) cfg.sel.push(key);
      else { NN.toast('最多选 ' + cfg.max + ' 个'); return; }
      paintOpts();
      return;
    }
    cfg.sel = key;
    paintOpts();
    setTimeout(function () {
      NN.closeSheet(true);
      optCfg = null;
      cfg.onPick(key);
    }, reduceMQ.matches ? 0 : 140);
  }
  function confirmOpts() {
    var cfg = optCfg;
    if (!cfg) return;
    NN.closeSheet(true);
    optCfg = null;
    cfg.onPick(cfg.sel);
  }

  /* 文字弹层：填写申请理由、发布公告、查看公告 */
  var textCfg = null;
  function textSheet(cfg) {
    textCfg = cfg;
    el('clTextTitle').textContent = cfg.title;
    var sub = el('clTextSub');
    sub.textContent = cfg.sub || '';
    sub.hidden = !cfg.sub;
    var ta = el('clTextInput'), rd = el('clTextRead');
    ta.hidden = !!cfg.readOnly;
    rd.hidden = !cfg.readOnly;
    if (cfg.readOnly) rd.textContent = cfg.value || '';
    else {
      ta.value = cfg.value || '';
      ta.placeholder = cfg.placeholder || '';
      ta.maxLength = cfg.max || 200;
    }
    el('clTextCancel').hidden = !!cfg.readOnly;
    el('clTextOk').textContent = cfg.okText || (cfg.readOnly ? '我知道了' : '确定');
    NN.openSheet('cltext');
  }
  function textOk() {
    var cfg = textCfg;
    if (!cfg) return;
    var v = el('clTextInput').value.trim();
    if (!cfg.readOnly && cfg.required && !v) { NN.toast(cfg.required); return; }
    NN.closeSheet(true);
    textCfg = null;
    if (cfg.onOk) cfg.onOk(v);
  }

  /* 居中确认弹窗（移出成员、撤回申请、解散俱乐部等） */
  var dlgCfg = null;
  function dialog(cfg) {
    dlgCfg = cfg;
    var box = el('clDialog');
    setHTML('clDialogBody',
      '<h2 id="clDialogTitle">' + esc(cfg.title) + '</h2>' +
      (cfg.html || '') +
      (cfg.text ? '<p>' + esc(cfg.text) + '</p>' : '') +
      (cfg.check ? '<button class="chk' + (cfg.checked ? ' is-on' : '') + '" data-cl="dlg-check" role="checkbox" aria-checked="' + !!cfg.checked + '"><i></i>' + esc(cfg.check) + '</button>' : '') +
      '<div class="ops">' + btn(cfg.cancelText || '取消', 'is-l is-out', 'dlg-cancel') + btn(cfg.okText || '确定', 'is-l ' + (cfg.okClass || (cfg.danger ? 'is-danger' : 'is-pri')) + (cfg.requireCheck && !cfg.checked ? ' is-dis' : ''), 'dlg-ok') + '</div>');
    stopClosing();
    box.hidden = false;
    var f = box.querySelector(cfg.focusCancel ? '[data-cl="dlg-cancel"]' : '[data-cl="dlg-ok"]');
    if (f) f.focus({ preventScroll: true });
  }
  /* 关闭：遮罩淡出、弹窗轻轻缩小淡出（160ms，比进场快）；关到一半又打开，直接接着显示 */
  var closing = [];
  function stopClosing() { closing.forEach(function (a) { a.onfinish = null; a.cancel(); }); closing = []; el('clDialog').style.pointerEvents = ''; }
  function closeDialog() {
    var box = el('clDialog');
    dlgCfg = null;
    stopClosing();
    if (box.hidden) return;
    var mask = box.querySelector('.mask'), body = box.querySelector('.box');
    if (reduceMQ.matches || typeof body.animate !== 'function') { box.hidden = true; return; }
    var o = { duration: 160, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' };
    closing = [mask.animate([{ opacity: 1 }, { opacity: 0 }], o), body.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.96)' }], o)];
    box.style.pointerEvents = 'none';
    closing[1].onfinish = function () { closing.forEach(function (a) { a.cancel(); }); closing = []; box.hidden = true; box.style.pointerEvents = ''; };
  }

  /* ---------- 4. 聚牛页：全部 / 俱乐部 页签 + 俱乐部广场 ---------- */
  var juniu = NN.pages.juniu;
  function setJuniuTab(tab, animate) {
    S.juniuTab = tab;
    var on = tab === 'club';
    juniu.classList.toggle('is-club', on);
    var allTab = juniu.querySelector('.juniu-all-tab'), clubTab = juniu.querySelector('.juniu-club-tab');
    allTab.setAttribute('aria-selected', String(!on));
    clubTab.setAttribute('aria-selected', String(on));
    var sc = juniu.querySelector('.scroll');
    if (animate) NN.pageScrollTop(sc, 0);
    if (on) renderSquare();
    var panel = on ? el('clSquare') : juniu.querySelector('.content');
    if (animate && panel && !reduceMQ.matches) {
      panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    }
    NN.updateTint();
  }

  function sqTag(id) {
    var r = roleOf(id);
    if (r === 'owner') return '<span class="cl-tag is-brand">主理人</span>';
    if (r === 'member') return '<span class="cl-tag is-ok">已加入</span>';
    if (r === 'pending') return '<span class="cl-tag is-warn">审核中</span>';
    return '';
  }
  /* 俱乐部广场筛选：运动可多选，其余四组单选；多个条件一起生效 */
  var CF_GROUPS = [
    { key: 'sport', label: '运动类型', multi: true, opts: [['', '不限'], ['run', '跑步'], ['badminton', '羽毛球'], ['tennis', '网球'], ['pickle', '匹克球'], ['basketball', '篮球'], ['football', '足球'], ['ride', '骑行'], ['frisbee', '飞盘'], ['yoga', '瑜伽']] },
    { key: 'dist', label: '距离', opts: [['', '不限'], ['3', '3 km 内'], ['5', '5 km 内'], ['10', '10 km 内']] },
    { key: 'size', label: '规模', opts: [['', '不限'], ['s', '50 人以下'], ['m', '50–200 人'], ['l', '200+ 人']] },
    { key: 'join', label: '加入方式', opts: [['', '不限'], ['free', '直接加入'], ['review', '需要审核']] },
    { key: 'fee', label: '费用', opts: [['', '不限'], ['free', '免费'], ['paid', '收费']] }
  ];
  function emptyCF() { return { sport: [], dist: '', size: '', join: '', fee: '' }; }
  function cloneCF(f) { return { sport: f.sport.slice(), dist: f.dist, size: f.size, join: f.join, fee: f.fee }; }
  function cfCount(f) { return f.sport.length + ['dist', 'size', 'join', 'fee'].filter(function (k) { return f[k]; }).length; }
  S.cf = emptyCF();
  function clubMatch(c, f) {
    if (c.dissolved) return false;
    if (f.sport.length && f.sport.indexOf(c.sport) < 0) return false;
    if (f.dist && !(c.km <= +f.dist)) return false;
    var n = memberCount(c);
    if (f.size === 's' && n >= 50) return false;
    if (f.size === 'm' && (n < 50 || n > 200)) return false;
    if (f.size === 'l' && n <= 200) return false;
    if (f.join === 'free' && c.settings.needReview) return false;
    if (f.join === 'review' && !c.settings.needReview) return false;
    if (f.fee === 'free' && c.fee) return false;
    if (f.fee === 'paid' && !c.fee) return false;
    return true;
  }
  function clubsFor(f) { return D.clubs.filter(function (c) { return clubMatch(c, f); }); }
  /* 俱乐部广场列表：只换掉内容真的变了的卡片，没变的卡片原样留着。
     以前每次回到广场（比如从俱乐部详情返回）都会把整列卡片删掉重建，新建的图片要重新解码，
     iPhone Safari 上会先空白一下再出图，看起来就是返回时「跳闪」一下 */
  var tplBox = document.createElement('template');
  function patchList(box, items, emptyHTML) {
    if (!items.length) {
      if (box._nnEmpty !== emptyHTML) { box.innerHTML = emptyHTML; box._nnEmpty = emptyHTML; }
      return;
    }
    if (box._nnEmpty) { box.innerHTML = ''; box._nnEmpty = null; }
    var old = {};
    Array.prototype.forEach.call(box.children, function (n) { if (n._nnKey) old[n._nnKey] = n; });
    var next = items.map(function (it) {
      var n = old[it.key];
      if (n && n._nnHTML === it.html) return n;          // 没变：沿用原来的卡片（图片不用重新加载）
      tplBox.innerHTML = it.html;
      n = tplBox.content.firstElementChild;
      n._nnKey = it.key; n._nnHTML = it.html;
      return n;
    });
    // 按新顺序摆好：已经在对的位置上的卡片不动，多出来的删掉
    next.forEach(function (n, i) { if (box.children[i] !== n) box.insertBefore(n, box.children[i] || null); });
    while (box.children.length > next.length) box.removeChild(box.lastElementChild);
  }
  function renderSquare() {
    squareVer = ver;
    var list = clubsFor(S.cf), nf = cfCount(S.cf);
    var countText = '共 ' + list.length + ' 个俱乐部';
    if (el('clSquareCount').textContent !== countText) el('clSquareCount').textContent = countText;
    var fb = el('clSquareFilter'), fbHTML = '<img src="assets/club/filter-16.svg" alt="">' + (nf ? '筛选 ' + nf : '筛选');
    fb.classList.toggle('is-on', nf > 0);
    if (fb.innerHTML !== fbHTML) fb.innerHTML = fbHTML;
    fb.setAttribute('aria-label', nf ? '筛选，已选 ' + nf + ' 项' : '筛选');
    patchList(el('clSquareList'), list.map(function (c) {
      return { key: c.id, html: '<button class="cl-sq-card" data-cl="open-club" data-id="' + c.id + '" aria-label="' + esc(c.name) + '">' +
        '<span class="cover"><img decoding="sync" src="' + c.card + '" alt=""></span>' +
        '<span class="tx"><span class="nm"><b>' + esc(c.name) + '</b>' + sqTag(c.id) + '</span>' +
        '<span class="ds cl-clamp2">' + esc(c.desc) + '</span>' +
        '<span class="mt"><span>' + memberCount(c) + ' 位' + c.unit + ' · ' + esc(c.area) + '</span><span>' + c.km + ' km</span></span></span>' +
        '<span class="cl-sport" aria-hidden="true"><i><img decoding="sync" src="' + D.SPORT_ICON[c.sport] + '" alt=""></i></span></button>' };
    }), '<div class="cl-empty cf-empty"><p>没有符合条件的俱乐部</p><button class="cl-btn is-s is-pri" data-cl="cf-clear">清除筛选</button></div>');
  }

  /* 筛选弹层：先改草稿，点「确定」才生效；按钮实时显示能筛出几个 */
  var cfDraft = emptyCF();
  function paintCF() {
    var body = el('cfBody');
    if (!body.firstChild) {
      body.innerHTML = CF_GROUPS.map(function (g) {
        return '<div class="nf-sec"><p class="nf-lab">' + g.label + (g.multi ? '<span>可多选</span>' : '') + '</p>' +
          '<div class="nf-grid" data-key="' + g.key + '"' + (g.multi ? ' data-multi' : '') + ' role="group" aria-label="' + g.label + '">' +
          g.opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
      }).join('');
    }
    Array.prototype.forEach.call(body.querySelectorAll('.nf-grid'), function (g) {
      var key = g.getAttribute('data-key'), multi = g.hasAttribute('data-multi');
      Array.prototype.forEach.call(g.children, function (b) {
        var v = b.getAttribute('data-v');
        var on = multi ? (v ? cfDraft[key].indexOf(v) >= 0 : !cfDraft[key].length) : v === cfDraft[key];
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    });
    var n = clubsFor(cfDraft).length, ok = el('cfOk');
    ok.textContent = n ? '确定 · ' + n + ' 个俱乐部' : '没有符合的俱乐部';
    ok.classList.toggle('is-none', !n);
    ok.setAttribute('aria-disabled', String(!n));
    el('cfReset').classList.toggle('is-none', !cfCount(cfDraft));
  }
  el('cfBody').addEventListener('click', function (e) {
    var b = e.target.closest('.nf-grid button');
    if (!b) return;
    var g = b.parentNode, key = g.getAttribute('data-key'), v = b.getAttribute('data-v');
    if (g.hasAttribute('data-multi')) {
      var i = cfDraft[key].indexOf(v);
      if (!v) cfDraft[key] = []; else if (i >= 0) cfDraft[key].splice(i, 1); else cfDraft[key].push(v);
    } else cfDraft[key] = v;
    paintCF();
  });
  el('cfReset').addEventListener('click', function () { cfDraft = emptyCF(); paintCF(); });
  el('cfOk').addEventListener('click', function () {
    if (!clubsFor(cfDraft).length) { NN.toast('换个条件试试'); return; }
    S.cf = cloneCF(cfDraft);
    NN.closeSheet(true);
    renderSquare();
    var sc = juniu.querySelector('.scroll'), head = el('clSquare') && el('clSquare').querySelector('.cl-sq-head');
    if (sc && head && head.getBoundingClientRect().top < 0) NN.pageScrollTop(sc, Math.max(0, NN.pageScrollTop(sc) + head.getBoundingClientRect().top / NN.scale() - 120));
    if (!reduceMQ.matches) el('clSquareList').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  });
  NN.hooks['sheet-clfilter'] = {
    enter: function () { cfDraft = cloneCF(S.cf); paintCF(); el('cfBody').scrollTop = 0; }
  };

  var squareVer = -1;
  R.juniu = function () { if (S.juniuTab === 'club') renderSquare(); };
  var oldJuniu = NN.hooks.juniu || {};
  NN.hooks.juniu = {
    show: function (m) {
      if (oldJuniu.show) oldJuniu.show(m);
      if (S.juniuTab === 'club' && squareVer !== ver) renderSquare();
    }
  };

  /* ---------- 5. 俱乐部详情 ---------- */
  function miniCard(a) {
    var st = actStatus(a);
    var tag = a.vis === 'pri' ? '<span class="cl-tag is-dark">成员专享</span>'
      : st === 'open' ? '<span class="cl-tag is-open">报名中</span>'
      : st === 'soon' ? '<span class="cl-tag is-brand">' + esc(a.badge === '新手友好' ? '新手友好' : '待举办') + '</span>'
      : '<span class="cl-tag is-gray">' + D.STATUS[st] + '</span>';
    var foot = a.joined ? '<b class="is-done">已报名</b>' : st === 'full' ? '<b class="is-done">可候补</b>' : '<b>立即加入</b>';
    return '<button class="cl-mini" data-cl="open-act" data-id="' + a.id + '">' +
      '<span class="cv"><img decoding="async" class="ph" src="' + a.cover + '" alt="">' + visPill(a.vis) + '</span>' +
      '<span class="tx"><b>' + esc(a.title) + '</b>' +
      '<span class="ln is-dark"><img decoding="async" src="' + ic('cal-10') + '" alt=""><span>' + esc(a.date) + '&nbsp;&nbsp;' + esc(a.time) + '</span></span>' +
      '<span class="ln"><img decoding="async" src="' + ic('pin-10') + '" alt=""><span>' + esc(a.place) + '</span></span><hr>' +
      '<span class="ft"><span>' + actSigned(a) + ' / ' + actCap(a) + ' 人已报名</span>' + foot + '</span></span>' + tag + '</button>';
  }
  function upcomingActs(c) {
    return c.acts.filter(function (a) { return a.status !== 'draft' && a.status !== 'ended'; }).slice(0, 4);
  }

  function renderClub() {
    var c = C(), r = role(), o = ownerOf(c);
    var locked = !(r === 'owner' || r === 'member');
    if (el('clDtCover').getAttribute('src') !== c.cover) el('clDtCover').src = c.cover;   // 同一张图不重设，免得重新加载
    el('clDtTitle').textContent = c.name;
    var h = '';
    h += '<div class="cl-prof"><div class="logo"><img decoding="async" src="' + c.logo + '" alt=""></div><h1>' + esc(c.name) + '</h1>' +
      '<div class="tags">' + c.tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
      '<p class="intro">' + esc(c.intro) + '</p></div>';
    // 成员小头像：先用真实成员，不够 3 个时用几张示意头像补齐（只有主理人的俱乐部也能看出「有人」）
    var avs = c.members.filter(function (m) { return m.role !== 'owner'; }).map(function (m) { return m.av; });
    ['av-runner.jpg', 'av-tennis.jpg', 'av-racket.jpg'].forEach(function (f) { if (avs.length < 3) avs.push(A + f); });
    avs = avs.slice(0, 3);
    h += '<div class="cl-mrow">' +
      '<div class="col"><p class="ttl">主理人</p><div class="owner"><img decoding="async" class="cl-av" src="' + o.av + '" alt=""><div><b>' + esc(o.name) + (r === 'owner' ? '<span class="cl-me">我</span>' : '') + '</b><span class="cl-sec">' + esc(o.title) + '</span></div></div></div>' +
      '<i class="sep"></i>' +
      '<button class="col" data-cl="' + (locked ? 'locked' : 'members') + '" aria-label="成员 ' + memberCount(c) + ' 人"><p class="ttl">成员<img decoding="async" src="' + ic('chev-10') + '" alt=""></p>' +
      '<span class="mem"><span class="avrow">' + avs.map(function (src) { return '<img decoding="async" class="cl-av" src="' + src + '" alt="">'; }).join('') + '</span>' +
      '<span class="cnt"><b>' + memberCount(c) + '</b>人</span></span></button>' +
      '<i class="sep"></i>' +
      '<button class="col" data-cl="rank" aria-label="活跃榜"><p class="ttl">活跃榜<img decoding="async" src="' + ic('chev-10') + '" alt=""></p><span class="top"><b>TOP&nbsp;&nbsp;' + esc(c.top.name) + '</b><span class="cl-sec">' + esc(c.top.text) + '</span></span></button>' +
      '</div>';
    if (r === 'owner') h += '<div class="cl-btn2">' + btn('俱乐部管理', 'is-pri', 'go', ' data-to="clmanage"') + btn('进入群聊', 'is-out', 'chat') + '</div>';
    else if (r === 'member') h += '<div class="cl-btn2">' + btn('成员中心', 'is-pri', 'go', ' data-to="clmine"') + btn('加入群聊', 'is-out', 'chat') + '</div>';
    else if (r === 'pending') h += '<div class="cl-btn2">' + btn('申请审核中', 'is-gray', 'go', ' data-to="clapplied"') + btn('咨询主理人', 'is-out', 'ask') + '</div>';
    else h += '<div class="cl-btn2">' + btn('申请加入', 'is-pri', 'apply') + btn('咨询主理人', 'is-out', 'ask') + '</div>';
    if (r === 'owner') {
      var n = c.apply.pending.length;
      h += '<button class="cl-todo" data-cl="go" data-to="clreview"><span class="n">' + n + '</span><span class="tx"><b>主理人待办</b><span>' +
        (n ? n + ' 条入会申请待审核' : '入会申请已全部处理') + ' · ' + esc(c.weekTodo || '本周 2 场活动') + '</span></span>' +
        '<span class="cl-btn is-xs is-pri">' + (n ? '去处理' : '查看') + '</span></button>';
    }
    // 成员、相册：一直用各自的图标；未加入时右上角压一个小锁，表示加入后才能看
    var ents = [
      ['acts', '活动', 'entry-act', true], ['events', '赛事', 'entry-event'],
      [locked ? 'locked' : 'members', '成员', 'entry-member', false, locked],
      [locked ? 'locked' : 'album', '相册', 'entry-album', false, locked]
    ];
    h += '<div class="cl-entries">' + ents.map(function (e) {
      return '<button class="cl-entry" data-cl="' + e[0] + '"' + (e[4] ? ' aria-label="' + e[1] + '（加入后可看）"' : '') + '><i' + (e[3] ? ' class="is-on"' : '') + '><img decoding="async" src="' + ic(e[2]) + '" alt="">' +
        (e[4] ? '<span class="lk"><img decoding="async" src="' + ic('entry-lock-badge') + '" alt=""></span>' : '') + '</i>' + e[1] + '</button>';
    }).join('') + '</div>';
    setHTML('clDtTop', h);

    var list = upcomingActs(c);
    el('clDtLatest').hidden = !list.length;
    var actsHTML = list.map(miniCard).join('');
    var actsSame = el('clDtActs')._nnHTML === actsHTML;
    setHTML('clDtActs', actsHTML);
    if (!actsSame) requestAnimationFrame(function () { el('clDtActs').scrollLeft = 0; });   // 内容没变（比如从活动详情返回）就留在刚才滑到的位置
    setHTML('clDtDots', list.length > 1 ? list.map(function (a, i) { return '<i' + (i ? '' : ' class="is-on"') + '></i>'; }).join('') : '');
    el('clDtHint').hidden = list.length < 2;
    el('clDtHintText').textContent = '左右滑动，发现更多' + (c.sport === 'run' ? '夜跑' : '活动') + ' →';
    setHTML('clDtMoments', c.moments.map(function (m, i) {
      return '<button class="cl-moment" data-cl="moment" data-i="' + i + '"><img decoding="async" src="' + m.img + '" alt=""><b>' + esc(m.text) + '</b><span>' + esc(m.who) + '</span></button>';
    }).join(''));
    restrictCheck();
  }
  function restrictCheck() {
    if (role() === 'restricted') setTimeout(function () { if (NN.current() === 'club' && role() === 'restricted') NN.openSheet('clrestrict'); }, reduceMQ.matches ? 60 : 380);
  }

  /* 最新活动横滑：指示点跟着滑动位置走 */
  el('clDtActs').addEventListener('scroll', function () {
    var box = this, i = Math.round(box.scrollLeft / 328);
    Array.prototype.forEach.call(el('clDtDots').children, function (d, k) { d.classList.toggle('is-on', k === i); });
  }, { passive: true });

  /* 往上滑过头图后出现白色标题栏，状态栏换回黑色 */
  var solid = false;
  function setSolid(on) {
    if (on === solid) return;
    solid = on;
    el('clDtHead').classList.toggle('is-solid', on);
    NN.setStatusBar('club', on ? 'dark' : 'light');
  }
  // 滑过顶图（顶图高度 - 标题栏 88px）才换成白色标题栏；顶图高度跟着屏幕变，所以每次量一下
  el('clDtScroll').addEventListener('scroll', function () { setSolid(this.scrollTop > el('clDtCover').parentNode.offsetHeight - 88); }, { passive: true });
  reg('club', function () { renderClub(); }, {
    enter: function () { solid = false; resetPhotoHead('club', 'clDtHead'); restrictCheck(); }
  }, function () { return S.club; });

  /* 被限制访问：底部弹窗，关掉就退出俱乐部页 */
  NN.hooks['sheet-clrestrict'] = { leave: function () { if (NN.current() === 'club') NN.back(); } };

  /* ---------- 6. 演示身份切换（点右上角微信胶囊「···」） ---------- */
  var ROLES = [
    { key: 'owner', label: '主理人', desc: '管理俱乐部、审核入会、发起活动' },
    { key: 'member', label: '成员', desc: '已加入，可以进群聊、报名活动' },
    { key: 'visitor', label: '未加入', desc: '可以浏览公开内容、申请加入' },
    { key: 'pending', label: '申请中', desc: '已提交入会申请，等待主理人审核' },
    { key: 'restricted', label: '被限制访问', desc: '无法查看俱乐部活动、赛事和联系方式' },
    { key: 'removed', label: '被移出俱乐部', desc: '群聊里会显示「已被移出」' }
  ];
  function openRoleSheet() {
    var c = C();
    optSheet({
      title: '演示：切换身份',
      sub: '「' + c.name + '」里你的身份。只在这次演示里生效，刷新后恢复',
      options: ROLES,
      value: role(),
      onPick: function (k) { switchRole(k); }
    });
  }
  function switchRole(k) {
    var c = C(), cur = NN.current();
    var prev = role();
    D.role[c.id] = k;
    bump();
    var tip = { owner: '已切换为主理人', member: '已切换为成员', visitor: '已切换为未加入', pending: '已切换为申请中', restricted: '已切换为被限制访问', removed: '已切换为被移出俱乐部' }[k];
    if (k === 'removed') {
      NN.toast(tip);
      if (cur !== 'clremoved') NN.go('clremoved', (cur === 'club' || cur === 'juniu') ? 'push' : 'replace');
      else rerender();
      return;
    }
    NN.toast(tip);
    if (prev === k) return;
    if (cur === 'juniu' || cur === 'club') { rerender(); return; }
    // 当前页面换了身份还能不能看：不能看就回到俱乐部详情
    var ok = k !== 'restricted' &&
      !(OWNER_ONLY[cur] && k !== 'owner') &&
      !(MEMBER_ONLY[cur] && k !== 'owner' && k !== 'member') &&
      !(cur === 'clmine' && k !== 'member') &&
      !(cur === 'clapplied' && k !== 'pending') &&
      !(cur === 'clpublic' && (k === 'owner' || k === 'member')) &&
      cur !== 'clremoved';
    if (ok) { rerender(); return; }
    backTo('club', 'replace');
  }

  /* 微信胶囊：俱乐部页面里点它，打开演示身份切换（其余页面保持原来的提示） */
  app.addEventListener('click', function (e) {
    if (e.defaultPrevented) return;
    var cap = e.target.closest('.wx-capsule');
    var cur = NN.current();
    if (!cap) return;
    if (CLUB_PAGES[cur]) { e.preventDefault(); e.stopPropagation(); openRoleSheet(); return; }
    // 聚牛 · 俱乐部广场：切换的是「夜行跑步俱乐部」里的身份（广场卡片上的标签跟着变）
    if (cur === 'juniu' && S.juniuTab === 'club') { e.preventDefault(); e.stopPropagation(); S.club = 'night'; openRoleSheet(); return; }
    if (cur === 'clprogress' && NN.club.openReviewDemo) { e.preventDefault(); e.stopPropagation(); NN.club.openReviewDemo(); }
  }, true);

  /* ---------- 7. 点击：所有 data-cl 操作 ---------- */
  var ACTIONS = {
    'jn-all': function () { if (S.juniuTab === 'club') setJuniuTab('all', true); },   // 已经在这一栏时是下拉菜单，见 js/juniu.js
    'jn-club': function () { if (S.juniuTab !== 'club') setJuniuTab('club', true); },
    'open-club': function (t) { openClub(t.getAttribute('data-id')); },
    filter: function () { NN.openSheet('clfilter'); },
    'cf-clear': function () { S.cf = emptyCF(); renderSquare(); },
    go: function (t) { NN.go(t.getAttribute('data-to')); },
    acts: function () { NN.go('clacts'); },
    events: function () { NN.go('clevents'); },
    members: function () { NN.go('clmembers'); },
    album: function () { NN.go('clalbum'); },
    locked: function () { NN.go('clpublic'); },
    rank: function () { NN.toast('活跃榜' + '演示版暂未开放'); },
    moment: function (t) {
      if (!isIn()) { NN.go('clpublic'); return; }
      var m = C().moments[+t.getAttribute('data-i')];
      S.photo = m.at.slice();
      NN.go('clphoto');
    },
    'open-act': function (t) { S.act = t.getAttribute('data-id'); NN.go('clact'); },
    chat: function () { NN.go(role() === 'removed' ? 'clremoved' : 'clchat'); },
    ask: function () { askOwner(); },
    apply: function () { applyJoin(); },
    opt: function (t) { pickOpt(t.getAttribute('data-id')); },
    'opt-ok': confirmOpts,
    'text-ok': textOk,
    'dlg-cancel': function () { var cfg = dlgCfg; closeDialog(); if (cfg && cfg.onCancel) cfg.onCancel(); },
    'dlg-ok': function () { var cfg = dlgCfg; var chk = el('clDialog').querySelector('.chk'); closeDialog(); if (cfg && cfg.onOk) cfg.onOk(!!(chk && chk.classList.contains('is-on'))); },
    'dlg-check': function (t) {
      var on = !t.classList.contains('is-on');
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-checked', String(on));
      if (dlgCfg && dlgCfg.requireCheck) el('clDialog').querySelector('[data-cl="dlg-ok"]').classList.toggle('is-dis', !on);
    },
    'restrict-ok': function () { NN.closeSheet(); },
    'restrict-kefu': function () { NN.closeSheet(true); if (NN.msg && NN.msg.openSupport) NN.msg.openSupport(); else NN.go('kefu'); },
    square: function () { S.juniuTab = 'club'; setJuniuTab('club', false); NN.go('juniu', 'tab'); }
  };
  NN.clubActions = ACTIONS;

  app.addEventListener('click', function (e) {
    if (e.defaultPrevented) return;
    if (S.clubBack && NN.current() === 'club' && e.target.closest('#page-club [data-back]')) {
      e.preventDefault(); e.stopPropagation();
      var to = S.clubBack; S.clubBack = null;
      S.juniuTab = 'club'; setJuniuTab('club', false);
      NN.leave(to);
      return;
    }
    var t = e.target.closest('[data-cl]');
    if (!t || !app.contains(t)) return;
    var fn = ACTIONS[t.getAttribute('data-cl')];
    if (!fn) return;
    e.preventDefault();
    e.stopPropagation();
    bump();
    fn(t, e);
  }, true);
  app.addEventListener('input', function (e) { if (e.target.closest('.cl-page, .cl-sheet')) bump(); }, true);

  /* 弹窗：Esc 关闭；遮罩点击关闭 */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !el('clDialog').hidden) ACTIONS['dlg-cancel']();
  });
  el('clDialog').querySelector('.mask').addEventListener('click', function () { ACTIONS['dlg-cancel'](); });

  /* ---------- 8. 加入流程（申请加入 / 咨询主理人） ---------- */
  function applyJoin() {
    var c = C();
    textSheet({
      title: '申请加入「' + c.name + '」',
      sub: c.settings.needReview ? '主理人审核通过后，你会收到通知' : '这个俱乐部不需要审核，提交后直接加入',
      placeholder: '简单介绍一下自己，例如：配速 6 分左右，周末都有空',
      max: 60,
      okText: '提交申请',
      onOk: function (v) {
        if (!c.settings.needReview) {
          D.role[c.id] = 'member';
          c.joinedAt = NN.clock.full(NN.clock.today);
          c.extraMembers += 1;
          NN.toast('已加入俱乐部', 'ok');
          rerender();
          return;
        }
        D.role[c.id] = 'pending';
        c.myApply = { reason: v || '想和大家一起运动', at: '刚刚' };
        NN.go('clapplied');
      }
    });
  }
  function askOwner() {
    var c = C(), o = ownerOf(c);
    var M = NN.msg;
    if (!M || !M.users || !M.chatWith) { NN.toast(); return; }
    var uid = 'cl-' + c.id;
    if (!M.users[uid]) M.users[uid] = { name: o.name + '（' + c.name + '主理人）', av: 'av-mascot', desc: c.name + ' · 主理人', iFollow: false, fan: false };
    M.chatWith(uid);
  }

  /* ---------- 9. 空闲时预先解码俱乐部图片和图标，第一次进页面不卡 ---------- */
  (function () {
    var files = ['photo-hands.jpg', 'photo-nightrun.jpg', 'photo-shoe.jpg', 'photo-sunrise.jpg', 'photo-track.jpg', 'cover-badminton.jpg', 'cover-tennis.jpg', 'cover-pickle.jpg',
      'mascot-av.webp', 'av-runner.jpg', 'av-tennis.jpg', 'av-hoop.jpg', 'av-racket.jpg', 'card-bg-a.png', 'back-photo.svg', 'back-photo-pressed.svg', 'route-map.svg',
      'entry-act.svg', 'entry-event.svg', 'entry-member.svg', 'entry-album.svg', 'entry-lock-badge.svg', 'cal-10.svg', 'pin-10.svg', 'cal-13.svg', 'pin-13.svg', 'globe-9.svg', 'lock-9.svg',
      'chev-10.svg', 'chev-11.svg', 'chev-16.svg', 'chev-r-16.svg', 'share-16.svg', 'clock-15.svg', 'bag-16.svg', 'gift-16.svg', 'sport-run.svg', 'sport-badminton.svg', 'sport-tennis.svg',
      'sport-pickle.svg', 'sport-basketball.svg', 'sport-football.svg', 'sport-ride.svg', 'sport-frisbee.svg', 'sport-yoga.svg', 'filter-16.svg', 'search-16.svg', 'notice-16.svg', 'smile-20.svg', 'plus-20.svg'];
    var i = 0;
    var idle = window.requestIdleCallback || function (cb) { return setTimeout(function () { cb({ timeRemaining: function () { return 8; } }); }, 60); };
    function next(dl) {
      while (i < files.length && (!dl || dl.timeRemaining() > 4)) {
        var im = new Image();
        im.decoding = 'async';
        im.src = A + files[i++];
        if (im.decode) im.decode().catch(function () {});
        if (!dl) break;
      }
      if (i < files.length) idle(next);
    }
    var started = false, jh = NN.hooks.juniu, oldShow = jh.show;
    jh.show = function (mode) {
      if (oldShow) oldShow.call(jh, mode);
      if (started) return;
      started = true;
      setTimeout(function () { idle(next); }, 300);
    };
  })();

  /* 取消关注前先确认（俱乐部、消息、笔记、社交主页的关注按钮共用）。who：{ name, av } */
  NN.confirmUnfollow = function (who, onOk) {
    dialog({
      title: '确定不再关注？',
      html: '<div class="who">' + (who.av ? '<img decoding="async" class="cl-av" src="' + esc(who.av) + '" alt="">' : '') + '<div><b>' + esc(who.name) + '</b><span>取消后，Ta 的新动态不会再出现在你的关注里</span></div></div>',
      cancelText: '取消', okText: '不再关注', okClass: 'is-pri', focusCancel: true,
      onOk: onOk
    });
  };

  /* ---------- 10. 对外 ---------- */
  NN.club = {
    S: S, D: D, A: A, esc: esc, C: C, role: role, roleOf: roleOf, isOwner: isOwner, isIn: isIn,
    ownerOf: ownerOf, member: member, memberCount: memberCount, adminCount: adminCount, act: act, ev: ev, ic: ic,
    actSigned: actSigned, actCap: actCap, actFull: actFull, actStatus: actStatus, evStatus: evStatus, priceText: priceText,
    reg: reg, R: R, rerender: rerender, el: el, setHTML: setHTML, btn: btn, statusPill: statusPill, visPill: visPill,
    optSheet: optSheet, textSheet: textSheet, dialog: dialog, closeDialog: closeDialog, openClub: openClub,
    setJuniuTab: setJuniuTab, renderSquare: renderSquare, askOwner: askOwner, applyJoin: applyJoin, backTo: backTo,
    bump: bump, resetPhotoHead: resetPhotoHead
  };
})();
