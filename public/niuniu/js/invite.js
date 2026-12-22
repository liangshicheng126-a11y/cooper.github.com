/* =========================================================
   邀请好友：订场成功、组局 / 活动发布成功后，把卡片发给牛牛好友或微信好友
   设计来源：Figma「19 / 通知牛牛好友」「21 / 邀请好友」
   NN.invite.friends(卡片)、NN.invite.wechat(卡片)，卡片：{ kind, id, title, sub, cover }
   ========================================================= */
(function () {
  'use strict';
  var NN = window.NN, K = NN.club, NM = NN.msg, esc = K.esc;
  function $(id) { return document.getElementById(id); }
  var card = null, multi = false, sel = [], q = '';
  var IDS = ['akai', 'zhou', 'lin', 'yu', 'qiao', 'jie'];

  function pic(id) { return '<img src="assets/img/' + NM.users[id].av + '.jpg" alt="">'; }
  function render() {
    var word = q.trim().toLowerCase(), list = IDS.filter(function (id) { return !word || NM.uname(id).toLowerCase().indexOf(word) >= 0; });
    $('ivRecent').hidden = !!word;
    $('ivRow').innerHTML = IDS.map(function (id) { return '<button data-u="' + id + '" aria-label="' + esc(NM.uname(id)) + '">' + pic(id) + '<span>' + esc(NM.uname(id)) + '</span></button>'; }).join('');
    $('ivList').innerHTML = list.map(function (id) {
      var on = sel.indexOf(id) >= 0;
      return '<button class="iv-it' + (on ? ' is-on' : '') + '" data-u="' + id + '"' + (multi ? ' role="checkbox" aria-checked="' + on + '"' : '') + '>' + (multi ? '<i class="ck"></i>' : '') + pic(id) + '<b>' + esc(NM.uname(id)) + '</b></button>';
    }).join('') || '<p class="iv-none">没有找到叫「' + esc(q.trim()) + '」的好友</p>';
    $('ivMulti').textContent = multi ? '取消' : '多选';
    $('ivBar').hidden = !multi;
    $('ivOk').textContent = '发送邀请' + (sel.length ? '（' + sel.length + '）' : '');
    $('ivOk').classList.toggle('is-dis', !sel.length);
  }
  function send(ids) {
    ids.forEach(function (id) { NM.sendCard(id, card); });
    NN.back();
    NN.toast(ids.length > 1 ? '邀请已发给 ' + ids.length + ' 位好友' : '邀请已发给' + NM.uname(ids[0]), 'ok');
  }
  NN.invite = {
    friends: function (c) { card = c; multi = false; sel = []; q = ''; $('ivSearch').value = ''; NN.go('invite'); },
    wechat: function (c) {
      $('iwCard').innerHTML = '<img src="' + c.cover + '" alt=""><div><b>' + esc(c.title) + '</b><span>' + esc(c.sub) + '</span><small>牛牛运动 · ' + (c.kind === 'order' ? '查看行程' : '查看并报名') + '</small></div>';
      NN.openSheet('invwx');
    }
  };
  NN.hooks.invite = { enter: function () { $('ivScroll').scrollTop = 0; render(); } };
  $('ivMulti').addEventListener('click', function () { multi = !multi; sel = []; render(); });
  $('ivSearch').addEventListener('input', function () { q = this.value; render(); });
  $('page-invite').addEventListener('click', function (e) {
    var b = e.target.closest('[data-u]'), id = b && b.getAttribute('data-u');
    if (!id) return;
    if (multi) { var i = sel.indexOf(id); if (i >= 0) sel.splice(i, 1); else sel.push(id); render(); return; }
    K.dialog({ title: '发送邀请给' + NM.uname(id) + '？', text: card.title + ' · ' + card.sub, okText: '发送', cancelText: '取消', onOk: function () { send([id]); } });
  });
  $('ivOk').addEventListener('click', function () { if (sel.length) send(sel.slice()); else NN.toast('先选几位好友'); });
  $('iwOk').addEventListener('click', function () { NN.closeSheet(true); NN.toast('演示版不会打开微信'); });
})();
