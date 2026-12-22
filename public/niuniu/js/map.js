/* 地图页：固定背景，搜索、筛选、场馆与现有订场流程联动。 */
(function () {
  'use strict';
  var NN=window.NN,M=NN.map,U=NN.mine.ui,$=U.$,esc=U.esc,img=U.image;
  var activeGroup=null,draft=null,locationTab='radius',filterFocus=null,pendingFilter=null,lastFilter='location',locationId=null,recognition=null;
  var AREAS=['','浦东新区','黄浦区','徐汇区','闵行区','杨浦区'];
  var METROS=['','学林路','三林路','东方体育中心','世纪大道','莘庄','五角场'];
  function action(name,id){return' data-mp-action="'+name+'"'+(id?' data-mp-id="'+esc(id)+'"':'');}
  function currentVenue(){return M.current();}
  function showResults(){if(!M.rows().length&&NN.current()==='map')NN.go('mapempty');}
  /* 订单、活动里的地点不一定是入驻场馆：临时放一份，位置页照样能看 */
  var other=null;
  function location(v){if(!v)return;closeFilter(false);other=v.id?null:v;locationId=v.id||null;NN.go('maplocation');}
  function renderMarkers(){
    var venues=M.rows(),selected=M.state.selectedId,H=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--H'))||812;
    var card=document.querySelector('#mpVenueCard .mp-venue-card'),cardTop=H-38-(card?card.offsetHeight:244),showLabel=cardTop>=400,maxY=cardTop-(showLabel?108:39),delta=Math.min(0,H-812);
    $('mpMarkers').innerHTML=venues.map(function(v){var on=v.id===selected,x=v.point[0],y=Math.max(237,Math.min(maxY,v.point[1]+delta));return'<button class="mp-marker'+(on?' is-selected':'')+'" style="left:'+(x-(on?31.043:22))+'px;top:'+(y-(on?31.043:22))+'px"'+action('marker',v.id)+' aria-label="'+esc((on?'查看位置：':'选择场馆：')+v.name)+'" aria-pressed="'+on+'">'+img(on?'assets/map/detailHouse.svg':v.registered?'assets/map/marker.svg':'assets/map/markerAlt.svg')+'</button>'+(on&&showLabel?'<button class="mp-marker-label" style="left:'+(x-58.278)+'px;top:'+(y+44.71)+'px"'+action('location',v.id)+' aria-label="查看'+esc(v.name)+'位置">'+img('assets/map/house.svg')+'<span>'+esc(v.name)+'</span></button>':'');}).join('');
  }
  function renderCard(v){
    if(!v){$('mpVenueCard').innerHTML='<section class="mp-inline-empty"><p>没有找到符合条件的场馆</p><button'+action('show-empty')+'>调整筛选</button></section>';return;}
    var mainAction=v.registered?'venue':'location';
    var photo='<button class="mp-venue-photo"'+action(mainAction,v.id)+' aria-label="查看'+esc(v.name)+'详情">'+img(v.registered?v.photo:'assets/map/venuePlaceholder.svg',v.registered?'cover':'')+'</button>';
    var tags=v.registered?'<span class="tagl tag-gray">'+esc(v.score)+'</span><span class="tagl tag-soft">'+esc(v.booked)+'</span>':'<span class="tagl tag-gray">未入驻</span>';
    var price=v.registered?'<div class="mp-venue-price"><span class="tagl tag-brand">会员价</span><span><b>¥</b><b>'+esc(v.price)+'</b><small>起</small></span><s>'+esc(v.orig)+'</s></div>':'';
    var hours=v.registered?'<span class="hours">'+img('assets/icons/clock-14.svg')+'<small>营业</small>'+esc(v.hours)+'</span>':'';
    var quick='<button class="quick"'+action('location',v.id)+'><span class="qc">'+img('assets/icons/navigation-14.svg')+'</span><span class="fs12 c-sec">导航</span></button>'+(v.registered?'<button class="quick"'+action('phone',v.id)+'><span class="qc">'+img('assets/icons/phone-14.svg')+'</span><span class="fs12 c-sec">电话</span></button>':'');
    var favorite=v.registered?'<button class="fav mp-fav'+(v.fav?' is-on':'')+'"'+action('favorite',v.id)+' aria-label="收藏'+esc(v.name)+'" aria-pressed="'+!!v.fav+'"><span class="fav-icon">'+img('assets/icons/star-44.svg','off')+img('assets/icons/star-44-on.svg','on')+'</span></button>':'';
    var badge=v.badge?'<span class="mp-venue-badge"><span>'+img('assets/icons/venue-badge-flat.svg')+'</span></span>':'';
    $('mpVenueCard').innerHTML='<article class="venue-card mp-venue-card"><div class="mp-venue-main">'+photo+'<div class="mp-venue-info"><button class="mp-venue-name"'+action(mainAction,v.id)+'>'+esc(v.name)+'</button><div class="mp-venue-tags">'+tags+'</div>'+price+'</div></div><div class="mp-venue-contact"><div class="mp-venue-address"><p>'+esc(v.addr)+'</p><div class="mp-venue-meta">'+hours+'<span>'+img('assets/icons/mappin-14.svg')+'距离'+v.dist+'km</span></div></div><div class="mp-venue-quick">'+quick+'</div></div>'+favorite+'<button class="btn btn-primary mp-book"'+action(v.registered?'venue':'join',v.id)+(v.requested?' disabled':'')+'>'+(v.registered?'去预订':v.requested?'已收到':'期待入驻')+'</button>'+badge+'</article>';
  }
  /* 两个筛选按钮：文字、是否高亮、箭头朝向 */
  function renderPills(){
    var label=M.locationLabel(),count=M.moreCount();
    [['location',label,label!=='距离 / 区域',label],['more',count?'更多筛选('+count+')':'更多筛选',!!count,count?'已应用'+count+'项更多筛选':'更多筛选']].forEach(function(d){
      var button=document.querySelector('[data-mp-group="'+d[0]+'"]'),open=activeGroup===d[0];
      button.querySelector('p').textContent=d[1];button.title=d[3];button.classList.toggle('is-on',d[2]||open);button.classList.toggle('is-open',open);button.setAttribute('aria-expanded',String(open));
    });
  }
  function renderMap(){
    if(document.activeElement!==$('mpSearchInput'))$('mpSearchInput').value=M.state.query;
    document.querySelectorAll('[data-mp-sport]').forEach(function(button){var on=button.getAttribute('data-mp-sport')===M.state.sport;button.classList.toggle('is-on',on);button.setAttribute('aria-pressed',String(on));});
    renderPills();
    renderCard(currentVenue());renderMarkers();
  }
  function renderEmpty(){
    var f=M.state.filters,quality={'4':'4分以上','5':'5分场地',strict:'牛牛严选',chain:'连锁品牌'},pairs=[['距离',f.walk?'步行10分钟':f.radius?(+f.radius<1?'500米内':f.radius+'公里内'):'不限'],['运动',M.state.sport||'全部']];
    if(f.area)pairs.push(['区域',f.area]);if(f.metro)pairs.push(['地铁',f.metro]);if(M.state.query)pairs.push(['搜索',M.state.query]);if(f.quality)pairs.push(['品质',quality[f.quality]]);if(f.voucher||f.limited)pairs.push(['优惠',[f.voucher?'可用代金券':'',f.limited?'限时场地':''].filter(Boolean).join('、')]);if(f.minPrice!==''||f.maxPrice!=='')pairs.push(['价格',(f.minPrice||'0')+'–'+(f.maxPrice||'不限')+'元']);
    $('mpEmptySummary').innerHTML=pairs.map(function(p){return'<div><dt>'+esc(p[0])+'</dt><dd>'+esc(p[1])+'</dd></div>';}).join('');
    var expanded=M.expansion();$('mpEmptyExpand').hidden=!expanded.count;$('mpExpandTitle').textContent=(expanded.radius==='2'?'扩大到2公里':'放宽距离后')+'有'+expanded.count+'家场馆';
  }
  function renderLocation(){
    var v=other||M.find(locationId)||currentVenue()||M.all()[0];if(!other)locationId=v.id;
    $('mpLocationName').textContent=v.name;$('mpLocationSports').textContent=v.sports.join(' · ')+(v.hours?'（'+v.hours+'）':'');$('mpLocationAddress').textContent=v.addr;$('mpLocationMeta').textContent=(v.dist?'距离'+v.dist+'km':'')+(v.dist&&v.walk?' · ':'')+(v.walk||'');
    var url='https://uri.amap.com/search?keyword='+encodeURIComponent(v.name+' '+v.addr)+'&city='+encodeURIComponent('上海')+'&view=map&src=niuniu&callnative=0';
    $('mpExternalMap').href=url;$('mpLocationImage').href=url;
  }
  function radio(name,value,label,on){return'<label class="mp-radio"><input type="radio" name="'+name+'" value="'+esc(value)+'"'+(on?' checked':'')+'><span>'+esc(label)+'</span></label>';}
  function locationOptions(){
    var choices=locationTab==='radius'?[['','不限'],['walk','步行10分钟'],['0.5','500米'],['1','1000米'],['3','3000米']]:locationTab==='area'?AREAS.map(function(a){return[a,a||'不限'];}):METROS.map(function(m){return[m,m?m+'站附近':'不限'];});
    var value=locationTab==='radius'?(draft.walk?'walk':draft.radius):draft[locationTab];
    return'<fieldset class="mp-radio-list"><legend>'+(locationTab==='radius'?'距离':locationTab==='area'?'行政区':'地铁')+'</legend>'+choices.map(function(c){return radio('mp-location',c[0],c[1],String(value)===c[0]);}).join('')+'</fieldset>';
  }
  function moreOptions(){
    var qualities=[['4','4分以上',img('assets/map/quality4.svg')],['5','5分场地',img('assets/map/quality5.svg')],['strict','牛牛严选',img('assets/map/qualityStrict.svg')],['chain','连锁品牌','<span class="mp-diamond">'+img('assets/map/diamond.svg')+'</span>']];
    return'<div class="mp-more-content"><fieldset class="mp-more-group mp-quality-group"><legend>品质</legend><div class="mp-quality-options">'+qualities.map(function(q){var on=draft.quality===q[0];return'<button type="button" class="mp-quality'+(on?' is-on':'')+'" data-mp-quality="'+q[0]+'" aria-pressed="'+on+'"><span class="mp-quality-icon">'+q[2]+'</span><span>'+q[1]+'</span></button>';}).join('')+'</div></fieldset>'+'<i class="mp-rule"></i>'+'<fieldset class="mp-more-group"><legend>优惠</legend><div class="mp-offers">'+[['voucher','可用代金券'],['limited','限时场地']].map(function(o){return'<button type="button" class="mp-offer'+(draft[o[0]]?' is-on':'')+'" data-mp-offer="'+o[0]+'" aria-pressed="'+!!draft[o[0]]+'">'+o[1]+'</button>';}).join('')+'</div></fieldset>'+'<i class="mp-rule"></i>'+'<fieldset class="mp-more-group"><legend>价格</legend><div class="mp-price-inputs"><input type="text" inputmode="decimal" maxlength="10" name="mp-min-price" aria-label="最低价格" placeholder="0" value="'+esc(draft.minPrice)+'"><span>－</span><input type="text" inputmode="decimal" maxlength="10" name="mp-max-price" aria-label="最高价格" placeholder="不限" value="'+esc(draft.maxPrice)+'"></div><p class="mp-filter-error" id="mpFilterError" role="alert" hidden></p></fieldset></div>';
  }
  /* ---------- 筛选面板的动效（样式在 css/map.css「筛选面板的动效」）----------
     打开 / 收起、选中：只切换类名，由 CSS 过渡完成，动到一半再点会从当前样子接着走；
     切标签、两个筛选直接互换：旧内容往一边淡出，新内容从另一边进来（swapOptions）。 */
  var PANEL_GONE=240,SHIFT=16,closeTimer=0,swap=null;                    // PANEL_GONE：比收起动画（200ms）稍长，之后才真正隐藏
  var TABS=[['radius','距离'],['area','行政区'],['metro','地铁']];
  function tabIndex(key){return TABS.map(function(t){return t[0];}).indexOf(key);}
  function renderTabs(){
    var tabs=$('mpFilterTabs');tabs.hidden=activeGroup!=='location';
    /* 三个标签只生成一次，之后只换高亮：短线能滑过去，焦点也不会丢 */
    if(!tabs.querySelector('button'))tabs.insertAdjacentHTML('afterbegin',TABS.map(function(t){return'<button type="button" role="tab" data-mp-location-tab="'+t[0]+'">'+t[1]+'</button>';}).join('')+'<i></i>');
    tabs.querySelectorAll('button').forEach(function(b){var on=b.getAttribute('data-mp-location-tab')===locationTab;b.classList.toggle('is-on',on);b.setAttribute('aria-selected',String(on));});
  }
  function renderFilter(){
    renderTabs();
    var box=$('mpFilterOptions');box.innerHTML=activeGroup==='location'?locationOptions():moreOptions();
    /* 选中的那行在下面被挡住时，滚到中间，打开就能看到选了哪个 */
    var on=box.querySelector('input:checked'),row=on&&on.parentNode,top=0,n=row;
    while(n&&n!==box){top+=n.offsetTop;n=n.offsetParent;}
    box.scrollTop=row&&top+row.offsetHeight>box.clientHeight?top-(box.clientHeight-row.offsetHeight)/2:0;
  }
  /* 重置：不重新生成内容，只把选中样子改回去，浅绿底和对勾才能淡出、淡入 */
  function syncOptions(){
    var box=$('mpFilterOptions');
    if(activeGroup==='location'){var value=locationTab==='radius'?(draft.walk?'walk':draft.radius):draft[locationTab];box.querySelectorAll('input').forEach(function(i){i.checked=i.value===String(value);});if(box.scrollTo)box.scrollTo({top:0,behavior:NN.reduced()?'auto':'smooth'});else box.scrollTop=0;return;}
    syncMore();box.querySelector('[name="mp-min-price"]').value=draft.minPrice;box.querySelector('[name="mp-max-price"]').value=draft.maxPrice;$('mpFilterError').hidden=true;
  }
  function syncMore(){
    var box=$('mpFilterOptions'),chips=Array.prototype.slice.call(box.querySelectorAll('[data-mp-offer]')),move=!NN.reduced()&&chips[0]&&chips[0].animate,before=move?chips.map(function(c){return c.getBoundingClientRect().left;}):[];
    function mark(b,on){b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));}
    box.querySelectorAll('[data-mp-quality]').forEach(function(b){mark(b,b.getAttribute('data-mp-quality')===draft.quality);});
    chips.forEach(function(b){mark(b,!!draft[b.getAttribute('data-mp-offer')]);});
    /* 「可用代金券」打勾后会变宽：旁边的「限时场地」滑过去让位，不是一下跳开 */
    if(move)chips.forEach(function(c,i){
      if(c._mpMove){c._mpMove.cancel();c._mpMove=null;}
      var dx=(before[i]-c.getBoundingClientRect().left)/NN.scale();
      if(Math.abs(dx)>.5)c._mpMove=c.animate([{transform:'translateX('+dx+'px)'},{transform:'none'}],{duration:180,easing:NN.EASE_OUT});
    });
  }
  function endSwap(){if(!swap)return;var s=swap;swap=null;s.anims.forEach(function(a){a.onfinish=null;a.cancel();});s.ghost.remove();}
  /* 换内容。dir：1 = 新内容从右边进来，-1 = 从左边；withTabs：连同上面那排标签一起换（两个筛选互换时）；render：真正改内容 */
  function swapOptions(dir,withTabs,render){
    var panel=$('mpFilterPanel'),tabs=$('mpFilterTabs'),box=$('mpFilterOptions'),old=box.firstElementChild;
    if(!old||!old.animate){render();return;}
    /* 先记下旧内容此刻的样子：可能上一次还没换完 */
    var cs=getComputedStyle(old),from={opacity:cs.opacity,transform:cs.transform==='none'?'translateX(0px)':cs.transform},scroll=box.scrollTop,top=box.offsetTop,height=box.offsetHeight,reduce=NN.reduced();
    endSwap();
    var ghost=document.createElement('div'),inner=document.createElement('div'),clip=document.createElement('div');
    ghost.className='mp-filter-ghost';ghost.setAttribute('aria-hidden','true');ghost.setAttribute('inert','');
    if(withTabs&&!tabs.hidden){var copy=tabs.cloneNode(true);copy.removeAttribute('id');inner.appendChild(copy);height+=top;top=0;}
    ghost.style.top=top+'px';ghost.style.height=height+'px';
    clip.className='mp-filter-ghost-clip';clip.style.height=box.offsetHeight+'px';
    /* 换个名字，不然新内容里选中的那项会把旧内容的选中挤掉 */
    old.querySelectorAll('[name]').forEach(function(i){i.name+='-old';});old.querySelectorAll('[id]').forEach(function(i){i.removeAttribute('id');});
    clip.appendChild(old);old.style.marginTop=-scroll+'px';inner.appendChild(clip);ghost.appendChild(inner);panel.appendChild(ghost);
    var tabsWere=!tabs.hidden;render();
    var enter=[box.firstElementChild];if(withTabs&&!tabsWere&&!tabs.hidden)enter.push(tabs);
    var s=swap={ghost:ghost,anims:[]};
    s.anims.push(inner.animate([from,{opacity:0,transform:reduce?from.transform:'translateX('+(-dir*SHIFT)+'px)'}],{duration:120,easing:NN.EASE_OUT,fill:'forwards'}));
    enter.forEach(function(el){s.anims.push(el.animate([{opacity:0,transform:reduce?'none':'translateX('+dir*SHIFT+'px)'},{opacity:1,transform:'none'}],{duration:200,delay:40,easing:NN.EASE_OUT,fill:'backwards'}));});
    s.anims[1].onfinish=function(){if(swap===s)endSwap();};
  }
  /* 真正藏起来（display:none），不留东西挡住地图，也不会停在屏幕底边 */
  function finishClose(){clearTimeout(closeTimer);closeTimer=0;if(activeGroup)return;endSwap();$('mpFilterPanel').hidden=true;$('mpFilterDismiss').hidden=true;}
  function closeFilter(restore){
    if(!activeGroup)return;activeGroup=null;draft=null;$('mpFilterPanel').classList.remove('is-open');$('mpFilterDismiss').classList.remove('is-open');renderPills();
    clearTimeout(closeTimer);closeTimer=setTimeout(finishClose,PANEL_GONE);
    if(restore!==false&&filterFocus&&filterFocus.isConnected)filterFocus.focus({preventScroll:true});
  }
  function openFilter(group){
    if(activeGroup===group){closeFilter();return;}
    var panel=$('mpFilterPanel'),dismiss=$('mpFilterDismiss'),switching=!!activeGroup;
    clearTimeout(closeTimer);closeTimer=0;activeGroup=group;lastFilter=group;draft=M.draft(group);filterFocus=document.querySelector('[data-mp-group="'+group+'"]');
    panel.setAttribute('aria-label',group==='location'?'距离和区域筛选':'品质优惠和价格筛选');
    panel.style.setProperty('--mp-from',(filterFocus.offsetLeft+filterFocus.offsetWidth/2-18.657)+'px');   // 从哪个按钮下面展开
    if(switching)swapOptions(group==='more'?1:-1,true,renderFilter);
    else{panel.hidden=false;dismiss.hidden=false;endSwap();renderFilter();void panel.offsetWidth;panel.classList.add('is-open');dismiss.classList.add('is-open');}
    renderPills();
    var first=panel.querySelector('[aria-selected="true"]');if(!first||group!=='location')first=$('mpFilterOptions').querySelector('button,input');if(first)first.focus({preventScroll:true});
  }
  function phone(v){
    if(!v)return;closeFilter(false);
    if(v.phone){U.dialog({title:'联系场馆',html:'<p>'+esc(v.name)+'</p><p><strong>'+esc(v.phone)+'</strong></p><p class="my-muted">演示号码，不会真的拨出。有问题可以找在线客服。</p>',confirm:'联系在线客服',submit:function(){NN.mine.openSupport();return true;}});return;}
    U.dialog({title:'联系场馆',text:v.name+'暂未提供联系电话，可以向在线客服咨询。',confirm:'联系在线客服',submit:function(){NN.mine.openSupport();return true;}});
  }
  function stopVoice(){if(recognition){recognition.abort();recognition=null;}$('mpVoice').classList.remove('is-listening');$('mpVoice').setAttribute('aria-pressed','false');}
  function startVoice(Recognition){
    stopVoice();var rec=new Recognition();recognition=rec;rec.lang='zh-CN';rec.continuous=false;rec.interimResults=false;rec.maxAlternatives=1;
    rec.onresult=function(e){if(NN.current()!=='map')return;var text=e.results[0][0].transcript.replace(/[，。？！,.?!]/g,'').trim();$('mpSearchInput').value=text;M.search(text);showResults();};
    rec.onerror=function(e){if(NN.current()==='map'&&e.error!=='aborted')NN.toast(e.error==='not-allowed'?'未获得麦克风权限，请使用文字搜索':'暂时无法识别语音，请使用文字搜索');};
    rec.onend=function(){if(recognition===rec){recognition=null;$('mpVoice').classList.remove('is-listening');$('mpVoice').setAttribute('aria-pressed','false');}};
    try{rec.start();$('mpVoice').classList.add('is-listening');$('mpVoice').setAttribute('aria-pressed','true');NN.toast('正在聆听，再点麦克风可停止');}catch(e){stopVoice();NN.toast('当前无法启动语音，请使用文字搜索');}
  }
  function voice(){
    if(recognition){stopVoice();NN.toast('已停止语音输入');return;}
    closeFilter(false);var Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!Recognition){U.dialog({title:'语音搜索',text:'当前浏览器不支持语音识别。可以直接输入场馆名称，或使用手机键盘自带的语音输入。',confirm:'输入文字搜索',submit:function(){U.close(false);$('mpSearchInput').focus();return false;}});return;}
    U.dialog({title:'开启语音搜索？',text:'需要浏览器授权使用麦克风。语音可能由浏览器的识别服务处理；确认后才会请求权限。也可以关闭后直接输入文字。',confirm:'开启语音输入',submit:function(){U.close(false);startVoice(Recognition);return false;}});
  }
  function refresh(){if(NN.current()==='map')renderMap();else if(NN.current()==='mapempty')renderEmpty();else if(NN.current()==='maplocation')renderLocation();}
  M.subscribe(refresh);
  M.showPlace=location;M.callPlace=phone;                      // 订场列表、场馆详情、订单里的「导航 / 地图 / 电话」都用这两个
  $('mpSearchForm').addEventListener('submit',function(e){e.preventDefault();closeFilter(false);M.search($('mpSearchInput').value);$('mpSearchInput').blur();showResults();});
  $('mpSearchInput').addEventListener('input',function(){if(!this.value&&M.state.query)M.search('');});
  var app=$('app');
  app.addEventListener('click',function(e){
    var sport=e.target.closest('[data-mp-sport]');if(sport){closeFilter(false);M.sport(sport.getAttribute('data-mp-sport'));showResults();return;}
    var tab=e.target.closest('[data-mp-location-tab]');if(tab&&activeGroup){var toTab=tab.getAttribute('data-mp-location-tab'),dir=tabIndex(toTab)-tabIndex(locationTab);if(dir){locationTab=toTab;swapOptions(dir>0?1:-1,false,renderFilter);}tab.focus({preventScroll:true});return;}
    var quality=e.target.closest('[data-mp-quality]');if(quality&&draft){var key=quality.getAttribute('data-mp-quality');draft.quality=draft.quality===key?'':key;syncMore();return;}
    var offer=e.target.closest('[data-mp-offer]');if(offer&&draft){var offerKey=offer.getAttribute('data-mp-offer');draft[offerKey]=!draft[offerKey];syncMore();return;}
    var button=e.target.closest('[data-mp-action]');if(!button)return;var name=button.getAttribute('data-mp-action'),id=button.getAttribute('data-mp-id')||M.state.selectedId,v=M.find(id);
    if(name==='filter')openFilter(button.getAttribute('data-mp-group'));
    else if(name==='close-filter')closeFilter();
    else if((name==='reset-filter'||name==='apply-filter')&&!activeGroup)return;   // 正在收起时又点了一下
    else if(name==='reset-filter'){draft=M.draft(activeGroup,true);syncOptions();NN.toast('已重置，确认后应用');}
    else if(name==='apply-filter'){var result=M.commit(activeGroup,draft);if(result.error){$('mpFilterError').textContent=result.error;$('mpFilterError').hidden=false;$('mpFilterError').scrollIntoView({block:'nearest'});return;}closeFilter();showResults();}
    else if(name==='marker'){if(id===M.state.selectedId)location(v);else M.select(id);}
    else if(name==='location')location(v);
    else if(name==='venue')M.openVenue(id);
    else if(name==='favorite'){var on=M.favorite(id);NN.toast(on?'已收藏':'已取消收藏');var next=document.querySelector('[data-mp-action="favorite"]');if(next)next.focus({preventScroll:true});}
    else if(name==='join'){if(M.requestJoin(id))NN.toast('已收到入驻期待（本次演示有效）');}
    else if(name==='phone')phone(v);
    else if(name==='voice')voice();
    else if(name==='show-empty')NN.go('mapempty');
    else if(name==='adjust'){pendingFilter=lastFilter;NN.back();}
    else if(name==='clear'){M.clear();if(NN.current()==='mapempty')NN.back();}
    else if(name==='expand'){M.expand();if(NN.current()==='mapempty')NN.back();}
  });
  $('mpFilterOptions').addEventListener('change',function(e){if(!draft)return;if(e.target.name==='mp-location'){if(locationTab==='radius'){draft.walk=e.target.value==='walk';draft.radius=draft.walk?'':e.target.value;}else draft[locationTab]=e.target.value;}});
  $('mpFilterOptions').addEventListener('input',function(e){if(!draft)return;if(e.target.name==='mp-min-price')draft.minPrice=e.target.value.trim();if(e.target.name==='mp-max-price')draft.maxPrice=e.target.value.trim();if($('mpFilterError'))$('mpFilterError').hidden=true;});
  app.addEventListener('keydown',function(e){if(activeGroup&&e.key==='Escape'){e.preventDefault();closeFilter();return;}var tab=e.target.closest('[data-mp-location-tab]');if(tab&&['ArrowLeft','ArrowRight','Home','End'].indexOf(e.key)>=0){e.preventDefault();var tabs=Array.prototype.slice.call($('mpFilterTabs').querySelectorAll('button')),i=tabs.indexOf(tab);i=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[i].click();}});
  app.addEventListener('focusin',function(e){if(activeGroup&&!$('mpFilterPanel').contains(e.target)&&!e.target.closest('[data-mp-group]'))closeFilter(false);});
  var oldMap=NN.hooks.map||{};
  NN.hooks.map=Object.assign({},oldMap,{show:function(){if(oldMap.show)oldMap.show.apply(this,arguments);renderMap();if(pendingFilter){var group=pendingFilter;pendingFilter=null;openFilter(group);}},leave:function(){if(oldMap.leave)oldMap.leave.apply(this,arguments);closeFilter(false);finishClose();stopVoice();}});
  NN.hooks.mapempty={enter:renderEmpty,resume:renderEmpty};NN.hooks.maplocation={enter:renderLocation,resume:renderLocation};
  window.addEventListener('resize',function(){if(NN.current()==='map')renderMarkers();});
  window.addEventListener('hashchange',function(){if(NN.current()!=='map'){closeFilter(false);stopVoice();}});
})();
