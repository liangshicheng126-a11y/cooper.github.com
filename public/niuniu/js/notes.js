/* 笔记页面、编辑、评论、草稿与已有入口的连接。 */
(function () {
  'use strict';
  var NN = window.NN, N = NN.notes, S = N.state, app = document.getElementById('app');
  var $ = function (id) { return document.getElementById(id); };
  var each = function (nodes, fn) { Array.prototype.forEach.call(nodes, fn); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var gallery, renderedNoteId, replyTo = null, locationSource = 'editor', selectedPlace = null;
  var activeDialog = null, previousFocus = null, reportTimer = 0, reportReason = null, publishBusy = false;
  var draftManaging = false, draftSelection = [], draftTab = 'note', lastPublished = null;

  N.open = function (id) { S.currentId = N.find(id) ? id : 'my-first'; NN.go('note'); if (NN.current() === 'note') renderDetail(true); };
  N.profile = function (id, tab) { S.profileId = N.people[id] ? id : 'me'; S.profileTab = tab || 'notes'; $('ntProfileSearch').value = ''; $('ntProfileSearchLabel').hidden = true; NN.go('noteprofile'); renderProfile(); };
  N.compose = function (noteId, draftId) { N.begin(noteId, draftId); NN.go('notecompose'); renderEditor(); };
  N.report = function (id) { if (N.find(id)) S.currentId = id; NN.closeSheet(true); NN.go('notereport'); };
  N.openDrafts = function () { draftManaging = false; draftSelection = []; draftTab = 'note'; NN.go('notedrafts'); renderDrafts(); };
  N.openMessage = function (description) { var n = S.notes.find(function (item) { return description && description.indexOf(item.title) >= 0; }); N.open(n ? n.id : 'my-first'); };

  function mediaHTML(m, detail) {
    if (m.type === 'video') return '<video ' + (detail ? 'controls ' : 'muted ') + 'playsinline preload="metadata" src="' + esc(m.src) + '" aria-label="笔记视频"' + (detail ? '' : ' class="nt-thumbnail"') + '></video>';
    if (!detail) return '<img class="nt-thumbnail" src="' + esc(m.src) + '" alt="笔记图片" draggable="false">';
    // 高清图没到之前，先用卡片上的小图垫着，打开时不会白一下
    return '<img loading="lazy" src="' + esc(m.full || m.src) + '" alt="笔记图片" draggable="false" style="' + (m.full ? 'background-image:url(' + esc(m.src) + ');' : '') + (m.pos ? 'object-position:' + esc(m.pos) + ';' : '') + '">';
  }
  function cardHTML(n, label) {
    var person = N.person(n.authorId), cover = n.media[0];
    return '<article class="note tap" data-note-id="' + esc(n.id) + '" tabindex="0" role="button" aria-label="查看笔记：' + esc(n.title) + '"><div class="pic">' + (cover ? (cover.type === 'video' ? '<video class="nt-feed-video" muted playsinline preload="metadata" src="' + esc(cover.src) + '"></video>' : '<img src="' + esc(cover.src) + '" alt="">') : '') + '</div>' + (label ? '<p class="tag">' + esc(label) + '</p>' : '') + '<div class="panel"><p class="title">' + esc(n.title) + '</p><div class="meta"><span class="avatar"><img src="' + esc(person.avatar) + '" alt=""></span><p class="author">' + esc(person.name) + '</p><span class="like' + (n.liked ? ' is-liked' : '') + '" role="button" tabindex="0" aria-label="点赞" aria-pressed="' + n.liked + '"><img src="assets/icons/heart-16' + (n.liked ? '-on' : '') + '.svg" alt=""><span>' + n.likes + '</span></span></div></div></article>';
  }
  function decorateCards(root) {
    each(root.querySelectorAll('.note:not([data-note-id])'), function (card) {
      var img = card.querySelector('.pic img'), src = img && img.getAttribute('src');
      var id = /note-run/.test(src) ? 'run' : /note-tennis/.test(src) ? 'tennis' : /note-stadium/.test(src) ? 'stadium' : 'hoop';
      card.setAttribute('data-note-id', id); card.removeAttribute('data-toast'); card.setAttribute('role', 'button'); card.tabIndex = 0;
      var like = card.querySelector('.like'); if (like) { like.setAttribute('role', 'button'); like.setAttribute('aria-label', '点赞'); like.tabIndex = 0; }
    });
  }
  function syncCards() {
    each(document.querySelectorAll('.note[data-note-id]'), function (card) {
      var n = N.find(card.getAttribute('data-note-id')); if (!n) return;
      card.setAttribute('aria-label', '查看笔记：' + n.title);
      var like = card.querySelector('.like');
      if (like) { like.classList.toggle('is-liked', n.liked); like.setAttribute('aria-pressed', String(n.liked)); like.querySelector('img').src = 'assets/icons/heart-16' + (n.liked ? '-on' : '') + '.svg'; like.querySelector('span').textContent = n.likes; }
    });
  }
  function syncFeeds() {
    var extra = N.visibleFeed().filter(function (n) { return ['hoop', 'run', 'tennis', 'stadium'].indexOf(n.id) < 0; });
    ['page-home', 'page-shequ'].forEach(function (id) {
      var page = $(id), columns = page.querySelectorAll('.notes > .notes-col');
      each(page.querySelectorAll('.nt-created-note'), function (c) { c.remove(); });
      var html = ['', '']; extra.forEach(function (n, i) { html[i % 2] += cardHTML(n, '笔记').replace('note tap', 'note tap nt-created-note'); });
      each(columns, function (col, i) { if (html[i]) col.insertAdjacentHTML('afterbegin', html[i]); });
      var extraHeight = Math.ceil(extra.length / 2) * 310;
      if (id === 'page-shequ') page.querySelector('.content').style.height = (1205 + extraHeight) + 'px';
      else { page.querySelector('.content').style.height = (1550 + extraHeight) + 'px'; page.querySelector('.home-footer').style.transform = 'translateY(' + extraHeight + 'px)'; var bottom = page.querySelector('.content > .abs:last-child'); if (bottom) bottom.style.top = (1440 + extraHeight) + 'px'; }
    });
    syncCards();
  }
  N.search = function (query) {
    var found = N.matchSearch(query), pane = document.querySelector('#page-search .sr-pane[data-pane="note"]');
    var columns = pane.querySelectorAll('.notes-col'), html = ['', ''];
    found.forEach(function (n, i) { html[i % 2] += cardHTML(n); }); each(columns, function (c, i) { c.innerHTML = html[i]; });
    pane.style.height = Math.max(300, Math.ceil(found.length / 2) * 310) + 'px'; return found.length;
  };
  // 头像有两种：assets/notes 里的公仔图自带投影和圆形；其余是普通照片，要裁成圆形
  function isPhoto(src) { return !/^assets\/notes\//.test(src); }
  function followState(person) { return !!(person.msgId && NN.msg && NN.msg.isFollowing(person.msgId)); }
  function syncDetail() {
    var n = N.current(), person = N.person(n.authorId), place = N.place(n.placeId);
    $('ntAvatar').src = person.avatar; $('ntAuthorName').textContent = person.name; $('ntTitle').textContent = n.title; $('ntBodyText').textContent = n.body;
    $('ntAvatar').classList.toggle('is-photo', isPhoto(person.avatar));
    $('ntTopics').innerHTML = n.topics.map(function (t) { return ' <button data-nt-search-topic="' + esc(t) + '">#' + esc(t) + '</button>'; }).join('');
    $('ntPlace').hidden = !place; if (place) $('ntPlace').querySelector('span').textContent = place.name;
    $('ntTime').textContent = n.time + (n.privacy !== 'public' ? ' · ' + N.privacyLabels[n.privacy] : '');
    $('ntEdit').hidden = n.authorId !== 'me'; $('ntFollow').hidden = n.authorId === 'me'; $('ntFollow').textContent = followState(person) ? '已关注' : '＋关注'; $('ntFollow').setAttribute('aria-pressed', String(followState(person)));
    [['ntLike', 'liked', 'likes'], ['ntCollect', 'saved', 'saves']].forEach(function (v) { var b = $(v[0]); b.classList.toggle('is-on', n[v[1]]); b.setAttribute('aria-pressed', String(n[v[1]])); b.querySelector('span').textContent = n[v[2]]; });
    $('ntLike').querySelector('img').src = n.liked ? 'assets/notes/heart-on.svg' : 'assets/notes/heart.svg';
    $('ntCollect').querySelector('img').src = n.saved ? 'assets/icons/star-18-on.svg' : 'assets/notes/star.svg';
    $('ntCommentJump').querySelector('span').textContent = N.commentCount(n);
  }
  function commentHTML(comment, parentId) {
    var person = N.person(comment.authorId), nested = !!parentId, avatar = nested && person.id === 'akai' ? 'assets/notes/reply-avatar.png' : person.avatar;
    return '<div class="nt-comment-row' + (nested ? ' nt-reply' : '') + '"><button data-nt-author="' + person.id + '" aria-label="查看' + esc(person.name) + '的主页"><img' + (isPhoto(avatar) ? ' class="is-photo"' : '') + ' src="' + esc(avatar) + '" alt=""></button><div class="nt-comment-content"><button class="nt-comment-name" data-nt-author="' + person.id + '">' + esc(person.name) + '</button><p class="nt-comment-text">' + esc(comment.text) + '</p><div class="nt-comment-meta"><span>' + esc(comment.time) + '</span><button data-nt-reply="' + esc(parentId || comment.id) + '" data-name="' + esc(person.name) + '">回复</button></div>' + (!nested ? '<div class="nt-comment-replies">' + comment.replies.map(function (r) { return commentHTML(r, comment.id); }).join('') + '</div>' : '') + '</div></div>';
  }
  function renderComments() { $('ntComments').innerHTML = N.current().comments.length ? N.current().comments.map(function (c) { return commentHTML(c); }).join('') : '<p class="nt-no-comments">还没有评论，来聊聊吧</p>'; }
  function renderDetail(reset) {
    var n = N.current(), change = renderedNoteId !== n.id;
    if (reset || change) {
      $('ntGalleryTrack').innerHTML = n.media.map(function (m) { return '<div class="nt-slide">' + mediaHTML(m, true) + '</div>'; }).join('');
      $('ntDots').innerHTML = n.media.map(function (m, i) { return '<button data-nt-slide="' + i + '" class="' + (!i ? 'is-on' : '') + '" aria-label="查看第' + (i + 1) + '项媒体"></button>'; }).join('');
      if (!gallery) { gallery = new NN.Carousel($('ntGallery')); gallery.onChange = function (idx) { each($('ntDots').children, function (b, i) { b.classList.toggle('is-on', idx === i); }); each($('ntGalleryTrack').querySelectorAll('video'), function (v) { v.pause(); }); }; }
      gallery.goTo(0); renderedNoteId = n.id;
    }
    syncDetail(); renderComments();
  }
  NN.hooks.note = { enter: function () { renderDetail(true); }, resume: function () { renderDetail(false); } };

  function openDialog(id, focusId) {
    closeDialog(false); previousFocus = document.activeElement; activeDialog = $(id); activeDialog.hidden = false;
    each(document.querySelectorAll('#app > .page,#tabbar,.wx-capsule'), function (e) { e.inert = true; });
    var focus = focusId ? $(focusId) : activeDialog.querySelector('button:not(.nt-dialog-mask),input,textarea');
    if (focus) focus.focus({ preventScroll: true });
  }
  function closeDialog(restore) {
    if (!activeDialog) return;
    each(activeDialog.querySelectorAll('video'), function (v) { v.pause(); });
    activeDialog.hidden = true; activeDialog = null;
    each(document.querySelectorAll('#app > .page,#tabbar,.wx-capsule'), function (e) { e.inert = false; });
    if (restore !== false && previousFocus && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
  }
  function openComment(parent, name) { replyTo = parent || null; $('ntCommentInput').value = ''; $('ntCommentFormTitle').textContent = parent ? '回复 ' + name : '说点什么'; openDialog('ntCommentDialog', 'ntCommentInput'); }
  function scrollToComments() { var scroller = $('ntDetailScroll'), comments = $('ntComments'); scroller.scrollTo({ top: scroller.scrollTop + comments.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 12, behavior: NN.reduced() ? 'auto' : 'smooth' }); }
  $('ntCommentForm').addEventListener('submit', function (e) { e.preventDefault(); if (!N.addComment($('ntCommentInput').value, replyTo)) return; closeDialog(); NN.toast(replyTo ? '回复已发送' : '评论已发送'); scrollToComments(); });
  $('ntSay').addEventListener('click', function () { openComment(); });
  $('ntCommentJump').addEventListener('click', scrollToComments);
  $('ntLike').addEventListener('click', function () { N.toggle(N.current().id, 'liked'); NN.pop(this.querySelector('img')); });
  $('ntCollect').addEventListener('click', function () { N.toggle(N.current().id, 'saved'); NN.pop(this.querySelector('img')); NN.toast(N.current().saved ? '已收藏' : '已取消收藏'); });
  $('ntAuthor').addEventListener('click', function () { N.profile(N.current().authorId); });
  $('ntFollow').addEventListener('click', function () { var person = N.person(N.current().authorId), on = !followState(person); if (!on && NN.confirmUnfollow) { NN.confirmUnfollow({ name: person.name, av: person.avatar }, function () { NN.followFx($('ntFollow'), function () { if (person.msgId) NN.msg.setFollowing(person.msgId, false); syncDetail(); }, false); NN.toast('已取消关注'); }); return; } NN.followFx($('ntFollow'), function () { if (person.msgId) NN.msg.setFollowing(person.msgId, on); syncDetail(); }, on); NN.toast(followState(person) ? '已关注' : '已取消关注'); });
  $('ntEdit').addEventListener('click', function () { N.compose(N.current().id); });

  function renderMedia() {
    var e = S.editor; if (!e) return;
    $('ntMediaList').innerHTML = e.media.map(function (m) { return '<div class="nt-media-item"><button class="nt-preview" data-nt-preview="' + m.id + '" aria-label="预览' + (m.type === 'video' ? '视频' : '图片') + '">' + mediaHTML(m, false) + (m.type === 'video' ? '<img class="nt-video-play" src="assets/notes/play.svg" alt="">' : '') + '</button><button class="nt-media-remove" data-nt-remove-media="' + m.id + '" aria-label="移除媒体"><img class="nt-remove-bg" src="assets/notes/remove-bg.svg" alt=""><img class="nt-remove-x" src="assets/notes/remove-x.svg" alt=""></button></div>'; }).join('') + (e.media.length < 6 ? '<button class="nt-media-add" data-sheet="notemedia" aria-label="添加图片或视频"><img src="assets/notes/add.svg" alt=""><span>' + e.media.length + '/6</span></button>' : '');
  }
  function renderEditorSettings() {
    var e = S.editor; if (!e) return;
    var place = N.place(e.placeId); $('ntComposePlace').textContent = place ? place.name : '标记地点'; $('ntComposePrivacy').textContent = N.privacyLabels[e.privacy];
    var privacyIcon = document.querySelector('[data-nt-privacy="' + e.privacy + '"] .nt-privacy-icon');
    if (privacyIcon) $('ntComposePrivacyIcon').innerHTML = privacyIcon.innerHTML;
    each($('ntComposeTopics').querySelectorAll('[data-nt-topic]'), function (b) { b.classList.toggle('is-on', e.topics.indexOf(b.getAttribute('data-nt-topic')) >= 0); });
    each($('ntComposeTopics').querySelectorAll('.nt-custom-topic'), function (b) { b.remove(); });
    e.topics.filter(function (t) { return ['飞盘小白','飞盘小白局','运动日常','球场见'].indexOf(t) < 0; }).forEach(function (t) { $('ntComposeTopics').insertAdjacentHTML('beforeend', '<button class="nt-custom-topic is-on" data-nt-topic="' + esc(t) + '">#' + esc(t) + '</button>'); });
  }
  function renderEditor() { var e = S.editor || N.begin(); $('ntComposeTitle').value = e.title; $('ntComposeBody').value = e.body; $('ntComposeHeading').textContent = e.sourceNoteId ? '编辑笔记' : '发布笔记'; $('ntPublish').textContent = e.sourceNoteId ? '保存修改' : '发布笔记'; renderMedia(); renderEditorSettings(); }
  NN.hooks.notecompose = { enter: renderEditor, resume: renderEditorSettings };
  $('ntComposeTitle').addEventListener('input', function () { N.updateEditor({ title: this.value }); });
  $('ntComposeBody').addEventListener('input', function () { N.updateEditor({ body: this.value }); });
  $('ntSaveDraft').addEventListener('click', function () { if (!N.saveDraft()) { NN.toast('先写点内容，再存草稿吧'); return; } NN.toast('草稿已保存，本次打开内可继续编辑'); N.openDrafts(); });
  $('ntPublish').addEventListener('click', function () {
    if (publishBusy) return;
    N.updateEditor({ title: $('ntComposeTitle').value, body: $('ntComposeBody').value });
    var result = N.publish(); if (result.error) { NN.toast(result.error); if (!$('ntComposeTitle').value.trim()) $('ntComposeTitle').focus({ preventScroll: true }); return; }
    publishBusy = true; this.disabled = true; lastPublished = result.note.id;
    $('ntSuccessHeading').textContent = result.editing ? '笔记修改成功' : '笔记发布成功'; $('ntSuccessPrivacy').textContent = N.privacyLabels[result.note.privacy]; openDialog('ntSuccessDialog', 'ntSuccessView');
    setTimeout(function () { publishBusy = false; $('ntPublish').disabled = false; }, 300);
  });
  $('ntSuccessView').addEventListener('click', function () { closeDialog(false); S.currentId = lastPublished; NN.go('note', 'replace'); });
  $('ntSuccessHome').addEventListener('click', function () { closeDialog(false); NN.go('shequ', 'tab'); });
  NN.hooks['sheet-noteprivacy'] = { enter: function () { var e = S.editor || N.begin(); each(document.querySelectorAll('[data-nt-privacy]'), function (b) { var on = b.getAttribute('data-nt-privacy') === e.privacy; b.querySelector('b').textContent = on ? '✓' : ''; b.setAttribute('aria-pressed', String(on)); }); } };
  $('ntPickImages').addEventListener('click', function () { NN.closeSheet(); $('ntImageFiles').click(); });
  $('ntPickVideos').addEventListener('click', function () { NN.closeSheet(); $('ntVideoFiles').click(); });
  async function acceptFiles(input, kind) {
    var files = Array.from(input.files || []); input.value = ''; if (!files.length) return;
    if (!S.editor) N.begin(); var editorAtStart = S.editor, available = 6 - S.editor.media.length, accepted = [], rejected = 0;
    if (files.length > available) NN.toast('图片和视频合计最多 6 项');
    for (var i = 0; i < files.length && accepted.length < available; i++) {
      var file = files[i], type = file.type || '', valid = kind === 'image' ? /^image\//.test(type) : /^video\//.test(type);
      if (!valid) { rejected++; continue; }
      var url = URL.createObjectURL(file);
      var good = await new Promise(function (resolve) {
        var probe = kind === 'image' ? new Image() : document.createElement('video'), settled = false;
        var timeout = setTimeout(function () { finish(false); }, 15000);
        function finish(ok) { if (settled) return; settled = true; clearTimeout(timeout); if (kind === 'video') { probe.removeAttribute('src'); probe.load(); } resolve(ok); }
        probe.onerror = function () { finish(false); }; if (kind === 'image') probe.onload = function () { finish(true); }; else { probe.preload = 'metadata'; probe.onloadedmetadata = function () { finish(true); }; } probe.src = url;
      });
      if (good) accepted.push({ src: url, type: kind, name: file.name }); else { URL.revokeObjectURL(url); rejected++; }
    }
    // A file chooser may outlive navigation; retain the original editor only when it is still active.
    if (S.editor !== editorAtStart) { accepted.forEach(function (m) { URL.revokeObjectURL(m.src); }); return; }
    var added = N.addMedia(accepted); accepted.slice(added).forEach(function (m) { URL.revokeObjectURL(m.src); }); renderMedia(); if (rejected) NN.toast('部分文件无法读取，请选择浏览器支持的图片或视频');
  }
  $('ntImageFiles').addEventListener('change', function () { acceptFiles(this, 'image'); }); $('ntVideoFiles').addEventListener('change', function () { acceptFiles(this, 'video'); });
  $('ntTopicForm').addEventListener('submit', function (event) { event.preventDefault(); var topic = $('ntTopicInput').value.trim().replace(/^#+/, '').trim(); if (!topic) return; var topics = S.editor.topics.slice(); if (topics.indexOf(topic) < 0) topics.push(topic); N.updateEditor({ topics: topics }); renderEditorSettings(); closeDialog(); });

  function openLocation(from) { locationSource = from; selectedPlace = from === 'editor' ? (S.editor && S.editor.placeId) : N.current().placeId; $('ntPlaceSearch').value = ''; NN.go('notelocation'); }
  function renderPlaces() {
    var query = $('ntPlaceSearch').value.trim(), list = N.places.filter(function (p) { return !query || (p.name + p.address).indexOf(query) >= 0; });
    $('ntPlaces').innerHTML = list.length ? list.map(function (p) { var on = p.id === selectedPlace; return '<button class="nt-location-option" role="radio" aria-checked="' + on + '" data-nt-place="' + p.id + '"><i>' + (on ? '✓' : '') + '</i><span><strong>' + esc(p.name) + '</strong><small>' + esc(p.address) + '</small></span><em>' + esc(p.distance) + '</em></button>'; }).join('') : '<p class="nt-no-comments">没有找到相关地点</p>';
  }
  NN.hooks.notelocation = { enter: function () { if (!selectedPlace && locationSource === 'detail') selectedPlace = N.current().placeId; renderPlaces(); } };
  $('ntChoosePlace').addEventListener('click', function () { openLocation('editor'); }); $('ntPlace').addEventListener('click', function () { openLocation('detail'); });
  $('ntPlaceSearch').addEventListener('input', renderPlaces); $('ntClearPlaceSearch').addEventListener('click', function () { $('ntPlaceSearch').value = ''; renderPlaces(); $('ntPlaceSearch').focus({ preventScroll: true }); });
  $('ntPlaceDone').addEventListener('click', function () { if (locationSource === 'editor') { if (!selectedPlace) { NN.toast('请选择一个地点'); return; } N.updateEditor({ placeId: selectedPlace }); } NN.back(); });

  function renderProfile() {
    var person = N.person(S.profileId), tab = S.profileTab;
    $('ntProfileAvatar').src = person.profileAvatar; $('ntProfileName').textContent = person.name; var profileId = String(person.handle || '').split('·').pop().trim(); $('ntProfileId').textContent = 'ID：' + profileId; $('pfProfileCopyId').setAttribute('aria-label', '复制 ID：' + profileId); $('ntProfileEdit').hidden = person.id !== 'me';
    $('ntProfileFollowing').textContent = person.id === 'me' && NN.msg ? NN.msg.followingCount() : '233';
    var received = S.notes.filter(function (n) { return n.authorId === person.id; }).reduce(function (sum, n) { return sum + n.likes + n.saves; }, 0); $('ntProfileReceived').textContent = received;
    each(document.querySelectorAll('[data-nt-profile-tab]'), function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-nt-profile-tab') === tab)); });
    var list = N.profileNotes(tab, $('ntProfileSearch').value), html = ['', ''];
    if (person.id === 'me' && tab === 'notes' && !$('ntProfileSearch').value.trim()) html[0] = '<button class="nt-profile-draft-tile" data-nt-open-drafts>草稿箱' + (S.drafts.length ? ' · ' + S.drafts.length : '') + '</button>';
    list.forEach(function (n, i) { html[i % 2] += cardHTML(n, n.privacy === 'public' ? '' : N.privacyLabels[n.privacy]); });
    $('ntProfileGrid').innerHTML = '<div class="notes-col">' + html[0] + '</div><div class="notes-col">' + html[1] + '</div>';
    $('ntProfileEmpty').hidden = !!list.length || !!html[0]; syncCards();
  }
  NN.hooks.noteprofile = { enter: renderProfile, resume: renderProfile };
  $('ntProfileSearchToggle').addEventListener('click', function () { $('ntProfileSearchLabel').hidden = false; $('ntProfileSearch').focus({ preventScroll: true }); });
  $('ntProfileSearchCancel').addEventListener('click', function () { $('ntProfileSearch').value = ''; $('ntProfileSearchLabel').hidden = true; renderProfile(); }); $('ntProfileSearch').addEventListener('input', renderProfile);
  $('ntProfileShare').addEventListener('click', function () { NN.msg.openShare(N.person(S.profileId).name, { kind: 'profile' }); });
  $('ntProfileEdit').addEventListener('click', function () { NN.toast('个人资料编辑演示版暂未开放'); });
  $('ntProfileStats').addEventListener('click', function () { NN.toast('获赞与收藏共 ' + $('ntProfileReceived').textContent); });

  function renderDrafts() {
    var selected = draftSelection.filter(function (id) { return S.drafts.some(function (d) { return d.id === id; }); }); draftSelection = selected;
    var list = draftTab === 'note' || draftTab === 'all' ? S.drafts.slice().sort(function (a, b) { return b.updated - a.updated; }) : [];
    $('ntDraftHeading').textContent = draftManaging ? '管理草稿' : '接着上次，继续创作'; $('ntDraftManage').textContent = draftManaging ? '取消' : '管理'; $('ntDraftMeta').textContent = draftManaging ? '已选 ' + selected.length + ' 项' : '未发布的内容，仅自己可见';
    each(document.querySelectorAll('[data-nt-draft-tab]'), function (b) { b.classList.toggle('is-on', b.getAttribute('data-nt-draft-tab') === draftTab); });
    $('ntDraftList').innerHTML = list.map(function (d) { var data = d.data; return '<article class="nt-draft-card"><header><strong>笔记</strong><time>' + new Date(d.updated).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) + '</time></header><h3>' + esc(data.title || '未命名笔记') + '</h3><p>已添加' + (data.media.length ? ' ' + data.media.length + ' 项媒体' : '正文') + ' · ' + (data.placeId ? '地点已选择' : '地点待确认') + '</p><footer><span>未发布 · 已自动保存</span><button class="nt-draft-open" data-nt-draft-open="' + d.id + '">继续编辑</button></footer>' + (draftManaging ? '<label class="nt-draft-select"><span>选择此草稿</span><input type="checkbox" data-nt-draft-select="' + d.id + '"' + (selected.indexOf(d.id) >= 0 ? ' checked' : '') + '></label>' : '') + '</article>'; }).join('');
    $('ntDraftEmpty').hidden = !!list.length; $('ntDraftFooter').hidden = !draftManaging; $('ntDraftDelete').textContent = '删除 (' + selected.length + ')'; $('ntDraftDelete').disabled = !selected.length;
    document.querySelector('#page-notedrafts .nt-drafts-scroll').style.bottom = draftManaging ? '96px' : '0px';
  }
  NN.hooks.notedrafts = { enter: renderDrafts, resume: renderDrafts };
  $('ntDraftManage').addEventListener('click', function () { draftManaging = !draftManaging; if (!draftManaging) draftSelection = []; renderDrafts(); });
  $('ntDraftSelectAll').addEventListener('click', function () { draftSelection = draftSelection.length === S.drafts.length ? [] : S.drafts.map(function (d) { return d.id; }); renderDrafts(); });
  $('ntDraftDelete').addEventListener('click', function () { if (!draftSelection.length) return; $('ntDeleteHeading').textContent = '删除这 ' + draftSelection.length + ' 条草稿？'; openDialog('ntDeleteDialog'); });
  $('ntDeleteConfirm').addEventListener('click', function () { N.deleteDrafts(draftSelection); draftSelection = []; closeDialog(); renderDrafts(); NN.toast('草稿已删除'); });
  $('ntDraftCreate').addEventListener('click', function () { N.compose(); });

  function returnFromReport() { clearTimeout(reportTimer); closeDialog(false); if (NN.current() === 'notereport') NN.back(); }
  NN.hooks.notereport = { enter: function () { reportReason = null; $('ntReportSubmit').disabled = true; each($('ntReportReasons').querySelectorAll('[data-reason]'), function (b) { b.setAttribute('aria-checked', 'false'); b.querySelector('i').textContent = ''; }); } };
  $('ntReportSubmit').addEventListener('click', function () { if (!reportReason) return; openDialog('ntReportSuccess', 'ntReportBack'); clearTimeout(reportTimer); reportTimer = setTimeout(returnFromReport, 2000); }); $('ntReportBack').addEventListener('click', returnFromReport);

  // 已有卡片优先处理：点赞不会误打开详情，也不会触发旧版“暂未开放”。
  app.addEventListener('click', function (event) {
    var card = event.target.closest('.note[data-note-id]'); if (!card) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (event.target.closest('.like')) { N.toggle(card.getAttribute('data-note-id'), 'liked'); NN.pop(event.target.closest('.like').querySelector('img')); }
    else N.open(card.getAttribute('data-note-id'));
  }, true);
  app.addEventListener('keydown', function (event) {
    var card = event.target.closest('.note[data-note-id]'); if (!card || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault(); event.target.click();
  });
  app.addEventListener('click', function (event) {
    var b;
    if ((b = event.target.closest('[data-nt-dialog-close]'))) { closeDialog(); return; }
    if ((b = event.target.closest('[data-nt-author]'))) { N.profile(b.getAttribute('data-nt-author')); return; }
    if ((b = event.target.closest('[data-nt-reply]'))) { openComment(b.getAttribute('data-nt-reply'), b.getAttribute('data-name')); return; }
    if ((b = event.target.closest('[data-nt-slide]'))) { gallery.goTo(+b.getAttribute('data-nt-slide')); return; }
    if ((b = event.target.closest('[data-nt-remove-media]'))) { N.removeMedia(b.getAttribute('data-nt-remove-media')); renderMedia(); return; }
    if ((b = event.target.closest('[data-nt-preview]'))) { var m = S.editor.media.find(function (item) { return item.id === b.getAttribute('data-nt-preview'); }); if (m) { $('ntPreviewMedia').innerHTML = mediaHTML(m, true); openDialog('ntPreviewDialog'); } return; }
    if ((b = event.target.closest('[data-nt-topic-add]'))) { $('ntTopicInput').value = ''; openDialog('ntTopicDialog', 'ntTopicInput'); return; }
    if ((b = event.target.closest('[data-nt-topic]'))) { var topic = b.getAttribute('data-nt-topic'), topics = S.editor.topics.slice(), i = topics.indexOf(topic); if (i < 0) topics.push(topic); else topics.splice(i, 1); N.updateEditor({ topics: topics }); renderEditorSettings(); return; }
    if ((b = event.target.closest('[data-nt-privacy]'))) { N.updateEditor({ privacy: b.getAttribute('data-nt-privacy') }); renderEditorSettings(); NN.closeSheet(); return; }
    if ((b = event.target.closest('[data-nt-place]'))) { selectedPlace = b.getAttribute('data-nt-place'); renderPlaces(); return; }
    if ((b = event.target.closest('[data-nt-profile-tab]'))) { var tab = b.getAttribute('data-nt-profile-tab'); if (tab === 'played') { NN.toast('玩过的活动演示版暂未开放'); return; } S.profileTab = tab; renderProfile(); return; }
    if ((b = event.target.closest('[data-nt-open-drafts]'))) { N.openDrafts(); return; }
    if ((b = event.target.closest('[data-nt-draft-open]'))) { N.compose(null, b.getAttribute('data-nt-draft-open')); return; }
    if ((b = event.target.closest('[data-nt-draft-tab]'))) { draftTab = b.getAttribute('data-nt-draft-tab'); renderDrafts(); return; }
    if ((b = event.target.closest('[data-nt-follow-list]'))) { NN.msg.flTab = b.getAttribute('data-nt-follow-list'); NN.go('follow'); return; }
    if ((b = event.target.closest('[data-nt-footprint]'))) { NN.toast('足迹演示版暂未开放'); return; }
    if ((b = event.target.closest('[data-nt-search-topic]'))) { $('srInput').value = b.getAttribute('data-nt-search-topic'); NN.go('search'); setTimeout(function () { document.querySelector('#srTabs [data-tab-key="note"]').click(); $('srGo').click(); }, 280); return; }
    if ((b = event.target.closest('[data-reason]'))) { reportReason = b.getAttribute('data-reason'); $('ntReportSubmit').disabled = false; each($('ntReportReasons').querySelectorAll('[data-reason]'), function (item) { var on = item === b; item.setAttribute('aria-checked', String(on)); item.querySelector('i').textContent = on ? '✓' : ''; }); }
  });
  $('ntDraftList').addEventListener('change', function (event) { var input = event.target.closest('[data-nt-draft-select]'); if (!input) return; var id = input.getAttribute('data-nt-draft-select'); draftSelection = draftSelection.filter(function (x) { return x !== id; }); if (input.checked) draftSelection.push(id); renderDrafts(); });
  document.addEventListener('keydown', function (event) {
    if (!activeDialog) return;
    if (event.key === 'Escape') { event.preventDefault(); if (activeDialog.id === 'ntReportSuccess') returnFromReport(); else if (activeDialog.id === 'ntSuccessDialog') $('ntSuccessView').click(); else closeDialog(); return; }
    if (event.key === 'Tab') { var focusables = Array.from(activeDialog.querySelectorAll('button:not(.nt-dialog-mask),input,textarea')).filter(function (el) { return !el.disabled && !el.hidden; }); if (!focusables.length) return; var first = focusables[0], last = focusables[focusables.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus({ preventScroll: true }); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus({ preventScroll: true }); } }
  });
  app.addEventListener('error', function (event) { var media = event.target; if (media.matches && media.matches('.nt-page img[alt="笔记图片"],.nt-page video,.nt-preview-box video,.nt-preview-box img[alt="笔记图片"]')) { var message = document.createElement('div'); message.className = 'nt-media-error'; message.textContent = '媒体暂时无法加载'; media.replaceWith(message); } }, true);
  window.addEventListener('hashchange', function () { closeDialog(false); clearTimeout(reportTimer); each(document.querySelectorAll('video'), function (video) { video.pause(); }); });
  window.addEventListener('beforeunload', N.dispose);
  window.addEventListener('nn:followchange', function () { if (NN.current() === 'note') syncDetail(); if (NN.current() === 'noteprofile') renderProfile(); });

  // 复用原有「我的」菜单入口，不改变原有按钮位置（社牛、聚牛头像入口在 profile.js 的 #sqMe / #jnMe）。
  each(document.querySelectorAll('#page-mine .menu-item'), function (item) { var label = item.querySelector('.label'); if (!label) return; if (label.textContent === '我的收藏' || label.textContent === '草稿箱') { item.removeAttribute('data-toast'); item.addEventListener('click', function () { if (label.textContent === '草稿箱') N.openDrafts(); else N.profile('me', 'saved'); }); } });
  N.subscribe(function () { syncCards(); if (NN.current() === 'note') { syncDetail(); renderComments(); } if (NN.current() === 'noteprofile') renderProfile(); if (NN.current() === 'notedrafts') renderDrafts(); });
  var shequHooks = NN.hooks.shequ || {}, originalShequShow = shequHooks.show;
  shequHooks.show = function (mode) { syncFeeds(); if (originalShequShow) originalShequShow(mode); }; NN.hooks.shequ = shequHooks;
  var homeHooks = NN.hooks.home || {}, originalHomeShow = homeHooks.show;
  homeHooks.show = function (mode) { syncFeeds(); if (originalHomeShow) originalHomeShow(mode); }; NN.hooks.home = homeHooks;
  decorateCards(document); syncFeeds(); renderDetail(true); renderDrafts();
})();

