/* =========================================================
   俱乐部模块 · 主理人注册 → 创建俱乐部 → 提交成功 → 审核进度（审核中 / 通过 / 未通过）
   审核结果在「审核进度」页点右上角胶囊切换（演示）
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN;
  var K = NN.club;
  var S = K.S, D = K.D, esc = K.esc, ic = K.ic, el = K.el, setHTML = K.setHTML, btn = K.btn;
  var ACT = NN.clubActions;
  var R = D.reg;
  R.verified = false;
  R.logoSet = false;

  var STARS = ['白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座', '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座'];
  var MBTI = ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'];
  var PTAGS = ['夜跑', '晨跑', '马拉松', '越野跑', '羽毛球', '网球', '社交达人', '新手教练'];
  var CTAGS = ['新手友好', '滨江夜跑', '不卷配速', '周末局', '教练带练'];
  var REGIONS = ['徐汇区', '浦东新区', '静安区', '黄浦区', '长宁区', '闵行区', '杨浦区'];

  function nameLen(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) n += /[\x00-\xff]/.test(s[i]) ? 0.5 : 1;
    return Math.ceil(n);
  }
  var E = {};   // 表单错误：贴着出错的格子显示
  function errP(key) { return E[key] ? '<p class="cl-err" id="clErr-' + key + '" role="alert">' + esc(E[key]) + '</p>' : ''; }
  function errCls(key) { return E[key] ? ' is-err' : ''; }
  function clearErr(key, box) {
    if (!E[key]) return;
    delete E[key];
    var p = el('clErr-' + key);
    if (p) p.remove();
    if (box) box.classList.remove('is-err');
  }
  function showErrs(errs, render) {
    E = errs;
    render();
    var first = Object.keys(errs)[0];
    var node = first && el('clErr-' + first);
    if (node) {
      node.scrollIntoView({ block: 'center', behavior: reduce() ? 'auto' : 'smooth' });
      var inp = node.parentNode.querySelector('input, textarea');
      if (inp) inp.focus({ preventScroll: true });
    }
  }
  function reduce() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function field(label, inner, id) {
    return '<div class="cl-field">' + (id ? '<label for="' + id + '">' + label + '</label>' : '<span class="lab">' + label + '</span>') + inner + '</div>';
  }
  function pick(action, val, ph) {
    return '<button class="cl-input" data-cl="' + action + '">' + (val ? '<span class="val">' + esc(val) + '</span>' : '<span class="val ph">' + ph + '</span>') + '<img decoding="async" src="' + ic('chev-16') + '" alt=""></button>';
  }

  /* ---------- 1. 主理人注册 ---------- */
  function renderReg() {
    var p = R.profile;
    var h = '<div class="cl-col"><div class="cl-reg-hero"><h1>人人都可以是运动主理人</h1><p class="cl-sec">从一次相约开始，和运动同好一起出发。</p></div>';
    h += '<div class="cl-card cl-form"><h3>主理人资料</h3>' +
      '<button class="cl-verify' + errCls('verify') + '" data-cl="reg-verify"><span class="tx"><b>实名认证</b><span class="cl-sec">' + (R.verified ? '已认证 · 姓名与身份证号已自动填入' : '认证后自动填入姓名与身份证号') + '</span></span>' +
      (R.verified ? '<b class="is-ok">已认证</b>' : '<b>去认证</b><img decoding="async" src="' + ic('chev-r-16') + '" alt="">') + '</button>' + errP('verify') +
      '<p class="cl-sec">以下信息已从你的个人资料带入，可直接修改</p>' +
      field('昵称', '<div class="cl-input' + errCls('nick') + '"><input id="clRegNick" maxlength="16" value="' + esc(p.nick) + '" placeholder="请输入昵称" autocomplete="off"></div>' + errP('nick'), 'clRegNick') +
      field('性别', pick('reg-gender', p.gender, '请选择性别')) +
      field('手机号', '<div class="cl-input' + errCls('phone') + '"><input id="clRegPhone" inputmode="tel" maxlength="11" value="' + esc(p.phone) + '" placeholder="例如 13800001234" autocomplete="off"></div>' + errP('phone'), 'clRegPhone') +
      field('星座（选填）', pick('reg-star', p.star, '请选择星座')) +
      field('MBTI（选填）', pick('reg-mbti', p.mbti, '请选择 MBTI')) +
      field('标签（选填）', pick('reg-tags', p.tags.join('、'), '选择你的运动或个性标签')) + '</div>';
    h += '<p class="cl-foot">下一步可以创建俱乐部，也可以跳过直接提交。</p></div>';
    setHTML('clRegBody', h);
    setHTML('clRegDock', btn('下一步：创建俱乐部', 'is-l is-pri is-full', 'reg-next'));
  }
  el('page-clreg').addEventListener('input', function (e) {
    if (e.target.id === 'clRegNick') { R.profile.nick = e.target.value; clearErr('nick', e.target.parentNode); }
    if (e.target.id === 'clRegPhone') { R.profile.phone = e.target.value; clearErr('phone', e.target.parentNode); }
  });
  K.reg('clreg', function (m) { if (m === 'push') E = {}; renderReg(); });

  /* ---------- 2. 创建俱乐部 ---------- */
  function renderCreate() {
    var c = R.club;
    var n = nameLen(c.name || '');
    var chips = CTAGS.filter(function (t) { return c.tags.indexOf(t) >= 0; }).concat(c.tags.filter(function (t) { return CTAGS.indexOf(t) < 0; }))
      .map(function (t) { return '<button class="cl-chip is-on" data-cl="cr-tag" data-t="' + esc(t) + '" aria-pressed="true">' + esc(t) + '</button>'; }).join('') +
      CTAGS.filter(function (t) { return c.tags.indexOf(t) < 0; }).map(function (t) { return '<button class="cl-chip" data-cl="cr-tag" data-t="' + esc(t) + '" aria-pressed="false">' + esc(t) + '</button>'; }).join('');
    var h = '<div class="cl-col"><p class="cl-tip">选填：注册成为主理人无需创建俱乐部，可跳过直接提交。</p>';
    h += '<div class="cl-card cl-form is-14">' +
      field('俱乐部名称', '<div class="cl-input' + (n > 10 || E.name ? ' is-err' : '') + '" id="clCrNameBox"><input id="clCrName" value="' + esc(c.name) + '" placeholder="请输入俱乐部名称" autocomplete="off"><span class="cnt" id="clCrNameCnt">' + n + '/10</span></div>' + errP('name') +
        '<p class="cl-sec">最多 10 个字（含「俱乐部」三个字，也可以不加）<br>英文每 2 个字母算 1 个字</p>', 'clCrName') +
      field('俱乐部人数', '<div class="cl-input' + errCls('size') + '"><input id="clCrSize" inputmode="numeric" maxlength="5" value="' + esc(c.size) + '" placeholder="请输入当前俱乐部人数" autocomplete="off"></div>' + errP('size'), 'clCrSize') +
      '<div class="cl-two">' + field('运动类型', pick('cr-sport', c.sport, '请选择')) + field('所在地区', pick('cr-region', c.region, '请选择')) + '</div>' +
      field('俱乐部简介', '<div class="cl-input"><textarea id="clCrIntro" rows="2" maxlength="60" placeholder="一句话介绍你的俱乐部">' + esc(c.intro) + '</textarea></div>', 'clCrIntro') +
      field('俱乐部标签', '<div class="cl-chips">' + chips + '<button class="cl-chip is-add" data-cl="cr-tag-add">自定义+</button></div>') + '</div>';
    h += '<button class="cl-card cl-upload" data-cl="cr-logo"><i>' + (R.logoSet ? '<img decoding="async" class="is-pic" src="' + D.MASCOT + '" alt="">' : '<img decoding="async" src="' + ic('upload-22') + '" alt="">') + '</i>' +
      '<span class="tx"><b>俱乐部头像与封面</b><span class="cl-sec">' + (R.logoSet ? '已选择，可以点这里更换' : '选择清晰的俱乐部标识') + '</span></span><img decoding="async" src="' + ic('chev-16') + '" alt=""></button></div>';
    setHTML('clCreateBody', h);
    setHTML('clCreateDock', '<div class="row">' + btn('跳过，直接提交', 'is-l is-out', 'cr-skip') + btn('提交审核', 'is-l is-pri', 'cr-submit') + '</div>');
  }
  el('page-clcreate').addEventListener('input', function (e) {
    var c = R.club;
    if (e.target.id === 'clCrName') {
      c.name = e.target.value;
      var n = nameLen(c.name);
      el('clCrNameCnt').textContent = n + '/10';
      clearErr('name');
      el('clCrNameBox').classList.toggle('is-err', n > 10);
    }
    if (e.target.id === 'clCrSize') { e.target.value = e.target.value.replace(/\D/g, ''); c.size = e.target.value; clearErr('size', e.target.parentNode); }
    if (e.target.id === 'clCrIntro') c.intro = e.target.value;
  });
  el('page-clcreate').addEventListener('keydown', function (e) {
    if (e.target.classList.contains('cl-chip-in') && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addTag(e.target); }
  });
  function addTag(inp) {
    var v = inp.value.trim(), c = R.club;
    if (v && v.length <= 8 && c.tags.indexOf(v) < 0 && c.tags.length < 5) c.tags.push(v);
    else if (v.length > 8) NN.toast('标签最多 8 个字');
    else if (c.tags.length >= 5) NN.toast('最多选 5 个标签');
    renderCreate();
  }
  K.reg('clcreate', function (m) { if (m === 'push') E = {}; renderCreate(); });

  /* ---------- 3. 提交成功 / 4. 审核进度 ---------- */
  function clubCard(tag) {
    var c = R.club, p = R.profile;
    if (R.skipped) {
      return '<div class="cl-card cl-made"><div class="r"><span class="lg"><img decoding="async" src="' + D.MASCOT + '" alt=""></span><div class="tx"><div class="nm"><b>' + esc(p.nick || '主理人') + '</b>' + tag + '</div>' +
        '<span class="cl-sec">主理人申请 · ' + esc(p.gender || '未填写性别') + ' · ' + esc(p.phone) + '</span></div></div><div class="cl-line"></div><p class="cl-sec">暂未创建俱乐部，审核通过后可以随时创建</p></div>';
    }
    var sub = ['上海', c.sport].concat(c.tags.slice(0, 1)).join(' · ');
    return '<div class="cl-card cl-made"><div class="r"><span class="lg"><img decoding="async" src="' + D.MASCOT + '" alt=""></span><div class="tx"><div class="nm"><b>' + esc((c.name || '').trim() || '夜行跑步俱乐部') + '</b>' + tag + '</div>' +
      '<span class="cl-sec">' + esc(sub) + '</span></div></div><div class="cl-line"></div><p class="cl-sec">' + esc(c.intro || '把城市跑成我们的主场') + '</p></div>';
  }
  K.reg('clsubmitted', function () {
    setHTML('clSubBody', '<div class="cl-col"><div class="cl-big"><i><img decoding="async" src="' + ic('check-36') + '" alt=""></i><h1>已提交，等待审核</h1><p>预计 1 个工作日内完成审核，结果会通过服务通知告诉你</p></div>' +
      clubCard('<span class="cl-tag is-warn">审核中</span>') + btn('邀请运动伙伴', 'is-l is-out is-full', 'share') + '</div>');
    setHTML('clSubDock', btn('查看审核进度', 'is-l is-pri is-full', 'reg-progress'));
  });

  function step(state, title, sub, last) {
    var iconName = { done: 'step-done', cur: 'step-current', pend: 'step-pending', fail: 'step-fail' }[state];
    var cls = state === 'pend' ? ' class="is-pend"' : state === 'fail' ? ' class="is-bad"' : '';
    return '<div class="cl-step"><span class="nd"><img decoding="async" src="' + ic(iconName) + '" alt="">' + (last ? '' : '<s class="' + (state === 'done' ? 'is-on' : '') + '"></s>') + '</span><span class="tx"><b' + cls + '>' + title + '</b><span>' + sub + '</span></span></div>';
  }
  function nowText() { var C = NN.clock, t = C.now(); return C.cn(C.today) + ' ' + ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2); }
  function renderProgress() {
    var st = R.state === 'none' ? 'review' : R.state;
    if (!R.submittedAt) R.submittedAt = nowText();
    if (st !== 'review' && !R.reviewedAt) R.reviewedAt = nowText();
    var big, steps, tag, dock;
    if (st === 'pass') {
      big = '<div class="cl-big"><i><img decoding="async" src="' + ic('check-36') + '" alt=""></i><h1>审核通过</h1><p>恭喜成为主理人，现在可以管理俱乐部、发布活动了</p></div>';
      steps = step('done', '提交申请', R.submittedAt + ' · 主理人资料与俱乐部信息已提交') + step('done', '平台审核', '审核已完成 · ' + R.reviewedAt) + step('done', '审核通过', R.reviewedAt + ' · 你已成为主理人', true);
      tag = '<span class="cl-tag is-ok">已通过</span>';
      dock = btn(R.skipped ? '去创建俱乐部' : '进入我的俱乐部', 'is-l is-pri is-full', R.skipped ? 'reg-create-now' : 'reg-enter');
    } else if (st === 'fail') {
      big = '<div class="cl-big"><i class="is-bad"><img decoding="async" src="' + ic('alert-36') + '" alt=""></i><h1>审核未通过</h1><p>请根据驳回原因修改资料后重新提交</p></div>';
      steps = step('done', '提交申请', R.submittedAt + ' · 主理人资料与俱乐部信息已提交') + step('done', '平台审核', '审核已完成 · ' + R.reviewedAt) + step('fail', '审核未通过', R.reviewedAt + ' · 修改后可重新提交', true) +
        '<div class="cl-reject"><b>驳回原因</b><span>' + (R.skipped ? '主理人资料不完整，请补充性别并完成实名认证。' : '俱乐部头像不清晰，请重新上传清晰的俱乐部标识。') + '</span></div>';
      tag = '<span class="cl-tag is-bad">未通过</span>';
      dock = btn('修改并重新提交', 'is-l is-pri is-full', 'reg-redo');
    } else {
      big = '<div class="cl-big"><i><img decoding="async" src="' + ic('clock-36') + '" alt=""></i><h1>平台审核中</h1><p>预计 1 个工作日内完成审核，结果会通过服务通知告诉你</p></div>';
      steps = step('done', '提交申请', R.submittedAt + ' · 主理人资料与俱乐部信息已提交') + step('cur', '平台审核', '审核中，预计 1 个工作日内完成') + step('pend', '审核结果', '结果会通过服务通知告诉你', true);
      tag = '<span class="cl-tag is-warn">审核中</span>';
      dock = btn('返回首页', 'is-l is-pri is-full', 'reg-exit');
    }
    setHTML('clProgBody', '<div class="cl-col">' + big + '<div class="cl-card cl-steps"><h3>审核进度</h3>' + steps + '</div>' + clubCard(tag) +
      '<p class="cl-foot">演示：点右上角「···」可以切换审核结果</p></div>');
    setHTML('clProgDock', dock);
  }
  K.reg('clprogress', renderProgress);
  K.openReviewDemo = function () {
    K.optSheet({
      title: '演示：审核结果', sub: '真实流程由平台审核，这里可以直接切换看看三种结果', value: R.state === 'none' ? 'review' : R.state,
      options: [{ key: 'review', label: '审核中', desc: '等待平台审核' }, { key: 'pass', label: '审核通过', desc: '成为主理人，可以进入我的俱乐部' }, { key: 'fail', label: '审核未通过', desc: '查看驳回原因，修改后重新提交' }],
      onPick: function (k) { R.state = k; renderProgress(); }
    });
  };

  /* ---------- 5. 操作 ---------- */
  function submit(skip) {
    var c = R.club;
    if (!skip) {
      var n = nameLen((c.name || '').trim()), errs = {};
      if (!n) errs.name = '请输入俱乐部名称';
      else if (n > 10) errs.name = '名称最多 10 个字，现在是 ' + n + ' 个字，删掉一些再提交';
      if (!c.size) errs.size = '请输入俱乐部人数，例如 30';
      if (Object.keys(errs).length) { showErrs(errs, renderCreate); return; }
    }
    E = {};
    R.skipped = !!skip;
    R.state = 'review';
    R.submittedAt = nowText();
    R.reviewedAt = '';
    NN.go('clsubmitted', 'replace');
  }
  var more = {
    create: function () { NN.go(R.state === 'none' ? 'clreg' : 'clprogress'); },
    'reg-verify': function () {
      if (R.verified) { NN.toast('已完成实名认证'); return; }
      K.dialog({ title: '实名认证', text: '演示版：点「一键认证」直接完成，不会上传任何证件信息。', okText: '一键认证', onOk: function () { R.verified = true; delete E.verify; NN.toast('实名认证成功', 'ok'); renderReg(); } });
    },
    'reg-gender': function () { K.optSheet({ title: '性别', value: R.profile.gender, options: ['男', '女', '不展示'].map(function (s) { return { key: s, label: s }; }), onPick: function (k) { R.profile.gender = k; renderReg(); } }); },
    'reg-star': function () { K.optSheet({ title: '星座（选填）', value: R.profile.star, options: STARS.map(function (s) { return { key: s, label: s }; }), onPick: function (k) { R.profile.star = k; renderReg(); } }); },
    'reg-mbti': function () { K.optSheet({ title: 'MBTI（选填）', value: R.profile.mbti, options: MBTI.map(function (s) { return { key: s, label: s }; }), onPick: function (k) { R.profile.mbti = k; renderReg(); } }); },
    'reg-tags': function () {
      K.optSheet({ title: '标签（选填）', sub: '最多选 3 个', multi: true, max: 3, value: R.profile.tags, options: PTAGS.map(function (s) { return { key: s, label: s }; }), onPick: function (v) { R.profile.tags = v; renderReg(); } });
    },
    'reg-next': function () {
      var errs = {};
      if (!R.verified) errs.verify = '请先完成实名认证，点上面的「去认证」';
      if (!(R.profile.nick || '').trim()) errs.nick = '请填写昵称';
      if (!/^1\d{2}[\d*]{4}\d{4}$/.test(R.profile.phone || '')) errs.phone = '手机号是 11 位数字，例如 13800001234';
      if (Object.keys(errs).length) { showErrs(errs, renderReg); return; }
      E = {};
      NN.go('clcreate');
    },
    'cr-sport': function () { K.optSheet({ title: '运动类型', value: R.club.sport, options: ['跑步', '羽毛球', '网球', '匹克球', '篮球', '飞盘'].map(function (s) { return { key: s, label: s }; }), onPick: function (k) { R.club.sport = k; renderCreate(); } }); },
    'cr-region': function () { K.optSheet({ title: '所在地区', sub: '上海市', value: R.club.region, options: REGIONS.map(function (s) { return { key: '上海市 · ' + s, label: '上海市 · ' + s }; }), onPick: function (k) { R.club.region = k; renderCreate(); } }); },
    'cr-tag': function (t) {
      var v = t.getAttribute('data-t'), tags = R.club.tags, i = tags.indexOf(v);
      if (i >= 0) tags.splice(i, 1);
      else if (tags.length >= 5) { NN.toast('最多选 5 个标签'); return; }
      else tags.push(v);
      renderCreate();
    },
    'cr-tag-add': function (t) {
      if (R.club.tags.length >= 5) { NN.toast('最多选 5 个标签'); return; }
      var inp = document.createElement('input');
      inp.className = 'cl-chip-in'; inp.maxLength = 8; inp.placeholder = '输入标签，回车添加'; inp.setAttribute('aria-label', '自定义标签');
      t.replaceWith(inp); inp.focus();
      inp.addEventListener('blur', function () { if (inp.isConnected) addTag(inp); });
    },
    'cr-logo': function () {
      R.logoSet = true;
      NN.toast('演示：已使用默认俱乐部标识', 'ok');
      renderCreate();
    },
    'cr-skip': function () {
      K.dialog({ title: '跳过创建俱乐部？', text: '只提交主理人资料，审核通过后可以随时创建俱乐部。', okText: '直接提交', onOk: function () { submit(true); } });
    },
    'cr-submit': function () { submit(false); },
    'reg-progress': function () { NN.go('clprogress', 'replace'); },
    'reg-exit': function () { S.juniuTab = 'club'; K.setJuniuTab('club', false); NN.leave('clreg'); },
    'reg-redo': function () { R.state = 'none'; NN.go('clreg', 'replace'); },
    'reg-create-now': function () { R.skipped = false; R.state = 'none'; NN.go('clcreate', 'replace'); },
    'reg-enter': function () {
      var c = D.byId.night, rc = R.club;
      var name = (rc.name || '').trim();
      if (name && name !== c.name) c.name = name;
      D.role.night = 'owner';
      R.state = 'pass';
      S.club = 'night';
      S.clubBack = 'clreg';
      NN.go('club', 'replace');
    }
  };
  for (var k in more) ACT[k] = more[k];
})();
