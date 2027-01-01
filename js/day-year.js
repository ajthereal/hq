/* The year page (Daylight look): the dream on top, volume, committed BRs, the lines, two books a month; dreams and photos, the money page once a month,
   the week and its two results. Rules in year-logic.js. Dreams, amounts, goals and photos live in the private Sheet and Drive (year.gs), never here. */
var CLOSER_URL='https://ajthereal.github.io/crm/',REPORT_URL='https://claude.ai/new?q=report%20my%20day';
var YRD={set:{},dreams:[],days:[]};try{YRD=Object.assign(YRD,JSON.parse(localStorage.getItem('hq-year')||'{}'))}catch(e){}
/* p = page, di = dream on top, pic = photo shown per dream, f = the form, code = the secret code while its page is open */
var YR={p:'',di:0,pic:{},url:{},wait:{},f:null,code:'',secret:null,debt:null,err:'',at:0,slots:null,who:'wife',note:''};
var YRC=['morn','noon','aft','eve','dawn'];

/* ---------- reading and saving ---------- */
function yrErr(j){
 if(!j)return 'No answer from the Sheet';
 if(j.message)return String(j.message).slice(0,140);
 if(j.error==='token')return 'The secret code of HQ does not match';
 if(j.error==='bad-request')return 'The Apps Script needs the new file year.gs first';
 return 'The Sheet answered '+j.error}
function yrPost(o){
 if(!CFG.url)return Promise.reject(new Error('Connect the Sheet in Sync first'));
 o.action='year';return postAct(o).then(function(j){if(!j||!j.ok)throw new Error(yrErr(j));return j},function(){throw new Error('The Sheet could not be reached')})}
function yrKeep(){dyStore('hq-year',JSON.stringify(YRD))}
function yrPull(force){
 if(!CFG.url||!force&&Date.now()-YR.at<60000)return;YR.at=Date.now();
 yrPost({op:'get'}).then(function(j){YRD={set:j.set||{},dreams:j.dreams||[],days:j.days||[]};YR.err='';yrKeep()},function(e){YR.err=e.message}).then(function(){if(!document.querySelector('.sheet-bg'))renderBg()})}
function yrSet(o){return yrPost({op:'save',kind:'set',id:'set',data:o}).then(function(){Object.assign(YRD.set,o);yrKeep()})}
function yrDay(part,text){
 var iso=isoOf(TD),d={date:iso,part:part,text:text||''},id=part+'-'+iso;
 return yrPost({op:'save',kind:'day',id:id,data:d}).then(function(){YRD.days=YRD.days.filter(function(x){return x.id!==id}).concat([Object.assign({id:id},d)]);yrKeep()})}
function yrToast(e){toast(String(e&&e.message||e).slice(0,140))}

/* ---------- photos: kept on the device after the first time, except the secret ones ---------- */
function yrLoad(id,code){
 if(YR.url[id])return Promise.resolve(YR.url[id]);
 if(YR.wait[id])return YR.wait[id];
 var key='year-photo/'+encodeURIComponent(id),box=!code&&window.caches?caches.open('hq-year-photos').catch(function(){return null}):Promise.resolve(null);
 var done=function(b){return YR.url[id]=URL.createObjectURL(b)};
 return YR.wait[id]=box.then(function(c){return (c?c.match(key):Promise.resolve(null)).then(function(r){
  if(r)return r.blob().then(done);
  return yrPost({op:'pic',id:id,code:code}).then(function(j){var s=atob(j.data),a=new Uint8Array(s.length);for(var i=0;i<s.length;i++)a[i]=s.charCodeAt(i);
   var b=new Blob([a],{type:j.mime});if(c)c.put(key,new Response(b)).catch(function(){});return done(b)})})})
  .then(function(u){delete YR.wait[id];return u},function(e){delete YR.wait[id];throw e})}
function yrImg(id,alt){return '<img data-yp="'+esc(id)+'" alt="'+esc(alt)+'"'+(YR.url[id]?' src="'+YR.url[id]+'"':' hidden')+'>'}
function yrShown(){
 [].forEach.call(document.querySelectorAll('img[data-yp][hidden]'),function(n){var id=n.dataset.yp;
  yrLoad(id,YR.code).then(function(u){[].forEach.call(document.querySelectorAll('img[data-yp]'),function(x){if(x.dataset.yp===id){x.src=u;x.hidden=false}})},function(){})})}

/* ---------- dreams ---------- */
function yrDreams(){return YRD.dreams.filter(function(d){return !d.gone&&!d.done}).sort(function(a,b){return (a.later?1:0)-(b.later?1:0)||(a.order||0)-(b.order||0)})}
function yrTop(){return yrDreams().filter(function(d){return !d.later})}
/* another photo of this dream than last time; the one after it is fetched ahead */
function yrTurn(d){
 var ids=d&&d.photos||[];if(!ids.length)return;
 var last=dyJson('hq-year-pic',{}),id=yrPick(ids,last[d.id]||'',Math.random());
 YR.pic[d.id]=id;last[d.id]=id;dyStore('hq-year-pic',JSON.stringify(last));
 ids.filter(function(x){return x!==id}).forEach(function(x){yrLoad(x).catch(function(){})})}
function yrHero(){
 var T=yrTop(),d=T[YR.di%Math.max(1,T.length)];
 if(!d)return '<section class="yr-dream dyc-morn"><div class="yr-tx"><p class="yr-n">Why I do this</p><p class="yr-why">'+(YR.err?esc(YR.err)+'.':'Put the first dream here. It stays on top of this page.')+'</p><div class="dy-btns"><button class="dy-b main" data-dy="yredit" data-v="">Add a dream</button></div></div></section>';
 var ids=d.photos||[],id=YR.pic[d.id]&&ids.indexOf(YR.pic[d.id])>-1?YR.pic[d.id]:ids[0],k=T.indexOf(d);
 return '<section class="yr-dream dyc-morn" aria-label="My dream">'+(id?'<button class="yr-ph" data-dy="yrnext" aria-label="'+(ids.length>1?'Show another photo':'Photo of '+esc(d.name))+'">'+yrImg(id,d.name)+'</button>':'')+
  '<div class="yr-tx"><p class="yr-n">'+esc(d.name)+'</p>'+(d.why?'<p class="yr-why">'+esc(d.why)+'</p>':'<button class="yr-add" data-dy="yredit" data-v="'+esc(d.id)+'">Write why you want this</button>')+
  '<div class="yr-foot">'+(T.length>1?'<button class="yr-dots" data-dy="yrdream" aria-label="Dream '+(k+1)+' of '+T.length+', show the next one">'+T.map(function(_,i){return '<i'+(i===k?' class="on"':'')+'></i>'}).join('')+'</button>':'<span></span>')+'<button class="yr-link" data-dy="yp" data-v="dreams">All my dreams</button></div></div></section>'}

/* ---------- numbers ---------- */
var YRH={rows:null,n:0,by:{}};
function yrOwn(key,mo){
 if(YRH.rows!==TDATA||YRH.n!==TDATA.length){YRH={rows:TDATA,n:TDATA.length,by:{}};TDATA.forEach(function(r){if(r.type==='pv'){var k=spKey(r.scope);(YRH.by[k]=YRH.by[k]||[]).push(r)}})}
 var h=pvHist(YRH.by[key]||[],key,mo,nf);return h?h.v:null}
function yrNums(){
 var iso=isoOf(TD),y=iso.slice(0,4),m=+iso.slice(5,7),ym=iso.slice(0,7),S=YRD.set,MO=yrMonths(TDATA,y,nf),T=yrTargets(yrMonths(TDATA,y-1,nf)[11],+S.goal||0);
 var N={y:y,m:m,mon:RMN[m-1],goal:+S.goal||0,min:+S.min||0,months:MO,targets:T,target:T[m-1]||0,vol:MO[m-1]||0,has:MO[m-1]!=null,last:m>1?MO[m-2]:yrMonths(TDATA,y-1,nf)[11],
  total:MO.reduce(function(a,v){return a+(v||0)},0),brGoal:+S.brGoal||30,com:[],near:[]};
 var dim=new Date(+y,m,0).getDate();N.pace=yrPace(N.vol,N.target,+iso.slice(8,10),dim);
 var P=null;try{P=pvData()}catch(e){pvWarn(e)}N.P=P;
 if(P){var root=0;monBR(P,true).forEach(function(p){
  if(p.root&&p.key!==pvK(LKEY['AJ']))return;
  var h=[3,2,1,0].map(function(n){return yrOwn(p.key,goalShift(ym,-n))}),c=yrCommit(h,3000);
  if(c)N[c==='in'?'com':'near'].push({n:p.n,v:h[2]})})}
 N.step=yrStep(N.brGoal,m);
 return N}
function yrBar(done,pace,label){return '<div class="dy-bar big" role="img" aria-label="'+label+'">'+(done?'<i style="width:'+Math.max(done,1.4)+'%"></i>':'')+(pace?'<b style="width:'+pace+'%"></b>':'')+'</div>'}
function yrAnd(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1]}

function yrVolume(N){
 var h='<section class="yr-s"><h2>'+N.mon+' volume</h2><p class="yr-big">'+num(N.vol)+'</p>';
 if(!N.target)return h+'<p class="yr-p">'+(N.goal?'The target shows once last December is in HQ.':'Set the goal for the year to see what each month needs.')+'</p>'+(N.goal?'':'<button class="dy-b yr-b" data-dy="yrnums">Set the goal</button>')+'</section>';
 var g=N.pace,t='of '+num(N.target)+' for '+N.mon+'. ';
 t+=N.vol>=N.target?'Target reached.':g.early||!N.has?(N.last?RMN[(N.m+10)%12]+' closed at '+num(N.last)+'.':''):(g.gap>0?'You are '+num(g.gap)+' behind pace':'You are on pace')+', and '+N.mon+' is heading for about '+num(g.near)+'.';
 h+='<p class="yr-p">'+t+'</p>'+yrBar(g.done,g.pace,Math.round(g.done)+' percent of '+N.mon+' done');
 var o=dyPoints(),d=o.goal?Math.min(100,(o.v||0)/o.goal*100):0;
 return h+'<div class="yr-own"><p><b>My own '+N.mon+'</b><span>'+num(o.v||0)+' of '+num(o.goal)+'</span></p>'+yrBar(d,0,Math.round(d)+' percent of my own goal')+'</div></section>'}
function yrYear(N){
 if(!N.target)return '';
 var max=Math.max.apply(null,N.targets.concat(N.months.map(function(v){return v||0})));
 return '<section class="yr-s"><h2>The year, '+num(N.total)+' of '+num(N.goal)+'</h2><p class="yr-p">What each month needs.'+(N.min?' The minimum for the year is '+num(N.min)+'.':'')+'</p><div class="yr-bars" role="img" aria-label="Volume needed each month, '+num(N.targets[0])+' in January, rising to '+num(N.targets[11])+' in December">'+
  N.targets.map(function(t,i){var v=N.months[i]||0,h=Math.round(Math.max(t,v)/max*88);return '<span'+(i===N.m-1?' class="now"':'')+'><i style="height:'+h+'px"><b style="height:'+Math.round(v/max*88)+'px"></b></i>'+RMN[i][0]+'</span>'}).join('')+'</div></section>'}
function yrBRs(N){
 if(!N.P)return '';
 var n=N.com.length,near=N.near.map(function(p){return p.n}),dots='';for(var i=0;i<N.brGoal;i++)dots+='<i class="'+(i<n?'in':i<n+near.length?'near':'')+'"></i>';
 return '<section class="yr-s"><h2>Committed BRs</h2><p class="yr-big">'+n+' <small>of '+N.brGoal+'</small></p><p class="yr-p">Three months in a row at 3,000 or more.'+(near.length?' '+esc(near.length>4?near.length+' more people':yrAnd(near))+(near.length===1?' is':' are')+' in with another 3,000 in '+N.mon+'.':'')+'</p>'+
  '<button class="yr-br" data-dy="yrbrs" aria-label="'+n+' committed, '+near.length+' on the way, out of '+N.brGoal+'. Show the names">'+dots+'</button><p class="yr-p">Next stop, '+N.step.n+' by the end of '+RMN[N.step.end-1]+'.</p></section>'}
/* goals counted by name, like accounts for a trip: counts = [{t:title, n:goal, u:what is counted, p:one line, who:[names]}] */
function yrCounts(){
 return (YRD.set.counts||[]).map(function(c,x){
  var W=c.who||[],g=+c.n||0,dots='';if(!g)return '';
  for(var i=0;i<g;i++)dots+='<i class="'+(i<W.length?'in':'')+'"></i>';
  return '<section class="yr-s"><h2>'+esc(c.t)+'</h2><p class="yr-big">'+W.length+' <small>of '+g+(c.u?' '+esc(c.u):'')+'</small></p>'+(c.p?'<p class="yr-p">'+esc(c.p)+'</p>':'')+
   '<button class="yr-br" data-dy="yrcount" data-v="'+x+'" aria-label="'+esc(c.t)+', '+W.length+' of '+g+'. Show or add names">'+dots+'</button><button class="dy-small" data-dy="yrcount" data-v="'+x+'">'+(W.length?'See the names':'Add the first one')+'</button></section>'}).join('')}
function yrLines(){
 var L=YRD.set.lines||[];if(!L.length)return '';
 return '<section class="yr-s"><h2>'+esc(YRD.set.title||'My lines')+'</h2><ul class="yr-lines">'+L.map(function(l,i){return '<li><span>'+esc(l.t)+'</span><button data-dy="yrline" data-v="'+i+'"'+(l.n?'':' class="no"')+' aria-label="'+esc(l.t)+' line, '+(l.n?esc(l.n)+', change':'choose who')+'">'+(l.n?esc(l.n):'Choose')+'</button></li>'}).join('')+'</ul></section>'}
/* two a month: books = {'2027-01':{main:{t,done},light:{t,done}}} */
var YRBK=[['main','Main book'],['light','Lighter listen']];
function yrBook(N){
 var B=YRD.set.books||{},M=B[isoOf(TD).slice(0,7)]||{},n=yrBooksDone(B,N.y);
 return '<section class="yr-s"><h2>Books in '+N.mon+'</h2>'+YRBK.map(function(k){var b=M[k[0]]||{};
  return '<div class="yr-book"><button class="yr-bt" data-dy="yrbook" data-v="'+k[0]+'"><small>'+k[1]+'</small>'+(b.t?esc(b.t):'Choose a book')+'</button>'+(b.t?'<button class="dy-small" data-dy="yrread" data-v="'+k[0]+'" aria-pressed="'+!!b.done+'" aria-label="'+(b.done?'Finished ':'I finished ')+esc(b.t)+'">'+(b.done?'Finished':'I finished it')+'</button>':'')+'</div>'}).join('')+'<p class="yr-p">'+n+' of '+(+YRD.set.bookGoal||24)+' this year.</p></section>'}
function yrMain(){
 var N=yrNums();
 return '<div class="yr-main"><div class="yr-l"><header class="yr-h dyc-dawn"><h1>'+dyDate(TD)+'</h1></header>'+yrHero()+'</div><div class="yr-r">'+(YR.err&&yrDreams().length?'<p class="yr-p yr-err">'+esc(YR.err)+'. These are the last things saved on this device.</p>':'')+yrVolume(N)+yrYear(N)+yrBRs(N)+yrCounts()+yrLines()+yrBook(N)+
  '<nav class="dy-links yr-nav" aria-label="More"><button data-dy="yp" data-v="week">My week</button><button data-dy="yp" data-v="true">Came true</button><button data-dy="yrnums">Change the numbers</button></nav></div></div>'}

/* ---------- the other pages ---------- */
function yrBack(to,label){return '<button class="dy-find-back" data-dy="yp" data-v="'+to+'">'+dySvg('left',20,2)+label+'</button>'}
function yrTop1(to,label,title,cls){return '<header class="yr-h2'+(cls?' '+cls:'')+'">'+yrBack(to,label)+'<h1>'+title+'</h1></header>'}
function yrMore(d){return [d.when,d.cost].filter(Boolean).map(esc).join('<br>')||(d.why?esc(d.why):'')}
function yrTile(d,i){var id=(d.photos||[])[0];
 return '<button class="yr-tile dyc-'+YRC[i%5]+'" data-dy="yredit" data-v="'+esc(d.id)+'" aria-label="'+esc(d.name)+', change it"><span class="yr-pic">'+(id?yrImg(id,''):'<em>Add a photo</em>')+'</span><b>'+esc(d.name)+'</b><small>'+yrMore(d)+'</small></button>'}
function yrAll(){
 var A=yrDreams(),now=A.filter(function(d){return !d.later}),later=A.filter(function(d){return d.later});
 return '<div class="yr-pg">'+yrTop1('',isoOf(TD).slice(0,4),'Why I do this')+(YR.err?'<p class="yr-p yr-pad">'+esc(YR.err)+'.</p>':'')+'<div class="yr-tiles">'+now.map(yrTile).join('')+'</div>'+
  (later.length?'<div class="yr-pad"><h2 class="dy-h">Later</h2>'+later.map(function(d){return '<div class="dy-row"><button class="dy-txt" data-dy="yredit" data-v="'+esc(d.id)+'">'+esc(d.name)+'</button></div>'}).join('')+'</div>':'')+
  '<div class="yr-pad yr-two"><button class="dy-b main" data-dy="yredit" data-v="">Add a dream</button><button class="dy-b" data-dy="yp" data-v="true">Came true</button></div></div>'}
function yrTrue(){
 var A=YRD.dreams.filter(function(d){return d.done&&!d.gone}).sort(function(a,b){return a.done<b.done?1:-1});
 return '<div class="yr-pg">'+yrTop1('dreams','My dreams','Came true')+(A.length?A.map(function(d,i){var id=(d.photos||[])[0];
  return '<button class="yr-done dyc-'+YRC[i%5]+'" data-dy="yredit" data-v="'+esc(d.id)+'">'+(id?'<span class="yr-pic">'+yrImg(id,'')+'</span>':'')+'<b>'+esc(d.name)+'</b><small>'+dyMonthDay(d.done)+(d.why?'. '+esc(d.why):'')+'</small></button>'}).join(''):'<p class="yr-p yr-pad">The first one goes here. Open a dream and tap It came true.</p>')+'</div>'}

function yrFind(id){return YRD.dreams.concat(YR.secret||[]).filter(function(d){return d.id===id})[0]}
function yrForm(){
 var f=YR.f,F=function(k,l,ph){return '<label class="yr-f"><span>'+l+'</span><input type="text" data-yf="'+k+'" maxlength="200" autocomplete="off" value="'+esc(f[k]||'')+'"'+(ph?' placeholder="'+ph+'"':'')+'></label>'},
  T=function(k,l,on){return '<button class="yr-sw" role="switch" aria-checked="'+!!f[k]+'" data-dy="yrsw" data-v="'+k+'"><span>'+l+'<small>'+on+'</small></span><i></i></button>'};
 return '<div class="yr-pg">'+yrTop1(f.back,f.back==='true'?'Came true':'My dreams',f.id?'Change this dream':'Add a dream')+
  (f.photos.length?'<div class="yr-strip">'+f.photos.map(function(id,i){return '<span>'+yrImg(id,'Photo '+(i+1))+'<button data-dy="yrdrop" data-v="'+esc(id)+'" aria-label="Take out photo '+(i+1)+'">Take out</button></span>'}).join('')+'</div>':'')+
  '<div class="yr-pad yr-two"><label class="dy-b">'+(f.busy?'Sending':f.photos.length?'Add a photo':'Choose a photo')+'<input type="file" accept="image/*" data-yph="1"'+(f.busy?' disabled':'')+'></label><label class="dy-b">Take one<input type="file" accept="image/*" capture="environment" data-yph="1"'+(f.busy?' disabled':'')+'></label></div>'+
  '<div class="yr-pad">'+F('name','My dream')+F('why','Why I want it')+'<div class="yr-half">'+F('when','When','Maybe November')+F('cost','How much')+'</div>'+T('later','For later','It waits under Later, not on top of the page')+T('secret','Keep it secret','It opens only with your own code')+
  '<div class="yr-two"><button class="dy-b main" data-dy="yrsave"'+(f.busy?' disabled':'')+'>Save</button>'+(f.id&&!f.done?'<button class="dy-b" data-dy="yrcame">It came true</button>':f.done?'<button class="dy-b" data-dy="yrnot">Not yet after all</button>':'')+'</div>'+
  (f.id?'<div class="dy-links">'+(!f.later&&!f.secret&&!f.done?'<button data-dy="yrfirst">Put it on top</button>':'')+'<button data-dy="yrgone">Remove it</button></div>':'')+
  (f.id||YR.secret?'':'<div class="dy-links"><button data-dy="yrcode">Open the ones kept secret</button></div>')+'</div></div>'}
function yrSecret(){
 var A=(YR.secret||[]).filter(function(d){return !d.gone});
 return '<div class="yr-pg">'+yrTop1('dreams','Close','Kept secret')+(A.length?'<div class="yr-tiles">'+A.map(yrTile).join('')+'</div>':'<p class="yr-p yr-pad">Nothing here yet.</p>')+'<div class="yr-pad yr-two"><button class="dy-b main" data-dy="yredit" data-v="" data-s="1">Add one</button></div></div>'}

/* ---------- money, once a month ---------- */
function yrRp(n){return 'Rp '+(n>=1e6?(Math.round(n/1e5)/10).toLocaleString('en-US')+' million':num(n))}
/* in the first ten days the page is about the month that just ended */
function yrDebtMonth(){var i=isoOf(TD),mo=i.slice(0,7);return +i.slice(8,10)<=10&&mo.slice(5)!=='01'?goalShift(mo,-1):mo}
function yrMoney(){
 var h='<div class="yr-pg yr-money dyc-night">'+yrTop1('',isoOf(TD).slice(0,4),'Paid off'),D=YR.debt;
 if(!D)return h+'<p class="yr-p yr-pad">'+(YR.derr?esc(YR.derr)+'.':'Opening')+'</p></div>';
 var mo=yrDebtMonth(),y=mo.slice(0,4),pays=D.pays||{},r=yrDebt(+D.total||0,pays),max=1;
 for(var i=1;i<13;i++)max=Math.max(max,pays[y+'-'+('0'+i).slice(-2)]||0);
 var end=r.end?yrWhen(r.end):D.end||'';
 return h+'<div class="yr-pad"><p class="yr-p">Paid off so far</p><p class="yr-big">'+yrRp(r.paid)+'</p><p class="yr-p">'+(r.paid?(D.total&&!r.left?'All of it. Done.':'Every month this goes up.'):'The first payment goes here.')+'</p>'+
  '<div class="yr-bars" role="img" aria-label="Paid each month">'+RMN.map(function(m,i){var v=pays[y+'-'+('0'+(i+1)).slice(-2)]||0;return '<span'+(y+'-'+('0'+(i+1)).slice(-2)===mo?' class="now"':'')+'><i style="height:'+Math.max(6,Math.round(v/max*88))+'px"'+(v?' class="full"':'')+'></i>'+m[0]+'</span>'}).join('')+'</div>'+
  '<label class="yr-f"><span>Paid in '+dyMonthName(mo)+', in rupiah</span><input type="text" inputmode="numeric" data-ymoney="pay" value="'+(pays[mo]?num(pays[mo]):'')+'"></label>'+(D.total?'':'<label class="yr-f"><span>What the whole amount was at the start</span><input type="text" inputmode="numeric" data-ymoney="total"></label>')+
  '<div class="yr-two"><button class="dy-b main" data-dy="yrpay">Save</button></div>'+(end&&r.left?'<p class="yr-p">Free around '+esc(end)+'. This is a rough estimate, and it moves as you pay.</p>':'')+'</div></div>'}
function yrMoneyLoad(){YR.derr='';yrPost({op:'debt'}).then(function(j){YR.debt=j.debt||{total:0,pays:{}}},function(e){YR.derr=e.message}).then(function(){if(YR.p==='money')render(true)})}

/* ---------- the week ---------- */
function yrTouched(){var o={};TLOG.forEach(function(t){var d=dIso(t.date);if(d)o[d]=1});YRD.days.forEach(function(d){if(d.part==='did')o[d.date]=1});return o}
function yrTold(){var o={};YRD.days.forEach(function(d){if(d.part!=='did')o[d.date]=1});return o}
/* Monday and Tuesday still show the week that ended */
function yrWeekStart(){var mon=TD-(isoWd(TD)-1);return isoWd(TD)<3?mon-7:mon}
function yrWeekData(){
 var a=yrWeekStart(),days=[];for(var i=0;i<7;i++)days.push(isoOf(a+i));
 var N=yrNums(),on=yrWeek(days,yrTouched(),yrTold()),T=yrTop().slice(1),L=YRD.set.lines||[],A=dateOf(a),B=dateOf(a+6);
 return {N:N,on:on,span:A.getUTCDate()+(A.getUTCMonth()===B.getUTCMonth()?'':' '+RMN[A.getUTCMonth()])+' to '+B.getUTCDate()+' '+RMN[B.getUTCMonth()],
  n:on.filter(Boolean).length,vol:N.vol,target:N.target,month:N.mon,behind:N.pace.early||!N.has?0:N.pace.gap,com:N.com.length,comGoal:N.brGoal,stepN:N.step.n,stepMonth:RMN[N.step.end-1],
  dream:T.length?T[Math.floor(a/7)%T.length].name:'',leads:L.filter(function(l){return l.n}).length,lines:L.length,note:YR.note,who:YR.who}}
function yrSlotDays(){
 var out=[];for(var d=TD+1;d<=TD+7;d++){if(isoWd(d)===7)continue;var ev=evOn(d);if(ev.some(function(x){return x.a==='1'}))continue;
  out.push({d:d,busy:dyTimed(ev).map(function(x){return [x.a,x.b]})})}
 return out}
function yrReels(){
 var have=EV.filter(function(x){var d=dn(x.s);return /reels/i.test(x.t)&&d>TD&&d<=TD+7});
 if(have.length)return '<section class="yr-pad"><h2 class="dy-h">Reels</h2>'+have.map(function(x){return '<div class="dy-row"><span class="dy-txt">'+dyDate(dn(x.s))+'</span><span class="dy-meta">'+(x.a==='1'?'All day':x.s.slice(11,16)+' to '+x.e.slice(11,16))+'</span></div>'}).join('')+'</section>';
 if(!YR.slots)YR.slots=yrSlots(yrSlotDays(),90,2).map(function(s){s.on=true;return s});
 var S=YR.slots;
 return '<section class="yr-reels"><div class="yr-pad"><h2 class="yr-q">When will you record reels?</h2><p class="yr-p">'+(S.length?'These are free on your calendar in the next seven days.':'No free 90 minutes in the next seven days, between 10:00 and 18:00.')+'</p></div>'+S.map(function(s,i){return '<button class="yr-slot" role="checkbox" aria-checked="'+s.on+'" data-dy="yrslot" data-v="'+i+'"><span class="dy-ring">'+dySvg('check',16,2.6)+'</span><span><b>'+dyDate(s.d)+'</b>'+dyClock(s.a)+' to '+dyClock(s.b)+'<small>'+(s.next?'Free until '+dyClock(s.next):'Free for the rest of the day')+'</small></span></button>'}).join('')+
  (S.length?'<div class="yr-pad yr-two"><button class="dy-b main" data-dy="yrkeep"'+(YR.busy?' disabled':'')+'>'+(YR.busy?'Adding to your calendar':'Put them on my calendar')+'</button></div>':'')+'</section>'}
function yrWeekPage(){
 var W=yrWeekData(),wife=W.who==='wife',row=function(c,a,b){return '<div class="yr-rw dyc-'+c+'"><p>'+a+'</p><b>'+b+'</b></div>'};
 return '<div class="yr-pg">'+yrTop1('',isoOf(TD).slice(0,4),'My week')+yrReels()+
  '<div class="yr-pad dy-viewrow">'+dyViews([['wife','For my wife'],['up','For my upline']],W.who).replace(/data-dy="tview"/g,'data-dy="yrwho"')+'</div>'+
  '<section class="yr-wk dyc-morn"><p>Week of '+W.span+'</p><h2>I did the work on '+W.n+' of 7 days</h2><div class="yr-ds" role="img" aria-label="'+W.n+' of 7 days">'+W.on.map(function(x,i){return '<span><i'+(x?' class="on"':'')+'></i>'+'MTWTFSS'[i]+'</span>'}).join('')+'</div><p>A full circle is a day I contacted people and reported it.</p></section>'+
  row('noon',W.month+' volume'+(W.behind>0?', '+num(W.behind)+' behind pace':''),num(W.vol)+(W.target?' of '+num(W.target):''))+
  row('aft','Committed BRs, '+W.stepN+' by the end of '+W.stepMonth,W.com+' of '+W.comGoal)+
  (wife?(W.dream?row('dawn','The dream this week',esc(W.dream)):''):W.lines?row('eve',esc(YRD.set.title||'My lines'),W.leads+' of '+W.lines+(W.leads===1?' has':' have')+' a leader'):'')+
  '<div class="yr-pad"><label class="yr-f"><span>Add a line in your own words</span><input type="text" id="yrnote" maxlength="200" autocomplete="off" value="'+esc(YR.note)+'"></label><div class="yr-two"><button class="dy-b main" data-dy="yrsend">Send to '+(wife?'my wife':'my upline')+'</button></div></div></div>'}

/* ---------- drawing ---------- */
function yrPage(){
 if(YR.p==='form'&&!YR.f||YR.p==='secret'&&!YR.secret)YR.p='dreams';
 return {'':yrMain,dreams:yrAll,'true':yrTrue,form:yrForm,secret:yrSecret,money:yrMoney,week:yrWeekPage}[YR.p]()}
function yrGo(p){
 if(p!=='form'&&p!=='secret'){YR.code='';YR.secret=null}
 if(p!=='form')YR.f=null;
 if(p==='money'){YR.debt=null;yrMoneyLoad()}
 if(p==='week')YR.slots=null;
 if(p===''){YR.di=0;yrTurn(yrTop()[0])}
 YR.p=p;yrPull();SC.scrollTop=0;if(tab!=='year')tab='year';render()}
/* notification taps: true when it was one of these */
function yrOpen(go){
 if(['year','dreams','week','money','talk','report'].indexOf(go)<0||!dyOn())return false;
 if(go==='talk'||go==='report'){tab='today';sel=TD;render();if(go==='report')yrReport();return true}
 yrGo(go==='year'?'':go);return true}

/* ---------- Today: go talk to someone, and the report ---------- */
function yrMin(k,def){var a=String((YRD.set.times||{})[k]||def).split(':');return +a[0]*60+ +a[1]}
function yrTalk(C){
 if(!YRD.set.times||C.plan.state==='close'||C.now<yrMin('am','09:00')||yrTouched()[isoOf(TD)])return '';
 return '<section class="dy-ask yr-talk dyc-morn" aria-label="Not done yet"><p>'+(C.now>=720?'Still waiting since this morning':'This morning')+'</p><h2>Go talk to someone</h2><div class="dy-btns"><a class="dy-b main" href="'+CLOSER_URL+'" target="_blank" rel="noopener">Open Closer</a><button class="dy-b" data-dy="yrdid">I did it</button></div></section>'}
function yrReport(){
 var part=dyNow()<17*60?'pm':'eve',was=YRD.days.filter(function(d){return d.id===part+'-'+isoOf(TD)})[0],seen={};
 TLOG.forEach(function(t){if(dIso(t.date)===isoOf(TD)){var p=byPid(t.pid);if(p)seen[p.n]=1}});var N=Object.keys(seen);
 var s=sheet('<h3>'+(part==='pm'?'How is it going so far?':'How was today?')+'</h3>'+(N.length?'<p class="soft">Already noted: '+esc(yrAnd(N.slice(0,12)))+(N.length>12?' and more':'')+'.</p>':'')+'<label class="yr-f"><span>Who did you talk to, and what happened?</span><textarea id="yrtext" rows="4" maxlength="3000">'+esc(was?was.text:'')+'</textarea></label><button class="dy-b main" data-dy="yrtell" data-v="'+part+'">Save</button><a class="dy-b" href="'+REPORT_URL+'" target="_blank" rel="noopener">Talk it through with Claude</a><button class="dy-b" data-close="1">Close</button>');
 s.classList.add('dy-sh')}
DYTODO.push(function(){
 var out=[],iso=isoOf(TD),m=dyNow(),T=YRD.set.times;if(!T)return out;
 var has=function(p){return YRD.days.some(function(d){return d.id===p+'-'+iso})},eve=m>=yrMin('eve','20:30');
 if(eve?!has('eve'):m>=yrMin('pm','14:00')&&!has('pm')&&!has('eve'))out.push({id:'yr-report',text:'Report my day',right:eve?'evening':'afternoon',tap:yrReport});
 if(isoWd(TD)===7)out.push({id:'yr-week',text:'Close the week and pick reels times',tap:function(){yrGo('week')}});
 var mo=yrDebtMonth();if(YRD.set.money&&mo>=YRD.set.money&&mo<iso.slice(0,7)&&dyStore('hq-year-paid')!==mo)out.push({id:'yr-money',text:'Once a month, look at what is paid off',tap:function(){yrGo('money')}});
 return out});

/* ---------- taps ---------- */
DYACT.yp=function(el){yrGo(el.dataset.v)};
DYACT.yrnext=function(){var T=yrTop(),d=T[YR.di%T.length];if(d&&(d.photos||[]).length>1){yrTurn(d);render(true)}};
DYACT.yrdream=function(){YR.di=(YR.di+1)%Math.max(1,yrTop().length);yrTurn(yrTop()[YR.di]);render(true)};
DYACT.yrbrs=function(){var N=yrNums();dyNameSheet('Committed',N.near.length?'The ones on the way are at the end.':'',N.com.map(function(p){return [p.n,'committed']}).concat(N.near.map(function(p){return [p.n,'on the way']})))};
DYACT.yrcount=function(el){
 var x=+el.dataset.v,c=(YRD.set.counts||[])[x];if(!c)return;
 sheet('<h3>'+esc(c.t)+'</h3><ul class="yr-lines">'+(c.who||[]).map(function(n,i){return '<li><span>'+esc(n)+'</span><button class="no" data-dy="yrcountx" data-v="'+x+'" data-i="'+i+'" aria-label="Remove '+esc(n)+'">Remove</button></li>'}).join('')+'</ul><label class="yr-f"><span>Name</span><input type="text" id="yrtn" maxlength="80" autocomplete="off"></label><button class="dy-b main" data-dy="yrcountadd" data-v="'+x+'">Add</button><button class="dy-b" data-close="1">Close</button>').classList.add('dy-sh')};
function yrCountSet(x,W,el){yrSet({counts:YRD.set.counts.map(function(c,i){return i===x?Object.assign({},c,{who:W}):c})}).then(function(){dyClosest(el);haptic(true);render(true)},yrToast)}
DYACT.yrcountadd=function(el){
 var x=+el.dataset.v,n=$('#yrtn').value.trim(),W=YRD.set.counts[x].who||[];if(!n)return;
 if(W.some(function(o){return o.toLowerCase()===n.toLowerCase()})){toast('That name is already there');return}
 yrCountSet(x,W.concat(n),el)};
DYACT.yrcountx=function(el){var x=+el.dataset.v;yrCountSet(x,YRD.set.counts[x].who.filter(function(o,i){return i!==+el.dataset.i}),el)};
DYACT.yrline=function(el){
 var i=+el.dataset.v,l=(YRD.set.lines||[])[i],P=pvData();if(!l)return;
 var b=sheet('<h3>'+esc(l.t)+'</h3><p class="soft">Who leads this line?</p><ul class="dy-all">'+(P?monBR(P).filter(function(p){return !p.pan}).map(function(p){return p.n}):[]).sort().map(function(n){return '<li><button data-dy="yrlead" data-i="'+i+'" data-v="'+esc(n)+'"><span>'+esc(n)+'</span><span></span></button></li>'}).join('')+'</ul><button class="dy-b" data-dy="yrlead" data-i="'+i+'" data-v="">Nobody yet</button><button class="dy-b main" data-close="1">Close</button>');
 b.classList.add('dy-sh','dy-nlist')};
DYACT.yrlead=function(el){
 var L=(YRD.set.lines||[]).map(function(l,i){return i===+el.dataset.i?{t:l.t,n:el.dataset.v}:l});dyClosest(el);
 yrSet({lines:L}).then(function(){haptic(true);render(true)},yrToast)};
DYACT.yrbook=function(el){
 var k=el.dataset.v,b=((YRD.set.books||{})[isoOf(TD).slice(0,7)]||{})[k]||{};
 sheet('<h3>'+YRBK.filter(function(x){return x[0]===k})[0][1]+'</h3><label class="yr-f"><span>Title</span><input type="text" id="yrbk" maxlength="120" autocomplete="off" value="'+esc(b.t||'')+'"></label><button class="dy-b main" data-dy="yrbksave" data-v="'+k+'">Save</button><button class="dy-b" data-close="1">Close</button>').classList.add('dy-sh')};
function yrBookSet(k,o,el){var B=Object.assign({},YRD.set.books),ym=isoOf(TD).slice(0,7),M=Object.assign({},B[ym]);M[k]=Object.assign({},M[k],o);B[ym]=M;yrSet({books:B}).then(function(){if(el)dyClosest(el);haptic(true);render(true)},yrToast)}
DYACT.yrbksave=function(el){yrBookSet(el.dataset.v,{t:$('#yrbk').value.trim()},el)};
DYACT.yrread=function(el){var k=el.dataset.v,b=((YRD.set.books||{})[isoOf(TD).slice(0,7)]||{})[k]||{};yrBookSet(k,{done:b.done?'':isoOf(TD)})};
DYACT.yrnums=function(){
 var S=YRD.set,T=S.times||{},F=function(k,l,v){return '<label class="yr-f"><span>'+l+'</span><input type="text" inputmode="numeric" data-yn="'+k+'" value="'+(v?num(v):'')+'"></label>'},H=function(k,l,d){return '<label class="yr-f"><span>'+l+'</span><input type="time" data-yt="'+k+'" value="'+(T[k]||d)+'"></label>'};
 sheet('<h3>Change the numbers</h3>'+F('goal','Volume for the year',S.goal)+F('min','The minimum for the year',S.min)+F('brGoal','Committed BRs',S.brGoal)+F('bookGoal','Books this year',S.bookGoal||24)+(S.counts||[]).map(function(c,i){return F('count'+i,esc(c.t),c.n)}).join('')+'<h2 class="dy-h">Notifications</h2><div class="yr-half">'+H('am','Talk to someone','09:00')+H('pm','Afternoon report','14:00')+'</div><div class="yr-half">'+H('eve','Evening report','20:30')+H('week','Sunday','18:00')+'</div><button class="dy-b main" data-dy="yrnsave">Save</button><button class="dy-b" data-close="1">Close</button>').classList.add('dy-sh')};
function yrNum(v){return +String(v||'').replace(/\D/g,'')||0}
DYACT.yrnsave=function(el){
 var o={times:{}},box=el.closest('.sheet');[].forEach.call(box.querySelectorAll('[data-yn]'),function(i){o[i.dataset.yn]=yrNum(i.value)});[].forEach.call(box.querySelectorAll('[data-yt]'),function(i){if(i.value)o.times[i.dataset.yt]=i.value});
 if(o.times.am<'07:00'||['pm','eve','week'].some(function(k){return o.times[k]>='22:00'||o.times[k]<'07:00'})){toast('HQ is quiet from 22:00 to 07:00. Pick a time in between.');return}
 if(YRD.set.counts)o.counts=YRD.set.counts.map(function(c,i){var n=o['count'+i];delete o['count'+i];return Object.assign({},c,{n:n||c.n})});
 yrSet(o).then(function(){dyClosest(el);haptic(true);render(true);toast('Saved')},yrToast)};
DYACT.yredit=function(el){
 var d=yrFind(el.dataset.v),back=YR.p==='true'?'true':YR.p==='secret'?'secret':'dreams';
 YR.f=d?Object.assign({},d,{photos:(d.photos||[]).slice()}):{photos:[],secret:!!el.dataset.s};YR.f.back=back==='secret'?'dreams':back;YR.f.was=!!(d&&d.secret);yrGo('form')};
DYACT.yrsw=function(el){var k=el.dataset.v;YR.f[k]=!YR.f[k];haptic(false);render(true)};
DYACT.yrdrop=function(el){YR.f.photos=YR.f.photos.filter(function(x){return x!==el.dataset.v});render(true)};
/* a secret one needs the code first: ask, then go on with what was tapped */
function yrCode(then){
 if(YR.code){then();return}
 var s=sheet('<h3>Your code</h3><p class="soft">Only for the ones kept secret. The first code you ever type here becomes the code. HQ cannot show it again.</p><label class="yr-f"><span>Code</span><input type="password" id="yrc" autocomplete="off" maxlength="60"></label><button class="dy-b main" data-ok="1">Go on</button><button class="dy-b" data-close="1">Close</button>');s.classList.add('dy-sh');
 s.querySelector('[data-ok]').onclick=function(){var b=this,c=s.querySelector('#yrc').value.trim();b.disabled=true;
  yrPost({op:'secret',code:c}).then(function(j){YR.code=c;YR.secret=j.dreams||[];s.remove();then()},function(e){b.disabled=false;yrToast(e)})}}
DYACT.yrcode=function(){yrCode(function(){yrGo('secret')})};
function yrStore(ch,msg){
 var f=YR.f;if(!f)return;Object.assign(f,ch||{});
 if(!String(f.name||'').trim()){toast('Give it a name first');return}
 var go=function(){
  var d={};['name','why','when','cost'].forEach(function(k){d[k]=String(f[k]||'').trim()});['later','secret','done','gone'].forEach(function(k){if(f[k])d[k]=f[k]});
  d.photos=f.photos;d.order=f.order!=null?f.order:YRD.dreams.reduce(function(a,x){return Math.max(a,x.order||0)},0)+1;
  var id=f.id||'d'+Date.now().toString(36);f.busy=true;render(true);
  yrPost({op:'save',kind:'dream',id:id,data:d,code:YR.code}).then(function(){
   var row=Object.assign({id:id},d),out=function(a){return a.filter(function(x){return x.id!==id})};
   YRD.dreams=out(YRD.dreams);if(YR.secret)YR.secret=out(YR.secret);
   if(d.secret){(YR.secret=YR.secret||[]).push(row);d.photos.forEach(function(p){if(window.caches)caches.open('hq-year-photos').then(function(c){return c.delete('year-photo/'+encodeURIComponent(p))}).catch(function(){})})}else YRD.dreams.push(row);
   yrKeep();haptic(true);var sec=d.secret&&f.was;yrGo(d.done&&!d.secret&&!d.gone?'true':sec?'secret':'dreams');toast(msg||'Saved')},function(e){f.busy=false;render(true);yrToast(e)})};
 if(f.secret||f.was)yrCode(go);else go()}
DYACT.yrsave=function(){yrStore()};
DYACT.yrcame=function(){yrStore({done:isoOf(TD)},'It came true. Well done')};
DYACT.yrnot=function(){yrStore({done:''})};
DYACT.yrfirst=function(){yrStore({order:YRD.dreams.reduce(function(a,x){return Math.min(a,x.order||0)},0)-1},'It is on top now')};
DYACT.yrgone=function(){yrStore({gone:1},'Removed. It stays in your Sheet if you want it back')};
DYACT.yrpay=function(){
 var g=function(k){var i=document.querySelector('[data-ymoney="'+k+'"]');return i?yrNum(i.value):0},mo=yrDebtMonth(),D=Object.assign({},YR.debt),v=g('pay');
 D.pays=Object.assign({},D.pays);if(v)D.pays[mo]=v;else delete D.pays[mo];if(!D.total)D.total=g('total');
 yrPost({op:'save',kind:'debt',id:'debt',data:D}).then(function(){YR.debt=D;if(v)dyStore('hq-year-paid',mo);haptic(true);render(true);toast('Saved')},yrToast)};
DYACT.yrwho=function(el){YR.who=el.dataset.v;render(true)};
DYACT.yrslot=function(el){var s=YR.slots[+el.dataset.v];s.on=!s.on;haptic(false);render(true)};
DYACT.yrkeep=function(){
 var S=YR.slots.filter(function(s){return s.on});if(!S.length){toast('Pick at least one');return}
 YR.busy=true;render(true);
 S.reduce(function(p,s){return p.then(function(){return postAct({action:'event',title:'Time to record reels',date:isoOf(s.d),time:dyClock(s.a),minutes:s.b-s.a}).then(function(j){if(!j||!j.ok)throw new Error(yrErr(j));s.on=false})})},Promise.resolve())
  .then(function(){haptic(true);toast('On your calendar. HQ tells you 15 minutes before.')},function(e){yrToast(e)}).then(function(){YR.busy=false;pullEvents();render(true)})};
DYACT.yrsend=function(){repSend(yrMessage(yrWeekData(),num))};
DYACT.yrdid=function(el){el.disabled=true;yrDay('did').then(function(){haptic(true);render(true);toast('Good. Keep going')},function(e){el.disabled=false;yrToast(e)})};
DYACT.yrtell=function(el){
 var t=$('#yrtext').value.trim();if(!t){toast('Write one line first');return}el.disabled=true;
 yrDay(el.dataset.v,t).then(function(){dyClosest(el);haptic(true);render(true);toast('Reported')},function(e){el.disabled=false;yrToast(e)})};
document.addEventListener('input',function(e){var k=e.target.dataset&&e.target.dataset.yf;if(k&&YR.f)YR.f[k]=e.target.value;else if(e.target.id==='yrnote')YR.note=e.target.value});
document.addEventListener('change',function(e){
 if(!e.target.dataset||!e.target.dataset.yph||!YR.f)return;
 var file=e.target.files&&e.target.files[0],f=YR.f;if(!file)return;f.busy=true;render(true);
 stkPhoto(file,'photo.jpg').then(function(p){return yrPost({op:'photo',photo:{mime:p.mime,base64:p.base64}}).then(function(j){YR.url[j.id]='data:'+p.mime+';base64,'+p.base64;f.photos.push(j.id)})}).then(null,yrToast).then(function(){f.busy=false;if(YR.f===f)render(true)})});
/* leaving the app closes the secret page */
document.addEventListener('visibilitychange',function(){if(document.hidden){if(YR.p==='secret'){YR.p='dreams';YR.code='';YR.secret=null;if(tab==='year')render()}}else yrPull()});
yrPull();
