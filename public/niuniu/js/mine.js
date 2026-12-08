/* 我的模块共用导航、弹窗和入口。 */
(function () {
  'use strict';
  var NN=window.NN,M=NN.mine,app=document.getElementById('app'),active=false,previousFocus=null,dialogSubmit=null;
  var $=function(id){return document.getElementById(id);};
  function each(items,fn){Array.prototype.forEach.call(items,fn);}
  function esc(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function image(src,cls){return'<img'+(cls?' class="'+cls+'"':'')+' src="'+esc(src)+'" alt="">';}
  function closeDialog(restore){if(!active)return;active=false;$('myDialog').hidden=true;dialogSubmit=null;each(document.querySelectorAll('#app > .page,#tabbar,.wx-capsule'),function(el){el.inert=false;});if(restore!==false&&previousFocus&&previousFocus.isConnected)previousFocus.focus({preventScroll:true});}
  function dialog(options){closeDialog(false);NN.closeSheet(true);previousFocus=document.activeElement;active=true;dialogSubmit=options.submit||null;$('myDialogTitle').textContent=options.title;$('myDialogBody').innerHTML=options.html||'<p>'+esc(options.text||'')+'</p>';$('myDialogConfirm').textContent=options.confirm||'确认';$('myDialogConfirm').hidden=!options.submit;$('myDialogError').hidden=true;$('myDialogError').textContent='';$('myDialog').hidden=false;each(document.querySelectorAll('#app > .page,#tabbar,.wx-capsule'),function(el){el.inert=true;});var field=$('myDialogBody').querySelector('input,textarea')||$('myDialogForm').querySelector('button');field.focus({preventScroll:true});}
  function field(name,label,value,placeholder,type){return'<label>'+esc(label)+'<input name="'+esc(name)+'" type="'+(type||'text')+'" value="'+esc(value||'')+'" placeholder="'+esc(placeholder||'')+'" autocomplete="off"></label>';}
  function empty(text,route,label){return'<div class="my-empty">'+image('assets/notes/draft.svg')+'<p>'+esc(text)+'</p>'+(route?'<button class="my-outline" data-my-route="'+route+'">'+esc(label||'去看看')+'</button>':'')+'</div>';}
  function hook(name,render){M.renderers[name]=render;NN.hooks[name]={enter:function(){render(true);},resume:function(){render(false);}};}
  M.actions={};M.filters={};M.renderers={};M.ui={$:$,each:each,esc:esc,image:image,dialog:dialog,close:closeDialog,field:field,empty:empty,hook:hook};
  function signIn(target){dialog({title:'演示账号',text:'当前为前端演示，使用演示账号继续，不需要账号授权或密码。',confirm:'使用演示账号',submit:function(){M.signIn();if(target)NN.go(target);return true;}});}
  M.openPage=function(name){if(!M.state.signedIn&&['myservice','mysettings','myabout'].indexOf(name)<0){signIn(name);return;}closeDialog(false);NN.go(name);};
  M.openSupport=function(){closeDialog(false);if(NN.msg.openSupport)NN.msg.openSupport();else NN.go('kefu');};
  $('myDialogForm').addEventListener('submit',function(e){e.preventDefault();if(!dialogSubmit)return;var callback=dialogSubmit,values={};new FormData(this).forEach(function(v,k){values[k]=String(v);});var result=callback(values);if(typeof result==='string'){$('myDialogError').textContent=result;$('myDialogError').hidden=false;return;}if(result!==false)closeDialog();});
  app.addEventListener('click',function(e){var b=e.target.closest('[data-my-dialog-close]');if(b){closeDialog();return;}b=e.target.closest('[data-my-route]');if(b){M.openPage(b.getAttribute('data-my-route'));return;}b=e.target.closest('[data-my-action]');if(b){var action=M.actions[b.getAttribute('data-my-action')];if(action)action(b,e);return;}b=e.target.closest('[data-my-filter]');if(b){var group=b.closest('[data-my-filters]'),key=b.getAttribute('data-my-filter');each(group.querySelectorAll('[data-my-filter]'),function(tab){var on=tab===b;tab.classList.toggle('is-on',on);tab.setAttribute('aria-selected',String(on));});if(M.filters[group.getAttribute('data-my-filters')])M.filters[group.getAttribute('data-my-filters')](key);}});
  app.addEventListener('keydown',function(e){if(active){if(e.key==='Escape'){e.preventDefault();closeDialog();return;}if(e.key==='Tab'){var all=Array.prototype.filter.call($('myDialogForm').querySelectorAll('button,input,textarea'),function(el){return!el.disabled&&!el.hidden&&el.offsetParent!==null;});var first=all[0],last=all[all.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}return;}var group=e.target.closest('[role="tablist"]');if(group&&['ArrowLeft','ArrowRight','Home','End'].indexOf(e.key)>=0){var tabs=Array.prototype.slice.call(group.querySelectorAll('button')),index=tabs.indexOf(e.target);if(index<0)return;e.preventDefault();index=e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[index].focus();tabs[index].click();}var item=e.target.closest('[data-my-menu]');if(item&&(e.key==='Enter'||e.key===' ')){e.preventDefault();item.click();}});
  window.addEventListener('hashchange',function(){closeDialog(false);});
  var menuRoutes={'我的收藏':'myfavorites','浏览记录':'myhistory','草稿箱':'mydrafts','我的钱包':'mywallet','常用信息':'myinfo','我的报名':'mysignups','联系客服':'myservice','系统设置':'mysettings'};
  each(document.querySelectorAll('#page-mine .menu-item'),function(item){var label=item.querySelector('.label'),route=label&&menuRoutes[label.textContent];if(!route)return;item.removeAttribute('data-toast');item.setAttribute('data-my-menu',route);item.setAttribute('role','button');item.tabIndex=0;});
  // 捕获阶段接管菜单，避免旧的收藏/草稿监听重复跳转。
  app.addEventListener('click',function(e){var item=e.target.closest('[data-my-menu]');if(!item)return;e.preventDefault();e.stopImmediatePropagation();if(item.getAttribute('data-my-menu')==='mywallet')M.walletTab='wallet';M.openPage(item.getAttribute('data-my-menu'));},true);
  var mineName=document.querySelector('#page-mine .fs20.w7'),originalName=mineName.textContent;
  function refresh(){mineName.textContent=M.state.signedIn?originalName:'点击登录';if(M.state.signedIn){mineName.removeAttribute('role');mineName.removeAttribute('tabindex');}else{mineName.setAttribute('role','button');mineName.tabIndex=0;}$('myLogout').textContent=M.state.signedIn?'退出登陆':'使用演示账号登录';var name=NN.current();if(name==='mygeneral')return;if(M.renderers[name])M.renderers[name](false);}
  M.subscribe(refresh);NN.notes.subscribe(M.notify);
  mineName.addEventListener('click',function(){if(!M.state.signedIn)signIn();});
  mineName.addEventListener('keydown',function(e){if(!M.state.signedIn&&(e.key==='Enter'||e.key===' ')){e.preventDefault();signIn();}});
  var noteHook=NN.hooks.note||{},noteShow=noteHook.show;noteHook.show=function(){if(noteShow)noteShow.apply(this,arguments);M.record('note',NN.notes.current().id);};NN.hooks.note=noteHook;
  var venueHook=NN.hooks.venue||{},venueShow=venueHook.show;venueHook.show=function(){if(venueShow)venueShow.apply(this,arguments);M.record('venue',String(NN.booking.VENUES.indexOf(NN.booking.S.v)));};NN.hooks.venue=venueHook;
  app.addEventListener('click',function(e){if(e.target.closest('[data-fav]'))setTimeout(M.notify,0);});
  M.actions.refund=function(){M.openSupport();};
  M.actions.identity=function(){dialog({title:'实名认证',text:'演示版本不收集人脸、相机权限或真实认证资料。正式实名认证需要接入认证服务，可先在“常用信息”维护报名资料。',confirm:'查看常用信息',submit:function(){NN.go('myinfo');return true;}});};
  M.actions.agreement=function(){dialog({title:'用户协议 · 演示说明',html:'<p>这是牛牛运动的前端演示页面，提供订场、笔记和个人中心交互体验。</p><p>页面中的支付、提现、发票、报名与客服均为模拟流程，不发生真实交易，也不构成正式服务合同。</p><p>数据仅保存在当前页面，刷新会恢复示例内容。请勿在演示页面填写真实敏感资料。</p>'});};
  M.actions['privacy-guide']=function(){dialog({title:'隐私保护指引',text:'本演示没有真实登录、数据库或资料上传接口。浏览记录、常用信息和草稿仅在当前页面内保存，刷新后重置。'});};
  M.actions.privacy=function(){dialog({title:'隐私设置',html:'<p>浏览记录仅在本次页面打开期间保留。</p><p>笔记可见范围可在发布或编辑笔记时选择。</p>',confirm:'清空浏览记录',submit:function(){M.clearHistory();NN.toast('浏览记录已清空');return true;}});};
  M.actions.phone=function(){dialog({title:'手机号',text:'当前使用演示手机号 +86 138****9807，不发送短信，也不会更换真实账号的手机号。'});};
  M.actions.password=function(){dialog({title:'登陆密码',text:'演示版本不收集密码。真实密码设置需要接入账号系统。'});};
  M.actions.wechat=function(){dialog({title:'微信账号',text:'当前显示演示账号“雯子”，不发起微信授权或扫码登录。'});};
  M.actions['contact-phone']=function(){dialog({title:'联系电话',text:'12345678 为设计稿中的演示号码。如需体验客服，请使用在线客服。',confirm:'在线客服',submit:function(){M.openSupport();return true;}});};
  $('myLogout').addEventListener('click',function(){if(!M.state.signedIn){signIn();return;}dialog({title:'退出演示账号？',text:'退出后回到“我的”。本次演示数据会保留到刷新页面。',confirm:'退出登陆',submit:function(){M.signOut();NN.go('mine','tab');NN.toast('已退出演示账号');return true;}});});
  $('myOpenSupport').addEventListener('click',M.openSupport);
  hook('myservice',function(){});hook('mysettings',function(){});hook('myaccount',function(){});hook('myabout',function(){});
  function renderGeneral(){var prefs=M.state.prefs;function choices(key,title,items,inline){return'<fieldset><legend>'+title+'</legend><div'+(inline?' class="my-inline-options"':'')+'>'+items.map(function(item){return'<label><input type="radio" name="my-pref-'+key+'" data-my-pref="'+key+'" value="'+item[0]+'"'+(prefs[key]===item[0]?' checked':'')+'>'+item[1]+'</label>';}).join('')+'</div></fieldset>';}$('myGeneralOptions').innerHTML=choices('language','多语言',[['zh-CN','简体中文'],['zh-TW','繁体中文'],['en','English']])+choices('font','字体大小',[['large','大'],['medium','中'],['small','小']],true)+choices('theme','颜色模式',[['light','浅色'],['dark','深色']],true);}
  hook('mygeneral',renderGeneral);
  app.addEventListener('change',function(e){var input=e.target.closest('[data-my-pref]');if(input&&M.preference(input.getAttribute('data-my-pref'),input.value))NN.toast('偏好已保存，本次演示有效');});
})();
