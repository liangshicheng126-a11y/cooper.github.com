/* “我的”模块演示数据。与笔记、场馆共享状态；刷新恢复。 */
(function () {
  'use strict';
  var NN = window.NN, listeners = [], serial = 0, now = Date.now();
  function uid(prefix) { return prefix + '-' + (++serial); }
  var activities = [
    { id:'badminton', title:'周末羽毛球 · 快乐挥拍', group:'轻对抗组', people:1, time:'11.14 周六 20:00–22:00', place:'唐镇体育公园 · 羽毛球馆', cover:'assets/mine/draft-cover.webp', status:'up', saved:false },
    { id:'nightrun', title:'追着晚风，跑过西岸', group:'城市夜跑', people:1, time:'11.06 周五 19:00–21:00', place:'西岸滨江 · 龙腾大道集合', cover:'assets/mine/activity-cover.webp', status:'ended', saved:false }
  ];
  var state = {
    history:[{id:'note:my-first',type:'note',target:'my-first',at:now-3600000,clock:'14:32'}, {id:'venue:0',type:'venue',target:'0',at:now-7200000,clock:'11:08'}, {id:'activity:nightrun',type:'activity',target:'nightrun',at:now-86400000,clock:'19:46'}],
    drafts:[
      {id:'game-draft',type:'game',title:'周六羽毛球 · 一起打双打',body:'已订场 · 8 人局 · 收费方式待填写',cover:'assets/mine/draft-cover.webp',updated:now-600000,clock:'今天 14:32'},
      {id:'match-draft',type:'match',title:'滨江 10KM 夜跑挑战赛',body:'跑步 · 已填赛事介绍，报名设置待完善',cover:'',updated:now-3600000,clock:'今天 13:16'},
      {id:'activity-draft',type:'activity',title:'周末羽毛球 · 快乐挥拍',body:'羽毛球 · 时间与地点已填写',cover:'assets/mine/draft-cover.webp',updated:now-7200000,clock:'今天 12:40'}
    ],
    people:[
      {id:'person-li',name:'李明',identity:'****************4826',phone:'138****0123'},
      {id:'person-chen',name:'陈晨',identity:'****************7051',phone:'159****0456'},
      {id:'person-zhou',name:'周悦',identity:'****************1268',phone:'136****0789'}
    ],
    activities:activities,
    wallet:{available:8000,total:811000,month:2034,bank:'牛牛运动馆',receiver:'牛牛',account:'3221 **** **** 4562',withdrawals:[{"id":"withdraw-demo-001","number":"DEMO202612080001","amount":12000,"fee":0,"status":"处理中","statusCode":"processing","date":"2026-12-08 22:10:08","updatedAt":"2026-12-08 22:12:16","completedAt":"","bank":"示例银行","receiver":"牛牛","account":"3221 **** **** 4562","method":"银行卡提现","note":"模拟申请已受理，正在等待银行处理。"},{"id":"withdraw-demo-002","number":"DEMO202612070002","amount":26000,"fee":0,"status":"已到账","statusCode":"success","date":"2026-12-07 10:24:36","updatedAt":"2026-12-07 14:08:12","completedAt":"2026-12-07 14:08:12","bank":"示例银行","receiver":"牛牛","account":"3221 **** **** 4562","method":"银行卡提现","note":"本次模拟提现已完成，款项已到账。"},{"id":"withdraw-demo-003","number":"DEMO202612060003","amount":18000,"fee":0,"status":"提现失败","statusCode":"failed","date":"2026-12-06 16:42:05","updatedAt":"2026-12-06 16:44:31","completedAt":"2026-12-06 16:44:31","bank":"示例银行","receiver":"牛牛","account":"3221 **** **** 4562","method":"银行卡提现","note":"模拟收款账户状态异常，提现失败；金额已退回钱包，未收取手续费。"},{"id":"withdraw-demo-004","number":"DEMO202612040004","amount":9550,"fee":0,"status":"已到账","statusCode":"success","date":"2026-12-04 09:18:22","updatedAt":"2026-12-04 10:06:40","completedAt":"2026-12-04 10:06:40","bank":"示例银行","receiver":"牛牛","account":"6222 **** **** 1088","method":"银行卡提现","note":"本次模拟提现已完成，款项已到账。"},{"id":"withdraw-demo-005","number":"DEMO202612020005","amount":38000,"fee":0,"status":"已到账","statusCode":"success","date":"2026-12-02 20:06:15","updatedAt":"2026-12-03 09:12:08","completedAt":"2026-12-03 09:12:08","bank":"示例银行","receiver":"牛牛","account":"6222 **** **** 1088","method":"银行卡提现","note":"本次模拟提现已完成，款项已到账。"}]},
    coupons:[{id:'coupon-a',value:10,min:100,title:'场馆预定10元券',expires:'2025.04.11至2026.01.01（仅剩1天）',expired:false},{id:'coupon-b',value:10,min:100,title:'场馆预定10元券',expires:'2025.04.11至2026.01.01（仅剩1天）',expired:false}],
    invoiceOrders:[{id:'234523245213',amount:8000,name:'牛牛运动馆',date:'2025-12-12',time:'09:00-10:00',court:'2号场'},{id:'234523245214',amount:8000,name:'牛牛运动馆',date:'2025-12-12',time:'10:00-11:00',court:'2号场'}],
    invoices:[], selectedCoupon:null,
    courses:[{id:'badminton-course',title:'羽毛球基础提升课',place:'牛牛羽毛球馆 · 小班课',remaining:8,total:10,until:'2026.12.31',rule:'每次 90 分钟 · 请提前联系教练预约',status:'available'},{id:'tennis-course',title:'网球入门训练营',place:'西岸网球中心 · 双人课',remaining:6,total:8,until:'2027.01.31',rule:'每次 60 分钟 · 使用规则以购课约定为准',status:'available'}],
    prefs:{language:'zh-CN',font:'medium',theme:'light'}, signedIn:true
  };
  function notify() { listeners.forEach(function (fn) { fn(); }); }
  function match(text, query) { return !query || text.toLowerCase().indexOf(query.trim().toLowerCase()) >= 0; }
  function dayKey(time) { var d=new Date(time); return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate(); }
  function resolve(type,id) {
    var item;
    if (type==='note') { item=NN.notes.find(id); if(!item)return null; return {id:type+':'+id,type:type,target:id,title:item.title,sub:'笔记 · '+(item.topics[0]||'运动日常'),cover:item.media[0]&&item.media[0].type!=='video'?item.media[0].src:'',saved:item.saved}; }
    if (type==='venue') { item=NN.booking.VENUES[+id]; if(!item)return null; return {id:type+':'+id,type:type,target:String(id),title:item.name,sub:'场馆 · '+item.area,cover:item.photo,saved:!!item.fav}; }
    item=activities.find(function(a){return a.id===id;});
    return item?{id:type+':'+id,type:type,target:id,title:item.title,sub:'活动 · '+item.group,cover:item.cover,saved:item.saved}:null;
  }
  var api=NN.mine={
    state:state, subscribe:function(fn){listeners.push(fn);}, notify:notify, resolve:resolve,
    money:function(cents){return(cents/100).toFixed(2);},
    collections:function(type,q){var rows=[];NN.notes.state.notes.forEach(function(n){if(n.saved)rows.push(resolve('note',n.id));});NN.booking.VENUES.forEach(function(v,i){if(v.fav)rows.push(resolve('venue',String(i)));});activities.forEach(function(a){if(a.saved)rows.push(resolve('activity',a.id));});return rows.filter(function(r){return(!type||type==='all'||r.type===type)&&match(r.title+' '+r.sub,q);});},
    toggleActivity:function(id){var a=activities.find(function(x){return x.id===id;});if(!a)return; a.saved=!a.saved;notify();return a.saved;},
    record:function(type,id){var item=resolve(type,String(id));if(!item)return;state.history=state.history.filter(function(h){return h.id!==item.id;});state.history.unshift({id:item.id,type:type,target:String(id),at:Date.now(),clock:new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})});if(state.history.length>100)state.history.length=100;notify();},
    history:function(type,q){return state.history.map(function(h){var row=resolve(h.type,h.target);if(!row)return null;row.at=h.at;row.clock=h.clock;row.day=dayKey(h.at)===dayKey(Date.now())?'今天':dayKey(h.at)===dayKey(Date.now()-86400000)?'昨天':new Date(h.at).toLocaleDateString('zh-CN');return row;}).filter(function(r){return r&&(!type||type==='all'||r.type===type)&&match(r.title+' '+r.sub,q);});},
    clearHistory:function(){state.history=[];notify();},
    drafts:function(type){var list=state.drafts.slice();NN.notes.state.drafts.forEach(function(d){list.push({id:d.id,type:'note',title:d.data.title||'未命名笔记',body:'已添加 '+d.data.media.length+' 项媒体 · '+(d.data.placeId?'地点已选择':'地点待确认'),cover:d.data.media[0]&&d.data.media[0].type==='image'?d.data.media[0].src:'',updated:d.updated,clock:new Date(d.updated).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})});});return list.filter(function(d){return!type||type==='all'||d.type===type;}).sort(function(a,b){return b.updated-a.updated;});},
    updateDraft:function(id,patch){var d=state.drafts.find(function(x){return x.id===id;});if(!d)return false;if(!String(patch.title||'').trim())return false;d.title=patch.title.trim();d.body=String(patch.body||'').trim();d.updated=Date.now();d.clock='刚刚';notify();return true;},
    deleteDrafts:function(ids){state.drafts=state.drafts.filter(function(d){return ids.indexOf(d.id)<0;});NN.notes.deleteDrafts(ids);notify();},
    person:function(id){return state.people.find(function(p){return p.id===id;});},
    maskName:function(name){return name?name.slice(0,1)+'＊':'';},
    maskIdentity:function(id){return'····  '+id.slice(-4);},
    maskPhone:function(phone){return phone.slice(0,3)+' **** '+phone.slice(-4);},
    savePerson:function(id,values){var existing=id&&api.person(id),name=String(values.name||'').trim(),identity=String(values.identity||'').trim().toUpperCase(),phone=String(values.phone||'').trim();if(!name||name.length<2)return{error:'请填写至少两个字的真实姓名'};if(!identity&&existing)identity=existing.identity;if(!phone&&existing)phone=existing.phone;if(!existing||identity!==existing.identity){if(!/^\d{17}[\dX]$/.test(identity))return{error:'请输入18位证件号码'};}if(!existing||phone!==existing.phone){if(!/^1[3-9]\d{9}$/.test(phone))return{error:'请输入11位联系电话'};}var p=existing||{id:uid('person')};Object.assign(p,{name:name,identity:identity,phone:phone});if(!existing)state.people.push(p);notify();return{person:p};},
    deletePerson:function(id){state.people=state.people.filter(function(p){return p.id!==id;});notify();},
    signupList:function(status,q){return activities.filter(function(a){return(!status||status==='all'||a.status===status)&&match(a.title+' '+a.group+' '+a.place,q);});},
    cancelSignup:function(id){var a=activities.find(function(x){return x.id===id;});if(!a||a.status!=='up')return false;a.status='cancelled';notify();return true;},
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
    bindCoupon:function(code){code=String(code||'').trim().toUpperCase();if(!/^[A-Z0-9]{6,20}$/.test(code))return{error:'请输入6至20位字母或数字卡券码'};if(state.coupons.some(function(c){return c.code===code;}))return{error:'这张卡券已绑定'};state.coupons.unshift({id:uid('coupon'),code:code,value:10,min:100,title:'场馆预定10元券',expires:'本次演示有效',expired:false});notify();return{ok:true};},
    invoice:function(ids,title,email){var rows=state.invoiceOrders.filter(function(o){return ids.indexOf(o.id)>=0&&!o.invoiced;});if(!rows.length)return{error:'请先选择可开票订单'};if(!String(title||'').trim())return{error:'请填写发票抬头'};if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email||'')))return{error:'请填写正确的电子邮箱'};var row={id:uid('invoice'),title:title.trim(),email:email,amount:rows.reduce(function(sum,o){o.invoiced=true;return sum+o.amount;},0),status:'开具中',date:new Date().toLocaleDateString('zh-CN')};state.invoices.unshift(row);notify();return{record:row};},
    preference:function(key,value){var choices={language:['zh-CN','zh-TW','en'],font:['large','medium','small'],theme:['light','dark']};if(!choices[key]||choices[key].indexOf(value)<0)return false;state.prefs[key]=value;notify();return true;},
    signOut:function(){state.signedIn=false;notify();},signIn:function(){state.signedIn=true;notify();}
  };
})();
