/* “我的”模块演示数据。与笔记、场馆共享状态；刷新恢复（浏览记录除外，它存在手机浏览器本地）。 */
(function () {
  'use strict';
  var NN = window.NN, C = NN.clock, ST = NN.store, listeners = [], serial = 0, now = Date.now();
  function uid(prefix) { return prefix + '-' + (++serial); }
  function hm(ago) { return new Date(now - ago).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}); }              // 多久以前是几点
  function dayHm(ago) { return (new Date(now - ago).getDate()===new Date(now).getDate()?'今天 ':'昨天 ') + hm(ago); }
  /* 我的报名：直接取订单里的「报名」，状态换成 待参加 / 已结束 / 已取消 */
  var savedActs = {};
  function toAct(o) {
    return { id:o.id, title:o.name, group:o.group||o.sport, people:o.people||1, time:C.day(o.date)+' '+o.s+'–'+o.e, place:o.place||o.name, cover:o.img,
      status:o.st==='use'?'up':(o.st==='review'||o.st==='done')?'ended':o.st==='pay'?'pay':'cancelled', wait:!!o.wait,
      date:o.date, s:o.s, e:o.e, sport:o.sport, pos:o.pos||0, st:o.st, reviewed:!!o.review, unpaid:o.st==='pay'||!!o.payEnd, saved:!!savedActs[actKey(o.id)] };
  }
  function actKey(id){var o=ST.get(id);return o&&o.ref&&o.ref.ev?o.ref.ev:id;}   // 收藏记在「这一场」上，报名前后是同一个
  function acts() {
    var rank={pay:0,up:1,ended:2,cancelled:3};
    return ST.all().filter(function(o){return o.kind==='join';}).sort(function(a,b){
      var x=rank[toAct(a).status],y=rank[toAct(b).status];
      if(x!==y)return x-y;
      return (a.date+a.s<b.date+b.s?-1:1)*(x>1?-1:1);
    }).map(toAct);
  }
  /* ---------- 浏览记录 ----------
     存在手机浏览器本地（localStorage），关掉再打开还在；不上传。每条只记：哪一类（笔记 / 场馆 / 活动）、哪一个、什么时候看的，
     标题和封面打开时现取。俱乐部办的活动、赛事写成 club:俱乐部:act 或 ev:编号，点开回到俱乐部那一页 */
  var HISTORY_KEY='niuniu.history.v1',HISTORY_MAX=100,saveOff=false;
  function historyRow(type,target,at){return{id:type+':'+target,type:type,target:String(target),at:at};}
  /* 第一次打开时的示例：五类都有，时间按现在往前推 */
  function sampleHistory(){
    function past(days,h,m){var d=new Date(now);d.setDate(d.getDate()-days);d.setHours(h,m,0,0);return d.getTime();}
    return[
      historyRow('note','my-first',now-3600000),historyRow('venue','0',now-7200000),historyRow('activity','j1',now-10800000),
      historyRow('activity','club:night:act:a1',past(1,19,46)),historyRow('activity','j0',past(1,19,32)),historyRow('note','run',past(1,18,5)),historyRow('venue','1',past(1,12,20)),
      historyRow('activity','j9',past(2,21,10)),historyRow('activity','j21',past(2,20,48)),historyRow('activity','club:badminton:act:b1',past(2,20,25))
    ].sort(function(a,b){return b.at-a.at;});
  }
  function loadHistory(){
    try{
      var raw=localStorage.getItem(HISTORY_KEY),list=raw&&JSON.parse(raw);
      if(Array.isArray(list))return list.filter(function(h){return h&&h.type&&h.target&&h.at>0;}).map(function(h){return historyRow(String(h.type),String(h.target),+h.at);}).sort(function(a,b){return b.at-a.at;}).slice(0,HISTORY_MAX);
    }catch(e){/* 无痕模式等读不到本地存储：用示例 */}
    return sampleHistory();
  }
  function saveHistory(){
    if(saveOff)return;
    try{localStorage.setItem(HISTORY_KEY,JSON.stringify(state.history.map(function(h){return{type:h.type,target:h.target,at:h.at};})));}catch(e){saveOff=true;}
  }
  var KIND={act:'activity',game:'game',match:'match'};          // 「活动」栏里的三种类型 → 浏览记录的分类
  /* 俱乐部的活动 / 赛事。「活动」栏里也有这一场的，分类跟那边一致（俱乐部的球局在那边算「组局」） */
  function clubItem(target){
    var a=target.split(':'),c=NN.clubData&&NN.clubData.byId[a[1]],list=c&&!c.dissolved&&(a[2]==='ev'?c.events:c.acts);
    var it=list&&list.filter(function(x){return x.id===a[3];})[0];
    if(!it||it.status==='draft')return null;
    var same=NN.juniu&&NN.juniu.items.filter(function(x){return x.src&&x.club===a[1]&&x.act===a[3];})[0],kind=same?KIND[same.type]:a[2]==='ev'?'match':'activity';
    return{title:it.title,sub:c.name+' · '+it.date,cover:it.cover||(it.photos&&it.photos[0])||'',kind:kind};
  }
  var state = {
    history:loadHistory(),                                    // 浏览记录：存在手机浏览器本地，见下面「浏览记录」一段
    drafts:[
      {id:'game-draft',type:'game',title:'周六羽毛球 · 一起打双打',body:'已订场 · 8 人局 · 收费方式待填写',cover:'assets/mine/draft-cover.webp',updated:now-600000,clock:dayHm(600000)},
      {id:'match-draft',type:'match',title:'滨江 10KM 夜跑挑战赛',body:'跑步 · 已填赛事介绍，报名设置待完善',cover:'',updated:now-3600000,clock:dayHm(3600000)},
      {id:'activity-draft',type:'activity',title:'周末羽毛球 · 快乐挥拍',body:'羽毛球 · 时间与地点已填写',cover:'assets/mine/draft-cover.webp',updated:now-7200000,clock:dayHm(7200000)}
    ],
    people:[
      {id:'person-li',name:'李明',identity:'****************4826',phone:'138****0123'},
      {id:'person-chen',name:'陈晨',identity:'****************7051',phone:'159****0456'},
      {id:'person-zhou',name:'周悦',identity:'****************1268',phone:'136****0789'}
    ],
    get activities(){return acts();},
    shopCards:{0:3000},                                      // 商家卡余额（分）：第几家场馆 → 多少钱
    wallet:{flow:[],available:8000,total:811000,month:2034,bank:'牛牛运动馆',receiver:'牛牛',account:'3221 **** **** 4562',withdrawals:[
      {id:'withdraw-demo-001',number:'DEMO'+C.at(-1).replace(/-/g,'')+'0001',amount:12000,fee:0,status:'处理中',statusCode:'processing',date:C.at(-1)+' 22:10:08',updatedAt:C.at(-1)+' 22:12:16',completedAt:'',bank:'示例银行',receiver:'牛牛',account:'3221 **** **** 4562',method:'银行卡提现',note:'模拟申请已受理，正在等待银行处理。'},
      {id:'withdraw-demo-002',number:'DEMO'+C.at(-2).replace(/-/g,'')+'0002',amount:26000,fee:0,status:'已到账',statusCode:'success',date:C.at(-2)+' 10:24:36',updatedAt:C.at(-2)+' 14:08:12',completedAt:C.at(-2)+' 14:08:12',bank:'示例银行',receiver:'牛牛',account:'3221 **** **** 4562',method:'银行卡提现',note:'本次模拟提现已完成，款项已到账。'},
      {id:'withdraw-demo-003',number:'DEMO'+C.at(-3).replace(/-/g,'')+'0003',amount:18000,fee:0,status:'提现失败',statusCode:'failed',date:C.at(-3)+' 16:42:05',updatedAt:C.at(-3)+' 16:44:31',completedAt:C.at(-3)+' 16:44:31',bank:'示例银行',receiver:'牛牛',account:'3221 **** **** 4562',method:'银行卡提现',note:'模拟收款账户状态异常，提现失败；金额已退回钱包，未收取手续费。'},
      {id:'withdraw-demo-004',number:'DEMO'+C.at(-5).replace(/-/g,'')+'0004',amount:9550,fee:0,status:'已到账',statusCode:'success',date:C.at(-5)+' 09:18:22',updatedAt:C.at(-5)+' 10:06:40',completedAt:C.at(-5)+' 10:06:40',bank:'示例银行',receiver:'牛牛',account:'6222 **** **** 1088',method:'银行卡提现',note:'本次模拟提现已完成，款项已到账。'},
      {id:'withdraw-demo-005',number:'DEMO'+C.at(-7).replace(/-/g,'')+'0005',amount:38000,fee:0,status:'已到账',statusCode:'success',date:C.at(-7)+' 20:06:15',updatedAt:C.at(-6)+' 09:12:08',completedAt:C.at(-6)+' 09:12:08',bank:'示例银行',receiver:'牛牛',account:'6222 **** **** 1088',method:'银行卡提现',note:'本次模拟提现已完成，款项已到账。'}
    ]},
    coupons:[{id:'coupon-a',value:10,min:100,title:'场馆预订10元券',expires:C.full(C.at(-29))+'至'+C.full(C.at(1))+'（仅剩1天）',expired:false},{id:'coupon-b',value:10,min:100,title:'场馆预订10元券',expires:C.full(C.at(-29))+'至'+C.full(C.at(1))+'（仅剩1天）',expired:false}],
    invoiceOrders:[{id:'234523245213',amount:5000,name:'妞妞羽毛球馆',date:C.at(-9),time:'09:00-10:00',court:'2号场'},{id:'234523245214',amount:5000,name:'妞妞羽毛球馆',date:C.at(-9),time:'10:00-11:00',court:'2号场'}],
    invoices:[], selectedCoupon:null,
    /* 我的课包：直接取订单里的「课包」。票面怎么画见 courses.js */
    get courses(){return ST.all().filter(function(o){return o.kind==='course'&&(o.st==='use'||o.st==='review'||o.st==='done'||o.st==='expired');}).map(function(o){
      return {id:o.id,title:o.name,venue:o.place,pack:o.pack,sport:o.sport,cover:o.img,remaining:o.lessons[0],total:o.lessons[1],end:o.until,until:C.full(o.until),minutes:(/(\d+) 分钟/.exec(o.rule)||[])[1]||'',back:o.back,rated:o.st==='done',
        status:o.st==='use'?'available':o.st==='expired'?'expired':'completed'};});},
    prefs:{language:'zh-CN',font:'medium',theme:'light'}, signedIn:true
  };
  function flow(title,label,cents){var t=C.now();state.wallet.flow.unshift({id:uid('flow'),title:title,label:label,amount:cents,date:C.today,clock:('0'+t.getHours()).slice(-2)+':'+('0'+t.getMinutes()).slice(-2)});}
  function notify() { listeners.forEach(function (fn) { fn(); }); }
  ST.on(notify);                                             // 订单变了，「我的」相关页面跟着刷新
  function match(text, query) { return !query || text.toLowerCase().indexOf(query.trim().toLowerCase()) >= 0; }
  function loadedFromPhone(){try{return localStorage.getItem(HISTORY_KEY)!==null;}catch(e){return false;}}
  function dayKey(time) { var d=new Date(time); return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate(); }
  function resolve(type,id) {
    var item;
    if (type==='note') { item=NN.notes.find(id); if(!item)return null; return {id:type+':'+id,type:type,kind:type,target:id,title:item.title,sub:'笔记 · '+(item.topics[0]||'运动日常'),cover:item.media[0]&&item.media[0].type!=='video'?item.media[0].src:'',saved:item.saved}; }
    if (type==='venue') { item=NN.booking.VENUES[+id]; if(!item)return null; return {id:type+':'+id,type:type,kind:type,target:String(id),title:item.name,sub:'场馆 · '+item.area,cover:item.photo,saved:!!item.fav}; }
    if (/^club:/.test(id)) { item=clubItem(id); return item&&{id:type+':'+id,type:type,kind:item.kind,target:id,title:item.title,sub:item.sub,cover:item.cover,saved:false}; }
    item=acts().find(function(a){return a.id===id;});
    if (!item&&NN.juniu&&(item=NN.juniu.get(id))) return {id:type+':'+id,type:type,kind:KIND[item.type],pos:item.pos,target:id,title:item.title,sub:NN.juniu.typeLabel(item.type)+' · '+C.day(item.date)+' '+item.s,cover:item.cover,saved:!!savedActs[id]};
    return item?{id:type+':'+id,type:type,kind:'activity',target:id,title:item.title,sub:'活动 · '+item.group,cover:item.cover,saved:item.saved}:null;
  }
  var api=NN.mine={
    state:state, subscribe:function(fn){listeners.push(fn);}, notify:notify, resolve:resolve,
    money:function(cents){return(cents/100).toFixed(2);},
    collections:function(type,q){var rows=[];NN.notes.state.notes.forEach(function(n){if(n.saved)rows.push(resolve('note',n.id));});NN.booking.VENUES.forEach(function(v,i){if(v.fav)rows.push(resolve('venue',String(i)));});acts().forEach(function(a){if(a.saved)rows.push(resolve('activity',a.id));});Object.keys(savedActs).forEach(function(k){if(savedActs[k]&&NN.juniu.get(k)&&!ST.all().some(function(o){return actKey(o.id)===k;}))rows.push(resolve('activity',k));});return rows.filter(function(r){return(!type||type==='all'||r.type===type)&&match(r.title+' '+r.sub,q);});},
    toggleActivity:function(id){id=actKey(id);if(!ST.get(id)&&!NN.juniu.get(id))return;savedActs[id]=!savedActs[id];notify();return savedActs[id];},isActSaved:function(id){return!!savedActs[actKey(id)];},
    record:function(type,id){var item=resolve(type,String(id));if(!item)return;state.history=state.history.filter(function(h){return h.id!==item.id;});state.history.unshift(historyRow(type,String(id),Date.now()));if(state.history.length>HISTORY_MAX)state.history.length=HISTORY_MAX;saveHistory();notify();},
    /* kind：all / note / venue / game / activity / match */
    history:function(kind,q){
      var today=dayKey(Date.now()),yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);yesterday=dayKey(yesterday);
      return state.history.map(function(h){
        var row=resolve(h.type,h.target);if(!row)return null;
        var d=new Date(h.at),key=dayKey(h.at);
        row.at=h.at;row.clock=('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2);
        row.day=key===today?'今天':key===yesterday?'昨天':(d.getFullYear()===new Date().getFullYear()?'':d.getFullYear()+'年')+(d.getMonth()+1)+'月'+d.getDate()+'日 '+C.WEEK[d.getDay()];
        return row;
      }).filter(function(r){return r&&(!kind||kind==='all'||r.kind===kind)&&match(r.title+' '+api.kindLabel[r.kind]+' '+r.sub,q);});
    },
    kindLabel:{note:'笔记',venue:'场馆',game:'组局',activity:'活动',match:'赛事'},
    /* 上次存下来、这次已经不在的内容（自己发的笔记、发布的场次刷新后会没有）清掉 */
    pruneHistory:function(){var n=state.history.length;state.history=state.history.filter(function(h){return!!resolve(h.type,h.target);});if(state.history.length!==n&&loadedFromPhone())saveHistory();},
    clearHistory:function(){state.history=[];saveHistory();notify();},
    drafts:function(type){var list=state.drafts.slice();NN.notes.state.drafts.forEach(function(d){list.push({id:d.id,type:'note',title:d.data.title||'未命名笔记',body:'已添加 '+d.data.media.length+' 项媒体 · '+(d.data.placeId?'地点已选择':'地点待确认'),cover:d.data.media[0]&&d.data.media[0].type==='image'?d.data.media[0].src:'',updated:d.updated,clock:new Date(d.updated).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})});});return list.filter(function(d){return!type||type==='all'||d.type===type;}).sort(function(a,b){return b.updated-a.updated;});},
    updateDraft:function(id,patch){var d=state.drafts.find(function(x){return x.id===id;});if(!d)return false;if(!String(patch.title||'').trim())return false;d.title=patch.title.trim();d.body=String(patch.body||'').trim();d.updated=Date.now();d.clock='刚刚';notify();return true;},
    deleteDrafts:function(ids){state.drafts=state.drafts.filter(function(d){return ids.indexOf(d.id)<0;});NN.notes.deleteDrafts(ids);notify();},
    person:function(id){return state.people.find(function(p){return p.id===id;});},
    maskName:function(name){return name?name.slice(0,1)+'＊':'';},
    maskIdentity:function(id){return'····  '+id.slice(-4);},
    maskPhone:function(phone){return phone.slice(0,3)+' **** '+phone.slice(-4);},
    savePerson:function(id,values){var existing=id&&api.person(id),name=String(values.name||'').trim(),identity=String(values.identity||'').trim().toUpperCase(),phone=String(values.phone||'').trim();if(!name||name.length<2)return{error:'请填写至少两个字的真实姓名'};if(!identity&&existing)identity=existing.identity;if(!phone&&existing)phone=existing.phone;if(!existing||identity!==existing.identity){if(!/^\d{17}[\dX]$/.test(identity))return{error:'请输入18位证件号码'};}if(!existing||phone!==existing.phone){if(!/^1[3-9]\d{9}$/.test(phone))return{error:'请输入11位联系电话'};}var p=existing||{id:uid('person')};Object.assign(p,{name:name,identity:identity,phone:phone});if(!existing)state.people.push(p);notify();return{person:p};},
    deletePerson:function(id){state.people=state.people.filter(function(p){return p.id!==id;});notify();},
    /* 我的报名只列报上名的；没付款、超时没付款的只在「全部订单」里 */
    signupList:function(status,q){return acts().filter(function(a){return !a.unpaid&&(!status||status==='all'||a.status===status)&&match([a.title,a.sport,a.group,a.place].join(' '),q);});},
    cancelSignup:function(id){return !!ST.cancel(id,'你已取消报名');},
    /* 用余额付款 / 退回余额，钱包里记一笔（金额单位：分） */
    spend:function(way,v,cents,title){if(way==='card'){state.wallet.available-=cents;flow(title,'余额支付',-cents);}else state.shopCards[v]-=cents;notify();},
    giveBack:function(way,v,cents,title){if(way==='card'){state.wallet.available+=cents;flow(title,'退回余额',cents);}else state.shopCards[v]+=cents;},
    withdraw:function(){
      if(state.wallet.available<=0)return{error:'暂无可提现余额'};
      var wallet=state.wallet,date=new Date().toLocaleString('zh-CN');
      var row={id:uid('withdraw'),number:'DEMO'+Date.now()+serial,amount:wallet.available,fee:0,status:'处理中',statusCode:'processing',date:date,updatedAt:date,completedAt:'',bank:wallet.bank,receiver:wallet.receiver,account:wallet.account,method:'银行卡提现',note:'模拟申请已受理，正在等待银行处理。'};
      wallet.available=0;
      wallet.withdrawals.unshift(row);
      notify();
      return{record:row};
    },
    setPayout:function(values){var last=String(values.last||'').trim(),bank=String(values.bank||'').trim(),receiver=String(values.receiver||'').trim();if(!bank||!receiver||!/^\d{4}$/.test(last))return{error:'请填写收款银行、姓名和账户末四位'};Object.assign(state.wallet,{bank:bank,receiver:receiver,account:'3221 **** **** '+last});notify();return{ok:true};},
    bindCoupon:function(code){code=String(code||'').trim().toUpperCase();if(!/^[A-Z0-9]{6,20}$/.test(code))return{error:'请输入6至20位字母或数字卡券码'};if(state.coupons.some(function(c){return c.code===code;}))return{error:'这张卡券已绑定'};state.coupons.unshift({id:uid('coupon'),code:code,value:10,min:100,title:'场馆预订10元券',expires:'本次演示有效',expired:false});notify();return{ok:true};},
    invoice:function(ids,title,email){var rows=state.invoiceOrders.filter(function(o){return ids.indexOf(o.id)>=0&&!o.invoiced;});if(!rows.length)return{error:'请先选择可开票订单'};if(!String(title||'').trim())return{error:'请填写发票抬头'};if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email||'')))return{error:'请填写正确的电子邮箱'};var row={id:uid('invoice'),title:title.trim(),email:email,amount:rows.reduce(function(sum,o){o.invoiced=true;return sum+o.amount;},0),status:'开具中',date:new Date().toLocaleDateString('zh-CN')};state.invoices.unshift(row);notify();return{record:row};},
    preference:function(key,value){var choices={language:['zh-CN','zh-TW','en'],font:['large','medium','small'],theme:['light','dark']};if(!choices[key]||choices[key].indexOf(value)<0)return false;state.prefs[key]=value;notify();return true;},
    signOut:function(){state.signedIn=false;notify();},signIn:function(){state.signedIn=true;notify();}
  };
})();
