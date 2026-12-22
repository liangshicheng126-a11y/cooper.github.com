/* 笔记演示数据：仅保存在当前文档内，刷新即恢复。 */
(function () {
  'use strict';
  var NN = window.NN;
  var serial = 0, listeners = [], temporaryURLs = new Set();
  var people = {
    me: { id: 'me', name: 'niuniu', avatar: 'assets/notes/author.png', profileAvatar: 'assets/notes/profile-avatar.png', handle: '10086' },
    akai: { id: 'akai', name: '阿凯爱运动', avatar: 'assets/notes/comment-avatar.png', profileAvatar: 'assets/img/av-boy.jpg', handle: 'akai · 10082', msgId: 'akai' },
    lin: { id: 'lin', name: '小林的运动日常', avatar: 'assets/img/av-man.jpg', profileAvatar: 'assets/img/av-man.jpg', handle: 'xiaolin · 10083', msgId: 'lin' },
    zhou: { id: 'zhou', name: '网球舟舟', avatar: 'assets/notes/author.png', profileAvatar: 'assets/notes/profile-avatar.png', handle: 'zhouzhou · 10084', msgId: 'zhou' }
  };
  var places = [
    { id: 'school', name: '上海民办起能东方外国语学校', address: '上海市浦东新区2000号', distance: '300m', city: '上海' },
    { id: 'school-court', name: '上海民办起能东方外国语学校运动场', address: '上海市浦东新区2000号', distance: '300m', city: '上海' },
    { id: 'niuniu', name: '妞妞羽毛球馆', address: '上海市浦东新区王桥路299号', distance: '4.3km', city: '上海' },
    { id: 'sanlin', name: '三林体育场', address: '上海市浦东新区三林路1500号', distance: '2.8km', city: '上海' },
    { id: 'riverside', name: '黄浦滨江运动场', address: '上海市黄浦区滨江步道', distance: '1.5km', city: '上海' }
  ];
  var privacyLabels = { public: '公开可见', mutual: '仅互关好友可见', private: '仅自己可见' };
  function uid(prefix) { return prefix + '-' + (++serial); }
  function media(src, type) { return { id: uid('media'), src: src, type: type || 'image' }; }
  // full：详情页用的高清图（卡片、分享等小图仍用 src）；pos：横图放进竖版大图时对准的位置
  function photo(src, full, pos) { var m = media(src); if (full) m.full = full; if (pos) m.pos = pos; return m; }
  // 评论：[作者, 内容, 时间, [回复…]]
  function thread(list) {
    return list.map(function (c) {
      return { id: uid('comment'), authorId: c[0], text: c[1], time: c[2] + ' ｜ 上海', replies: (c[3] || []).map(function (r) { return { id: uid('reply'), authorId: r[0], text: r[1], time: r[2] + ' ｜ 上海' }; }) };
    });
  }
  var defaultTitle = '我的天！刚刚发现一个宝藏足球场馆，爽爆了！';
  var notes = [
    { id: 'hoop', title: '下班投篮一小时，出了一身汗，太爽了！', authorId: 'akai',
      body: '下班直接冲去球场，一个人投了一小时。前二十分钟手感冰凉，三分一个没进；出了汗才慢慢找回感觉，最后连中 6 个，收工！\n工作日傍晚场上人不多，一个人也能占到半个筐，想练投篮的可以这个点来。',
      topics: ['篮球', '下班运动'],
      media: [photo('assets/img/note-hoop.jpg', 'assets/notes/detail-hoop.webp'), photo('assets/img/banner-basketball.jpg', '', '60% 50%')],
      likes: 250, saves: 50, liked: false, saved: false, privacy: 'public', placeId: 'sanlin', time: '14小时前 ｜ 上海',
      comments: thread([
        ['jie', '这个点还有空场吗？我一般七点才下班', '12小时前', [['akai', '七点后人会多一点，提前一天订比较稳', '11小时前']]],
        ['lin', '连中 6 个可以啊，下次带我一个', '9小时前']
      ]) },
    { id: 'run', title: '追着晚风跑完西岸 8 公里，今天也打卡', authorId: 'lin',
      body: '沿着江边一路往南，再折返回来，正好 8 公里。配速 6 分出头，边跑边看日落，一点都不觉得累。\n这段路比较平，路灯也亮，刚开始夜跑的朋友可以先从 3 公里试试。',
      topics: ['运动日常', '跑步'],
      media: [photo('assets/img/note-run.jpg', 'assets/notes/detail-run.webp'), photo('assets/club/photo-sunrise.jpg'), photo('assets/club/photo-shoe.jpg')],
      likes: 250, saves: 12, liked: false, saved: false, privacy: 'public', placeId: 'riverside', time: '昨天 ｜ 上海',
      comments: thread([
        ['qiao', '日落那张好好看！是几点拍的？', '昨天', [['lin', '五点左右，再晚天就黑了', '昨天']]],
        ['jie', '我现在 3 公里就喘了，向你学习', '8小时前']
      ]) },
    { id: 'tennis', title: '第一次打周末网球双打，认识一群新球友', authorId: 'akai',
      body: '报名的时候谁都不认识，到场发现大家水平差不多，抽签配对打了三盘，输了两盘，但笑了一下午。\n新手双打小提醒：先说好谁守网前、谁守底线，不然两个人会一起去追同一个球。',
      topics: ['网球', '球场见'],
      media: [photo('assets/img/note-tennis.jpg', 'assets/notes/detail-tennis.webp'), photo('assets/img/ny-xiaoyu.jpg'), photo('assets/notes/profile-bg.webp')],
      likes: 250, saves: 18, liked: false, saved: false, privacy: 'public', placeId: 'school', time: '2天前 ｜ 上海',
      comments: thread([
        ['yu', '哈哈哈那个球我也在追，下周还来吗？', '2天前', [['akai', '来！这次我守网前', '2天前']]],
        ['zhou', '求带，我也是刚学双打', '昨天']
      ]) },
    { id: 'stadium', title: defaultTitle, authorId: 'akai',
      body: '朋友带我来的，一进门就被震住了：草皮踩上去很软，灯光打得也匀，晚上踢球一样看得清。\n我们凑了 10 个人踢 5 对 5，两个小时刚刚好。周末场比较抢手，想踢的话早点约。',
      topics: ['宝藏场馆', '足球'],
      media: [photo('assets/img/note-stadium.jpg', 'assets/notes/detail-stadium.webp'), photo('assets/img/banner-football.jpg', '', '84% 50%')],
      likes: 250, saves: 28, liked: false, saved: false, privacy: 'public', placeId: 'sanlin', time: '3天前 ｜ 上海',
      comments: thread([
        ['fly', '这块草皮可以借来打飞盘吗？', '3天前', [['akai', '可以问问场馆，工作日白天空场比较多', '2天前']]],
        ['lin', '下次凑人算我一个，我可以守门', '2天前']
      ]) },
    { id: 'my-first', title: '发现一个宝藏场馆', authorId: 'me',
      body: '今天玩的好开心！虽然是第一次在这个平台上订场，流程很丝滑，整体体验非常好～',
      topics: ['飞盘小白局', '飞盘'],
      media: [photo('assets/notes/hero.webp'), photo('assets/club/photo-hands.jpg'), photo('assets/profile/played-frisbee.jpg')],
      likes: 133, saves: 50, liked: false, saved: false, privacy: 'public', placeId: 'niuniu', time: '14小时前 ｜ 上海',
      comments: thread([
        ['akai', '看着就想去！周末的飞盘局还缺人吗？', '13小时前', [['me', '缺！周六下午三点，直接来就行', '12小时前']]]
      ]), profileOnly: true }
  ];
  var state = { notes: notes, drafts: [], currentId: 'my-first', editor: null, profileId: 'me', profileTab: 'notes' };
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function current() { return state.notes.find(function (n) { return n.id === state.currentId; }) || state.notes[0]; }
  function find(id) { return state.notes.find(function (n) { return n.id === id; }); }
  function notify() { listeners.forEach(function (fn) { fn(); }); }
  function meaningful(e) { return !!(e.title.trim() || e.body.trim() || e.media.length || e.topics.length || e.placeId); }
  function saveEditor() {
    var e = state.editor;
    if (!e) return null;
    if (!meaningful(e)) {
      if (e.draftId) state.drafts = state.drafts.filter(function (d) { return d.id !== e.draftId; });
      e.draftId = null; return null;
    }
    if (!e.draftId) e.draftId = uid('draft');
    var draft = { id: e.draftId, updated: Date.now(), data: clone(e) };
    var index = state.drafts.findIndex(function (d) { return d.id === e.draftId; });
    if (index < 0) state.drafts.unshift(draft); else state.drafts[index] = draft;
    return draft;
  }
  function gc() {
    var used = new Set();
    function scan(item) { (item.media || []).forEach(function (m) { used.add(m.src); }); }
    state.notes.forEach(scan); state.drafts.forEach(function (d) { scan(d.data); }); if (state.editor) scan(state.editor);
    temporaryURLs.forEach(function (url) { if (!used.has(url)) { URL.revokeObjectURL(url); temporaryURLs.delete(url); } });
  }
  var api = NN.notes = {
    state: state, people: people, places: places, privacyLabels: privacyLabels, current: current, find: find,
    subscribe: function (fn) { listeners.push(fn); }, notify: notify,
    person: function (id) { return people[id] || people.me; },
    place: function (id) { return places.find(function (p) { return p.id === id; }) || null; },
    commentCount: function (n) { return n.comments.reduce(function (sum, c) { return sum + 1 + c.replies.length; }, 0); },
    toggle: function (id, kind) {
      var n = find(id); if (!n || (kind !== 'liked' && kind !== 'saved')) return;
      n[kind] = !n[kind]; n[kind === 'liked' ? 'likes' : 'saves'] += n[kind] ? 1 : -1; notify();
    },
    addComment: function (text, parentId) {
      var n = current(), clean = String(text).trim(); if (!clean) return null;
      var comment = { id: uid('comment'), authorId: 'me', text: clean, time: '刚刚 ｜ 上海', replies: [] };
      var parent = parentId && n.comments.find(function (c) { return c.id === parentId; });
      if (parentId && !parent) return null;
      if (parent) parent.replies.push(comment); else n.comments.push(comment); notify(); return comment;
    },
    begin: function (noteId, draftId) {
      var draft = draftId && state.drafts.find(function (d) { return d.id === draftId; });
      var n = noteId && find(noteId);
      if (draft) state.editor = clone(draft.data);
      else if (n && n.authorId === 'me') state.editor = { sourceNoteId: n.id, draftId: null, title: n.title, body: n.body, media: clone(n.media), topics: n.topics.slice(), privacy: n.privacy, placeId: n.placeId };
      else state.editor = { sourceNoteId: null, draftId: null, title: '', body: '', media: [], topics: [], privacy: 'public', placeId: null };
      return state.editor;
    },
    updateEditor: function (patch) { if (!state.editor) api.begin(); Object.assign(state.editor, patch); saveEditor(); gc(); notify(); },
    saveDraft: function () { var draft = saveEditor(); notify(); return draft; },
    addMedia: function (items) {
      if (!state.editor) api.begin();
      var room = Math.max(0, 6 - state.editor.media.length), added = items.slice(0, room);
      added.forEach(function (m) { if (!m.id) m.id = uid('media'); if (m.src.indexOf('blob:') === 0) temporaryURLs.add(m.src); });
      state.editor.media = state.editor.media.concat(added); saveEditor(); notify(); return added.length;
    },
    removeMedia: function (id) { if (!state.editor) return; state.editor.media = state.editor.media.filter(function (m) { return m.id !== id; }); saveEditor(); gc(); notify(); },
    publish: function () {
      var e = state.editor; if (!e || !e.title.trim()) return { error: '请添加笔记标题' }; if (!e.media.length) return { error: '请至少添加一张图片或一段视频' };
      var n = e.sourceNoteId && find(e.sourceNoteId), editing = !!n;
      if (!n) { n = { id: uid('note'), authorId: 'me', likes: 0, saves: 0, liked: false, saved: false, comments: [], created: Date.now() }; state.notes.unshift(n); }
      Object.assign(n, { title: e.title.trim(), body: e.body.trim(), media: clone(e.media), topics: e.topics.slice(), privacy: e.privacy, placeId: e.placeId, time: '刚刚 ｜ 上海', profileOnly: false });
      state.drafts = state.drafts.filter(function (d) { return d.id !== e.draftId && d.data.sourceNoteId !== n.id; });
      state.currentId = n.id; state.editor = null; gc(); notify(); return { note: n, editing: editing };
    },
    deleteDrafts: function (ids) { state.drafts = state.drafts.filter(function (d) { return ids.indexOf(d.id) < 0; }); if (state.editor && ids.indexOf(state.editor.draftId) >= 0) state.editor = null; gc(); notify(); },
    visibleFeed: function () { return state.notes.filter(function (n) { return n.privacy === 'public' && !n.profileOnly; }); },
    profileNotes: function (tab, query) {
      var q = (query || '').trim().toLowerCase();
      return state.notes.filter(function (n) {
        var show = tab === 'notes' ? n.authorId === state.profileId : state.profileId === 'me' && (tab === 'liked' ? n.liked : tab === 'saved' && n.saved);
        return show && (!q || (n.title + ' ' + n.body + ' ' + n.topics.join(' ')).toLowerCase().indexOf(q) >= 0);
      });
    },
    matchSearch: function (query) { var q = (query || '').trim().toLowerCase().replace(/^(上海|浦东)/, ''); if (q === '附近场馆') q = ''; return api.visibleFeed().filter(function (n) { var p = api.place(n.placeId); return !q || (n.title + ' ' + n.body + ' ' + n.topics.join(' ') + ' ' + api.person(n.authorId).name + ' ' + (p ? p.name + p.address : '')).toLowerCase().indexOf(q) >= 0; }); },
    dispose: function () { temporaryURLs.forEach(function (u) { URL.revokeObjectURL(u); }); temporaryURLs.clear(); }
  };
})();

