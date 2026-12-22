/* 收藏、历史、草稿、常用信息、报名与课包。 */
(function(){
  'use strict';
  var NN=window.NN,M=NN.mine,U=M.ui,$=U.$,esc=U.esc,img=U.image,each=U.each;
  var types={note:'笔记',venue:'场馆',activity:'活动',game:'组局',match:'赛事'};
  var filters={favorites:'all',history:'all',drafts:'all',signups:'all',courses:'available'},managing=false,selected=[],editingId=null,personEditing=false,cardFilter='reco';
  function rowHTML(row,history){var thumb=history&&row.type==='venue'?img('assets/mine/history-location.svg'):row.cover?img(row.cover,'cover'):img('assets/notes/draft.svg');return'<button class="my-content-row" data-my-action="entry" data-my-type="'+row.type+'" data-my-id="'+esc(row.target)+'"><span class="my-content-thumb">'+thumb+'</span><span class="my-content-text"><strong>'+esc(row.title)+'</strong><small>'+esc(history?types[row.type]+' · '+row.clock:row.sub)+'</small></span>'+img('assets/mine/chevron16.svg','my-content-arrow')+'</button>';}
  function renderFavorites(){var list=M.collections(filters.favorites,$('myFavoritesSearch').value);$('myFavoritesList').innerHTML=list.length?'<div class="my-card my-content-list">'+list.map(function(r){return rowHTML(r,false);}).join('')+'</div>':U.empty('还没有相关收藏，去发现喜欢的内容吧','shequ','去发现');}
  function renderHistory(){var rows=M.history(filters.history,$('myHistorySearch').value),html='',day='';rows.forEach(function(row){if(row.day!==day){if(day)html+='</div>';html+=day?'<h2>'+esc(row.day)+'</h2>':'<div class="my-history-head"><h2>'+esc(row.day)+'</h2><button type="button" class="my-clear-btn" data-my-action="clear-history" aria-label="清空全部浏览记录"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>清空</button></div>';day=row.day;html+='<div class="my-card my-content-list">';}html+=rowHTML(row,true);});if(day)html+='</div>';$('myHistoryList').innerHTML=html||U.empty('暂无相关浏览记录','shequ','去发现');}
  M.filters.favorites=function(key){filters.favorites=key;renderFavorites();};M.filters.history=function(key){filters.history=key;renderHistory();};
  $('myFavoritesSearch').addEventListener('input',renderFavorites);$('myHistorySearch').addEventListener('input',renderHistory);
  U.hook('myfavorites',renderFavorites);U.hook('myhistory',renderHistory);
  M.actions['clear-history']=function(){U.dialog({title:'清空浏览记录？',text:'清空本次演示中的全部浏览记录。之后浏览的内容会重新记录。',confirm:'清空记录',submit:function(){M.clearHistory();NN.toast('浏览记录已清空');return true;}});};
  M.openEntry=function(type,id){U.close(false);if(type==='note'){NN.notes.open(id);return;}if(type==='venue'){var venue=NN.booking.VENUES[+id];if(!venue)return;NN.booking.S.v=venue;NN.booking.S.sport=venue.sports[0];NN.go('venue');return;}var o=NN.store.get(id);if(NN.juniu.get(id)){NN.event.open(id);return;}if(o&&o.ref&&(!o.ref.ev||NN.juniu.get(o.ref.ev))){NN.orders.event(o);return;}if(o){NN.orders.open(id);return;}var activity=M.state.activities.find(function(a){return a.id===id;});if(!activity)return;M.record('activity',id);U.dialog({title:activity.title,html:img(activity.cover)+'<p><strong>'+esc(activity.group)+'</strong></p><p>'+esc(activity.time)+'</p><p>'+esc(activity.place)+'</p><button type="button" class="my-dialog-action" data-my-action="toggle-activity" data-my-id="'+id+'" aria-pressed="'+activity.saved+'">'+(activity.saved?'已收藏 · 取消收藏':'收藏活动')+'</button><button type="button" class="my-dialog-action" data-my-route="mysignups">查看我的报名</button>'});};
  M.actions.entry=function(button){M.openEntry(button.getAttribute('data-my-type'),button.getAttribute('data-my-id'));};
  M.actions['toggle-activity']=function(button){var on=M.toggleActivity(button.getAttribute('data-my-id'));button.textContent=on?'已收藏 · 取消收藏':'收藏活动';button.setAttribute('aria-pressed',String(on));NN.toast(on?'活动已收藏':'已取消收藏');};
  function renderDrafts(){var all=M.drafts('all'),rows=M.drafts(filters.drafts);selected=selected.filter(function(id){return all.some(function(d){return d.id===id;});});$('myDraftManage').textContent=managing?'取消':'管理';$('myDraftSelectionText').textContent=managing?'已选 '+selected.length+' 项':'未发布的内容，仅自己可见';$('myDraftList').innerHTML=rows.map(function(d){return'<article class="my-draft-card'+(managing?' is-managing':'')+'">'+(d.cover?img(d.cover,'my-draft-cover'):'')+'<header><strong>'+types[d.type]+'</strong><time>'+esc(d.clock)+'</time></header><h3>'+esc(d.title)+'</h3><p>'+esc(d.body)+'</p><footer><span>未发布 · 已自动保存</span><button data-my-action="draft-open" data-my-id="'+esc(d.id)+'">继续编辑</button></footer>'+(managing?'<label class="my-draft-select"><span class="my-sr">选择 '+esc(d.title)+'</span><input type="checkbox" data-my-draft-check="'+esc(d.id)+'"'+(selected.indexOf(d.id)>=0?' checked':'')+'></label>':'')+'</article>';}).join('')||U.empty('这个分类还没有草稿')+'<button class="my-outline my-add-person" data-my-action="new-note">去写一篇笔记</button>';$('myDraftFooter').hidden=!managing;$('myDraftDelete').disabled=!selected.length;$('myDraftDelete').textContent='删除 ('+selected.length+')';document.querySelector('#page-mydrafts .my-scroll').style.bottom=managing?'92px':'0px';}
  M.filters.drafts=function(key){filters.drafts=key;renderDrafts();};U.hook('mydrafts',renderDrafts);
  $('myDraftManage').addEventListener('click',function(){managing=!managing;selected=[];renderDrafts();});
  document.getElementById('app').addEventListener('change',function(e){var input=e.target.closest('[data-my-draft-check]');if(!input)return;var id=input.getAttribute('data-my-draft-check');if(input.checked&&selected.indexOf(id)<0)selected.push(id);else selected=selected.filter(function(x){return x!==id;});renderDrafts();});
  $('myDraftSelectAll').addEventListener('click',function(){var ids=M.drafts(filters.drafts).map(function(d){return d.id;});var all=ids.every(function(id){return selected.indexOf(id)>=0;});selected=all?selected.filter(function(id){return ids.indexOf(id)<0;}):Array.from(new Set(selected.concat(ids)));renderDrafts();});
  $('myDraftDelete').addEventListener('click',function(){if(!selected.length)return;U.dialog({title:'删除这 '+selected.length+' 条草稿？',text:'删除后，本次演示内无法恢复，请确认是否继续。',confirm:'确认删除',submit:function(){M.deleteDrafts(selected);selected=[];renderDrafts();NN.toast('草稿已删除');return true;}});});
  M.actions['new-note']=function(){NN.notes.compose();};
  M.actions['draft-open']=function(button){var id=button.getAttribute('data-my-id'),draft=M.drafts('all').find(function(d){return d.id===id;});if(!draft)return;if(draft.type==='note'){NN.notes.compose(null,id);return;}U.dialog({title:'继续编辑 · '+types[draft.type],html:U.field('title','标题',draft.title)+'<label>内容说明<textarea name="body">'+esc(draft.body)+'</textarea></label><p class="my-muted">修改会保存在本次演示的草稿箱中。</p>',confirm:'保存草稿',submit:function(values){if(!M.updateDraft(id,values))return'请填写草稿标题';NN.toast('草稿已保存');return true;}});};
  function renderInfo(){$('myInfoList').innerHTML=M.state.people.map(function(p){return'<button class="my-info-row" data-my-action="person-edit" data-my-id="'+p.id+'"><span><strong>'+esc(M.maskName(p.name))+'</strong><small>证件号码　'+esc(M.maskIdentity(p.identity))+'</small><small>联系电话　'+esc(M.maskPhone(p.phone))+'</small></span>'+img('assets/mine/info-chevron.svg')+'</button>';}).join('')||U.empty('暂无常用信息，添加后可用于报名');}
  U.hook('myinfo',renderInfo);
  function paintPersonMode(){
    var p=editingId&&M.person(editingId),viewOnly=!!p&&!personEditing;
    document.querySelector('#page-myinfoedit .nav-title').textContent=p?(viewOnly?'常用信息详情':'编辑常用信息'):'新增常用信息';
    ['myPersonName','myPersonIdentity','myPersonPhone'].forEach(function(id){$(id).readOnly=viewOnly;});
    $('myEditPerson').hidden=!viewOnly;
    $('mySavePerson').hidden=viewOnly;
    $('mySavePerson').textContent=p?'保存修改':'保存信息';
    checkInfoForm();
  }
  function personEditor(entering){
    if(!entering)return;
    var p=editingId&&M.person(editingId);
    personEditing=!p;
    $('myPersonName').value=p?p.name:'';
    $('myPersonIdentity').value=p&&p.identity.indexOf('*')<0?p.identity:'';
    $('myPersonPhone').value=p&&p.phone.indexOf('*')<0?p.phone:'';
    $('myPersonIdentity').placeholder=p?'尾号 '+p.identity.slice(-4):'请输入证件号码';
    $('myPersonPhone').placeholder=p?M.maskPhone(p.phone):'请输入联系手机';
    $('myInfoNotice').innerHTML=p?'已保存的证件号码和电话可留空，保留原有内容。<br>本次演示只检查填写格式，不进行真实身份认证。':'仅用于报名、购买保障时的实名核验。<br>保存前请核对姓名和证件号码是否一致。';
    $('myInfoError').hidden=true;
    $('myDeletePerson').hidden=!p;
    paintPersonMode();
  }
  function checkInfoForm(){var existing=editingId&&M.person(editingId);$('mySavePerson').disabled=!($('myPersonName').value.trim().length>=2&&(existing||$('myPersonIdentity').value.trim())&&(existing||$('myPersonPhone').value.trim()));}
  U.hook('myinfoedit',personEditor);
  $('myAddPerson').addEventListener('click',function(){editingId=null;NN.go('myinfoedit');});
  M.actions['person-edit']=function(button){editingId=button.getAttribute('data-my-id');NN.go('myinfoedit');};
  $('myEditPerson').addEventListener('click',function(){
    if(!editingId||!M.person(editingId))return;
    personEditing=true;
    paintPersonMode();
    $('myPersonName').focus({preventScroll:true});
  });
  $('myInfoForm').addEventListener('input',function(){$('myInfoError').hidden=true;checkInfoForm();});
  $('myInfoForm').addEventListener('submit',function(e){
    e.preventDefault();
    if(editingId&&!personEditing)return;
    var values={name:$('myPersonName').value,identity:$('myPersonIdentity').value,phone:$('myPersonPhone').value};
    var result=M.savePerson(editingId,values);
    if(result.error){$('myInfoError').textContent=result.error;$('myInfoError').hidden=false;return;}
    if(editingId){personEditor(true);$('myEditPerson').focus({preventScroll:true});NN.toast('常用信息已更新');return;}
    NN.back();
    NN.toast('常用信息已保存');
  });
  $('myDeletePerson').addEventListener('click',function(){U.dialog({title:'删除这条常用信息？',text:'删除后需要重新填写，已有的报名记录不受影响。',confirm:'删除',submit:function(){M.deletePerson(editingId);editingId=null;NN.back();NN.toast('常用信息已删除');return true;}});});
  var statusNames={pay:'待付款',up:'待参加',ended:'已结束',cancelled:'已取消'};
  function signupState(a){return a.wait&&a.status==='up'?'候补中':statusNames[a.status];}
  /* 我发起的：聚牛里自己发布的组局、活动、赛事 */
  function renderMade(){var q=$('mySignupSearch').value.trim(),rows=NN.juniu.items.filter(function(it){return it.mine&&(!q||(it.title+it.place).indexOf(q)>=0);});$('mySignupList').innerHTML=rows.map(function(it){var ph=NN.juniu.phase(it);return'<button class="my-signup-card" data-ev="'+it.id+'"><header><h2>'+esc(it.title)+'</h2><small>'+({over:'已结束',live:'进行中',closed:'报名截止'}[ph]||'报名中')+'</small></header><p>'+NN.event.when(it)+'</p><p class="my-signup-group">'+NN.juniu.typeLabel(it.type)+' · 已报名 '+it.n+'/'+it.cap+' 人</p><p>'+esc(it.place)+'</p><footer>'+NN.juniu.priceText(it)+' · 查看和管理 ›</footer></button>';}).join('')||U.empty('还没有发起过组局或活动','juniu','去聚牛发布');}
  function renderSignups(){if(filters.signups==='made'){renderMade();return;}var rows=M.signupList(filters.signups,$('mySignupSearch').value);$('mySignupList').innerHTML=rows.map(function(a){return'<button class="my-signup-card" data-my-action="signup" data-my-id="'+a.id+'"><header><h2>'+esc(a.title)+'</h2><small>'+signupState(a)+'</small></header><p>'+esc(a.time)+'</p><p class="my-signup-group">'+esc(a.group)+' · '+a.people+'人</p><p>'+esc(a.place)+'</p><footer>'+(a.status==='pay'?'等待付款 · 查看报名详情 ›':a.status==='up'?(a.wait?'候补中 · 有名额会通知你':'已报名 · 查看报名详情 ›'):a.status==='ended'?'活动已结束 · 感谢一起运动的你':'报名已取消 · 查看活动信息')+'</footer></button>';}).join('')||U.empty('暂无相关报名记录','juniu','发现活动');}
  U.hook('mysignups',renderSignups);M.filters.signups=function(key){filters.signups=key;renderSignups();};$('mySignupSearch').addEventListener('input',renderSignups);
  M.actions.signup=M.actions.course=function(button){NN.orders.open(button.getAttribute('data-my-id'));};   // 报名、课包都是订单，点开看订单详情
  function renderCourses(){var rows=M.state.courses.filter(function(c){return c.status===filters.courses&&(! $('myCourseSearch').value.trim()||(c.title+' '+c.place).indexOf($('myCourseSearch').value.trim())>=0);}),html='';if(filters.courses==='available'&&rows.length)html='<section class="my-course-summary"><h2>把热爱，练成日常</h2><p>'+rows.length+' 个可用课包 · 共剩余 '+rows.reduce(function(n,c){return n+c.remaining;},0)+' 课时</p></section>';$('myCourseList').innerHTML=html+rows.map(function(c){return'<button class="my-course-card" data-my-action="course" data-my-id="'+c.id+'"><header><h2>'+esc(c.title)+'</h2><small>'+(c.status==='available'?'可使用':'已用完')+'</small></header><p>'+esc(c.place)+'</p><p class="my-course-count">剩余 '+c.remaining+' / '+c.total+' 课时</p><p>有效期至 '+c.until+'</p><footer>'+esc(c.rule)+'</footer></button>';}).join('')||U.empty('暂无相关课包');}
  U.hook('mycourses',renderCourses);M.filters.courses=function(key){filters.courses=key;renderCourses();};$('myCourseSearch').addEventListener('input',renderCourses);
  function renderCards(){var rows=NN.booking.VENUES.slice();if(cardFilter==='near')rows.sort(function(a,b){return a.dist-b.dist;});if(cardFilter==='fav')rows=rows.filter(function(v){return v.fav;});$('myCardVenues').innerHTML=rows.map(NN.booking.cardHTML).join('')||U.empty('暂无收藏场馆，点击场馆星标即可收藏');}
  U.hook('mycards',renderCards);
  document.getElementById('app').addEventListener('click',function(e){var b=e.target.closest('[data-my-card-filter]');if(!b)return;cardFilter=b.getAttribute('data-my-card-filter');each(document.querySelectorAll('[data-my-card-filter]'),function(tab){tab.classList.toggle('is-on',tab===b);});renderCards();});
})();
/* 系统设置：版本号显示 + 检查更新（演示，不真正下载）。 */
(function(){
  'use strict';
  var NN=window.NN,M=NN.mine,U=M.ui,$=U.$;
  var current='V1.0.0',latest='V1.1.0',status='available',timer=0;
  var notes=['订场时间改为底部弹层，开始、结束时间一次选好','俱乐部详情页支持背景大图','修复通用设置多语言选项排版错位'];
  var row=document.querySelector('.my-version-row');
  if(!row)return;
  function paint(text){$('myVersionText').textContent=text;$('myVersionDot').hidden=status!=='available';row.classList.toggle('is-latest',status==='latest');}
  function update(){status='updating';var p=0;paint('更新中 0%');clearInterval(timer);timer=setInterval(function(){p=Math.min(100,p+8+Math.floor(Math.random()*14));paint('更新中 '+p+'%');if(p>=100){clearInterval(timer);current=latest;status='latest';paint(current);NN.toast('已更新到 '+current,'ok');}},120);}
  M.actions.version=function(){
    if(status==='updating')return;
    if(status==='latest'){NN.toast('当前已是最新版本 '+current);return;}
    U.dialog({title:'发现新版本 '+latest,html:'<p class="my-muted">当前版本 '+current+'</p><ul class="my-version-notes">'+notes.map(function(n){return'<li>'+U.esc(n)+'</li>';}).join('')+'</ul>',confirm:'立即更新',submit:function(){update();return true;}});
  };
  paint(current);
})();
