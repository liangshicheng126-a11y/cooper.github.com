/* =========================================================
   俱乐部模块 · 主理人管理：管理首页、更多设置、成员管理、管理成员、入会审核、基本信息、活动与通知
   所有操作在本次打开期间真的生效（人数、名单、开关都会变），刷新恢复示例数据
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var K = NN.club;
  var S = K.S, D = K.D, esc = K.esc, ic = K.ic, el = K.el, setHTML = K.setHTML, btn = K.btn;
  var ACT = NN.clubActions;
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');

  function regionText(c) { return c.province + c.district; }
  function ident(c, sub, right) {
    return '<div class="cl-ident"><span class="lg"><img decoding="async" src="' + c.logo + '" alt=""></span><div class="tx"><b>' + esc(c.name) + '</b><span class="cl-sec">' + esc(sub) + '</span></div>' + (right || '') + '</div>';
  }
  function roleName(m) { return m.role === 'owner' ? '主理人' : m.role === 'admin' ? '管理员' : '成员'; }
  function chev() { return '<img decoding="async" src="' + ic('chev-16') + '" alt="">'; }

  /* ---------- 1. 俱乐部管理 ---------- */
  K.reg('clmanage', function () {
    var c = K.C(), n = c.apply.pending.length;
    var next = c.acts.filter(function (a) { return a.status !== 'draft' && a.status !== 'ended'; })[0];
    var pub = c.acts.filter(function (a) { return a.status !== 'draft'; }).length;
    var h = '<div class="cl-col">';
    h += ident(c, c.sportName + ' · ' + regionText(c), '<button class="home" data-cl="mg-home">查看主页 ›</button>');
    h += '<div class="cl-card cl-stats"><button data-cl="go" data-to="clmm"><b>' + K.memberCount(c) + '</b><span>俱乐部成员</span></button><i></i>' +
      '<button data-cl="mg-active"><b>' + esc(c.activeRate) + '</b><span>本月活跃</span></button><i></i>' +
      '<button data-cl="go" data-to="clacts"><b>' + pub + '</b><span>俱乐部活动</span></button></div>';
    h += '<div class="cl-quick2">' + btn('<img decoding="async" src="' + ic('plus-16') + '" alt="">发起活动', 'is-pri', 'new-act') + btn('<img decoding="async" src="' + ic('plus-16') + '" alt="">发起赛事', 'is-out', 'new-ev') + '</div>';
    h += '<button class="cl-todo" data-cl="go" data-to="clreview"><span class="n">' + n + '</span><span class="tx"><b>待处理</b><span>' +
      (n ? n + ' 条入会申请待审核' : '入会申请已全部处理') + ' · ' + esc(c.weekTodo || '本周 2 场活动') + '</span></span><span class="cl-btn is-xs is-pri">' + (n ? '去处理' : '查看') + '</span></button>';
    if (next) {
      h += '<section class="cl-col g12"><div class="cl-head"><h3>活动速览</h3><button class="more is-sec" data-cl="go" data-to="clacts">全部活动 ›</button></div>' +
        '<button class="cl-card cl-prev" data-cl="open-act" data-id="' + next.id + '"><img decoding="async" src="' + next.cover + '" alt=""><span class="tx"><b>' + esc(next.title) + '</b><span class="cl-sec">' + esc(next.date) + ' ' + esc(next.time.split('–')[0]) + ' · ' + K.actSigned(next) + ' / ' + K.actCap(next) + ' 人</span></span>' + chev() + '</button></section>';
    }
    var tools = [['tool-act', '活动管理', 'clacts'], ['tool-event', '赛事管理', 'clevents'], ['tool-member', '成员管理', 'clmm'], ['tool-review', '入会审核', 'clreview', n],
      ['tool-album', '俱乐部相册', 'clalbum'], ['tool-info', '基本信息', 'clinfo'], ['tool-notify', '活动与通知', 'clnotify'], ['tool-more', '更多设置', 'clmore']];
    h += '<section class="cl-col g12"><div class="cl-head"><h3>管理工具</h3></div><div class="cl-card cl-tools">' + tools.map(function (t) {
      return '<button class="cl-tool" data-cl="go" data-to="' + t[2] + '"><i><img decoding="async" src="' + ic(t[0]) + '" alt="">' + (t[3] ? '<em class="cl-badge">' + t[3] + '</em>' : '') + '</i>' + t[1] + '</button>';
    }).join('') + '</div></section></div>';
    setHTML('clMgBody', h);
  });

  /* ---------- 2. 更多设置 ---------- */
  K.reg('clmore', function () {
    var c = K.C(), st = c.settings;
    var h = '<div class="cl-col">' + ident(c, c.sportName + ' · ' + regionText(c));
    h += '<div class="cl-card cl-sets"><button class="cl-set" data-cl="set-join"><i><img decoding="async" src="' + ic('set-privacy') + '" alt=""></i><span class="tx"><b>入会与隐私</b><span class="cl-sec">新成员如何加入、俱乐部是否可被搜索</span></span>' + chev() + '</button>' +
      '<div class="cl-line"></div><div class="cl-sum2"><button class="r" data-cl="set-join"><span>入会方式</span><b>' + (st.needReview ? '需主理人审核' : '直接加入') + '</b></button>' +
      '<button class="r" data-cl="set-search"><span>可被搜索到</span><b>' + (st.searchable ? '已开启' : '已关闭') + '</b></button></div></div>';
    h += '<div class="cl-card cl-sets"><button class="cl-set" data-cl="set-transfer"><i><img decoding="async" src="' + ic('set-transfer') + '" alt=""></i><span class="tx"><b>转让主理人</b><span class="cl-sec">将俱乐部移交给其他成员管理</span></span>' + chev() + '</button>' +
      '<div class="cl-line"></div><button class="cl-set" data-cl="set-dissolve"><i class="is-bad"><img decoding="async" src="' + ic('set-dissolve') + '" alt=""></i><span class="tx"><b class="is-bad">解散俱乐部</b><span class="cl-sec">解散后活动、相册与群聊将无法恢复</span></span>' + chev() + '</button></div>';
    h += '<p class="cl-note"><img decoding="async" src="' + ic('info-16') + '" alt="">转让或解散需短信验证，解散后无法恢复。</p></div>';
    setHTML('clMoreBody', h);
  });

  /* ---------- 3. 成员管理 ---------- */
  var mmTab = 'all', mmQuery = '', mmSort = 'active', removedName = '';
  function mmRows(c) {
    var list = c.members.filter(function (m) {
      if (mmTab === 'admin' && m.role !== 'admin' && m.role !== 'owner') return false;
      return !mmQuery || m.name.toLowerCase().indexOf(mmQuery.toLowerCase()) >= 0;
    });
    if (mmSort === 'join') list = list.slice().sort(function (a, b) { return (b.order || 0) - (a.order || 0); });
    else list = list.slice().sort(function (a, b) { return (a.role === 'owner' ? -1 : 0) - (b.role === 'owner' ? -1 : 0) || b.month - a.month; });
    if (!list.length) return '<div class="cl-empty"><p>没有找到「' + esc(mmQuery) + '」</p></div>';
    return list.map(function (m) {
      var info = m.role === 'owner' ? '主理人 · ' + m.title : roleName(m) + ' · 本月参加 ' + m.month + ' 次' + (m.restricted ? ' · 已限制访问' : '');
      var op = m.role === 'owner' ? '<span class="cl-tag is-blue">我</span>' : btn('管理', 'is-out', 'mm-open', ' data-id="' + m.id + '"');
      return '<div class="cl-mrow2" data-mid="' + m.id + '"><img decoding="async" class="cl-av" src="' + m.av + '" alt=""><div class="tx"><b>' + esc(m.name) + '</b><span>' + esc(info) + '</span><span>' + esc(m.bio) + '</span></div><span class="op">' + op + '</span></div>';
    }).join('');
  }
  function renderMm(listOnly) {
    var c = K.C(), n = c.apply.pending.length;
    if (listOnly && el('clMmList')) { setHTML('clMmList', mmRows(c)); return; }
    var h = '<div class="cl-col">' + ident(c, K.memberCount(c) + ' 名成员 · ' + K.adminCount(c) + ' 名管理员');
    if (removedName) h += '<div class="cl-card cl-feedback is-in" role="status"><i><img decoding="async" src="' + ic('ok-22') + '" alt=""></i><div class="tx"><b>成员已移出</b><span class="cl-sec">' + esc(removedName) + '将无法在俱乐部群聊发言。</span></div></div>';
    else {
      h += '<div class="cl-seg is-shadow" role="tablist"><button role="tab" class="' + (mmTab === 'all' ? 'is-on' : '') + '" data-cl="mm-tab" data-id="all">全部 ' + K.memberCount(c) + '</button>' +
        '<button role="tab" class="' + (mmTab === 'admin' ? 'is-on' : '') + '" data-cl="mm-tab" data-id="admin">管理员 ' + K.adminCount(c) + '</button>' +
        '<button role="tab" data-cl="go" data-to="clreview">待审核 ' + n + '</button></div>';
    }
    h += '<label class="cl-search is-box"><img decoding="async" src="' + ic('search-18') + '" alt=""><input id="clMmSearch" type="search" placeholder="搜索成员昵称" aria-label="搜索成员昵称" autocomplete="off" value="' + esc(mmQuery) + '"></label>';
    h += '<div class="cl-card cl-mm"><div class="lh"><b>' + (mmTab === 'admin' ? '管理员' : '成员列表') + ' · ' + (mmTab === 'admin' ? K.adminCount(c) + 1 : K.memberCount(c)) + '</b><button data-cl="mm-sort">' + (mmSort === 'join' ? '按加入时间' : '按最近活跃') + ' ▾</button></div><div id="clMmList">' + mmRows(c) + '</div></div>';
    h += '<p class="cl-foot">列表只显示最近活跃的成员，搜索昵称查看全部</p></div>';
    setHTML('clMmBody', h);
  }
  el('page-clmm').addEventListener('input', function (e) {
    if (e.target.id !== 'clMmSearch') return;
    mmQuery = e.target.value.trim();
    renderMm(true);
  });
  K.reg('clmm', function (mode) {
    if (mode === 'push') { mmQuery = ''; mmTab = 'all'; removedName = ''; }
    renderMm();
  }, { leave: function () { removedName = ''; } });

  /* ---------- 4. 管理成员 ---------- */
  function renderMember() {
    var c = K.C(), m = K.member(c, S.mm);
    if (!m) { setHTML('clMemberBody', '<div class="cl-empty"><p>这位成员已不在俱乐部</p></div>'); return; }
    var h = '<div class="cl-col"><div class="cl-card cl-who2"><img decoding="async" class="cl-av" src="' + m.av + '" alt=""><div class="tx"><b>' + esc(m.name) +
      (m.role === 'admin' ? '<span class="cl-tag is-brand">管理员</span>' : '') + (m.restricted ? '<span class="cl-tag is-bad">已限制访问</span>' : '') + '</b>' +
      '<span class="cl-sec">俱乐部' + roleName(m) + ' · ' + esc(m.joined) + ' 加入</span><span class="cl-sec">本月参加 ' + m.month + ' 次 · 累计 ' + m.total + ' 次活动</span></div></div>';
    var ops = [
      ['act-home', '查看主页', '了解TA的运动动态', 'mm-home'],
      ['act-record', '参与记录', '查看 TA 参加过的活动与赛事', 'mm-record'],
      ['act-msg', '发私信', '和成员沟通', 'mm-msg'],
      ['act-admin', m.role === 'admin' ? '取消管理员' : '设为管理员', m.role === 'admin' ? '取消后不能再审核入会、管理活动' : '可协助审核入会、发布与管理活动', 'mm-admin'],
      ['act-limit', m.restricted ? '解除限制' : '限制访问', m.restricted ? '恢复查看俱乐部活动与联系方式' : '禁止查看俱乐部活动与联系方式', 'mm-limit']
    ];
    h += '<h3 class="cl-h16">成员操作</h3><div class="cl-card cl-ops">' + ops.map(function (o) {
      return '<button class="cl-op" data-cl="' + o[3] + '"><i><img decoding="async" src="' + ic(o[0]) + '" alt=""></i><span class="tx"><b>' + o[1] + '</b><span class="cl-sec">' + o[2] + '</span></span>' + chev() + '</button>';
    }).join('') + '</div>';
    h += '<div class="cl-card cl-ops"><button class="cl-op" data-cl="mm-remove"><i class="is-bad"><img decoding="async" src="' + ic('act-remove') + '" alt=""></i><span class="tx"><b class="is-bad">移出俱乐部</b><span class="cl-sec">移出后不可在群聊发言</span></span>' + chev() + '</button></div></div>';
    setHTML('clMemberBody', h);
  }
  K.reg('clmember', renderMember);

  /* ---------- 5. 入会审核 ---------- */
  var rvTab = 'pending';
  function renderReview() {
    var c = K.C(), ap = c.apply;
    var h = '<div class="cl-col">' + ident(c, (ap.pending.length ? ap.pending.length + ' 条申请待处理' : '暂无待处理申请') + ' · ' + (c.settings.needReview ? '需主理人审核' : '无需审核'));
    h += '<div class="cl-seg is-shadow" role="tablist">' + [['pending', '待审核 ' + ap.pending.length], ['approved', '已通过 ' + ap.approved.length], ['rejected', '已拒绝 ' + ap.rejected.length]].map(function (t) {
      return '<button role="tab" aria-selected="' + (t[0] === rvTab) + '" class="' + (t[0] === rvTab ? 'is-on' : '') + '" data-cl="rv-tab" data-id="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div>';
    var list = ap[rvTab];
    var head = rvTab === 'pending' ? '入会申请 · ' + list.length : rvTab === 'approved' ? '已通过 · ' + list.length : '已拒绝 · ' + list.length;
    h += '<div class="cl-card cl-mm" id="clRvCard"><div class="lh"><b>' + head + '</b>' + (rvTab === 'pending' && list.length ? '<button class="is-dark" data-cl="rv-all">全部通过</button>' : '') + '</div>';
    if (!list.length) h += '<div class="cl-empty"><p>' + (rvTab === 'pending' ? '申请都处理完了' : '还没有记录') + '</p></div>';
    h += list.map(function (p, i) {
      if (rvTab === 'pending') {
        return '<div class="cl-apply" data-pid="' + p.id + '"><img decoding="async" class="cl-av" src="' + p.av + '" alt=""><div class="tx"><b>' + esc(p.name) + '</b><span>' + esc(p.from) + '</span><span>申请理由：' + esc(p.reason) + '</span>' +
          '<div class="ops">' + btn('拒绝', 'is-xs is-out', 'rv-no', ' data-id="' + p.id + '"') + btn('通过', 'is-xs is-pri', 'rv-ok', ' data-id="' + p.id + '"') + '</div></div></div>';
      }
      return '<div class="cl-apply"><img decoding="async" class="cl-av" src="' + (p.av || D.MASCOT) + '" alt=""><div class="tx"><b>' + esc(p.name) + '</b><span>' + esc(p.from) + '</span></div>' +
        '<span class="st cl-tag ' + (rvTab === 'approved' ? 'is-ok">已通过' : 'is-bad">已拒绝') + '</span></div>';
    }).join('') + '</div>';
    h += '<button class="cl-foot cl-link-foot" data-cl="go" data-to="clmore">入会方式可在「俱乐部管理 › 更多设置」中修改</button></div>';
    setHTML('clReviewBody', h);
  }
  function decide(id, ok, silent) {
    var c = K.C(), ap = c.apply;
    var p = ap.pending.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    ap.pending = ap.pending.filter(function (x) { return x !== p; });
    var rec = { name: p.name, from: '刚刚' + (ok ? '通过' : '拒绝') + ' · ' + p.from.split(/\s*·\s*/)[0], av: p.av };
    if (ok) {
      ap.approved.unshift(rec);
      c.members.push({ id: 'n' + id, name: p.name, role: 'member', info: '成员 · 新加入', bio: p.reason, av: p.av, joined: NN.clock.md(NN.clock.today), month: 0, total: 0, order: 99 });
    } else ap.rejected.unshift(rec);
    if (!silent) NN.toast(ok ? '已通过' + p.name + '的申请' : '已拒绝' + p.name + '的申请', ok ? 'ok' : '');
  }
  function animateOut(row, done) {
    if (!row || reduceMQ.matches) { done(); return; }
    row.classList.add('is-out');
    setTimeout(done, 220);
  }
  K.reg('clreview', function (mode) { if (mode === 'push') rvTab = 'pending'; renderReview(); });

  /* ---------- 6. 基本信息 ---------- */
  var draft = null, infoErr = '';
  var infoSolid = false;
  function setInfoSolid(on) {
    if (on === infoSolid) return;
    infoSolid = on;
    el('clInfoHead').classList.toggle('is-solid', on);
    NN.setStatusBar('clinfo', on ? 'dark' : 'light');
  }
  el('clInfoScroll').addEventListener('scroll', function () { setInfoSolid(this.scrollTop > 200); }, { passive: true });
  function nameLen(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) n += /[\x00-\xff]/.test(s[i]) ? 0.5 : 1;
    return Math.ceil(n);
  }
  function renderInfo(mode) {
    var c = K.C();
    if (mode !== 'refresh' || !draft) {
      infoErr = '';
      draft = { name: c.name, sport: c.sportName, intro: c.intro.replace(/\n/g, ''), province: c.province, district: c.district, tags: c.tags.slice(), pool: (c.tagPool || []).slice(), cover: c.cover, logo: c.logo };
    }
    el('clInfoCover').src = draft.cover;
    var h = '';
    h += '<div class="cl-card cl-ib-logo"><span class="lg"><img decoding="async" src="' + draft.logo + '" alt=""></span><div class="tx"><b>俱乐部头像</b><span class="cl-sec">建议 400×400，支持 JPG / PNG</span></div><button data-cl="info-logo" aria-label="更换头像"><img decoding="async" src="' + ic('edit-18') + '" alt=""></button></div>';
    h += '<div class="cl-card cl-ib-form"><div class="two"><div class="cl-ib-f" style="flex:1"><div class="h"><label for="clInfoName">名称</label><span id="clInfoNameCnt">' + nameLen(draft.name) + '/10</span></div>' +
      '<div class="cl-ib-in' + (infoErr ? ' cl-is-err' : '') + '"><input id="clInfoName" value="' + esc(draft.name) + '" autocomplete="off"><img decoding="async" src="' + ic('edit-18') + '" alt=""></div>' +
      (infoErr ? '<p class="cl-err" id="clInfoErr" role="alert">' + esc(infoErr) + '</p>' : '') + '</div>' +
      '<div class="cl-ib-f" style="width:132px"><div class="h"><span>运动类型</span></div><button class="cl-ib-in" data-cl="info-sport"><span class="v">' + esc(draft.sport) + '</span><img decoding="async" src="' + ic('edit-18') + '" alt=""></button></div></div>' +
      '<div class="cl-line"></div><div class="cl-ib-f cl-ib-intro"><div class="h"><label for="clInfoIntro">简介</label></div><textarea id="clInfoIntro" rows="2" maxlength="500">' + esc(draft.intro) + '</textarea><span class="c" id="clInfoIntroCnt">' + draft.intro.length + '/500</span></div>' +
      '<div class="cl-line"></div><button class="cl-ib-region" data-cl="info-region"><b>所在地区</b><span>' + esc(draft.province + ' · ' + draft.district) + '</span><img decoding="async" src="' + ic('chev-16') + '" alt=""></button></div>';
    var chips = draft.tags.map(function (t) { return '<button class="cl-chip is-on" data-cl="info-tag" data-t="' + esc(t) + '" aria-pressed="true">' + esc(t) + '</button>'; }).join('') +
      draft.pool.filter(function (t) { return draft.tags.indexOf(t) < 0; }).map(function (t) { return '<button class="cl-chip" data-cl="info-tag" data-t="' + esc(t) + '" aria-pressed="false">' + esc(t) + '</button>'; }).join('');
    h += '<div class="cl-card cl-ib-tags"><div class="h"><span class="t">俱乐部标签</span><span>最多 5 个</span></div><div class="cl-chips" id="clInfoChips">' + chips +
      '<button class="cl-chip is-add" data-cl="info-tag-add">+ 自定义</button><span class="cl-sec">最多 8 个字</span></div></div>';
    setHTML('clInfoBody', h);
  }
  el('page-clinfo').addEventListener('input', function (e) {
    if (!draft) return;
    if (e.target.id === 'clInfoName') {
      draft.name = e.target.value;
      var n = nameLen(draft.name);
      var cnt = el('clInfoNameCnt');
      cnt.textContent = n + '/10';
      cnt.classList.toggle('cl-red', n > 10);
      if (infoErr) { infoErr = ''; var er = el('clInfoErr'); if (er) er.remove(); e.target.parentNode.classList.remove('cl-is-err'); }
    } else if (e.target.id === 'clInfoIntro') {
      draft.intro = e.target.value;
      el('clInfoIntroCnt').textContent = draft.intro.length + '/500';
    } else if (e.target.classList.contains('cl-chip-in')) {
      // 自定义标签输入框
    }
  });
  el('page-clinfo').addEventListener('keydown', function (e) {
    if (e.target.classList.contains('cl-chip-in') && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addCustomTag(e.target); }
  });
  function addCustomTag(inp) {
    var v = inp.value.trim();
    if (!v) { renderInfo('refresh'); return; }
    if (v.length > 8) { NN.toast('标签最多 8 个字'); return; }
    if (draft.tags.indexOf(v) >= 0) { NN.toast('已经有这个标签了'); return; }
    if (draft.tags.length >= 5) { NN.toast('最多选 5 个标签'); return; }
    draft.tags.push(v);
    renderInfo('refresh');
  }
  K.reg('clinfo', renderInfo, { enter: function () { infoSolid = false; K.resetPhotoHead('clinfo', 'clInfoHead'); } });

  /* ---------- 7. 活动与通知 ---------- */
  K.reg('clnotify', function () {
    var st = K.C().settings;
    function sw(key, on, label) { return '<span class="cl-switch' + (on ? ' is-on' : '') + '" role="switch" aria-checked="' + !!on + '" aria-label="' + label + '"></span>'; }
    var rows1 = [
      ['n-wallet', '默认 AA 制', '费用默认按参加人数分摊', sw('aa', st.aa, '默认 AA 制'), 'nf-aa'],
      ['n-clock', '默认报名截止时间', st.deadline, '<span class="jump"><img decoding="async" src="' + ic('chev-16') + '" alt=""></span>', 'nf-deadline']
    ];
    var rows2 = [
      ['n-user', '新成员加入通知', '有人加入俱乐部时通知', 'nNew'], ['n-note', '活动报名通知', '收到新的活动报名时通知', 'nSign'],
      ['n-clock', '活动开始提醒', '活动开始前发送提醒', 'nStart'], ['n-trophy', '赛事结果通知', '赛事成绩公布后通知', 'nResult']
    ];
    function row(r, action) { return '<button class="cl-nf-row" data-cl="' + action + '"><img decoding="async" src="' + ic(r[0]) + '" alt=""><span class="tx">' + r[1] + '<span>' + esc(r[2]) + '</span></span>' + r[3] + '</button>'; }
    var h = '<div class="cl-nf">' +
      '<section class="cl-nf-grp"><div class="gh"><b>默认活动设置</b><span class="cl-sec">创建活动时可单独调整，适用于俱乐部新活动</span></div><div class="cl-nf-card">' + rows1.map(function (r) { return row(r, r[4]); }).join('') + '</div></section>' +
      '<section class="cl-nf-grp"><div class="gh"><b>通知设置</b><span class="cl-sec">俱乐部整体通知，帮助成员及时了解动态</span></div><div class="cl-nf-card">' + rows2.map(function (r) {
        return row([r[0], r[1], r[2], sw(r[3], st[r[3]], r[1])], 'nf-toggle" data-k="' + r[3]);
      }).join('') + '</div></section>' +
      '<p class="cl-foot">修改后自动保存，仅对之后发布的活动生效</p></div>';
    setHTML('clNotifyBody', h);
  });

  /* ---------- 8. 操作 ---------- */
  var more = {
    'mg-home': function () { K.backTo('club'); },
    'mg-active': function () { NN.toast('本月有 ' + K.C().activeRate + ' 的成员参加过活动'); },
    'set-join': function () {
      var c = K.C();
      K.optSheet({
        title: '入会方式', sub: '新成员如何加入俱乐部', value: c.settings.needReview ? 'review' : 'free',
        options: [{ key: 'review', label: '需主理人审核', desc: '提交申请后，主理人或管理员审核通过才能加入' }, { key: 'free', label: '直接加入', desc: '无需审核，点「申请加入」后立即成为成员' }],
        onPick: function (k) { c.settings.needReview = k === 'review'; NN.toast('已保存', 'ok'); K.rerender(); }
      });
    },
    'set-search': function () {
      var c = K.C();
      K.optSheet({
        title: '可被搜索到', sub: '关闭后，只能通过邀请链接找到俱乐部', value: c.settings.searchable ? 'on' : 'off',
        options: [{ key: 'on', label: '开启', desc: '其他用户可以在俱乐部广场和搜索里看到' }, { key: 'off', label: '关闭', desc: '只有收到邀请的人能找到' }],
        onPick: function (k) { c.settings.searchable = k === 'on'; NN.toast('已保存', 'ok'); K.rerender(); }
      });
    },
    'set-transfer': function () {
      var c = K.C();
      var cands = c.members.filter(function (m) { return m.role !== 'owner'; });
      K.optSheet({
        title: '转让主理人', sub: '选择接手的成员，转让后你会成为普通成员',
        options: cands.map(function (m) { return { key: m.id, label: m.name, desc: m.info }; }), value: null,
        onPick: function (id) {
          var m = K.member(c, id);
          K.dialog({
            title: '转让给' + m.name + '？', text: '转让后' + m.name + '成为主理人，你将不能再管理俱乐部。演示版已跳过短信验证。', okText: '确认转让', danger: true,
            onOk: function () {
              var o = K.ownerOf(c);
              o.role = 'member'; o.info = '成员 · ' + o.title;
              m.role = 'owner'; m.title = m.title || '主理人'; m.info = '主理人 · ' + (m.info.split(' · ')[1] || '新任主理人');
              D.role[c.id] = 'member';
              NN.toast('已转让主理人给' + m.name, 'ok');
              K.backTo('club', 'replace');
            }
          });
        }
      });
    },
    'set-dissolve': function () {
      var c = K.C();
      K.dialog({
        title: '解散「' + c.name + '」？', text: '解散后活动、相册与群聊将无法恢复，成员会收到通知。演示版已跳过短信验证，刷新页面可恢复演示数据。',
        check: '我已了解解散后无法恢复', requireCheck: true, okText: '解散俱乐部', danger: true,
        onOk: function () {
          c.dissolved = true;
          D.role[c.id] = 'visitor';
          NN.toast('俱乐部已解散');
          ACT.square();
        }
      });
    },
    'mm-tab': function (t) { mmTab = t.getAttribute('data-id'); renderMm(); },
    'mm-sort': function () {
      K.optSheet({
        title: '排序方式', value: mmSort, options: [{ key: 'active', label: '按最近活跃' }, { key: 'join', label: '按加入时间' }],
        onPick: function (k) { mmSort = k; renderMm(); }
      });
    },
    'mm-open': function (t) { S.mm = t.getAttribute('data-id'); removedName = ''; NN.go('clmember'); },
    'mm-home': function () { NN.toast('成员主页' + '演示版暂未开放'); },
    'mm-record': function () {
      var m = K.member(K.C(), S.mm);
      K.textSheet({ title: m.name + '的参与记录', readOnly: true, okText: '知道了', value: '本月参加 ' + m.month + ' 次 · 累计 ' + m.total + ' 次活动\n最近参加：追着晚风，跑过西岸（' + D.pastDay.act + '）\n最近赛事：月度 5KM · 跑出新纪录（' + D.pastDay.ev + '）' });
    },
    'mm-msg': function () {
      var c = K.C(), m = K.member(c, S.mm), M = NN.msg;
      if (!M || !M.users || !M.chatWith) { NN.toast(); return; }
      var uid = 'cl-' + c.id + '-' + m.id;
      if (!M.users[uid]) M.users[uid] = { name: m.name, av: 'av-mascot', desc: c.name + ' · ' + roleName(m), iFollow: false, fan: false };
      M.chatWith(uid);
    },
    'mm-admin': function () {
      var c = K.C(), m = K.member(c, S.mm), on = m.role !== 'admin';
      K.dialog({
        title: on ? '设' + m.name + '为管理员？' : '取消' + m.name + '的管理员？',
        text: on ? '管理员可以协助审核入会、发布与管理活动。' : '取消后 TA 将变回普通成员。',
        okText: on ? '设为管理员' : '取消管理员', danger: !on,
        onOk: function () {
          m.role = on ? 'admin' : 'member';
          m.info = (on ? '管理员' : '成员') + ' · ' + (m.info.split(' · ')[1] || '');
          NN.toast(on ? '已设为管理员' : '已取消管理员', 'ok');
          renderMember();
        }
      });
    },
    'mm-limit': function () {
      var c = K.C(), m = K.member(c, S.mm), on = !m.restricted;
      K.dialog({
        title: on ? '限制' + m.name + '访问？' : '解除对' + m.name + '的限制？',
        text: on ? '限制后 TA 无法查看俱乐部活动、赛事和联系方式，但仍是成员。' : '解除后 TA 可以正常查看俱乐部内容。',
        okText: on ? '限制访问' : '解除限制', danger: on,
        onOk: function () { m.restricted = on; NN.toast(on ? '已限制访问' : '已解除限制', 'ok'); renderMember(); }
      });
    },
    'mm-remove': function () {
      var c = K.C(), m = K.member(c, S.mm);
      K.dialog({
        title: '确认移出' + m.name + '？',
        html: '<div class="who"><img decoding="async" class="cl-av" src="' + m.av + '" alt=""><div><b>' + esc(m.name) + '</b><span>' + esc(c.name) + roleName(m) + '</span></div></div>',
        text: '移出后，对方将无法在俱乐部群聊发言。', check: '同时禁止对方再次申请加入', okText: '确认移出', danger: true,
        onOk: function (ban) {
          c.members = c.members.filter(function (x) { return x !== m; });
          if (ban) c.banned = (c.banned || []).concat([m.name]);
          removedName = m.name;
          NN.back();
        }
      });
    },
    'rv-tab': function (t) { rvTab = t.getAttribute('data-id'); renderReview(); },
    'rv-ok': function (t) { var id = t.getAttribute('data-id'); animateOut(t.closest('.cl-apply'), function () { decide(id, true); renderReview(); }); },
    'rv-no': function (t) {
      var id = t.getAttribute('data-id'), p = K.C().apply.pending.filter(function (x) { return x.id === id; })[0];
      K.dialog({ title: '拒绝' + p.name + '的申请？', text: '对方会收到「未通过」的通知，之后仍可以重新申请。', okText: '拒绝', danger: true, onOk: function () { decide(id, false); renderReview(); } });
    },
    'rv-all': function () {
      var c = K.C(), n = c.apply.pending.length;
      K.dialog({
        title: '全部通过 ' + n + ' 条申请？', text: '通过后，他们会立即成为俱乐部成员。', okText: '全部通过',
        onOk: function () { c.apply.pending.slice().forEach(function (p) { decide(p.id, true, true); }); NN.toast('已通过 ' + n + ' 条申请', 'ok'); renderReview(); }
      });
    },
    'info-cover': function () {
      var c = K.C(), opts = [];
      c.album.forEach(function (g) { g.photos.forEach(function (p) { opts.push({ key: p.src, label: p.title, desc: g.title }); }); });
      [D.A + 'photo-hands.jpg', D.A + 'photo-nightrun.jpg'].forEach(function (src) { if (!opts.some(function (o) { return o.key === src; })) opts.push({ key: src, label: '默认封面', desc: '牛牛运动提供' }); });
      K.optSheet({ title: '更换封面', sub: '从俱乐部相册里选一张', options: opts, value: draft.cover, onPick: function (k) { draft.cover = k; el('clInfoCover').src = k; } });
    },
    'info-logo': function () { NN.toast('上传头像' + '演示版暂未开放'); },
    'info-sport': function () {
      K.optSheet({
        title: '运动类型', value: draft.sport, options: ['跑步', '羽毛球', '网球', '匹克球', '篮球', '飞盘'].map(function (s) { return { key: s, label: s }; }),
        onPick: function (k) { draft.sport = k; renderInfo('refresh'); }
      });
    },
    'info-region': function () {
      K.optSheet({
        title: '所在地区', sub: '上海市', value: draft.district,
        options: ['徐汇区', '浦东新区', '静安区', '黄浦区', '长宁区', '闵行区', '杨浦区'].map(function (s) { return { key: s, label: '上海市 · ' + s }; }),
        onPick: function (k) { draft.district = k; renderInfo('refresh'); }
      });
    },
    'info-tag': function (t) {
      var v = t.getAttribute('data-t'), i = draft.tags.indexOf(v);
      if (i >= 0) { draft.tags.splice(i, 1); if (draft.pool.indexOf(v) < 0) draft.pool.push(v); }
      else if (draft.tags.length >= 5) { NN.toast('最多选 5 个标签'); return; }
      else draft.tags.push(v);
      renderInfo('refresh');
    },
    'info-tag-add': function (t) {
      if (draft.tags.length >= 5) { NN.toast('最多选 5 个标签'); return; }
      var inp = document.createElement('input');
      inp.className = 'cl-chip-in';
      inp.maxLength = 8;
      inp.placeholder = '输入标签，回车添加';
      inp.setAttribute('aria-label', '自定义标签');
      t.replaceWith(inp);
      inp.focus();
      inp.addEventListener('blur', function () { if (inp.isConnected) addCustomTag(inp); });
    },
    'info-save': function () {
      var c = K.C(), name = (draft.name || '').trim();
      if (!name || nameLen(name) > 10) {
        infoErr = !name ? '俱乐部名称不能为空' : '名称最多 10 个字，现在是 ' + nameLen(name) + ' 个字';
        renderInfo('refresh');
        var inp = el('clInfoName');
        if (inp) { inp.scrollIntoView({ block: 'center' }); inp.focus({ preventScroll: true }); }
        return;
      }
      if (!draft.tags.length) { NN.toast('至少选 1 个标签'); return; }
      c.name = name; c.sportName = draft.sport; c.intro = draft.intro; c.province = draft.province; c.district = draft.district;
      c.tags = draft.tags.slice(); c.tagPool = draft.pool.slice(); c.cover = draft.cover;
      NN.toast('已保存修改', 'ok');
      NN.back();
    },
    'nf-aa': function () { var st = K.C().settings; st.aa = !st.aa; NN.toast(st.aa ? '已开启默认 AA 制' : '已关闭默认 AA 制'); K.rerender(); },
    'nf-deadline': function () {
      var st = K.C().settings;
      K.optSheet({
        title: '默认报名截止时间', value: st.deadline,
        options: ['活动前 1 小时', '活动前 3 小时', '活动前 12 小时', '活动前 1 天'].map(function (s) { return { key: s, label: s }; }),
        onPick: function (k) { st.deadline = k; NN.toast('已保存', 'ok'); K.rerender(); }
      });
    },
    'nf-toggle': function (t) { var st = K.C().settings, k = t.getAttribute('data-k'); st[k] = !st[k]; K.rerender(); }
  };
  for (var k in more) ACT[k] = more[k];
})();
