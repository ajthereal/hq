
/* ---------- Team ---------- */
var TDATA=[];try{TDATA=JSON.parse(localStorage.getItem('hq-team')||'[]')}catch(e){}buildLead();
var THIST=[];try{THIST=JSON.parse(localStorage.getItem('hq-thist')||'[]')}catch(e){}
var TERR=0,TLOADED=false;
/* the device copy keeps every row except snaps older than 60 days (the Sheet has them) */
function teamSave(){var c=isoOf(TD-60);try{localStorage.setItem('hq-team',JSON.stringify(TDATA.filter(function(r){return r.type!=='snap'||String(r.period||'').slice(0,10)>=c})))}catch(e){lsFull()}}
function pullTeam(){if(!CFG.url)return;getTab('teamdata').then(function(j){if(j.error||!j.rows){TERR=1;if(tab==='team'&&!document.querySelector('.sheet-bg'))renderBg();return}TERR=0;TLOADED=true;TDATA=j.rows.filter(function(r){return r.type});buildLead();teamSave();focHeal();if(!document.querySelector('.sheet-bg'))renderBg()}).catch(function(){TERR=1;if(tab==='team'&&!document.querySelector('.sheet-bg'))renderBg()})}
function tErr(){return TERR&&CFG.url?'<div class="flag" style="margin:6px 0">Could not reach your Sheet. '+(TDATA.length?'These are the last numbers saved on this device.':'Check your connection and open Monitoring again.')+'</div>':''}
var MONID=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function nfp(s){s=String(s==null?'':s).trim().replace(/\s/g,'');if(s==='')return null;
 if(/^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s))s=s.replace(/,/g,'');
 else if(/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s))s=s.replace(/\./g,'').replace(',','.');
 else if(s.indexOf(',')>-1&&s.indexOf('.')<0)s=s.replace(',','.');
 var n=Number(s);return isNaN(n)?null:n}
function nf(s){var n=nfp(s);return n===null?0:n}
function badNums(){var n=0;TDATA.forEach(function(r){if(['tov','pv','cfg'].indexOf(r.type)>-1&&String(r.value==null?'':r.value).trim()!==''&&nfp(r.value)===null)n++});return n}
function pLab(p){return MONID[+p.slice(5,7)-1]+' '+p.slice(0,4)}
function pAdd(p,k){var m=+p.slice(0,4)*12+(+p.slice(5,7)-1)+k;return Math.floor(m/12)+'-'+('0'+(m%12+1)).slice(-2)}
function dLab(s){var m=String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);return m?(+m[3])+' '+MONID[+m[2]-1]+' '+m[1]:''}
function pct(x){return (x>=0?'+':'-')+Math.abs(x*100).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+'%'}
function teamModel(){
 var cfg={},tov={};
 TDATA.forEach(function(r){
  if(r.type==='cfg')cfg[r.scope]={v:nf(r.value),p:r.period||'',n:r.note||''};
  else if(r.type==='tov'&&r.period){var T=tov[r.period]=tov[r.period]||{},sc=String(r.scope||'');
   /* a leg is one row whatever its name source: "X (LT)" from an old PDF save and "X" are the same leg, the later row wins */
   if(sc.indexOf('leg:')===0){var nm=sc.slice(4).replace(/\s*\(LT\)\s*$/i,'').trim();sc='leg:'+genNorm(nm);(T._ln=T._ln||{})[sc]=nm;T._lt=T._lt||{};if(/\(LT\)\s*$/i.test(r.scope)||/\bLT\b/.test(r.note||''))T._lt[sc]=1}
   T[sc]=nf(r.value);if(sc==='org'&&r.note)T._n=r.note}});
 var ps=Object.keys(tov).filter(function(p){return tov[p].org!=null&&(!MONPICK||p<=MONPICK)}).sort();
 if(ps.length<2)return null;
 var cur=ps[ps.length-1],prev=ps[ps.length-2],C=tov[cur],P=tov[prev];
 var gm=cfg.growth_min?cfg.growth_min.v:.1,gs=cfg.growth_stretch?cfg.growth_stretch.v:.2,cr=cfg.comm_rate?cfg.comm_rate.v:.05;
 var tdy=isoOf(TD),live=tdy.slice(0,7)===cur,dim=new Date(+cur.slice(0,4),+cur.slice(5,7),0).getDate(),day=+tdy.slice(8,10),frac=live?day/dim:1;
 var legs=Object.keys(C).filter(function(k){return k.indexOf('leg:')===0}).sort(function(a,b){return C[b]-C[a]});
 var rows=['org','personal'].concat(legs).map(function(k){var c=C[k]||0,p=P[k]||0;
  var pj=live&&frac>0?c/frac:c;return {k:k,n:k==='org'?'Org total':k==='personal'?'Personal (PT AHU)':(C._ln&&C._ln[k])||k.slice(4),lt:!!(C._lt&&C._lt[k]),c:c,p:p,pj:pj,early:live&&day<4,g:p>0?c/p-1:null,gp:p>0?pj/p-1:null,min:p*(1+gm),str:p*(1+gs),nmin:(live?(day<4?p:pj):c)*(1+gm),nstr:(live?(day<4?p:pj):c)*(1+gs)}});
 var base=live?(day<4?(P.org||C.org):(frac>0?C.org/frac:C.org)):C.org,c0=base*cr,life=cfg.lifetime?cfg.lifetime.v:0,paths={};
 [['min',gm],['str',gs]].forEach(function(a){var cum=life,arr=[],yr={};
  for(var k=1;k<=120;k++){var f=Math.pow(1+a[1],k),com=c0*f,per=pAdd(cur,k),y=per.slice(0,4);cum+=com;arr.push({p:per,com:com,cum:cum});
   var o=yr[y]=yr[y]||{com:0,tov:0,n:0};o.com+=com;o.tov+=base*f;o.n++}
  paths[a[0]]={arr:arr,yr:yr}});
 var coe=[1,2,3,4,5].map(function(i){var t=cfg['coe'+i];if(!t)return null;var o={i:i,t:t.v,gy:(t.n.match(/\d{4}/)||[''])[0]};
  ['min','str'].forEach(function(s){var a=paths[s].arr,hit=null;for(var j=0;j<a.length;j++)if(a[j].cum>=t.v){hit=a[j].p;break}o[s]=hit});return o}).filter(Boolean);
 return {base:base,cur:cur,prev:prev,live:live,day:day,dim:dim,note:tov[cur]._n||'',rows:rows,gm:gm,gs:gs,cr:cr,c0:c0,life:life,lifeAt:cfg.lifetime?cfg.lifetime.p:'',paths:paths,coe:coe,coe1:cfg.coe1?cfg.coe1.v:1e6}}
/* person key for pv and snap rows: upper case, without the " (LT)" a PDF puts after a leg leader's name */
function pvK(s){return String(s||'').replace(/\s*\(LT\)\s*$/i,'').trim().toUpperCase()}
function pvData(mo){
 var o={m:{},a:{},tree:null,p:'',lo:'',hi:''},tp='';
 /* mo is only given by Monitoring when a past month is picked: that exact month, its own goals tree (or the nearest earlier one) */
 TDATA.forEach(function(r){if(r.type==='pv'){var p=String(r.period||'').slice(0,7);if(mo?p===mo:p>o.p)o.p=p}});
 TDATA.forEach(function(r){
  if(r.type==='pv'){if(String(r.period||'').slice(0,7)!==o.p)return;var l=(r.note||'').match(/ltsv:([\d.,]+)/),a=(r.note||'').match(/asof:(\d{4}-\d{2}-\d{2})/),k=pvK(r.scope),d=a?a[1]:'';
   if(o.m[k]&&d<o.a[k])return;
   o.m[k]={g:nf(r.value),l:l?nf(l[1]):nf(r.value)};o.a[k]=d;
   if(d>o.hi)o.hi=d}
  else if(r.type==='mon'&&r.scope==='tree'){var rp=String(r.period||'').slice(0,7);if(mo&&(rp>mo||rp<tp))return;try{o.tree=JSON.parse(r.note);tp=rp}catch(e){}}});
 /* a picked month without a saved goals tree still has its people */
 if(!o.hi||!(o.tree||mo))return null;
 o.tree=o.tree||{sections:[]};
 /* a person whose own latest as-of is more than 4 days behind the newest file is no longer in the genealogy */
 Object.keys(o.m).forEach(function(k){var d=o.a[k];if(!d||dn(o.hi)-dn(d)>4)delete o.m[k];else if(!o.lo||d<o.lo)o.lo=d});
 if(!mo)LEAD.forEach(function(m){var x=o.m[pvK(LKEY[m.n])];if(x)m.v=x.g});
 return o}
function pvPace(P){var y=+P.p.slice(0,4),mo=+P.p.slice(5,7),dim=new Date(y,mo,0).getDate(),t=isoOf(TD);
 if(t.slice(0,7)===P.p)return {pc:3000*(+t.slice(8,10))/dim,live:true};return {pc:3000,live:false}}
function pvSt(m,pc,g){g=g||3000;if(m.v>=g)return 'reached';if(m.pan)return 'pan';if(m.v>=pc)return 'track';if(m.v>=pc*.6)return 'behind';return 'urgent'}
function fresh(P){if(!P)return '';var a=dn(P.hi),age=a==null?0:TD-a,cl=age>=4?'urgent':age>=2?'behind':'reached';
 return '<span class="cs '+cl+'">'+(age<=0?'Data is current':'Data is '+age+' day'+(age>1?'s':'')+' old')+'</span> <span class="meta">as of '+dLab(P.hi)+'</span>'}
function convOpen(){var C=convData();if(!C||!C.meta||!C.meta.start)return null;var dd=dn(C.meta.start);if(dd==null)return null;var left=dd-TD;if(left<0)return null;var un=C.ppl.filter(function(p){return p.tr==='st26'&&!p.paid});return {C:C,left:left,un:un}}
var RMN=['January','February','March','April','May','June','July','August','September','October','November','December'];
function mtgData(){
 var o={rcp:[],msm:[],bse1:[],bse2:[]},n=0;
 TDATA.forEach(function(r){if(r.type!=='mtg')return;var set={};try{JSON.parse(r.note).forEach(function(x){set[String(x).toUpperCase()]=1})}catch(e){return}
  if(o[r.scope]){o[r.scope].push({d:r.period,set:set});n++}});
 if(typeof clsMtg==='function')n+=clsMtg(o);
 if(!n)return null;
 ['rcp','msm','bse1','bse2'].forEach(function(k){o[k].sort(function(x,y){return x.d<y.d?-1:1})});
 return o}
function mtgCount(M,m,k){var l=M[k]||[];if(m.pan)return [l.length,l.length];var key=LKEY[m.n],c=0;l.forEach(function(x){if(x.set[key])c++});return [c,l.length]}
function convData(){
 var meta=null,ppl=[];
 TDATA.forEach(function(r){if(r.type==='convmeta'){try{meta=JSON.parse(r.note)}catch(e){}}else if(r.type==='conv'){var t=String(r.note||'').split('|');ppl.push({n:r.scope,paid:String(r.value)==='1',tr:t[0],g:t[1]||''})}});
 return ppl.length?{meta:meta||{},ppl:ppl}:null}
/* everyone who can be spotted in a month, one entry each, and the ones AJ picked (rules in spot-logic.js) */
function spotData(P,mo){
 var E=tgGoals(spotJoin({brs:monBR(P).map(function(m){return {n:m.n,key:m.key,pan:m.pan,v:m.v}}),rising:goalRising(risRows(),mo,mo>P.p||TG.some(function(r){return r.period===mo})),sections:P.tree.sections,rootKey:pvK(LKEY['AJ'])}),TG,mo);
 return {E:E,sel:spotPick(E,monSel(mo)||[])}}
/* the report to his uplines: only the people spotted in the month it is about. '' when nobody is picked yet */
var NOTEAM='No team volume from the Sheet yet. Upload the Genealogy PDF first, the report is not made from sample numbers.',PICKFIRST='Pick the names for your report first';
function reportText(){
 var P=pvData(),M=teamModel();
 if(!P||!M)return NOTEAM;
 var sel=spotData(P,P.p).sel;if(!sel.length)return '';
 var o=M.rows[0],goal=goalOrg(P),pp=pvPace(P),pace=null,me=P.m[pvK(LKEY['AJ'])],now=P.p===isoOf(TD).slice(0,7);
 if(goal&&pp.live){var dim=new Date(+P.p.slice(0,4),+P.p.slice(5,7),0).getDate(),dd=+isoOf(TD).slice(8,10);pace={pct:Math.round(o.c/(goal*dd/dim)*100),need:Math.max(0,(goal-o.c)/daysLeft())}}
 return spotReport({date:dLab(P.hi),tov:o.c,tovGoal:goal,pace:pace,aj:{v:me?me.g:M.rows[1].c,goal:now?goalMe():(monInfo(P)[pvK(LKEY['AJ'])]||{}).goal||goalMe()},sel:sel,sections:tgSections(P.tree.sections,TG,P.p),
  leg:function(sc){var x=P.m[pvK(sc.legKey)];return x?x.l:null},pc:pp.pc,fmt:num})}
/* ---------- Monitoring (old look): Focus and Genealogy. The new look has its own Team page (day-team.js). All people and numbers come from the Sheet. ---------- */
var MTABS=['Focus','Genealogy'];
var MRK={urgent:0,behind:1,track:2,pan:3,reached:4};
var MONPICK='';
function monMonth(){return MONPICK||isoOf(TD).slice(0,7)}
/* months that have numbers in the Sheet, plus this month, newest last, for the month picker */
function monMonths(){var s={};s[isoOf(TD).slice(0,7)]=1;TDATA.forEach(function(r){var p=String(r.period||'').slice(0,7);if((r.type==='pv'||(r.type==='tov'&&r.scope==='org'))&&/^\d{4}-\d\d$/.test(p))s[p]=1});return Object.keys(s).sort().slice(-6)}
var WH=44;
function monEff(P,M){return MONPICK||(P?P.p:M?M.cur:isoOf(TD).slice(0,7))}
/* Month and year wheel: Past months on the Team page, the month label on the old Monitoring */
function monWheel(){
 var eff=monEff(pvData(MONPICK),teamModel()),ey=+eff.slice(0,4),em=+eff.slice(5,7),cy=+isoOf(TD).slice(0,4),ys=monMonths().map(function(x){return +x.slice(0,4)}),y0=Math.min.apply(null,ys.concat([cy])),yrs=[],y;
 if(y0===cy)y0=cy-1;for(y=y0;y<=cy;y++)yrs.push(y);if(yrs.indexOf(ey)<0)yrs.push(ey);yrs.sort();
 var col=function(id,items){return '<div class="wcol" id="'+id+'">'+items.map(function(t,k){return '<div class="wi" data-i="'+k+'">'+t+'</div>'}).join('')+'</div>'};
 var sb=sheet('<h3>Choose month</h3><p class="meta" style="margin:0">The team and Genealogy show the month you pick.</p><div class="wheel"><div class="wband"></div>'+col('wm',RMN)+col('wy',yrs)+'</div><button class="btn" id="wgo">Show</button><button class="btn alt" id="wlatest" style="margin-top:0">Latest</button>');
 var cm=sb.querySelector('#wm'),cyr=sb.querySelector('#wy'),at=function(c){return Math.max(0,Math.min(c.children.length-1,Math.round(c.scrollTop/WH)))};
 var mark=function(c){var k=at(c);Array.prototype.forEach.call(c.children,function(el,i){el.classList.toggle('on',i===k)});return k};
 var wire=function(c,start){var last=-1,t;c.scrollTop=start*WH;mark(c);
  c.addEventListener('scroll',function(){clearTimeout(t);t=setTimeout(function(){var k=mark(c);if(k!==last){if(last>-1)haptic(false);last=k}},40)});
  c.addEventListener('click',function(e){var it=e.target.closest('.wi');if(it)c.scrollTo({top:(+it.dataset.i)*WH,behavior:'smooth'})})};
 wire(cm,em-1);wire(cyr,yrs.indexOf(ey));
 /* the month the newest numbers are of is not a past month */
 sb.querySelector('#wgo').onclick=function(){var v=yrs[at(cyr)]+'-'+('0'+(at(cm)+1)).slice(-2),now=pvData();MONPICK=now&&now.p===v?'':v;SC.scrollTop=0;sb.remove();render()};
 sb.querySelector('#wlatest').onclick=function(){MONPICK='';SC.scrollTop=0;sb.remove();render()}}
function monMName(mo){return RMN[+mo.slice(5,7)-1]}
/* day-of-month facts for the month the numbers are about */
function monT(P){var pp=pvPace(P),t=isoOf(TD),dim=new Date(+P.p.slice(0,4),+P.p.slice(5,7),0).getDate(),dd=pp.live?+t.slice(8,10):dim;
 return {live:pp.live,pc:pp.pc,dim:dim,dd:dd,left:pp.live?dim-dd+1:0,frac:pp.live?dd/dim:1}}
/* goal and leg goal per person key, read from the tree saved in the Sheet */
function monInfo(P){var I={},names={};
 P.tree.sections.forEach(function(sc){
  if(sc.legKey){var k=pvK(sc.legKey);I[k]=I[k]||{};I[k].leg=1;I[k].tg=(sc.legGoal||0)*1000}
  var walk=function(ns){ns.forEach(function(n){if(n.key){var k=pvK(n.key);names[k]=names[k]||n.name;I[k]=I[k]||{};I[k].goal=(n.goal||0)*1000;if(n.children&&n.children.length)I[k].kids=1}
   if(n.children)walk(n.children)})};
  walk(sc.nodes)});
 /* a month with goals set on the Goals page takes them from there, not from the tree */
 var people=Object.keys(Object.assign({},P.m,I)).map(function(k){return [k,names[k]||k]});
 return tgInfo(I,TG,P.p,people,pvK(LKEY['AJ']))}
function monPerson(P,I,T,m){
 var key=m.key,x=key?P.m[key]:null,f=(key&&I[key])||{},goal=m.root&&P.p===isoOf(TD).slice(0,7)?goalMe():f.goal||3000,v=x?x.g:0,pace=goal*T.frac;
 var o={n:m.n,key:key,has:!!x,pan:m.pan,v:v,goal:goal,pace:pace,st:pvSt({v:v,pan:m.pan},pace,goal),tov:x?x.l:0,tg:f.tg||0};
 o.down=!!x&&!!(f.leg||f.kids||o.tov-v>0.5);
 o.tpace=o.tg*T.frac;o.tst=o.tg?pvSt({v:o.tov,pan:0},o.tpace,o.tg):'';
 return o}
/* every BR in the newest genealogy file (pv keys), not only the hand-made lead rows. withRoot adds AJ's own row. */
function monBR(P,withRoot){
 var root=pvK(LKEY['AJ']),byKey={},names={},out=[],used={};
 LEAD.forEach(function(m,i){if(LKEY[m.n])byKey[pvK(LKEY[m.n])]={n:m.n,pan:m.pan,i:i}});
 P.tree.sections.forEach(function(sc){var walk=function(ns){ns.forEach(function(n){if(n.key){var k=pvK(n.key);if(!names[k]&&n.name)names[k]=n.name}if(n.children)walk(n.children)})};walk(sc.nodes)});
 var title=function(k){return k.toLowerCase().replace(/\b[a-z]/g,function(c){return c.toUpperCase()})},I=monInfo(P);
 Object.keys(P.m).forEach(function(k){
  var isRoot=k===root||/^PT\.?\s+ALVACY/.test(k);if(isRoot&&!withRoot)return;
  var L=byKey[k],n=L?L.n:(names[k]||title(k));
  if(used[n])n=n+' ('+title(k)+')';used[n]=1;
  out.push({n:n,key:k,root:isRoot,pan:L?L.pan:0,i:L?L.i:1e6,v:P.m[k].g,l:P.m[k].l,goal:(I[k]&&I[k].goal)||3000})});
 return out.sort(function(a,b){return a.i!==b.i?a.i-b.i:(a.n<b.n?-1:1)})}
function monBehind(st){return st==='behind'||st==='urgent'}
function monBar(v,goal,pace,live,st){
 return '<div class="trk'+(st==='reached'?' reached':st==='behind'?' behind':st==='urgent'?' urgent':'')+'"><b style="width:'+Math.min(100,goal?v/goal*100:0)+'%"></b>'+(live&&goal?'<i style="left:calc('+Math.min(100,pace/goal*100)+'% - 1px)"></i>':'')+'</div>'}
function monGap(v,goal,pace,T){
 if(goal&&v>=goal)return 'Goal reached';
 var s='Short by '+num(goal-v);
 if(!T.live)return s+'. The month is over';
 var d=v-pace;s+=d>=0?', '+num(d)+' ahead of the pace line':', '+num(-d)+' under the pace line';
 return s+(T.left>0?'. Needs '+num((goal-v)/T.left)+' a day':'')}
function monAct(p){
 if(!p.has)return 'No numbers in the Sheet for this person yet';
 if(p.st==='reached')return p.down&&monBehind(p.tst)?'Personal goal is done. Ask how the team is doing.':'Celebrate and set the next goal';
 if(p.st==='pan')return 'On the panelist list, nothing to chase';
 if(p.st==='urgent')return 'Call today and ask what is blocking them';
 if(p.st==='behind')return 'Check in and set the next 3 days';
 if(monBehind(p.tst))return 'Personal is on pace. Ask how the team is doing.';
 return 'Keep the rhythm, send a quick well done'}
/* one person: bar with today's pace marker, TOV when there is a downline; full adds the gap, the next action and Chat */
function monRow(p,T,full,i){
 var h='<div class="lrow'+(i?'':' first')+'"><div class="lt"><b>'+esc(p.n)+'</b><span class="cs '+p.st+'">'+STL[p.st]+'</span></div>';
 if(!p.has)return h+'<div class="meta">No numbers in the Sheet for this person yet</div></div>';
 h+=monBar(p.v,p.goal,p.pace,T.live,p.st)+'<div class="meta">'+num(p.v)+' of '+num(p.goal)+' personal'+(full?' · '+esc(monGap(p.v,p.goal,p.pace,T)):(p.v<p.goal?' · short by '+num(p.goal-p.v):''))+'</div>';
 if(p.down){h+='<div class="lt" style="margin-top:8px"><b style="font-size:13px">Team volume (TOV)</b><span class="meta">'+num(p.tov)+(p.tg?' / '+num(p.tg):'')+'</span></div>';
  if(p.tg)h+=monBar(p.tov,p.tg,p.tpace,T.live,p.tst)+(full?'<div class="meta">'+esc(monGap(p.tov,p.tg,p.tpace,T))+'</div>':'')}
 if(full)h+='<div class="lt" style="margin-top:8px"><span class="meta" style="color:var(--ink);font-weight:600">'+esc(monAct(p))+'</span>'+(p.pan?'':'<button class="chip" style="min-height:44px" data-wa="'+esc(p.n)+'">'+ic('send',14)+'Chat</button>')+'</div>';
 return h+'</div>'}
function monSort(a){return a.slice().sort(function(x,y){var a1=MRK[x.st],b1=MRK[y.st];return a1!==b1?a1-b1:(a1===4?y.v-x.v:x.v-y.v)})}

/* ---- Focus choice, saved per month. Sheet row: type focus, period yyyy-mm, scope yyyy-mm, note = JSON array of names. ---- */
var FOC={m:{},err:''},FOCT=null;try{var _fc=JSON.parse(localStorage.getItem('hq-focus')||'{}');if(_fc&&_fc.m)FOC.m=_fc.m}catch(e){}
function focStore(){try{localStorage.setItem('hq-focus',JSON.stringify({m:FOC.m}))}catch(e){}}
function monSel(mo){
 var L=FOC.m[mo],ok=function(a){return a};
 if(L&&!L.s)return ok(L.n);
 var r=TDATA.filter(function(x){return x.type==='focus'&&String(x.period||'').slice(0,7)===mo})[0];
 if(r){var a=jparse(r.note,null);if(Array.isArray(a))return ok(a.map(String))}
 return L?ok(L.n):null}
function focSet(mo,names){FOC.m[mo]={n:names,s:0};focStore();clearTimeout(FOCT);FOCT=setTimeout(function(){focPush(mo)},700)}
function focFail(why){FOC.err=why;focStore();toast(why);renderBg()}
function focPush(mo){
 var L=FOC.m[mo];if(!L)return;var names=L.n.slice();
 if(!CFG.url){focFail('Your choice is kept on this device only. HQ is not connected to your Sheet yet, so nothing was saved there (Sync menu).');return}
 postAct({action:'teamfocus',period:mo,names:names}).then(function(j){
  if(j&&j.ok){var cur=FOC.m[mo];if(cur&&cur.n.join('|')===names.join('|'))cur.s=1;FOC.err='';
   TDATA=TDATA.filter(function(r){return !(r.type==='focus'&&String(r.period||'').slice(0,7)===mo)});TDATA.push({type:'focus',period:mo,scope:mo,value:'',note:JSON.stringify(names)});
   teamSave();
   focStore();renderBg()}
  else focFail(actErr(j,'Your choice')+' It is kept on this device.')
 }).catch(function(){focFail('Could not reach the Sheet. Your choice was not saved there, it is kept on this device.')})}
/* names saved on this device while the Sheet has no readable list for that month go back to the Sheet, once, after teamdata was read.
   A note that holds a goals tree (an object with sections) is left alone: only AJ's own change in the picker writes over it */
var FOCHEALED={};
function focHeal(){
 Object.keys(FOC.m).forEach(function(mo){
  var L=FOC.m[mo];if(FOCHEALED[mo]||!L||!L.s||!L.n||!L.n.length)return;
  var keep=TDATA.some(function(r){if(r.type!=='focus'||String(r.period||'').slice(0,7)!==mo)return false;var a=jparse(r.note,null);return Array.isArray(a)||!!(a&&a.sections)});
  if(!keep){FOCHEALED[mo]=1;L.s=0;focPush(mo)}})}
/* ---- the picker: everyone who can be spotted that month ---- */
var FOCP={mo:'',E:[]};
function focPick(mo,more){
 var P0=pvData(MONPICK);
 if(!P0){toast('No team numbers in the Sheet yet, so there is nobody to choose from');return}
 mo=mo||monMonth();var S=spotData(P0,mo);
 /* more = saved names nobody answers to (Goals page), so they can be seen and removed */
 if(more&&more.length){S.E=S.E.concat(more);S.sel=spotPick(S.E,monSel(mo)||[])}
 FOCP={mo:mo,E:S.E};
 var on=function(e){return S.sel.indexOf(e)>-1};
 var b=sheet('<h3>Who you are spotting in '+monMName(mo)+'</h3><p class="meta" style="margin:0">Tap a name to add or remove it. Your report uses only these. Each change is saved to your Sheet.</p>'+
  (S.E.length>25?'<input type="search" id="fpq" placeholder="Search names" aria-label="Search names" autocomplete="off">':'')+
  spotGroups(S.E).map(function(g){var L=g[1].sort(function(a,b){return on(b)-on(a)||(a.n<b.n?-1:1)});
   return '<div class="fp-g"><div class="lbl">'+g[0]+'</div><div class="chips" style="flex-wrap:wrap">'+L.map(function(e){return '<button class="chip" style="min-height:44px" data-fp="'+esc(e.n)+'" aria-pressed="'+on(e)+'">'+esc(e.n)+'</button>'}).join('')+'</div></div>'}).join('')+
  '<button class="btn fp-done" data-close="1">Done</button>');
 b.classList.add('fp-sheet');
 var q=b.querySelector('#fpq');
 if(q)q.addEventListener('input',function(){var v=q.value.trim().toLowerCase();
  [].forEach.call(b.querySelectorAll('.fp-g'),function(g){var n=0;[].forEach.call(g.querySelectorAll('[data-fp]'),function(c){var hit=c.textContent.toLowerCase().indexOf(v)>-1;c.style.display=hit?'':'none';if(hit)n++});g.style.display=n?'':'none'})})}
/* add or remove one person; returns whether they are picked now */
function focToggle(name){
 var mo=FOCP.mo,e=spotFind(FOCP.E,name),names=(monSel(mo)||[]).slice();
 var has=names.filter(function(s){return spotFind(FOCP.E,s)===e}).length>0;
 if(has)names=names.filter(function(s){return spotFind(FOCP.E,s)!==e});else names.push(name);
 if(names.length>60){toast('60 names at most. Remove one first');return false}
 focSet(mo,names);return !has}

/* ---- Nudges. Fixed checkpoints of the team habit: 3,000 before the 12th, 10K for each leader every month. automations.gs teamNudge uses the same rules. ---- */
function monNudges(){
 var out=[],P=null;try{P=pvData()}catch(e){pvWarn(e)}
 if(!P)return out;
 var T=monT(P),mo=monMonth(),dd=+isoOf(TD).slice(8,10),I=monInfo(P),sel=monSel(mo)||[],seen={},age=dn(P.hi)!=null?TD-dn(P.hi):0;
 var add=function(o){if(o.n){if(seen[o.n])return;seen[o.n]=1}out.push(o)};
 var ppl=T.live?monBR(P).filter(function(m){return !m.pan}).map(function(m){return monPerson(P,I,T,m)}):[];
 /* closest to their next step (3,000, then their goal) first, people at zero last */
 var gap=function(p){return (p.v<3000?3000:p.goal)-p.v},near=function(a,b){return (a.v<=0)-(b.v<=0)||gap(a)-gap(b)};
 if(T.live&&dd>=5)ppl.filter(function(p){return sel.indexOf(p.n)>-1&&monBehind(p.st)}).sort(near).forEach(function(p){
  add({k:'focus',n:p.n,pri:1,t:p.n+' is behind pace',d:'Watching this month. '+num(p.v)+' of '+num(p.goal)+', pace line '+num(p.pace)+'. Call today.',c:'peach',i:'users'})});
 if(dd>=12)ppl.filter(function(p){return p.v<3000}).sort(near).forEach(function(p){
  add({k:'miss',n:p.n,pri:2,t:p.n+' missed 3,000 before the 12th',d:num(p.v)+' of 3,000. Call and plan the catch-up.',c:'peach',i:'users'})});
 else if(dd>=8)ppl.filter(function(p){return p.v<3000}).sort(near).forEach(function(p){var D=12-dd;
  add({k:'sig',n:p.n,pri:2,t:p.n+' is at '+num(p.v)+' of 3,000',d:'12th is in '+D+(D===1?' day':' days')+'. Call today.',c:'sand',i:'users'})});
 if(dd>=20)ppl.filter(function(p){return monBehind(p.st)}).sort(near).forEach(function(p){
  add({k:'goal',n:p.n,pri:3,t:p.n+' is behind pace for '+(p.goal>=10000?'10K':num(p.goal)),d:num(p.v)+' of '+num(p.goal)+', pace line '+num(p.pace)+'. '+T.left+(T.left===1?' day':' days')+' left.',c:'peach',i:'users'})});
 var M=null;try{M=teamModel()}catch(e){}
 var goal=goalOrg(P);
 if(M&&goal&&T.live&&dd>=5){var o=M.rows[0],pace=goal*T.frac;
  if(o.c<pace*.9)add({k:'org',pri:4,t:'Org TOV is behind pace',d:'Pace '+Math.round(o.c/Math.max(1,pace)*100)+'%, '+num(o.c)+' of '+num(goal)+'. Needs '+num((goal-o.c)/daysLeft())+' a day.',c:'peach',i:'chart'})}
 if(mo===isoOf(TD).slice(0,7)){var me0=LEAD.filter(function(m){return m.n==='AJ'})[0],my0=me0?me0.v:0,nx=myDl(mo).filter(function(x){return !x.def&&my0<x.g&&dn(x.d)>=TD})[0];
  if(nx){var s0=myDlState(my0,nx);add({k:'mine',pri:0,t:'Personal '+num(nx.g)+' by '+myDlLab(nx.d),d:num(my0)+' now, short by '+num(nx.g-my0)+'. '+(s0.left===1?'Last day':s0.left+' days left')+', need '+num((nx.g-my0)/s0.left)+' a day.',c:'peach',i:'chart'})}}
 if(age>=2)add({k:'stale',pri:5,t:'Team data is '+age+' days old',d:'Upload the latest Genealogy PDF',c:'sand',i:'chart'});
 out.sort(function(a,b){return a.pri-b.pri});
 return out}
function monNeeds(){
 var rows=monNudges(),cv=convOpen(),M2=mtgData();
 if(cv&&cv.un.length&&cv.left<=60)rows.push({t:cv.un.length+' not paid for convention',d:cv.left+(cv.left===1?' day left. ':' days left. ')+cv.un.slice(0,4).map(function(p){return p.n}).join(', ')+(cv.un.length>4?'...':'')});
 if(M2){var rc=LEAD.filter(function(m){var r=mtgCount(M2,m,'rcp');return !m.pan&&m.n!=='AJ'&&LKEY[m.n]&&r[1]&&r[0]/r[1]<.5}).length;if(rc)rows.push({t:rc+' leader'+(rc>1?'s':'')+' at RCP under half',d:'Open RCP attendance for the names',cls:1})}
 var h='<div class="card full"><h2>Needs you</h2>';
 if(!rows.length)return h+'<p>Nothing is flagged right now.</p></div>';
 rows.slice(0,8).forEach(function(r,i){h+='<div class="lrow'+(i?'':' first')+'"><div class="lt"><b>'+esc(r.t)+'</b>'+(r.n?'<button class="chip" style="min-height:44px" data-wa="'+esc(r.n)+'">'+ic('send',14)+'Chat</button>':r.cls?'<button class="chip" style="min-height:44px" data-cls="open">Open</button>':'')+'</div><div class="meta">'+esc(r.d)+'</div></div>'});
 if(rows.length>8)h+='<p class="meta" style="margin-top:8px">and '+(rows.length-8)+' more</p>';
 return h+'</div>'}

/* ---- One personal goal everywhere: this month's largest pdl target, else cfg goal_personal, else 10,000. Leaders keep 3,000 and 10K. ---- */
function goalMe(){var mo=isoOf(TD).slice(0,7),g=0;TDATA.forEach(function(r){if(r.type==='pdl'&&myDlDay(r.period).slice(0,7)===mo)g=Math.max(g,nf(r.value))});
 if(g>0)return g;var c=TDATA.filter(function(r){return r.type==='cfg'&&r.scope==='goal_personal'})[0];return (c&&nf(c.value)>0)?nf(c.value):10000}
function goalOrg(P){return (P.tree.orgGoal||0)*1000}
/* days left in this month, today included */
function daysLeft(){var t=isoOf(TD);return new Date(+t.slice(0,4),+t.slice(5,7),0).getDate()-(+t.slice(8,10))+1}
/* ---- Personal deadlines: teamdata rows type pdl, period yyyy-mm-dd (deadline), value = personal GSV target. Passed ones are dropped from this month; with none left: goalMe() by month end. ---- */
function myDlDay(v){v=String(v||'');if(/^\d{4}-\d\d-\d\d/.test(v))return v.slice(0,10);var d=new Date(v);return isNaN(d)?'':d.toLocaleDateString('en-CA',{timeZone:'Asia/Jakarta'})}
function myDl(mo){var a=TDATA.filter(function(r){return r.type==='pdl'}).map(function(r){return {d:myDlDay(r.period),g:nf(r.value)}}).filter(function(x){return x.d.slice(0,7)===mo}).filter(function(x){return x.g>0&&(mo!==isoOf(TD).slice(0,7)||dn(x.d)>=TD)}).sort(function(a,b){return a.d<b.d?-1:1});
 if(!a.length){var y=+mo.slice(0,4),m=+mo.slice(5,7);a=[{d:mo+'-'+String(new Date(y,m,0).getDate()).padStart(2,'0'),g:goalMe(),def:1}]}return a}
function myDlLab(d){var x=new Date(d+'T00:00:00Z');return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][x.getUTCDay()]+' '+x.getUTCDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][x.getUTCMonth()]}
function myDlState(mine,x){var left=dn(x.d)-TD+1;
 if(mine>=x.g)return {k:'done',left:left,t:'reached'};
 if(left<1)return {k:'miss',left:0,t:'missed by '+num(x.g-mine)};
 return {k:'open',left:left,t:(left===1?'last day':left+' days left')+' · need '+num((x.g-mine)/left)+' a day'}}
function myDlHtml(mine){var mo=monMonth(),L=myDl(mo),h='<div class="lt" style="margin-top:14px"><b>Personal</b><span class="meta">'+num(mine)+' now</span></div>';
 L.forEach(function(x){var s=myDlState(mine,x);
  h+='<div class="lt" style="margin-top:8px"><span>'+num(x.g)+' by '+myDlLab(x.d)+'</span><span class="meta">'+esc(s.t)+'</span></div><div class="trk'+(s.k==='done'?' reached':'')+'"><b style="width:'+Math.min(100,mine/x.g*100)+'%"></b></div>'});
 return h}
/* ---- Focus ---- */
function monOrg(P,T){
 var M=teamModel(),goal=goalOrg(P),bn=badNums();
 var h='<div class="card full" style="margin-top:0"><div class="lt"><b>'+pLab(P.p)+'</b></div>'+(bn?'<div class="flag" style="margin-top:8px">'+bn+' number'+(bn>1?'s':'')+' in the teamdata tab could not be read. Totals may be low.</div>':'');
 if(M){var o=M.rows[0],left=daysLeft();
  h+='<div class="lt" style="margin-top:12px"><b>Org TOV</b><span class="meta">'+num(o.c)+(goal?' / '+num(goal):'')+'</span></div>';
  if(goal){var pace=goal*T.frac,pcnt=Math.round(o.c/Math.max(1,pace)*100);
   h+='<div class="trk'+(o.c>=goal?' reached':'')+'"><b style="width:'+Math.min(100,o.c/goal*100)+'%"></b>'+(T.live?'<i style="left:calc('+Math.min(100,T.frac*100)+'% - 1px)"></i>':'')+'</div>';
   h+='<div class="meta" style="margin-top:6px">'+(T.live?(o.c>=goal?'Goal reached.':(T.dd>=4?'Pace '+pcnt+'%. ':'')+'Need '+num((goal-o.c)/left)+' per day for '+left+' days. '+(T.dd>=4?'Projected '+num(o.c/T.frac)+'.':'')):'Month is over.')+'</div>'}
  else h+='<div class="meta" style="margin-top:6px">No org goal in the Sheet yet.</div>'}
 var me=LEAD.filter(function(m){return m.n==='AJ'})[0],mine=me?me.v:0;
 h+=myDlHtml(mine)+'</div>';
 return h}
function monFocus(P){
 if(!P)return [emptyCard('No team numbers yet',CFG.url?'Upload the Genealogy PDF and this page fills in.':'Connect the Sheet in Sync, then upload the Genealogy PDF.',CFG.url?genUpBtn(1):syncBtn())];
 var T=monT(P),mo=monMonth(),sel=monSel(mo),I=monInfo(P),MN=monMName(mo),out=[monOrg(P,T),monNeeds()];
 var all=monBR(P).map(function(m){return monPerson(P,I,T,m)}),list,chosen=sel&&sel.length;
 if(chosen)list=all.filter(function(p){return sel.indexOf(p.n)>-1});
 else list=all.filter(function(p){return !p.pan&&p.has&&monBehind(p.st)});
 var pend=FOC.m[mo]&&!FOC.m[mo].s,hd='<div class="card full"><h2>'+(chosen?'Watching in '+MN:'Who needs you most')+'</h2>';
 if(chosen)hd+='<p>'+list.length+(list.length===1?' person':' people')+' you chose for this month.</p><button class="chip" style="min-height:44px;margin-top:10px" data-fpick="1">Choose who</button>';
 else hd+='<p>You have not chosen who to watch in '+MN+' yet. Until you do, this shows everyone who is behind pace.</p><button class="btn" data-fpick="1" style="margin-top:10px">Choose who to watch</button>';
 if(pend)hd+='<div class="flag">'+esc(FOC.err||'Your choice is not in the Sheet yet.')+' <button class="chip" style="min-height:44px" data-fretry="1">Try again</button></div>';
 out.push(hd+'</div>');
 if(!list.length)out.push('<div class="card full"><p>'+(chosen?'Nobody on your list yet.':'Everyone is at or above pace.')+'</p></div>');
 monSort(list).forEach(function(p){out.push('<div class="card">'+monRow(p,T,true,0)+'</div>')});
 return out}

/* Brand Affiliates AJ is spotting for BR: teamdata rows type rising, read only here */
function risRows(){var o={};TDATA.forEach(function(r){if(r.type!=='rising')return;var mo=String(r.period||'').slice(0,7);if(!/^\d{4}-\d\d$/.test(mo))return;
 var j=jparse(r.note,{})||{};(o[mo]=o[mo]||[]).push({n:String(r.scope||'').trim(),sp:String(j.sponsor||''),note:String(j.note||''),stage:String(j.stage||'')})});return o}
function genNorm(s){return String(s||'').replace(/\s*\(LT\)\s*/i,'').replace(/\s+/g,' ').trim().toLowerCase()}
function team(){
 var M=teamModel(),P=pvData(MONPICK);
 if(MTABS.indexOf(teamTab)<0)teamTab='Focus';
 var h=topBar(M?pLab(M.cur)+(M.note?' · '+esc(M.note):''):'',capAdd('data-add="today"','Add'));
 h+='<div class="hrow"><h1>Monitoring</h1><button class="chip" data-mpick="1" aria-label="Choose month" style="min-height:44px;padding:0 14px;font-size:14px">'+pLab(monEff(P,M))+' ▾</button></div><p class="sub">PT. Alvacy Hana Utama</p>';
 h+=tErr()+'<div class="mfresh">'+(P?(MONPICK&&MONPICK<isoOf(TD).slice(0,7)?'<span class="cs pan">Past month</span> <span class="meta">as of '+dLab(P.hi)+'</span>':fresh(P)):'<span class="meta">'+(MONPICK?'No numbers for '+pLab(MONPICK)+' in the Sheet':'No genealogy data yet')+'</span>')+(P&&teamTab!=='Genealogy'?'<button class="lnk" data-genup="1">Upload new PDF</button>':'')+'</div>';
 h+=segc(MTABS.map(function(t){return [t,t]}),teamTab,'data-tt','Monitoring views');
 h+='<button class="cls-old" data-cls="open">RCP attendance</button>';
 if(teamTab==='Genealogy')return h+genealogyPage();
 var c=monFocus(P);
 return h+(wide()?'<div class="tgrid">'+c.join('')+'</div>':c.join(''))}
