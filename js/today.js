
/* ---------- Today ---------- */
var PARTS=[['morning','Morning','sun'],['afternoon','Noon','noon'],['evening','Evening','moon']];
var PCLS={morning:'morning',afternoon:'aft',evening:'eve'};
function taskRow(t){
 if(t.ev)return '<div class="task evt'+(t.done?' done':'')+'" data-tid="'+t.id+'"><span class="evdot" aria-hidden="true"></span><button class="tb" data-open="'+t.id+'"><b>'+esc(t.t)+'</b><small>'+ic('cal',13)+' '+esc(t.ev)+'</small></button></div>';
 var meta=(t.at?esc(t.at)+' · ':'')+esc(t.dur||'');
 return '<div class="task'+(t.done?' done':'')+'" data-tid="'+t.id+'"><div class="ic '+esc(t.c)+'">'+ic(t.ic,17)+'</div><button class="tb" data-open="'+t.id+'"><b>'+esc(t.t)+'</b><small>'+meta+'</small></button><button class="ck" data-done="'+t.id+'" aria-label="Done"><i>'+ic('check',14)+'</i></button></div>'}
/* calendar-like tasks have no tick circle: Mark done lives in their sheet */
document.addEventListener('click',function(e){var b=e.target.closest('[data-tdone]');if(!b)return;var t=tasks.filter(function(x){return x.id==b.dataset.tdone})[0];if(!t)return;t.done=!t.done;saveTasks();haptic(false);render(true);toast(t.done?'Marked done':'Marked not done')});
/* collapsed[key] undefined means "use the default", so a tap still toggles and remembers the choice */
function isCol(key,def){return collapsed[key]===undefined?!!def:!!collapsed[key]}
function gp(key,cls,icon,label,count,plus,def){
 var open=!isCol(key,def);
 return '<div class="gp"><button class="gpb '+cls+'" data-fold="'+key+'"'+(def?' data-def="1"':'')+' aria-expanded="'+open+'">'+ic(icon,16)+label+' <em>'+count+'</em><svg class="ch" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>'+(plus?'<button class="rb" data-add="'+plus+'" aria-label="Add">'+ic('plus',16)+'</button>':'')+'</div>'}
function nowHM(){var d=new Date(Date.now()+7*36e5);return ('0'+d.getUTCHours()).slice(-2)+'.'+('0'+d.getUTCMinutes()).slice(-2)}
function nowPart(){var h=new Date(Date.now()+7*36e5).getUTCHours();return h<12?'morning':h<17?'afternoon':'evening'}
function lateTasks(){return tasks.filter(function(t){return t.day!==null&&t.day<TD&&!t.done})}
function weekStart(d){return d-wdOf(d)}
function weekStrip(){
 var h='<div class="week">',s0=weekStart(sel);
 for(var d=s0;d<s0+7;d++){var open=d<TD&&tasks.some(function(t){return t.day===d&&!t.done});
  h+='<button class="day'+(d===TD?' now':'')+'" data-day="'+d+'" aria-pressed="'+(sel===d)+'"><b>'+WD[wdOf(d)][0]+'</b><span>'+dateOf(d).getUTCDate()+'</span>'+(open?'<i></i>':'')+'</button>'}
 return h+'</div>'}
/* ---- growth: numbers, next best action, reorder, birthdays, activity ---- */
function bdParse(x){x=String(x||'').trim().toLowerCase();if(!x)return null;var m,d,mo,mn={jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,aug:8,ags:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12};
 if((m=/^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(x))){mo=+m[2];d=+m[3]}
 else if((m=/^(\d{1,2})[\/\-.](\d{1,2})([\/\-.]\d{2,4})?$/.exec(x))){d=+m[1];mo=+m[2]}
 else{m=/(\d{1,2})\s*([a-z]{3})/.exec(x);if(!m||!mn[m[2]])return null;d=+m[1];mo=mn[m[2]]}
 if(!(mo>=1&&mo<=12&&d>=1&&d<=31))return null;return {m:mo,d:d}}
function bdIn(p){var b=p.raw&&bdParse(p.raw.birthday);if(!b)return null;var y=+isoOf(TD).slice(0,4),f=function(yy){return dn(yy+'-'+('0'+b.m).slice(-2)+'-'+('0'+b.d).slice(-2))},c=f(y);if(c==null)return null;if(c<TD)c=f(y+1);return c==null?null:c-TD}
function supCycle(nm){nm=String(nm||'').toLowerCase();return /trme/.test(nm)?90:/duo|reset/.test(nm)?180:30}
function supDue(p){var b=null,id=pid(p);PUR.forEach(function(x){if(x.pid===id&&(!b||x.date>b.date))b=x});if(!b)return null;var d0=dn(b.date);if(d0==null)return null;return d0+(Number(b.days)||supCycle(b.product)*(Number(b.qty)||1))}
function reoRel(p){if(p.st!=='Customer'&&p.st!=='TRME Active')return null;var due=supDue(p);if(due==null){if(p.ord==null)return null;due=TD-p.ord+30}return due-TD}
function reo(p){var r=reoRel(p);return (r!==null&&r<=7&&r>=-365)?{rel:r}:null}
function reorderList(){return people.filter(function(p){return !(p.next!==null&&p.next<=0)&&p.last!==0}).map(function(p){var r=reo(p);return r?{p:p,r:r}:null}).filter(Boolean).sort(function(a,b){return a.r.rel-b.r.rel})}
function birthdayList(){return people.filter(function(p){return p.last!==0}).map(function(p){var d=bdIn(p);return d!==null&&d<=3?{p:p,d:d}:null}).filter(Boolean).sort(function(a,b){return a.d-b.d})}
var CHKD=[7,30,60,90];
function resOf(pd,day){return RES.filter(function(x){return x.pid===pd&&String(x.day)===String(day)})[0]}
function chkDue(p){if(p.st!=='TRME Active'||!p.raw)return null;var t0=dn(p.raw.trmeStart);if(t0==null)return null;var age=TD-t0,id=pid(p);
 for(var i=CHKD.length-1;i>=0;i--){var d=CHKD[i];if(age>=d&&age<=d+3&&!resOf(id,d))return {day:d,age:age}}return null}
function chkList(){return people.filter(function(p){return p.last!==0}).map(function(p){var c=chkDue(p);return c?{p:p,c:c}:null}).filter(Boolean).sort(function(a,b){return b.c.age-a.c.age})}
function chkCard(){if(!CFG.url)return '';var L=chkList();if(!L.length)return '';
 return gp('chk','nod','spark','TRME results check-in',L.length)+(collapsed.chk?'':'<div class="list">'+L.map(function(o){var p=o.p;return '<div class="task"><div class="ic '+avIc(p)+'">'+ic('chat',17)+'</div><button class="tb" data-chkin="'+p.id+'|'+o.c.day+'"><b>'+esc(p.n)+'</b><small>Day '+o.c.day+' · log results</small></button><button class="rb" data-fwa="'+p.id+'" data-fk="chk'+o.c.day+'" data-ft="Check-in day '+o.c.day+'" aria-label="Open WhatsApp">'+ic('chat',16)+'</button></div>'}).join('')+'</div>')}
function funnel(){var c=function(f){return people.filter(f).length},st=function(){var a=arguments;return c(function(p){return Array.prototype.indexOf.call(a,p.st)>-1})};
 var steps=[['Prospects',st('Namelist','Relationship','Prospect','Warming Partner','Closing','Customer','TRME Active','Partner')],['Closing',st('Closing','Customer','TRME Active','Partner')],['Customer',st('Customer','TRME Active','Partner')],['Results (TRME)',st('TRME Active','Partner')],['Builder',st('Partner')]];
 return steps.map(function(x,i){var pc=i&&steps[i-1][1]?Math.round(x[1]/steps[i-1][1]*100)+'% of '+steps[i-1][0]:'';return '<div class="lt" style="margin-top:8px"><b>'+x[0]+'</b><span class="meta">'+x[1]+(pc?' · '+pc:'')+'</span></div>'}).join('')}
function isWaiting(p){return !!(p&&p.raw&&/^\s*waiting/i.test(String(p.raw.nextAction||'')))}
function scoreP(p){if(p.st==='Not Now'||p.last===0||isWaiting(p))return null;var W={'Closing':50,'Prospect':35,'Warming Partner':30,'TRME Active':28,'Partner':20,'Customer':15,'Namelist':10,'Relationship':5},sc=W[p.st]||0,why=[],kind='',ft='Follow-up';
 if(p.next!==null&&p.next<=0){sc+=20+Math.min(-p.next,14)*2;why.push(p.next<0?'overdue '+(-p.next)+(p.next===-1?' day':' days'):'follow-up today')}
 var ck=chkDue(p);if(ck){sc+=35;why.push('check-in day '+ck.day);kind='chk'+ck.day;ft='Check-in day '+ck.day}
 var bd=bdIn(p);if(bd!==null&&bd<=2){sc+=30;why.push(bd===0?'birthday today':'birthday '+(bd===1?'tomorrow':'in '+bd+' days'));if(!kind){kind='bd';ft='Birthday'}}
 var r=reo(p);if(r){sc+=25;why.push(r.rel<=0?'time to reorder':'reorder '+dueTxt(r.rel).toLowerCase());if(!kind){kind='reo';ft='Reorder'}}
 if(p.raw&&/^(1|true|yes|ya|y|hot)$/i.test(String(p.raw.hot||'').trim())){sc+=25;why.push('hot')}
 if(!why.length)return null;return {p:p,sc:sc,why:why,kind:kind,ft:ft}}
function topThree(){return people.map(scoreP).filter(Boolean).sort(function(a,b){return b.sc-a.sc}).slice(0,5)}
/* one look for Follow up in Focus and My group */
var FUG=['late','alert'];
function avIc(p){return ['sky','pink','lav','mint','peach','sand'][p.id%6]}
function actRow(p,sub,kind,ft,keep){var act=(p.phone||p.ig)?'<button class="qb ib" data-fwa="'+p.id+'" data-fk="'+esc(kind||'')+'" data-ft="'+esc(ft||'Follow-up')+'" aria-label="Message '+esc(p.n)+'">'+ic('chat',18)+'</button>':'<button class="qb ib alt" data-edit="'+p.id+'" aria-label="Add contact for '+esc(p.n)+'">'+ic('uplus',18)+'</button>';
 return '<div class="qrow"><button class="qm" data-pdet="'+p.id+'"><span class="av" style="background:'+avc(p)+'">'+esc(String(p.n||'?').charAt(0))+'</span><span class="pn"><b>'+esc(p.n)+'</b><small>'+esc(sub)+'</small></span></button>'+act+'</div>'}
function top3Today(){var k=isoOf(TD),rows=T3.filter(function(r){return r.date===k});
 /* lock today's picks only after the Sheet and the people list are loaded, so another device's picks are never overwritten */
 if(CFG.url&&SYNCOK.top3&&PPULLED&&people.length&&rows.length<5){var have={};rows.forEach(function(r){have[r.pid]=1});
  var add=topThree().filter(function(x){return !have[pid(x.p)]}).slice(0,5-rows.length);
  if(add.length){add.forEach(function(x){var r={date:k,pid:pid(x.p),why:x.p.st+' · '+x.why.join(' · '),kind:x.kind,ft:x.ft};T3.push(r);rows.push(r)});saveTop3()}}
 if(!rows.length)return SYNCOK.top3?[]:topThree().map(function(x){return {p:x.p,sub:x.p.st+' · '+x.why.join(' · '),kind:x.kind,ft:x.ft,done:false}});
 var out=[];rows.forEach(function(r){var p=people.filter(function(x){return pid(x)===r.pid})[0];if(p&&(p.last===0||!isWaiting(p))){var sc=scoreP(p);out.push({p:p,sub:sc?p.st+' · '+sc.why.join(' · '):p.st,kind:r.kind,ft:r.ft,done:p.last===0})}});return out}
function t3Row(x){if(!x.done)return actRow(x.p,x.sub,x.kind,x.ft,1);var p=x.p;
 return '<div class="task done"><div class="ic '+avIc(p)+'">'+ic('chat',17)+'</div><button class="tb" data-pdet="'+p.id+'"><b>'+esc(p.n)+'</b><small>'+esc(x.sub)+'</small></button><button class="ck" tabindex="-1" aria-label="Contacted today"><i>'+ic('check',14)+'</i></button></div>'}
function topCard(){if(!CFG.url)return '';var t=top3Today();if(!t.length)return '';var n=t.filter(function(x){return x.done}).length;
 return gp('top3','late','spark','Top 5 people today',n+'/'+t.length)+(collapsed.top3?'':'<div class="list">'+t.map(t3Row).join('')+'</div>')}
function reorderCard(){if(!CFG.url)return '';var L=reorderList();if(!L.length)return '';
 return gp('reo','nod','chat','Reorder',L.length)+(collapsed.reo?'':'<div class="list">'+L.slice(0,10).map(function(o){return actRow(o.p,(o.r.rel<0?(-o.r.rel)+' days past reorder date':'Reorder '+dueTxt(o.r.rel).toLowerCase())+(o.p.ord!=null?' · last order '+o.p.ord+' days ago':''),'reo','Reorder')}).join('')+(L.length>10?'<p class="meta" style="margin:6px 4px">+'+(L.length-10)+' more in People, Customers</p>':'')+'</div>')}
function bdCard(){if(!CFG.url)return '';var L=birthdayList();if(!L.length)return '';
 return gp('bday','nod','spark','Birthday',L.length)+(collapsed.bday?'':'<div class="list">'+L.map(function(o){return actRow(o.p,o.d===0?'Today':o.d===1?'Tomorrow':o.d+' days','bd','Birthday')}).join('')+'</div>')}
function numStrip(){if(!CFG.url)return '';var P=null,M=null;try{P=pvData();M=teamModel()}catch(e){}
 if(!P||!M)return '<div class="missed" data-goto="team:Focus"><b>No numbers for this month yet</b><p class="meta" style="margin:6px 0 0">Open Monitoring and upload the Genealogy PDF. Your personal PV and org volume show up here.</p></div>';
 var pp=pvPace(P),me=LEAD.filter(function(m){return m.n==='AJ'})[0],mine=me?me.v:0,org=M.rows[0].c,goal=(P.tree.orgGoal||0)*1000;
 var y=+P.p.slice(0,4),mo=+P.p.slice(5,7),dim=new Date(y,mo,0).getDate(),left=pp.live?Math.max(1,dim-(+isoOf(TD).slice(8,10))+1):0;
 var need=function(v,g){return pp.live&&g>v?' · need '+num((g-v)/left)+' per day':(g&&v>=g?' · reached':'')};
 var behind=LEAD.filter(function(m){return !m.pan&&m.n!=='AJ'&&['behind','urgent'].indexOf(pvSt(m,pp.pc))>-1}).length;
 var age=dn(P.hi)!=null?TD-dn(P.hi):0;
 var h='<div class="card" data-goto="team:Focus" role="button" style="margin-top:0;cursor:pointer"><h2>This month\'s numbers</h2>';
 h+='<div class="lt" style="margin-top:8px"><b>Personal</b><span class="meta">'+num(mine)+' / 3,000'+need(mine,3000)+'</span></div><div class="trk"><b style="width:'+Math.min(100,mine/3000*100)+'%"></b></div>';
 if(goal)h+='<div class="lt" style="margin-top:10px"><b>Org</b><span class="meta">'+num(org)+' / '+num(goal)+need(org,goal)+'</span></div><div class="trk"><b style="width:'+Math.min(100,org/goal*100)+'%"></b></div>';
 h+='<div class="meta" style="margin-top:8px">'+(behind?behind+' leaders behind pace · ':'')+'Data as of '+dLab(P.hi)+(pp.live?'':' (new month not in yet)')+(age>=2?'. '+age+' days old, upload the latest Genealogy PDF in Monitoring':'')+'</div></div>';
 return h}
function tgt(k,def){var r=TDATA.filter(function(x){return x.type==='cfg'&&x.scope===k})[0],v=r?nf(r.value):0;return v>0?v:def}
function isInv(x){return String(x.type||'').indexOf('Invite')===0}
function dayAct(t){var L=TLOG.filter(function(x){return dIso(x.date)===t}),inv=L.filter(isInv).length,names=people.filter(function(p){return p.raw&&(p.raw.added===t||p.raw.created===t)}).length;return {names:names,inv:inv,fu:L.length-inv,all:L.length}}
function streakN(){var set={};TLOG.forEach(function(x){set[dIso(x.date)]=1});var d=TD,n=0;if(!set[isoOf(d)])d=TD-1;while(set[isoOf(d)]&&n<400){n++;d--}return n}
function scoreSheet(){var a=dayAct(isoOf(TD)),T={names:tgt('target_names',5),fu:tgt('target_follow',10),inv:tgt('target_invite',3)};
 var row=function(l,v,t){return '<div class="lrow first" style="border-top:0"><div class="lt"><b>'+l+'</b><span class="meta">'+v+' / '+t+'</span></div><div class="trk"><b style="width:'+Math.min(100,v/t*100)+'%"></b></div></div>'};
 var wk='';for(var i=6;i>=0;i--){var dd=isoOf(TD-i),c=dayAct(dd).all;wk+='<span style="flex:1;text-align:center"><i style="display:block;margin:0 auto 4px;width:60%;border-radius:4px;background:var(--chart);height:'+(4+Math.min(c,20)*3)+'px"></i><small class="meta">'+WD[wdOf(TD-i)][0]+' '+c+'</small></span>'}
 sheet('<h3>Today\'s activity</h3><p class="meta" style="margin:0">Streak: '+streakN()+(streakN()===1?' day':' days in a row')+' with a logged contact</p>'+row('New names',a.names,T.names)+row('Follow-up',a.fu,T.fu)+row('Invite',a.inv,T.inv)+'<div class="lbl">Funnel now</div>'+funnel()+'<div class="lbl">Last 7 days</div><div style="display:flex;align-items:flex-end;gap:6px;height:90px">'+wk+'</div><p class="meta" style="margin:10px 0 0">You can change the targets in the Sheet, teamdata tab: rows with type cfg and scope target_names, target_follow, target_invite.</p><button class="btn alt" data-close="1">Close</button>')}
function noNext(p){return p.next===null&&!isWaiting(p)&&['Prospect','Closing','Warming Partner','TRME Active','Partner'].indexOf(p.st)>-1}
/* Relationship Reconnect: people with no follow-up date who have gone quiet longer than their stage allows */
var RECON_WIN={'Closing':3,'Prospect':7,'Warming Partner':7,'TRME Active':7,'Partner':14,'Customer':30,'Relationship':60};
function reconWin(st){return RECON_WIN[st]||30}
function reconnectList(){return grpP().filter(function(p){return p.st!=='Not Now'&&p.st!=='Namelist'&&!isWaiting(p)&&p.next===null&&p.last>=reconWin(p.st)}).sort(function(a,b){return b.last/reconWin(b.st)-a.last/reconWin(a.st)})}
function reconSub(p){return (p.st||'No stage')+' · '+(p.last>=9999?'never contacted':'quiet '+p.last+(p.last===1?' day':' days'))}
function reconRow(p){return actRow(p,reconSub(p),'','Reconnect')}
/* Need to know: things about the system and the team, not about one person */
function needToKnow(){
 var out=[];
 if(CFG.url){var PVb=null;try{PVb=pvData()}catch(e){}
  if(PVb){var nn=monNudges(),cut=nn.length>3?2:3;
   nn.slice(0,cut).forEach(function(n){out.push({t:n.t,d:n.d,go:'team:Focus',c:n.c,i:n.i})});
   if(nn.length>3)out.push({t:(nn.length-2)+' more in Monitoring',d:'Open Focus to see all of them',go:'team:Focus',c:'sand',i:'chart'});
   var cvb=convOpen();if(cvb&&cvb.un.length&&cvb.left<=60)out.push({t:cvb.un.length+' not paid for convention',d:cvb.left+(cvb.left===1?' day left':' days left'),go:'team:Rhythm',c:'sky',i:'eye'})}}
 return out}
function bsRow(b){return '<div class="task"><div class="ic '+b.c+'">'+ic(b.i,17)+'</div><button class="tb" data-goto="'+b.go+'"><b>'+esc(b.t)+'</b><small>'+esc(b.d)+'</small></button><span class="ck" style="color:var(--mute)">'+ic('right',16)+'</span></div>'}
function durMin(s){if(!s)return 30;return /h/.test(s)?parseInt(s)*60:parseInt(s)}
function tmin(s){var a=s.split('.');return +a[0]*60+(+a[1]||0)}
/* iPad timeline: colored by part of day like the list, short items on one line, overlaps side by side, a Now line */
function partOfMin(m){return m<12*60?'morning':m<17*60?'aft':'eve'}
function timeline(){
 var it=[];
 tasks.filter(function(t){return t.day===TD}).forEach(function(t){
  if(t.ev){var p=t.ev.split(' → ');it.push({a:tmin(p[0]),b:tmin(p[1]),t:t.t,s:t.ev,ev:1,done:t.done})}
  else if(t.at){var s0=tmin(t.at);it.push({a:s0,b:s0+durMin(t.dur),t:t.t,s:t.at+' · '+t.dur,done:t.done})}});
 evOn(TD).forEach(function(x){if(x.a==='1')return;var a=tmin(hm(x.s)),b=dn(x.e)>dn(x.s)?24*60:tmin(hm(x.e));it.push({a:a,b:Math.max(b,a+30),t:x.t,s:evTime(x),ev:1,done:evIsDone(x)})});
 if(!CFG.url)it.push({a:13*60,b:15*60,t:'2 free hours',s:'Good for recording a script',free:1});
 it.sort(function(x,y){return x.a-y.a||y.b-x.b});
 var S=6,E=23,PX=46;it.forEach(function(x){S=Math.min(S,Math.floor(x.a/60));E=Math.max(E,Math.min(24,Math.ceil(x.b/60)))});
 /* lanes: items that overlap share the width */
 var grp=[],end=-1;it.forEach(function(x){if(x.a>=end||!grp.length)grp.push([]);var g=grp[grp.length-1];g.push(x);end=Math.max(end,x.b)});
 grp.forEach(function(g){var lanes=[];g.forEach(function(x){var i=0;while(lanes[i]!=null&&lanes[i]>x.a)i++;lanes[i]=x.b;x.l=i});g.forEach(function(x){x.n=lanes.length})});
 var h='<div class="tl"><h2 class="tlt">Today\'s timeline</h2><div class="tlg" style="height:'+((E-S)*PX)+'px">';
 for(var x=S;x<=E;x++)h+='<div class="tlh" style="top:'+((x-S)*PX)+'px"><span>'+(x<10?'0':'')+x+'.00</span></div>';
 it.forEach(function(x){var ht=Math.max(22,((x.b-x.a)/60)*PX-3),one=x.b-x.a<60,cls='blk '+(x.free?'free':partOfMin(x.a))+(one?' one':'')+(x.done?' done':'');
  var pos='top:'+((x.a/60-S)*PX)+'px;height:'+ht+'px;--l:'+x.l+';--n:'+x.n;
  var ico=x.ev?'<span class="bi">'+ic('cal',12)+'</span>':'';
  h+='<div class="'+cls+'" style="'+pos+'" title="'+esc(x.t+' · '+x.s)+'">'+(one?'<b>'+ico+esc(x.t)+'<small> · '+esc(x.s)+'</small></b>':'<b>'+ico+esc(x.t)+'</b><small>'+esc(x.s)+'</small>')+'</div>'});
 var nm=tmin(nowHM());if(nm>=S*60&&nm<=E*60)h+='<div class="tlnow" style="top:'+((nm/60-S)*PX)+'px"><span>'+nowHM()+'</span></div>';
 h+='</div></div>';return h}
function dayHead(){var dt=dateOf(sel);
 return '<div class="hrow"><h1>'+WD[wdOf(sel)]+'</h1><small>'+MON[dt.getUTCMonth()]+' '+dt.getUTCFullYear()+'</small></div>'+weekStrip()}
/* rows in a part of the day, in time order; the Now line sits between what has started and what is next */
function partRows(hb,pe,items,D,isNow){
 var R=[],n=0;
 hb.forEach(function(x){var tm=String(x.time||'').replace(':','.');R.push({m:/^\d{1,2}\.\d{2}$/.test(tm)?tmin(tm):null,h:habRow(x,D),i:n++})});
 pe.forEach(function(x){R.push({m:tmin(hm(x.s)),h:evRow(x),i:n++})});
 items.forEach(function(t){var a=t.ev?t.ev.split(' → ')[0]:t.at;R.push({m:a&&/^\d{1,2}\.\d{2}$/.test(a)?tmin(a):null,h:taskRow(t),i:n++})});
 var T=R.filter(function(r){return r.m!=null}).sort(function(a,b){return a.m-b.m||a.i-b.i}),U=R.filter(function(r){return r.m==null});
 if(!isNow)return T.concat(U).map(function(r){return r.h}).join('');
 var nm=tmin(nowHM()),past=T.filter(function(r){return r.m<=nm}),next=T.filter(function(r){return r.m>nm});
 return past.map(function(r){return r.h}).join('')+'<div class="nowln">Now '+nowHM()+'</div>'+next.concat(U).map(function(r){return r.h}).join('')}
function schedule(D){
 var h='',day=tasks.filter(function(t){return t.day===D}),evs=evOn(D),ad=evs.filter(function(x){return x.a==='1'});
 var due=D>TD?[]:HAB.filter(function(x){return habDue(x,D)});
 if(ad.length)h+='<div class="list" style="margin-bottom:6px">'+ad.map(evRow).join('')+'</div>';
 if(D<TD&&!day.length&&!evs.length&&!due.length)h+='<p class="note">Nothing logged on this day.</p>';
 if(D>TD&&!day.length&&!evs.length)h+='<p class="note">Nothing scheduled on this day.</p>';
 var hp={morning:'morning',afternoon:'noon',evening:'evening'},rp=[];
 PARTS.forEach(function(p){
  var hb=due.filter(function(x){return habPart(x)===hp[p[0]]}),items=day.filter(function(t){return t.part===p[0]}),pe=evs.filter(function(x){return x.a!=='1'&&evPart(x)===p[0]});
  if(!hb.length&&!items.length&&!pe.length&&D!==TD)return;
  var isNow=D===TD&&nowPart()===p[0],fold=D===TD&&!isNow;
  rp.push('<section class="rp '+PCLS[p[0]]+'">'+gp(p[0],PCLS[p[0]],p[2],p[1],hb.length+items.length+pe.length,'',fold)+(isCol(p[0],fold)?(isNow?'<div class="nowln">Now '+nowHM()+'</div>':''):'<div class="list">'+partRows(hb,pe,items,D,isNow)+'</div>')+'</section>')});
 if(rp.length){rp[0]=rp[0].replace('class="rp ','class="rp first ');rp[rp.length-1]=rp[rp.length-1].replace('class="rp ','class="rp last ')}
 h+='<div class="rail-day">'+rp.join('')+'</div>';
 var oh=due.filter(function(x){return !hp.morning||['morning','noon','evening'].indexOf(habPart(x))<0});
 if(oh.length)h+=gp('habother','nod','flame','Other habits',oh.length)+(collapsed.habother?'':'<div class="list">'+oh.map(function(x){return habRow(x,D)}).join('')+'</div>');
 return h}
/* Needs you: at most 3 things, picks first, then team and system items, then the quietest people */
function needsCard(){if(!CFG.url)return '';
 var rows=[],t=top3Today(),seen={};
 t.forEach(function(x){seen[pid(x.p)]=1;if(!x.done&&rows.length<3)rows.push(t3Row(x))});
 needToKnow().forEach(function(b){if(rows.length<3)rows.push(bsRow(b))});
 var rc=reconnectList().filter(function(p){return !seen[pid(p)]});
 rc.forEach(function(p){if(rows.length<3)rows.push(reconRow(p))});
 if(!rows.length)return '';
 var all=reconnectList().length;
 return gp('needs','late','spark','Needs you',rows.length)+(collapsed.needs?'':'<div class="list">'+rows.join('')+'</div>'+(all?'<div class="chips" style="margin-top:8px"><button class="chip" data-act="rcn">All '+all+' in Relationship Reconnect</button></div>':''))}
/* Quick capture: one line, parsed into a task */
var QMON={jan:1,feb:2,mar:3,apr:4,may:5,mei:5,jun:6,jul:7,aug:8,agu:8,agt:8,sep:9,oct:10,okt:10,nov:11,dec:12,des:12};
var QWD={sun:0,sunday:0,minggu:0,mon:1,monday:1,senin:1,tue:2,tues:2,tuesday:2,selasa:2,wed:3,wednesday:3,rabu:3,thu:4,thur:4,thurs:4,thursday:4,kamis:4,fri:5,friday:5,jumat:5,sat:6,saturday:6,sabtu:6};
function quickParse(text){
 var s=' '+String(text||'').trim()+' ',day=null,at='',m,ytd=+isoOf(TD).slice(0,4);
 var cut=function(re){var r=re.exec(s);if(r)s=s.slice(0,r.index)+' '+s.slice(r.index+r[0].length);return r};
 var dnum=function(y,mo,d){return Math.floor(Date.UTC(y,mo-1,d)/864e5)};
 /* dates: 3/12, 3-12, 3 dec (day first) */
 var dre=/\s(\d{1,2})[\/\-](\d{1,2})(?=\s)/,mre=/\s(\d{1,2})\s*(jan|feb|mar|apr|may|mei|jun|jul|aug|agu|agt|sep|oct|okt|nov|dec|des)[a-z]*(?=\s)/i,dd=0,mo=0;
 var okd=function(d,mo){return d>=1&&mo>=1&&mo<=12&&new Date(Date.UTC(ytd,mo-1,d)).getUTCDate()===d};
 if((m=dre.exec(s))&&okd(+m[1],+m[2])){dd=+m[1];mo=+m[2];cut(dre)}
 else if((m=mre.exec(s))&&okd(+m[1],QMON[m[2].toLowerCase()])){dd=+m[1];mo=QMON[m[2].toLowerCase()];cut(mre)}
 if(dd){day=dnum(ytd,mo,dd);if(day<TD)day=dnum(ytd+1,mo,dd)}
 /* times */
 var hh=null,mm=0;
 if(m=cut(/\s(?:jam\s+|pukul\s+)?(\d{1,2})[.:](\d{2})\s*(am|pm)?(?=\s)/i)){hh=+m[1];mm=+m[2];if(m[3]){var pm=m[3].toLowerCase()==='pm';if(hh===12)hh=pm?12:0;else if(pm)hh+=12}}
 else if(m=cut(/\s(\d{1,2})\s*(am|pm)(?=\s)/i)){hh=+m[1];var p2=m[2].toLowerCase()==='pm';if(hh===12)hh=p2?12:0;else if(p2)hh+=12}
 else if(m=cut(/\s(?:jam|pukul)\s+(\d{1,2})(?:[.:](\d{2}))?(?=\s)/i)){hh=+m[1];mm=+(m[2]||0);if(hh>=1&&hh<=6)hh+=12}
 if(hh!==null&&(hh>23||mm>59)){hh=null;mm=0}
 if(hh!==null)at=('0'+hh).slice(-2)+'.'+('0'+mm).slice(-2);
 /* date words */
 if(cut(/\s(?:today|hari ini)(?=\s)/i)&&day===null)day=TD;
 if(cut(/\s(?:tomorrow|tmrw|besok)(?=\s)/i)&&day===null)day=TD+1;
 if(cut(/\slusa(?=\s)/i)&&day===null)day=TD+2;
 var wr=/\s(this\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|minggu|senin|selasa|rabu|kamis|jumat|sabtu|tues|thurs|thur|sun|mon|tue|wed|thu|fri|sat)(?=\s)/i;
 if(m=cut(wr)){if(day===null){var n=(QWD[m[2].toLowerCase()]-wdOf(TD)+7)%7;if(n===0&&!m[1])n=7;day=TD+n}}
 if(day===null&&at)day=TD;
 var part=at?(+at.slice(0,2)<12?'morning':+at.slice(0,2)<17?'afternoon':'evening'):(day===TD?nowPart():'morning');
 var t=s.replace(/\s+/g,' ').trim().replace(/^(?:at|on|by|pada|pukul|jam)\s+/i,'').replace(/\s+(?:at|on|by|pada|pukul|jam)$/i,'').replace(/^[\s,.\-]+|[\s,.\-]+$/g,'');
 if(!t)t=String(text||'').trim();
 return {t:t.charAt(0).toUpperCase()+t.slice(1),day:day,at:at,part:part}}
function whenLabel(q){if(q.day===null)return 'No date';var d=q.day===TD?'Today':q.day===TD+1?'Tomorrow':WD[wdOf(q.day)].slice(0,3)+' '+dateOf(q.day).getUTCDate()+' '+MON[dateOf(q.day).getUTCMonth()];return d+(q.at?' '+q.at:'')}
function addTask(v,day,part,du,at){var t={id:Date.now(),t:v,day:day,part:part,dur:du,ic:'spark',c:'sand',done:false};if(at)t.at=at;tasks.push(t);saveTasks();return t}
function quickAdd(){var el=$('#qcap');if(!el)return;var v=el.value.trim();if(!v){toast('Write something first');return}
 var q=quickParse(v);addTask(q.t,q.day,q.part,'15m',q.at);el.value='';render(true);haptic();toast('Added · '+whenLabel(q))}
function quickBox(){return '<div class="search" style="position:static;padding:0 0 8px"><label><input id="qcap" type="text" placeholder="Add a task, like call Rina tomorrow 3pm" autocomplete="off" style="text-overflow:ellipsis" enterkeyhint="done"><button data-qcap="1" aria-label="Add task" style="color:var(--ink);width:44px;height:44px;display:grid;place-items:center;margin:-12px -12px -12px 0">'+ic('plus',20)+'</button></label></div>'}
function dayBody(D){
 var late=lateTasks(),nod=tasks.filter(function(t){return t.day===null&&!t.done}),h='';
 if(D===TD){
  h+=quickBox();
  if(late.length)h+=gp('late','late','alert','Overdue',late.length)+(collapsed.late?'':'<div class="list">'+late.map(taskRow).join('')+'</div>');
  h+=needsCard()+schedule(D)+chkCard()+jrCard();
  h+=bdCard();
  var tp=[];upTrips().forEach(function(t){(t.prep||[]).forEach(function(p){if(TK.indexOf(t.id+':'+p.id)>-1)return;var du=pDue(p);if(du.n<=3&&du.n>=-30&&!(p.opens&&dUntil(p.opens.slice(0,10))>0))tp.push({id:t.id+':'+p.id,t:p.label,w:t.name+' · '+du.t})})});
  if(tp.length)h+=gp('trp','nod','clock','Trip',tp.length)+(collapsed.trp?'':'<div class="list">'+tp.map(function(x){return '<div class="task"><div class="ic sky">'+ic('clock',17)+'</div><div class="tb"><b>'+esc(x.t)+'</b><small>'+esc(x.w)+'</small></div><button class="ck" data-ttick="'+esc(x.id)+'" aria-label="Done"><i>'+ic('check',14)+'</i></button></div>'}).join('')+'</div>');
  if(CFG.url&&!tasks.length&&!evOn(D).length)h+='<div class="missed"><b>Still empty</b><p class="meta" style="margin:6px 0 0">Tap + to add the first one. Anything without a date goes to No date, so nothing gets lost.</p></div>';
  h+=gp('nod','nod','inbox','No date',nod.length,'',1)+(isCol('nod',1)?'':'<div class="nodate">'+(nod.length?nod.map(taskRow).join(''):'<div class="empty">Empty. Everything has a date.</div>')+'</div>');
 }
 if(D!==TD)h+=schedule(D);
 if(D===TD){var tm=tasks.filter(function(t){return t.day===TD+1});
  h+=gp('tom','nod','clock','Tomorrow',tm.length,'',1)+(isCol('tom',1)?'':'<div class="list">'+tm.map(taskRow).join('')+'</div>');}

 return h}
/* Leads speed: AJ's own quiz leads (tag Quiz lead), the same numbers coaches see on alvacy.com/leads */
function leadSpeed(){
 var L=people.filter(function(p){return /quiz lead/i.test(p.tags||'')});
 if(!L.length)return '';
 var td=isoOf(TD),cust=function(p){return p.st==='Customer'||p.st==='TRME Active'},off=function(p){return p.st==='Not Now'};
 var nc=L.filter(function(p){return p.last>=9999&&!off(p)&&!cust(p)}),
  late=nc.filter(function(p){var a=String(p.raw&&p.raw.added||'');return a&&a<td}),
  due=L.filter(function(p){return p.next!==null&&p.next<=0&&!off(p)&&!cust(p)&&p.last<9999}),
  prog=L.filter(function(p){return p.last<9999&&!off(p)&&!cust(p)}),
  cu=L.filter(cust);
 var st=function(n,l,c){return '<div style="min-width:64px"><div style="font-size:22px;font-weight:600;color:'+(n&&c?c:'var(--ink)')+'">'+n+'</div><div class="meta">'+l+'</div></div>'};
 var h='<div class="card"><h2>Leads speed · AJ</h2><p>'+(nc.length?nc.length+' not contacted'+(late.length?', '+late.length+' waiting over a day':''):'Every quiz lead has been contacted')+'.</p>'
  +'<div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:10px">'+st(nc.length,'not contacted','#d9534f')+st(late.length,'over 24 h','#d9534f')+st(due.length,'due','#e08a2c')+st(prog.length,'in progress')+st(cu.length,'customers')+st(L.length,'total')+'</div>';
 if(nc.length)h+='<div class="list" style="margin-top:10px">'+nc.slice(0,8).map(function(p){var a=String(p.raw&&p.raw.added||'');return actRow(p,'Quiz lead'+(a?' · came in '+a:''),'','Quiz lead')}).join('')+'</div>';
 return h+'</div>'}
function work_(){
 var h2='',late=lateTasks(),nod=tasks.filter(function(t){return t.day===null&&!t.done}),tm=tasks.filter(function(t){return t.day===TD+1}),rc=reconnectList(),ntk=needToKnow();
 var fu=computeQueue().fu.map(byPid).filter(Boolean),pile=grpP().filter(isPile).length;
  if(fu.length)h2+=gp('fu',FUG[0],FUG[1],'Follow up',fu.length)+(collapsed.fu?'':'<div class="list">'+fu.slice(0,30).map(function(p){return actRow(p,(p.next<0?'Overdue '+(-p.next)+'d':'Today')+(p.note?' · '+p.note.slice(0,60):''),'','Follow-up')}).join('')+(fu.length>30?'<p class="meta" style="margin:6px 4px">+'+(fu.length-30)+' more in My group</p>':'')+'</div>');
  if(pile)h2+='<p class="meta" style="margin:6px 4px 0">'+pile+' more in the overdue pile, see My group</p>';
 var h=topBar('',capAdd('data-add="today"','Add'))+'<div class="hrow"><h1>Work</h1></div>';
 var hd=h;h='';
 h+=numStrip()+topCard()+h2+leadSpeed()+reorderCard();
 if(rc.length)h+=gp('rcn','eve','chat','Relationship Reconnect',rc.length)+(collapsed.rcn?'':'<div class="list">'+rc.slice(0,15).map(reconRow).join('')+(rc.length>15?'<p class="meta" style="margin:6px 4px">+'+(rc.length-15)+' more in People</p>':'')+'</div>');
 if(ntk.length)h+=gp('ntk','eve','eye','Need to know',ntk.length)+(collapsed.ntk?'':'<div class="list">'+ntk.map(bsRow).join('')+'</div>');
 if(!CFG.url)h+='<p class="note">Connect your Sheet to see numbers, people and follow-ups here.</p>';
 if(wide())return hd+'<div class="pwide"><div><div class="gap16"></div>'+h+'</div><div class="pdetail" id="pdetail"><p class="note">Pick someone to see their details here.</p></div></div>';
 return hd+'<div style="margin-top:16px">'+h+'</div>'}
var WSEL=-1;
function workPane(){var el=$('#pdetail');if(!el||(tab!=='work'&&tab!=='lists')||!wide())return;var p=WSEL>=0?people[WSEL]:null;if(p)el.innerHTML=pdetail(p);document.querySelectorAll('#app .task,#app .qrow').forEach(function(r){var b=r.querySelector('[data-pdet]');r.classList.toggle('sel',!!b&&+b.dataset.pdet===WSEL)})}
function todayList(){return dayHead()+dayBody(sel)}
function statsHTML(){var st=streakN(),sp=sparkN(),m=metaTxt('');
 if(!st&&!sp)return '<div class="stats">'+(m?'<span class="meta-l">'+m+'</span>':'')+'</div>';
 return '<div class="stats"><span class="f" data-score="1" aria-label="Streak '+st+'">'+ic('flame',18)+st+'</span><span class="s" id="spk" data-score="1" aria-label="Done today '+sp+'">'+ic('spark',18)+'<b>'+sp+'</b></span>'+(m?'<span class="meta-l">'+m+'</span>':'')+'</div>'}
function topLeft(){return sel===TD?statsHTML():'<button class="pill" data-today="1">Today</button>'}
function pgPanels(){return [sel-1,sel,sel+1].map(function(d,i){return '<div class="pg'+(i===1?' cur':'')+'">'+dayBody(d)+'</div>'}).join('')}
function today(){
 var h='<div class="top"><div id="dtl">'+topLeft()+'</div>'+cap(capAdd('data-add="today"','Add'))+'</div>';
 if(wide())return h+'<div class="today-wide"><div>'+todayList()+'</div>'+(sel===TD?timeline():'')+'</div>';
 return h+'<div id="dhead">'+dayHead()+'</div><div class="pager" id="pager"><div class="ptrack" id="ptrack">'+pgPanels()+'</div></div>'}

/* ---------- Today pager: geser kiri atau kanan ganti hari, seperti Tiimo (iPhone) ---------- */
var PG={on:0};
function setSel(n,dir){var wk=weekStart(sel);sel=n;var h=$('#dhead'),tl=$('#dtl');
 if(h){h.innerHTML=dayHead();if(weekStart(n)!==wk){var w=h.querySelector('.week');if(w)w.classList.add(dir>0?'wk-next':'wk-prev')}}
 if(tl)tl.innerHTML=topLeft()}
function pgFinish(tr,pg){if(!tr.isConnected)return;tr.classList.remove('anim');tr.innerHTML=pgPanels();tr.style.transform='';pg.classList.remove('dragging')}
function pgAnimate(tr,pg,x,after){
 pg.classList.add('dragging');tr.classList.add('anim');void tr.offsetWidth;tr.style.transform='translate3d('+x+'px,0,0)';
 var done=0,fin=function(){if(done)return;done=1;after()};
 tr.addEventListener('transitionend',function h(e){if(e.target!==tr)return;tr.removeEventListener('transitionend',h);fin()});setTimeout(fin,480)}
function slideTo(dir,tr,pg,W){
 if(!tr.style.transform){tr.style.transform='translate3d('+(-W)+'px,0,0)';void tr.offsetWidth}
 pg.classList.add('dragging');
 setSel(sel+dir,dir);haptic(false);
 pgAnimate(tr,pg,-W-dir*W,function(){pgFinish(tr,pg)})}
function snapBack(tr,pg,W){pgAnimate(tr,pg,-W,function(){pgFinish(tr,pg)})}
function goDay(n){
 if(n===sel)return;
 var tr=$('#ptrack'),pg=$('#pager');
 if(wide()||tab!=='today'||!tr){sel=n;render();return}
 if(tr.classList.contains('anim'))return;
 var dir=n>sel?1:-1;
 if(Math.abs(n-sel)===1){slideTo(dir,tr,pg,pg.offsetWidth);return}
 setSel(n,dir);tr.innerHTML=pgPanels();tr.style.transform='';
 if(tr.animate)tr.animate([{transform:'translate3d(calc(-33.3333% + '+(dir*70)+'px),0,0)',opacity:0},{transform:'translate3d(-33.3333%,0,0)',opacity:1}],{duration:260,easing:'cubic-bezier(.22,.8,.25,1)'});
 haptic(false)}
document.addEventListener('touchstart',function(e){
 PG={on:0};
 if(tab!=='today'||wide()||e.touches.length!==1)return;
 var pg=document.getElementById('pager');
 if(!pg||!pg.contains(e.target)||e.target.closest('.chips,.seg,input,textarea,.sheet-bg')||document.querySelector('.sheet-bg'))return;
 var tr=document.getElementById('ptrack');if(tr.classList.contains('anim'))return;
 var t=e.touches[0];PG={on:1,mode:'',x0:t.clientX,y0:t.clientY,dx:0,W:pg.offsetWidth,s:[[Date.now(),t.clientX]],tr:tr,pg:pg}},{passive:true});
document.addEventListener('touchmove',function(e){
 if(!PG.on||e.touches.length!==1)return;
 var t=e.touches[0],dx=t.clientX-PG.x0,dy=t.clientY-PG.y0;
 if(!PG.mode){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;PG.mode=Math.abs(dx)>Math.abs(dy)*1.25?'h':'v';if(PG.mode==='h'){PG.pg.classList.add('dragging');PG.tr.classList.remove('anim')}}
 if(PG.mode!=='h')return;
 dx=Math.max(-PG.W,Math.min(PG.W,dx));PG.dx=dx;PG.tr.style.transform='translate3d('+(-PG.W+dx)+'px,0,0)';
 PG.s.push([Date.now(),t.clientX]);if(PG.s.length>6)PG.s.shift()},{passive:true});
var WK={on:0};
function wkReset(el){if(!el||!el.isConnected)return;el.style.transition='transform .22s ease-out,opacity .22s';el.style.transform='';el.style.opacity='';setTimeout(function(){if(el.isConnected)el.style.transition=''},260)}
document.addEventListener('touchstart',function(e){
 WK={on:0};
 var el=e.target.closest&&e.target.closest('.week');
 if(!el||tab!=='today'||e.touches.length!==1||document.querySelector('.sheet-bg'))return;
 var t=e.touches[0];WK={on:1,mode:'',x0:t.clientX,y0:t.clientY,dx:0,el:el,s:[[Date.now(),t.clientX]]}},{passive:true});
document.addEventListener('touchmove',function(e){
 if(!WK.on||e.touches.length!==1)return;
 var t=e.touches[0],dx=t.clientX-WK.x0,dy=t.clientY-WK.y0;
 if(!WK.mode){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;WK.mode=Math.abs(dx)>Math.abs(dy)*1.25?'h':'v';if(WK.mode==='h')WK.el.style.transition='none'}
 if(WK.mode!=='h')return;
 WK.dx=dx;WK.el.style.transform='translate3d('+(dx*.55)+'px,0,0)';WK.el.style.opacity=String(1-Math.min(.55,Math.abs(dx)/260));
 WK.s.push([Date.now(),t.clientX]);if(WK.s.length>6)WK.s.shift()},{passive:true});
function wkEnd(e){
 if(!WK.on)return;var g=WK;WK={on:0};
 if(g.mode!=='h')return;
 var v=0,n=g.s.length;if(n>1&&e.type==='touchend'){var a=g.s[Math.max(0,n-3)],b=g.s[n-1];v=(b[1]-a[1])/Math.max(1,b[0]-a[0])}
 var go=e.type==='touchend'&&(Math.abs(g.dx)>50||(Math.abs(v)>.4&&Math.abs(g.dx)>20&&(v<0)===(g.dx<0)));
 if(go){goDay(sel+(g.dx<0?7:-7));if(g.el.isConnected)wkReset(g.el)}else wkReset(g.el)}
document.addEventListener('touchend',wkEnd,{passive:true});
document.addEventListener('touchcancel',wkEnd,{passive:true});
function pgEnd(e){
 if(!PG.on)return;var g=PG;PG={on:0};
 if(g.mode!=='h'||!g.tr.isConnected)return;
 var v=0,n=g.s.length;if(n>1&&e.type==='touchend'){var a=g.s[Math.max(0,n-3)],b=g.s[n-1];v=(b[1]-a[1])/Math.max(1,b[0]-a[0])}
 var dir=g.dx<0?1:-1,go=e.type==='touchend'&&(Math.abs(g.dx)>g.W*.28||(Math.abs(v)>.4&&Math.abs(g.dx)>24&&(v<0)===(g.dx<0)));
 if(go)slideTo(dir,g.tr,g.pg,g.W);else snapBack(g.tr,g.pg,g.W)}
document.addEventListener('touchend',pgEnd,{passive:true});
document.addEventListener('touchcancel',pgEnd,{passive:true});
