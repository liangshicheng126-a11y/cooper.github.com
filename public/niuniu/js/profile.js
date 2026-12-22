/* =========================================================
   个人主页相关页面（2026-12-09）
   - 「我的」点头像 / 昵称进入社交主页；编辑按钮进入修改资料；复制 ID
   - 社交主页：玩过列表、带数量的搜索态、他人主页的关注 / 私信、扫一扫
   - 修改资料（Figma「修改new友资料」）及名字、ID、运动偏好、个人标签、性别、生日、地区、运动频率、兴趣子页
   - 关注 / 粉丝列表点人进入对方主页（设计稿），多个主页叠在一起时返回能回到上一个人
   资料只保存在本次打开的页面里，刷新恢复示例数据；不上传任何内容。
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, N = NN.notes, M = NN.mine, NM = NN.msg, S = N.state;
  var app = document.getElementById('app');
  var $ = function (id) { return document.getElementById(id); };
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  /* ---------- 0. 人：关注 / 粉丝里的人也能打开社交主页 ---------- */
  var HANDLE_NO = { akai: 10082, lin: 10083, zhou: 10084, qiao: 10085, jie: 10087, yu: 10088, fly: 10089, club: 10090 };
  function syncPeople() {
    var users = NM.users || {};
    Object.keys(users).forEach(function (id) {
      var u = users[id], av = 'assets/img/' + u.av + '.jpg', p = N.people[id];
      if (!p) N.people[id] = { id: id, name: u.name, avatar: av, profileAvatar: av, handle: id + ' · ' + (HANDLE_NO[id] || 10090), msgId: id };
      else if (id === 'zhou') { p.name = u.name; p.avatar = av; p.profileAvatar = av; }   // 和消息里的「运动搭子小周」统一
    });
  }
  syncPeople();
  function userOf(p) { var users = NM.users || {}; return users[p.msgId || p.id] || null; }

  /* ---------- 1. 我的资料（本次页面内有效） ---------- */
  var data = {
    name: 'niuniu', id: '10086', sports: ['足球', '篮球', '飞盘'], tags: ['运动牛人', '飞牌小白'], gender: '男', birthday: '1991-01-01',
    region: '', freq: '', interests: [], photos: ['assets/profile/photo-1.jpg', 'assets/profile/photo-2.jpg']
  };
  var FIELDS = {
    name: { label: '名字', title: '修改名字', type: 'text', hint: '输入你的名字', max: 12 },
    id: { label: 'ID', title: '修改ID', type: 'text', hint: '输入你的 New 友 ID', max: 16 },
    sports: { label: '运动偏好', title: '修改运动偏好', type: 'multi', lead: '选择你喜欢的运动，可多选。', options: ['足球', '篮球', '飞盘', '羽毛球', '网球', '乒乓球', '排球', '匹克球', '跑步', '游泳', '骑行', '滑雪'] },
    tags: { label: '个人标签', title: '修改个人标签', type: 'multi', lead: '选择能代表你的标签，可多选。', options: ['运动牛人', '飞牌小白', '篮球达人', '飞盘小白', '网球王子', '周末球友', '户外爱好者', '跑步搭子', '运动新手'] },
    gender: { label: '性别', title: '修改性别', type: 'single', options: ['男', '女', '不公开'] },
    birthday: { label: '生日', title: '修改生日', type: 'date' },
    region: { label: '地区', title: '修改地区', type: 'region' },
    freq: { label: '运动频率', title: '修改运动频率', type: 'single', options: ['很少运动', '每月 1–3 次', '每周 1–2 次', '每周 3–4 次', '每周 5 次及以上'] },
    interests: { label: '兴趣', title: '修改兴趣', type: 'multi', lead: '选择你感兴趣的活动，可多选。', options: ['音乐', '电影', '摄影', '旅行', '美食', '阅读', '游戏', '露营', '徒步', '骑行', '宠物', '手作'] }
  };
  var ORDER = ['name', 'id', 'sports', 'tags', 'gender', 'birthday', 'region', 'freq', 'interests'];
  var HOT_CITIES = ['北京', '上海', '广州', '深圳', '杭州', '成都'];
  var PROVINCES = [
    { name: '北京市', cities: ['北京'] }, { name: '上海市', cities: ['上海'] },
    { name: '广东省', cities: ['广州', '深圳', '佛山', '东莞', '珠海', '惠州'] },
    { name: '浙江省', cities: ['杭州', '宁波', '温州', '嘉兴', '绍兴', '湖州'] },
    { name: '江苏省', cities: ['南京', '苏州', '无锡', '常州', '南通', '扬州'] },
    { name: '四川省', cities: ['成都', '绵阳', '德阳', '宜宾', '乐山', '南充'] }
  ];
  var nameEdited = false;

  function display(k) {
    var f = FIELDS[k], v = data[k];
    if (f.type === 'multi') return v.length ? { text: v.join('、') } : { text: '请选择', empty: true };
    if (!v) return { text: '请选择', empty: true };
    return { text: v };
  }
  // 资料改动同步到「我的」和社交主页
  function applyProfile() {
    var me = N.people.me;
    me.name = data.name;
    me.handle = data.id;
    if (nameEdited) M.state.profileName = data.name;
    $('mineIdText').textContent = 'ID：' + data.id;
    $('mineRegion').textContent = data.region || '上海';
    M.notify();
  }

  /* ---------- 2. 「我的」页入口 ---------- */
  var mineName = document.querySelector('#page-mine .fs20.w7');
  // 昵称后面的三个徽章按昵称宽度往后挪（昵称最长显示 180px，超出省略）
  var badges = Array.prototype.filter.call(document.querySelectorAll('#page-mine img'), function (im) { return /icons\/badge-/.test(im.getAttribute('src')); });
  badges.forEach(function (im) { im.setAttribute('data-left', parseFloat(im.style.left) || 0); });
  var nameBase = 0;
  mineName.classList.add('mine-name-fit');
  function layoutBadges() {
    var w = mineName.offsetWidth;
    if (!w) return;
    if (!nameBase) nameBase = w;
    var delta = Math.max(0, w - nameBase);
    badges.forEach(function (im) { im.style.left = (+im.getAttribute('data-left') + delta) + 'px'; });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!M.state.profileName) nameBase = mineName.offsetWidth; });
  M.subscribe(layoutBadges);
  function openMyProfile() {
    if (!M.state.signedIn) { mineName.click(); return; }   // 未登录：沿用原来的演示账号登录弹窗
    N.profile('me');
  }
  $('mineAvatar').addEventListener('click', openMyProfile);
  $('mineAvatar').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMyProfile(); } });
  mineName.classList.add('tap');
  mineName.addEventListener('click', function () { if (M.state.signedIn) N.profile('me'); });
  async function copyText(t) {
    t = String(t || '').trim();
    if (!t) return false;
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(t); return true; } catch (err) { /* 使用兼容方式重试。 */ }
    }
    var previous = document.activeElement, ta = document.createElement('textarea'), copied = false;
    ta.value = t; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.pointerEvents = 'none';
    try { document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length); copied = document.execCommand('copy'); }
    catch (err) { copied = false; }
    finally { ta.remove(); if (previous && previous.isConnected) previous.focus({ preventScroll: true }); }
    return copied;
  }
  async function copyId(value) {
    if (await copyText(value)) NN.toast('ID 已复制', 'ok');
    else NN.toast('复制失败，请重试');
  }
  $('mineCopyId').addEventListener('click', function () { copyId(data.id); });
  $('pfProfileCopyId').addEventListener('click', function () {
    var person = N.person(S.profileId);
    copyId(String(person.handle || '').split('·').pop().trim());
  });

  /* ---------- 3. 社交主页：多个人的主页叠在一起时，返回能回到上一个人 ---------- */
  var pstack = [];
  var baseProfile = N.profile;
  N.profile = function (id, tab) {
    var target = N.people[id] ? id : 'me';
    if (NN.current() === 'noteprofile') pstack[pstack.length - 1] = target; else pstack.push(target);
    setSearching(false);
    baseProfile.call(N, id, tab);
  };
  NM.openProfile = function (uid) { syncPeople(); N.profile(uid); };
  window.addEventListener('hashchange', function () {
    var h = location.hash.replace(/^#\/?/, '');
    if (['home', 'shequ', 'map', 'juniu', 'mine', ''].indexOf(h) >= 0) pstack = [];
  });
  var baseHook = NN.hooks.noteprofile || {};
  NN.hooks.noteprofile = {
    enter: function (mode) { if (baseHook.enter) baseHook.enter(mode); syncProfile(); },
    resume: function () {
      var id = pstack[pstack.length - 1];
      if (id && S.profileId !== id) { S.profileId = id; S.profileTab = 'notes'; $('ntProfileSearch').value = ''; $('ntProfileSearchLabel').hidden = true; setSearching(false); }
      if (baseHook.resume) baseHook.resume();
      syncProfile();
    },
    leave: function () { pstack.pop(); setSearching(false); $('ntProfileSearch').value = ''; $('ntProfileSearchLabel').hidden = true; }
  };

  /* ---------- 4. 社交主页：玩过 ---------- */
  var PRIVACY = {
    public: ['公开', 'assets/notes/unlock.svg'],
    private: ['仅自己可见', 'assets/notes/lock.svg'],
    friends: ['仅好友可见', 'assets/notes/mutual-person.svg']
  };
  /* 玩过的活动都在过去的周末；「追着晚风」和我的报名、俱乐部相册是同一次 */
  var CK = NN.clock, P1 = CK.prev(6, -3), P2 = CK.prev(6, -17), P3 = CK.at(-5), P4 = CK.prev(6, -10);
  function full(d) { return CK.full(d) + ' ' + CK.week(d); }
  var FRISBEE = { id: 'frisbee', title: +P1.slice(5, 7) + '.' + +P1.slice(8) + ' 东体飞盘皮卡局', time: full(P1) + '  16:00-18:00', place: '东方体育中心，浦东新区', privacy: 'public', people: 17, cover: 'assets/profile/played-frisbee.jpg' };
  var PLAYED = {
    me: [
      FRISBEE,
      { id: 'badminton', title: '周末羽毛球 · 快乐挥拍', time: full(P2) + '  20:00-22:00', place: '唐镇体育公园，浦东新区', privacy: 'private', people: 7, cover: 'assets/img/act-badminton.jpg' },
      { id: 'nightrun', title: '追着晚风，跑过西岸', time: full(P3) + '  19:00-20:30', place: '西岸滨江，徐汇区', privacy: 'friends', people: 11, cover: 'assets/img/act-run.jpg' }
    ],
    akai: [FRISBEE],
    lin: [{ id: 'lin-badminton', title: '周末羽毛球友谊局', time: full(P4) + '  19:00-21:00', place: '唐镇体育公园，浦东新区', privacy: 'public', people: 7, cover: 'assets/img/act-badminton.jpg' }]
  };
  function playedList(q) {
    var me = S.profileId === 'me';
    return (PLAYED[S.profileId] || []).filter(function (a) {
      return (me || a.privacy === 'public') && (!q || (a.title + ' ' + a.place).toLowerCase().indexOf(q.toLowerCase()) >= 0);
    });
  }
  function playedHTML(a) {
    var pv = PRIVACY[a.privacy];
    return '<button class="pf-played-card" data-pf-played="' + esc(a.id) + '" aria-label="' + esc(a.title) + '">' +
      '<span class="pf-played-photo"><img loading="lazy" src="' + esc(a.cover) + '" alt=""></span>' +
      '<h3>' + esc(a.title) + '</h3><p class="pf-played-time">' + esc(a.time) + '</p><p class="pf-played-place">' + esc(a.place) + '</p>' +
      '<span class="pf-privacy"><img src="' + pv[1] + '" alt="">' + pv[0] + '</span>' +
      '<span class="pf-together"><span class="pf-avatars" aria-hidden="true"><img src="assets/profile/played-avatar.png" alt=""><img src="assets/profile/played-avatar.png" alt=""><img src="assets/profile/played-avatar.png" alt=""></span><span>和' + a.people + '个人一起玩</span></span></button>';
  }

  /* ---------- 5. 社交主页：每次重画后补上玩过、搜索数量、他人按钮 ---------- */
  var page = $('page-noteprofile'), searching = false;
  function setSearching(on) {
    searching = !!on;
    page.classList.toggle('is-searching', searching);
    if (!searching) page.classList.remove('pf-search-blank');
  }
  function syncProfile() {
    var p = N.person(S.profileId), me = p.id === 'me';
    var q = searching ? $('ntProfileSearch').value.trim() : '';
    // 粉丝数：自己的主页按示例粉丝列表计算，与关注数一致
    if (me) {
      var users = NM.users || {};
      $('pfFansCount').textContent = Object.keys(users).filter(function (id) { return users[id].fan; }).length;
    } else $('pfFansCount').textContent = '433';
    // 他人主页：关注 / 私信
    var u = me ? null : userOf(p);
    $('pfOtherActions').hidden = me;
    if (!me) {
      var following = !!(u && u.iFollow), fan = !!(u && u.fan), fb = $('pfFollow');
      fb.textContent = following ? (fan ? '互相关注' : '已关注') : (fan ? '回关' : '关注');
      fb.classList.toggle('is-cta', !following);
      fb.setAttribute('aria-pressed', String(following));
      $('pfChat').hidden = !u;
    }
    // 玩过
    var played = S.profileTab === 'played';
    $('pfPlayed').hidden = !played;
    $('ntProfileGrid').hidden = played;
    if (played) {
      $('ntProfileEmpty').hidden = true;
      var list = playedList(q);
      $('pfPlayed').innerHTML = list.length ? list.map(playedHTML).join('') : '<p class="pf-played-empty">' + (q ? '没有找到相关的活动' : me ? '还没有玩过的活动' : '还没有公开的活动') + '</p>';
    }
    // 搜索：标签带数量；还没输入时只显示搜索框（设计稿）
    each(document.querySelectorAll('[data-pf-count]'), function (el) {
      el.textContent = searching && q ? ' · ' + N.profileNotes(el.getAttribute('data-pf-count'), q).length : '';
    });
    page.classList.toggle('pf-search-blank', searching && !q);
    $('pfSearchClear').hidden = !$('ntProfileSearch').value;
    $('pfNavAvatar').src = p.profileAvatar;
    $('ntProfileAvatar').classList.toggle('is-photo', !me);
  }
  N.subscribe(function () { if (NN.current() === 'noteprofile') syncProfile(); });
  window.addEventListener('nn:followchange', function () { if (NN.current() === 'noteprofile') syncProfile(); });

  // 搜索：打开 / 输入 / 清空 / 取消（原有监听先跑，这里补上搜索态外观）
  $('ntProfileSearchToggle').addEventListener('click', function () {
    setSearching(true);
    $('ntProfileScroll').scrollTop = 0;
    syncProfile();
  });
  $('ntProfileSearch').addEventListener('input', syncProfile);
  $('ntProfileSearch').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('ntProfileSearch').blur(); } });
  $('pfSearchClear').addEventListener('click', function () {
    var input = $('ntProfileSearch');
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus({ preventScroll: true });
  });
  $('ntProfileSearchCancel').addEventListener('click', function () { setSearching(false); syncProfile(); });

  // 捕获阶段接管：编辑资料、玩过（原来是「暂未开放」提示）
  app.addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('#ntProfileEdit'))) { e.stopPropagation(); M.openPage('myprofile'); return; }
    if ((b = e.target.closest('#nyMe'))) { e.stopPropagation(); M.openPage('myprofile'); return; }   // New友页顶部头像 → 修改new友资料
    if ((b = e.target.closest('#jnMe, #sqMe'))) { e.stopPropagation(); openMyProfile(); return; }   // 聚牛、社牛页左上角头像 → 社交主页（未登录先弹演示账号）
    if ((b = e.target.closest('[data-nt-profile-tab="played"]'))) {
      e.stopPropagation();
      S.profileTab = 'played';
      each(document.querySelectorAll('[data-nt-profile-tab]'), function (t) { t.setAttribute('aria-selected', String(t === b)); });
      syncProfile();
    }
  }, true);
  ['jnMe', 'sqMe'].forEach(function (id) { $(id).addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMyProfile(); } }); });
  // 其他标签由原逻辑重画后，这里补上
  app.addEventListener('click', function (e) {
    if (e.target.closest('[data-nt-profile-tab]') && NN.current() === 'noteprofile') syncProfile();
    var card = e.target.closest('[data-pf-played]');
    if (card) NN.toast('活动详情演示版暂未开放');
  });

  // 他人主页：关注 / 回关 / 取消关注、私信
  $('pfFollow').addEventListener('click', function () {
    var p = N.person(S.profileId), u = userOf(p), uid = p.msgId || p.id;
    if (!u) return;
    var on = !u.iFollow, fan = u.fan;
    function go() {
      NN.followFx($('pfFollow'), function () { NM.setFollowing(uid, on); syncProfile(); }, on);
      NN.toast(on ? (fan ? '已回关' : '已关注') : '已取消关注');
    }
    if (!on && NN.confirmUnfollow) NN.confirmUnfollow({ name: p.name, av: p.profileAvatar || p.avatar }, go);   // 取消关注先确认
    else go();
  });
  $('pfChat').addEventListener('click', function () {
    var p = N.person(S.profileId);
    if (userOf(p)) NM.chatWith(p.msgId || p.id);
  });

  /* ---------- 6. 扫一扫 ---------- */
  $('pfScanAlbum').addEventListener('click', function () { NN.toast('从相册选择演示版暂未开放'); });

  /* ---------- 7. 修改资料 ---------- */
  var photoEditing = false, objectURLs = [];
  function renderPhotos() {
    var html = data.photos.map(function (src, i) {
      return '<div class="pf-photo"><img src="' + esc(src) + '" alt="个人照片 ' + (i + 1) + '">' + (i === 0 ? '<span class="pf-photo-tag">首图</span>' : '') +
        (photoEditing ? '<button class="pf-photo-del" data-pf-photo-del="' + i + '" aria-label="删除第 ' + (i + 1) + ' 张照片">×</button>' : '') + '</div>';
    }).join('');
    if (data.photos.length < 6 && !photoEditing) html += '<button class="pf-photo-add" id="pfPhotoAdd" aria-label="添加照片"><img src="assets/profile/photo-add.svg" alt=""></button>';
    $('pfPhotos').innerHTML = html;
    $('pfPhotoEdit').textContent = photoEditing ? '完成' : '编辑';
    $('pfPhotoEdit').setAttribute('aria-pressed', String(photoEditing));
  }
  function renderEdit() {
    $('pfInfoRows').innerHTML = ORDER.map(function (k) {
      var f = FIELDS[k], v = display(k);
      return '<button class="pf-info-row" data-pf-field="' + k + '"><span class="k">' + f.label + '</span><span class="v' + (v.empty ? ' is-empty' : '') + '">' + esc(v.text) + '</span><img class="arrow" src="assets/icons/chev-12-dark.svg" alt=""></button>';
    }).join('');
    renderPhotos();
  }
  NN.hooks.myprofile = { enter: function () { photoEditing = false; renderEdit(); }, resume: renderEdit };
  // 预览：打开 New友「球友资料」页，用自己的资料显示，看看别人刷到你时的样子
  function ageOf(b) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b || '');
    if (!m) return 0;
    var now = new Date(), age = now.getFullYear() - (+m[1]);
    if (now.getMonth() + 1 < +m[2] || (now.getMonth() + 1 === +m[2] && now.getDate() < +m[3])) age--;
    return age > 0 ? age : 0;
  }
  function selfCard() {
    var region = data.region || '';
    var sports = data.sports.length ? data.sports.join('、') : '运动偏好未填写';
    return {
      name: data.name || 'niuniu',
      age: ageOf(data.birthday),
      photos: data.photos.length ? data.photos.slice() : ['assets/profile/edit-avatar.webp'],
      sum: sports + ' / ' + (region || '地区未填写'),
      tags: data.tags.slice(),
      interests: data.interests.slice(),
      time: esc(sports) + '<br>' + esc(data.freq || '运动频率未填写'),
      area: esc(region || '地区未填写') + '<br>性别：' + esc(data.gender || '未填写')
    };
  }
  $('pfPreview').addEventListener('click', function () {
    NN.ny.self = selfCard();
    NN.go('nyprofile');
  });
  $('pfEditAvatar').addEventListener('click', function () { NN.toast('更换头像演示版暂未开放'); });
  $('pfPhotoEdit').addEventListener('click', function () {
    if (!photoEditing && !data.photos.length) { NN.toast('还没有照片，先添加一张吧'); return; }
    photoEditing = !photoEditing; renderPhotos();
  });
  $('pfPhotos').addEventListener('click', function (e) {
    var del = e.target.closest('[data-pf-photo-del]');
    if (del) {
      var i = +del.getAttribute('data-pf-photo-del'), src = data.photos[i];
      data.photos.splice(i, 1);
      if (objectURLs.indexOf(src) >= 0) { URL.revokeObjectURL(src); objectURLs.splice(objectURLs.indexOf(src), 1); }
      if (!data.photos.length) photoEditing = false;
      renderPhotos(); NN.toast('照片已删除');
      return;
    }
    if (e.target.closest('#pfPhotoAdd')) $('pfPhotoInput').click();
  });
  $('pfPhotoInput').addEventListener('change', function () {
    var file = this.files && this.files[0];
    this.value = '';
    if (!file) return;
    if (!/^image\//.test(file.type)) { NN.toast('请选择图片文件'); return; }
    if (file.size > 20 * 1024 * 1024) { NN.toast('图片不能超过 20MB'); return; }
    var url = URL.createObjectURL(file);
    objectURLs.push(url);
    data.photos.push(url);
    renderPhotos(); NN.toast('照片已添加（仅本次演示）');
  });
  $('pfInfoRows').addEventListener('click', function (e) {
    var row = e.target.closest('[data-pf-field]');
    if (row) openField(row.getAttribute('data-pf-field'));
  });

  /* ---------- 8. 修改资料子页 ---------- */
  var editing = 'name', draft = null, openProvince = null, regionQuery = '';
  var YEARS = [], MONTHS = [], DAYS = [];
  for (var y = 1950; y <= 2012; y++) YEARS.push(y);
  for (var m = 1; m <= 12; m++) MONTHS.push(m);
  for (var d = 1; d <= 31; d++) DAYS.push(d);
  function daysIn(year, month) { return new Date(year, month, 0).getDate(); }
  function openField(k) { editing = k; draft = clone(data[k]); openProvince = null; regionQuery = ''; NN.go('myprofilefield'); }

  function textHTML(f) {
    return '<div class="pf-card"><label class="pf-label" for="pfTextInput">' + f.label + '</label><div class="pf-input"><input id="pfTextInput" maxlength="' + f.max + '" value="' + esc(draft) + '" autocomplete="off" enterkeyhint="done"><button type="button" id="pfTextClear" aria-label="清空">×</button></div><p class="pf-hint" id="pfTextHint">' + f.hint + '</p></div>';
  }
  function multiHTML(f) {
    return '<p class="pf-lead">' + f.lead + '</p><div class="pf-card pf-chips" role="group" aria-label="' + f.label + '">' + f.options.map(function (o) {
      return '<button class="pf-chip" aria-pressed="' + (draft.indexOf(o) >= 0) + '" data-pf-chip="' + esc(o) + '">' + esc(o) + '</button>';
    }).join('') + '</div>';
  }
  function singleHTML(f) {
    return '<div class="pf-card pf-radio-list" role="radiogroup" aria-label="' + f.label + '">' + f.options.map(function (o) {
      return '<button class="pf-radio" role="radio" aria-checked="' + (draft === o) + '" data-pf-radio="' + esc(o) + '">' + esc(o) + '<i></i></button>';
    }).join('') + '</div>';
  }
  function wheelCol(key, items, sel, unit, label) {
    return '<div class="pf-wheel-col" data-pf-wheel="' + key + '" role="listbox" aria-label="' + label + '">' + items.map(function (v) {
      var on = v === sel;
      return '<button role="option" aria-selected="' + on + '" data-v="' + v + '"' + (on ? ' class="is-on"' : '') + '>' + (key === 'y' ? v : pad(v)) + '<span class="unit"> ' + unit + '</span></button>';
    }).join('') + '</div>';
  }
  function dateParts() { var p = String(draft).split('-'); return { y: +p[0] || 1991, m: +p[1] || 1, d: +p[2] || 1 }; }
  function dateHTML() {
    var p = dateParts();
    return '<div class="pf-card pf-wheel-card"><p class="pf-label">出生日期</p><div class="pf-wheel"><div class="pf-wheel-band"></div>' +
      wheelCol('y', YEARS, p.y, '年', '年') + wheelCol('m', MONTHS, p.m, '月', '月') + wheelCol('d', DAYS.slice(0, daysIn(p.y, p.m)), p.d, '日', '日') + '</div></div>';
  }
  function cityButtons(list) {
    return '<div class="pf-city-grid">' + list.map(function (c) { return '<button class="pf-city" aria-pressed="' + (draft === c) + '" data-pf-city="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div>';
  }
  function regionCardHTML() {
    var q = regionQuery.trim();
    if (q) {
      var seen = {}, found = [];
      PROVINCES.forEach(function (p) { p.cities.forEach(function (c) { if (!seen[c] && (c.indexOf(q) >= 0 || p.name.indexOf(q) >= 0)) { seen[c] = 1; found.push(c); } }); });
      return '<h3>搜索结果</h3>' + (found.length ? cityButtons(found) : '<p class="pf-region-empty">没有找到相关省份或城市，换个关键词试试</p>');
    }
    return '<h3>热门城市</h3>' + cityButtons(HOT_CITIES) + '<h3>按省份查找</h3><div class="pf-province-list">' + PROVINCES.map(function (p) {
      var open = openProvince === p.name;
      return '<button class="pf-province" aria-expanded="' + open + '" data-pf-province="' + esc(p.name) + '">' + esc(p.name) + '<b>›</b></button>' + (open ? '<div class="pf-province-cities">' + cityButtons(p.cities) + '</div>' : '');
    }).join('') + '</div>';
  }
  function regionHTML() {
    return '<label class="pf-region-search"><img src="assets/icons/search-gray-18.svg" alt=""><input type="search" id="pfRegionSearch" placeholder="搜索省份或城市" autocomplete="off" value="' + esc(regionQuery) + '"></label><div class="pf-region-card" id="pfRegionCard">' + regionCardHTML() + '</div>';
  }

  function renderField() {
    var f = FIELDS[editing];
    if (draft == null) draft = clone(data[editing]);   // 直接打开这一页（例如刷新）时用当前资料
    $('pfFieldTitle').textContent = f.title;
    var html = f.type === 'text' ? textHTML(f) : f.type === 'multi' ? multiHTML(f) : f.type === 'single' ? singleHTML(f) : f.type === 'date' ? dateHTML() : regionHTML();
    $('pfFieldBody').innerHTML = html;
    $('pfFieldBody').scrollTop = 0;
    if (f.type === 'date') requestAnimationFrame(function () { each($('pfFieldBody').querySelectorAll('[data-pf-wheel]'), centerSelected); });
  }
  NN.hooks.myprofilefield = { enter: renderField };

  // 滚轮：选中项居中；滚动停下后选中离中间最近的一项
  var ROW = 38;
  function centerSelected(col, smooth) {
    var on = col.querySelector('.is-on'), items = col.querySelectorAll('button');
    var i = Math.max(0, Array.prototype.indexOf.call(items, on));
    var top = 1 + ROW * i;
    if (smooth && !reduceMQ.matches && col.scrollTo) col.scrollTo({ top: top, behavior: 'smooth' });
    else col.scrollTop = top;
  }
  function pickWheel(col, index) {
    var items = col.querySelectorAll('button');
    index = Math.max(0, Math.min(items.length - 1, index));
    each(items, function (b, k) { b.classList.toggle('is-on', k === index); b.setAttribute('aria-selected', String(k === index)); });
    var p = dateParts(), key = col.getAttribute('data-pf-wheel'), v = +items[index].getAttribute('data-v');
    p[key] = v;
    var max = daysIn(p.y, p.m);
    if (p.d > max) p.d = max;
    draft = p.y + '-' + pad(p.m) + '-' + pad(p.d);
    if (key !== 'd') {   // 年、月变了：日的数量跟着变（例如 2 月只有 28 / 29 天）
      var dc = $('pfFieldBody').querySelector('[data-pf-wheel="d"]');
      if (dc && dc.querySelectorAll('button').length !== max) {
        var tmp = document.createElement('div');
        tmp.innerHTML = wheelCol('d', DAYS.slice(0, max), p.d, '日', '日');
        dc.innerHTML = tmp.firstChild.innerHTML;
        centerSelected(dc, false);
      }
    }
  }
  var wheelTimers = {};
  $('pfFieldBody').addEventListener('scroll', function (e) {
    var col = e.target;
    if (!col.matches || !col.matches('[data-pf-wheel]')) return;
    var key = col.getAttribute('data-pf-wheel');
    clearTimeout(wheelTimers[key]);
    wheelTimers[key] = setTimeout(function () { pickWheel(col, Math.round((col.scrollTop - 1) / ROW)); }, 120);
  }, true);

  $('pfFieldBody').addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('[data-pf-chip]'))) {
      var v = b.getAttribute('data-pf-chip'), i = draft.indexOf(v);
      if (i >= 0) draft.splice(i, 1); else draft.push(v);
      b.setAttribute('aria-pressed', String(i < 0));
      return;
    }
    if ((b = e.target.closest('[data-pf-radio]'))) {
      draft = b.getAttribute('data-pf-radio');
      each($('pfFieldBody').querySelectorAll('[data-pf-radio]'), function (r) { r.setAttribute('aria-checked', String(r === b)); });
      return;
    }
    if ((b = e.target.closest('[data-pf-wheel] button'))) {
      var col = b.parentNode;
      pickWheel(col, Array.prototype.indexOf.call(col.querySelectorAll('button'), b));
      centerSelected(col, true);
      return;
    }
    if ((b = e.target.closest('[data-pf-city]'))) {
      draft = b.getAttribute('data-pf-city');
      each($('pfFieldBody').querySelectorAll('[data-pf-city]'), function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-pf-city') === draft)); });
      return;
    }
    if ((b = e.target.closest('[data-pf-province]'))) {
      var name = b.getAttribute('data-pf-province');
      openProvince = openProvince === name ? null : name;
      $('pfRegionCard').innerHTML = regionCardHTML();
      return;
    }
    if (e.target.closest('#pfTextClear')) {
      var input = $('pfTextInput');
      input.value = ''; draft = ''; input.focus({ preventScroll: true });
      setHint('');
    }
  });
  $('pfFieldBody').addEventListener('input', function (e) {
    if (e.target.id === 'pfTextInput') { draft = e.target.value; setHint(''); }
    if (e.target.id === 'pfRegionSearch') { regionQuery = e.target.value; $('pfRegionCard').innerHTML = regionCardHTML(); }
  });
  $('pfFieldBody').addEventListener('keydown', function (e) {
    if (e.target.id === 'pfTextInput' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); }
  });
  function setHint(err) {
    var h = $('pfTextHint');
    if (!h) return;
    h.textContent = err || FIELDS[editing].hint;
    h.classList.toggle('is-error', !!err);
  }
  function validate() {
    var f = FIELDS[editing];
    if (editing === 'name') {
      draft = String(draft).trim();
      if (!draft) return '名字不能为空';
    }
    if (editing === 'id') {
      draft = String(draft).trim();
      if (!/^[A-Za-z0-9_]{4,16}$/.test(draft)) return 'ID 需为 4–16 位字母、数字或下划线';
    }
    if (f.type === 'single' && !draft) return '请选择一项';
    if (f.type === 'region' && !draft) return '请选择城市';
    return '';
  }
  function save() {
    var err = validate();
    if (err) { if (FIELDS[editing].type === 'text') setHint(err); else NN.toast(err); return; }
    data[editing] = clone(draft);
    if (editing === 'name') nameEdited = true;
    applyProfile();
    NN.back();
    NN.toast('已保存', 'ok');
  }
  $('pfFieldSave').addEventListener('click', save);

  window.addEventListener('beforeunload', function () { objectURLs.forEach(function (u) { URL.revokeObjectURL(u); }); });
})();


