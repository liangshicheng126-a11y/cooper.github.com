/* 固定示意地图的数据和筛选。沿用订场场馆与收藏，不请求GPS。 */
(function () {
  'use strict';
  var NN=window.NN,B=NN.booking,listeners=[];
  var SPORTS=['足球','篮球','羽毛球','飞盘','网球'];
  var GROUPS={location:['radius','walk','area','metro'],more:['quality','voucher','limited','minPrice','maxPrice']};
  var specs=[
    {point:[187,422],metro:'学林路',walkMinutes:65,strict:true,chain:false,voucher:true,limited:true},
    {point:[201,362],metro:'三林路',walkMinutes:32,strict:false,chain:true,voucher:true,limited:true},
    {point:[290,334],metro:'东方体育中心',walkMinutes:18,strict:false,chain:false,voucher:true,limited:false},
    {point:[127,414],metro:'世纪大道',walkMinutes:68,strict:false,chain:false,voucher:true,limited:false},
    {point:[84,330],metro:'莘庄',walkMinutes:80,strict:false,chain:true,voucher:true,limited:false},
    {point:[238,276],metro:'五角场',walkMinutes:85,strict:false,chain:false,voucher:true,limited:false},
    {point:[334,268],metro:'滴水湖',walkMinutes:240,strict:true,chain:false,voucher:true,limited:true}
  ];
  var unregistered={id:'unregistered-football',name:'牛牛足球场',sports:['足球','飞盘'],addr:'浦东新区唐镇',area:'浦东新区',dist:4.3,point:[290,431],metro:'学林路',walkMinutes:65,registered:false,requested:false};
  function defaults(){return{radius:'',walk:false,area:'',metro:'',quality:'',voucher:false,limited:false,minPrice:'',maxPrice:''};}
  var state={sport:'羽毛球',query:'',selectedId:'venue-0',filters:defaults()};
  function all(){return B.VENUES.map(function(v,i){return Object.assign({},v,specs[i]||{point:[187,348],metro:'',walkMinutes:60},{id:'venue-'+i,index:i,registered:true,scoreNumber:parseFloat(v.score),priceNumber:parseFloat(v.price)});}).concat([Object.assign({},unregistered)]);}
  function tokens(query){var clean=String(query||'').trim().toLowerCase(),parts=[];SPORTS.forEach(function(s){if(clean.indexOf(s)>=0){parts.push(s);clean=clean.split(s).join(' ');}});clean=clean.replace(/场馆|球馆|球场|场/g,' ').trim();return parts.concat(clean.split(/\s+/).filter(Boolean));}
  function rows(overrides){var f=Object.assign({},state.filters,overrides||{}),q=tokens(state.query);return all().filter(function(v){var haystack=(v.name+' '+v.addr+' '+v.area+' '+v.sports.join(' ')).toLowerCase();return(!state.sport||v.sports.indexOf(state.sport)>=0)&&q.every(function(t){return haystack.indexOf(t)>=0;})&&(!f.radius||v.dist<=+f.radius)&&(!f.walk||v.walkMinutes<=10)&&(!f.area||v.area===f.area)&&(!f.metro||v.metro===f.metro)&&(!f.quality||(f.quality==='4'?v.scoreNumber>=4:f.quality==='5'?v.scoreNumber>=5:f.quality==='strict'?v.strict:v.chain))&&(!f.voucher||v.voucher)&&(!f.limited||v.limited)&&(f.minPrice===''||(v.registered&&v.priceNumber>=+f.minPrice))&&(f.maxPrice===''||(v.registered&&v.priceNumber<=+f.maxPrice));});}
  function find(id){return all().find(function(v){return v.id===id;});}
  function current(){return find(state.selectedId);}
  function selectFirst(){var visible=rows();if(!visible.some(function(v){return v.id===state.selectedId;}))state.selectedId=visible.length?visible[0].id:null;}
  function notify(){listeners.forEach(function(fn){fn();});}
  function priceValid(value){return value===''||(/^\d+(?:\.\d{1,2})?$/.test(String(value))&&+value>=0&&+value<=100000);}
  function validate(f){if(!priceValid(f.minPrice)||!priceValid(f.maxPrice))return'价格请输入0至100000之间的数字，最多两位小数';if(f.minPrice!==''&&f.maxPrice!==''&&+f.minPrice>+f.maxPrice)return'最高价格不能小于最低价格';if(['','0.5','1','2','3'].indexOf(String(f.radius))<0)return'请选择有效的距离范围';if(['','4','5','strict','chain'].indexOf(f.quality)<0)return'请选择有效的品质选项';return'';}
  var api=NN.map={
    state:state,sports:SPORTS,groups:GROUPS,defaults:defaults,all:all,rows:rows,find:find,current:current,subscribe:function(fn){listeners.push(fn);},
    draft:function(group,reset){var f=Object.assign({},state.filters),d=defaults();if(reset)(GROUPS[group]||[]).forEach(function(key){f[key]=d[key];});return f;},
    commit:function(group,draft){if(!GROUPS[group])return{error:'筛选类别无效'};var next=Object.assign({},state.filters);GROUPS[group].forEach(function(key){next[key]=draft[key];});var error=validate(next);if(error)return{error:error};state.filters=next;selectFirst();notify();return{count:rows().length};},
    clear:function(){state.filters=defaults();state.query='';selectFirst();notify();},
    search:function(query){state.query=String(query||'').trim().slice(0,80);if(state.query)state.sport='';selectFirst();notify();return rows().length;},
    sport:function(sport){if(SPORTS.indexOf(sport)<0)return false;state.sport=state.sport===sport?'':sport;state.query='';selectFirst();notify();return true;},
    select:function(id){if(!rows().some(function(v){return v.id===id;}))return false;state.selectedId=id;notify();return true;},
    favorite:function(id){var v=find(id);if(!v||!v.registered)return null;B.VENUES[v.index].fav=!B.VENUES[v.index].fav;notify();if(NN.mine)NN.mine.notify();return!!B.VENUES[v.index].fav;},
    requestJoin:function(id){if(id!==unregistered.id||unregistered.requested)return false;unregistered.requested=true;notify();return true;},
    openVenue:function(id){var v=find(id);if(!v||!v.registered)return false;B.S.v=B.VENUES[v.index];B.S.sport=v.sports.indexOf(state.sport)>=0?state.sport:v.sports[0];NN.go('venue');return true;},
    expand:function(){var next=api.expansion();state.filters.radius=next.radius;state.filters.walk=false;selectFirst();notify();return rows().length;},
    expansion:function(){var f=state.filters;if(!f.radius&&!f.walk)return{count:0,radius:''};var near=rows({radius:'2',walk:false});if(near.length&&(!f.radius||+f.radius<2))return{count:near.length,radius:'2'};return{count:rows({radius:'',walk:false}).length,radius:''};},
    locationLabel:function(){var f=state.filters,parts=[];if(f.walk)parts.push('步行10分钟');else if(f.radius)parts.push(+f.radius<1?'500米内':f.radius+'公里内');if(f.area)parts.push(f.area);if(f.metro)parts.push(f.metro);return parts.join(' · ')||'距离 / 区域';},
    moreCount:function(){var f=state.filters;return['quality','voucher','limited'].filter(function(k){return!!f[k];}).length+(f.minPrice!==''||f.maxPrice!==''?1:0);},
    externalMap:function(id){var v=find(id);return v?'https://uri.amap.com/search?keyword='+encodeURIComponent(v.name+' '+v.addr)+'&city='+encodeURIComponent('上海')+'&view=map&src=niuniu&callnative=0':'';}
  };
})();
