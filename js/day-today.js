/* Daylight Today: what is next, who to message, how it went, closing the day, and everything below the bands.
   The rules are in day-logic.js and closer-logic.js; this file reads HQ's data and draws. */

/* ---------- data ---------- */
/* Closer's model over HQ's arrays: built again only when an array is replaced or changes length, never per tap */
function dyModel(){
 var k=[people,RAW,RAW.length,TLOG,TLOG.length,PUR,PUR.length,TDATA,TD],o=DY.cache;
 if(o.k&&k.every(function(x,i){return x===o.k[i]}))return o.M;
 DY.cache={k:k,M:CL.model({people:RAW,touchlog:TLOG,purchases:PUR,teamdata:TDATA,stagelog:[],crmcfg:[]},isoOf(TD))};
 return DY.cache.M}
function dyEvents(day){return evOn(day).filter(function(x){return x.a!=='1'})}
function dyWho(){var a=dyJson('hq-who',null);return a&&a.who&&a.never?a:{who:{},never:{}}}
/* evKey -> {pid, ask} for one day's events */
function dyMatch(M,day){
 var ans=dyWho(),list=dyEvents(day),key=day+JSON.stringify([ans,list]),C=DY.cache.match||(DY.cache.match={});
 if(C[key])return C[key];
 /* "TRME - Name" is about Name. The word "meet" lets a first name count, as it does for "coffee with ..." */
 var ad=list.map(function(x){var t=dyTitle(x.t);return {s:x.s,e:x.e,a:x.a,loc:x.loc,t:t.kind?t.name+' meet':x.t}});
 var r=CL.matchEvents(ad,day===TD?M:Object.assign({},M,{today:isoOf(day)}),ans),out={meetings:r.meetings,ev:{}};
 list.forEach(function(x,i){var t=ad[i].t,at=String(x.s).slice(11,16),
  m=r.meetings.filter(function(y){return y.title===t.trim()&&y.time===at})[0],q=r.ask.filter(function(y){return y.title===t.trim()})[0];
  out.ev[evKey(x)]={pid:m?m.pid:'',ask:q||null}});
 return C[key]=out}
function dyPerson(match,ev){var m=match.ev[evKey(ev)];return m&&m.pid?byPid(m.pid)||null:null}
function dyWent(){return dyJson('hq-went',{})}
/* the answer given for an event, from this device or from the note on its evdone row */
function dyAnswered(key){
 var w=dyWent()[key];if(w)return w;
 var d=EVD.filter(function(x){return x.id===key&&x.note})[0];return d?{label:d.note}:null}
/* ended meetings still to be asked about: every consult, whoever it is with; other meetings only with a known person */
function dyPending(match,day,upTo){
 return dyTimed(dyEvents(day)).filter(function(x){
  if(x.b>upTo||dyAnswered(evKey(x.ev)))return false;
  return !!dyConsult(x.ev.t)||(!!dyPerson(match,x.ev)&&!evIsDone(x.ev))})}

/* people to message: Closer's picks for the day, meetings left out (they are asked about instead) */
function dyQueue(M,match){
 if(!M.people.length)return null;
 var key=JSON.stringify(match.meetings),C=DY.cache;
 if(C.q&&C.qk===key)return C.q;
 var stored=DY.day||dyJson('hq-day',null),s=CL.syncDay(M,stored,{n:10,meetings:match.meetings});
 /* the picks are fixed once made from today's read of the Sheet, or when that read is not coming */
 if(s&&(PPULLED||(stored&&stored.date===M.today)||!navigator.onLine||!inGrace())){DY.day=s;dyStore('hq-day',JSON.stringify(s))}
 var v=CL.dayView(M,s),q={open:[],done:[],cat:{}};
 v.list.forEach(function(x){if(x.g==='meet'||!x.p)return;if(x.status==='done')q.done.push(x);else if(byPid(x.id))q.open.push(x)});
 C.qk=key;return C.q=q}
function dyCats(M){var o={};CL.powerHour(M).forEach(function(x){o[x.id]=x.cat});return o}
function dyStory(M,row){var t=CL.storyOf(M,row).text;return /^Nothing noted yet/.test(t)?'':dyPlain(t)}
/* Closer joins facts with a middle dot; here they read as a sentence */
function dyPlain(t){return String(t).replace(/\s*\u00b7\s*/g,', ')}

/* points: his own volume this month, and what today's TRME meetings could add */
function dyPoints(){
 var ym=isoOf(TD).slice(0,7),v=null,P=null;try{P=pvData()}catch(e){pvWarn(e)}
 if(P&&P.p===ym&&P.m[LKEY['AJ']])v=P.m[LKEY['AJ']].g;else v=CL.gsvFor(TDATA,ym).gsv;
 var poss=dyEvents(TD).filter(function(x){var a=dyAnswered(evKey(x));return dyTitle(x.t).kind==='TRME'&&!(a&&a.label==='Not now')}).length;
 return {v:v,goal:goalMe(),n:poss}}
function dyParts(){var m=dyNow();return m<12*60?['morning','This morning']:m<17*60?['noon','This afternoon']:['evening','This evening']}

/* ---------- pieces ---------- */
function dyBtns(ev,p,main){
 var out=[],place=dyPlace(ev.loc),link=dyLink(ev.loc,ev.t),cls=function(){return 'dy-b'+(out.length?'':' main')};
 if(place)out.push('<a class="'+cls()+'" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(String(ev.loc).trim())+'">Directions</a>');
 if(link)out.push('<a class="'+cls()+'" target="_blank" rel="noopener" href="'+esc(link)+'">Join</a>');
 if(cxIsEvent(ev.t))out.push('<button class="'+cls()+'" data-cls="open">Attendance</button>');
 else if(cxIsPost(ev.t))out.push('<button class="'+cls()+'" data-cls="open" data-v="in">Attendance</button>');
 if(p&&(p.phone||p.ig))out.push('<button class="'+cls()+'" data-dy="msg" data-v="'+esc(pid(p))+'"><span>Message '+esc(CL.bigName(p.raw))+'</span></button>');
 return out.join('')}
function dyAskWho(M,ask,other){
 if(!ask)return '';
 return '<div class="dy-who"><p>Who is it?</p><div>'+ask.ids.slice(0,3).map(function(id){var p=M.byId[id];return '<button data-dy="who" data-k="'+esc(ask.key)+'" data-v="'+esc(id)+'">'+esc(CL.nameOf(p))+'</button>'}).join('')+'<button data-dy="who" data-k="'+esc(ask.key)+'" data-v="none">'+(other||'Someone else')+'</button></div></div>'}
/* who the question is about: known, one of several, or nobody in the list yet */
function dyAbout(C,ev){
 var p=dyPerson(C.match,ev),m=C.match.ev[evKey(ev)];
 return {p:p,ask:!p&&m?m.ask:null,name:dyTitle(ev.t).name}}
function dyNewLine(a){return !a.p&&!a.ask?'<p class="dy-new">Not in your list yet, this adds '+esc(a.name)+'</p>':''}

function dyMeetHero(C){
 var h=C.plan.hero,ev=h.ev,p=dyPerson(C.match,ev),m=C.match.ev[evKey(ev)],story=p?dyStory(C.M,p.raw):'';
 var btns=dyBtns(ev,p);
 var who=!p&&m?dyAskWho(C.M,m.ask):'';
 return '<section class="dy-hero'+(story||btns||who?'':' slim')+' dyc-'+C.plan.colour+'" aria-label="Next"><p class="dy-lead">'+C.plan.lead+'</p><h2 class="dy-name">'+esc(dyTitle(ev.t).name)+'</h2><p class="dy-sub">'+esc(dySub(ev.t,h.a,h.b,ev.loc))+'</p>'+
  (story?'<p class="dy-story">'+esc(story)+'</p>':'')+(btns?'<div class="dy-btns">'+btns+'</div>':'')+who+'</section>'}

function dyFreeHero(C){
 var q=C.q,o='<section class="dy-hero free'+(q&&q.open.length?'':' slim')+' dyc-'+C.plan.colour+'" aria-label="Now"><p class="dy-lead">'+C.plan.lead+'</p>';
 if(q&&q.open.length){
  var names=q.open.slice(0,3).map(function(x){return CL.bigName(x.p)}),n=q.open.length,more=n-names.length;
  o+='<h2 class="dy-names">'+esc(names.join(', '))+'</h2><p class="dy-wait">'+(more?'and '+more+' more ':'')+(n===1?'is':'are')+' waiting to hear from you. About '+Math.max(5,Math.round(n*3/5)*5)+' minutes.</p>'+
   '<div class="dy-btns"><button class="dy-b main" data-dy="queue"><span>Start with '+esc(names[0])+'</span></button></div>';
 }else if(q)o+='<h2 class="dy-names">'+(q.done.length?'Everyone has heard from you today.':'No one is waiting today.')+'</h2>';
 var rcp=C.now>=360&&dyTimed(dyEvents(TD)).some(function(x){return x.a>C.now&&cxIsEvent(x.ev.t)});
 return o+(rcp?'<div class="dy-btns"><button class="dy-b" data-cls="open">Attendance</button></div>':'')+'</section>'}

function dyAnsBtns(ev,long){
 var k=esc(evKey(ev));
 return dyAnswers(ev.t).map(function(x){return '<button data-dy="ans" data-k="'+k+'" data-w="'+x[0]+'">'+(long?x[2]+dySvg('right',20,2.2):x[1])+'</button>'}).join('')}
function dyAskBlock(C){
 var x=C.pend[0];if(!x)return '';
 var a=dyAbout(C,x.ev);
 return '<section class="dy-ask dyc-noon"><h2>How did it go with '+esc(a.name)+'?</h2>'+(a.ask?dyAskWho(C.M,a.ask,'New person'):'<div class="dy-three">'+dyAnsBtns(x.ev)+'</div>'+dyNewLine(a))+'</section>'}

function dyBands(C){
 var B=C.plan.bands,pad=wide(),n=DY.all||B.length<=5?B.length:5;
 var h=B.slice(0,n).map(function(x,i){var s=dyBandSize(i,pad),t=x.free?null:dyTitle(x.ev.t),
  name=x.free?dyGapLabel(x.b-x.a):t.name,note=x.free?(C.q&&C.q.open.length?C.q.open.length+' to message':''):t.kind;
  return '<button class="dy-band dyc-'+x.colour+'" style="height:'+s.h+'px" data-dy="'+(x.free?(note?'queue':'add'):'band')+'"'+(x.free?'':' data-k="'+esc(evKey(x.ev))+'"')+'><span class="t">'+dyClock(x.a)+'</span><span class="n" style="font-size:'+s.size+'px">'+esc(name)+'</span>'+(note?'<span class="r">'+esc(note)+'</span>':'')+'</button>'}).join('');
 if(B.length>n)h+='<button class="dy-moreb" data-dy="more">'+(B.length-n)+' more</button>';
 return h}

function dyStrip(C,title,right){
 var sync=dySyncText();
 var k=C.plan.state!=='close'&&C.pend[0]?dyPrevKey('noon'):C.plan.strip;
 return '<header class="dy-strip dyc-'+k+'"><h1>'+title+'</h1><div class="dy-right"><button class="dy-sync" id="dysync" data-act="menu"'+(sync?'':' hidden')+'>'+sync+'</button><span id="dyended" class="dy-ended"'+(sync?' hidden':'')+'>'+right+'</span></div></header>'}
var DY_SHORT={started:'started',thinking:'thinking',notnow:'not now',well:'met',soon:'follow up',missed:'did not happen'};
/* the last thing that ended, unless it is the one being asked about */
function dyEnded(C){
 var ask=C.pend.map(function(y){return evKey(y.ev)}),x=C.plan.ended.filter(function(y){return ask.indexOf(evKey(y.ev))<0}).pop();
 if(!x)return '';
 var a=dyAnswered(evKey(x.ev));
 return dySvg('check',17,2.4)+'<span>'+esc(dyTitle(x.ev.t).name+(a&&a.what?' '+DY_SHORT[a.what]:''))+'</span>'}

/* ---------- close the day ---------- */
function dyNoted(C){
 var day=C.cday,iso=isoOf(day),L=[],mtg={};
 TDATA.forEach(function(r){if(r.type==='mtg'&&dIso(r.period)===iso){try{mtg[r.scope]=JSON.parse(r.note).length}catch(e){}}});
 var ticked=clsCameCount(iso);if(ticked)mtg.rcp=Math.max(mtg.rcp||0,ticked);
 dyTimed(dyEvents(day)).forEach(function(x){
  if(day===TD&&x.b>C.now)return;
  var a=dyAnswered(evKey(x.ev)),name=dyTitle(x.ev.t).name;
  if(a)L.push([name,a.label]);
  else if(dyConsult(x.ev.t))return;
  else if(!dyPerson(C.match,x.ev)){var s=name.toLowerCase().replace(/\W/g,''),came=mtg[s];L.push([name,came?came+' came':evIsDone(x.ev)?'Done':dyClock(x.a)])}
  else if(evIsDone(x.ev))L.push([name,'Done'])});
 var seen={};TLOG.forEach(function(t){if(dIso(t.date)===iso&&!(t.type==='Met'&&t.method==='Met in person'))seen[t.pid]=1});
 var n=Object.keys(seen).length;if(n)L.push([n+(n===1?' person':' people'),'Messaged']);
 var d=tasks.filter(function(t){return t.day===day&&t.done}).length;if(d)L.push([d+(d===1?' task':' tasks'),'Done']);
 return L.length?'<h2>Already noted</h2><ul>'+L.map(function(r){return '<li><span>'+esc(r[0])+'</span><span>'+esc(r[1])+'</span></li>'}).join('')+'</ul>':''}
function dyClosePage(C){
 var x=C.pend[0],h='<section class="dy-closing dyc-night">';
 if(x){var kind=dyConsult(x.ev.t),t=dyTitle(x.ev.t),who=dyAbout(C,x.ev);
  h+='<p class="dy-lead">'+esc(kind?kind+' consult':t.kind||'Meeting')+' at '+dyClock(x.a)+'</p><h2 class="dy-name">'+esc(t.name)+'</h2><p class="dy-q">How did it go?</p>'+
   (who.ask?dyAskWho(C.M,who.ask,'New person'):'<div class="dy-answers">'+dyAnsBtns(x.ev,1)+'</div>'+dyNewLine(who));
 }else{
  var j=jrCur();
  if(j)h+='<p class="dy-lead">Journal for '+(dIso(j.date)===isoOf(TD)?'today':'yesterday')+'</p><p class="dy-draft">'+esc(j.draft)+'</p><div class="dy-answers"><button data-jr="ok">Save it'+dySvg('right',20,2.2)+'</button><button data-jr="edit">Edit'+dySvg('right',20,2.2)+'</button></div>';
  else h+='<h2 class="dy-done">That was today.</h2>'}
 return h+'<div class="dy-noted">'+dyNoted(C)+'<a class="dy-talk" href="'+LOG_URL+'" target="_blank" rel="noopener">'+dySvg('mic',22)+'Talk it through with Claude instead</a></div></section>'}

/* ---------- below the bands ---------- */
function dyHabits(){
 var part=dyParts()[0],due=HAB.filter(function(h){return habDue(h,TD)}),now=due.filter(function(h){var p=habPart(h);return !p||p===part});
 if(!due.length)return '';
 var rest=due.filter(function(h){return now.indexOf(h)<0}),L=DY.hmore?now.concat(rest):now;
 var h=L.length?'<div class="dy-habits'+(L.length<=3?' few':'')+'" role="group" aria-label="Habits">'+L.map(function(h){return '<button class="dy-hab" data-dy="hab" data-v="'+esc(h.id)+'" aria-label="'+esc(h.name)+'" aria-pressed="'+habDone(h,TD)+'"><span class="dy-ring">'+dySvg('check',16,2.6)+'</span>'+esc(dyHabLabel(h.name))+'</button>'}).join('')+'</div>':'';
 /* the other parts of the day stay one tap away */
 return h+(rest.length?'<button class="dy-rest" data-dy="hmore" aria-expanded="'+!!DY.hmore+'">'+(DY.hmore?'Fewer habits':rest.length+' more '+(rest.length===1?'habit':'habits'))+'</button>':'')}
function dyPointsBlock(){
 var P=dyPoints(),mon=RMN[+isoOf(TD).slice(5,7)-1],poss=P.n*1000,left=daysLeft(),done=P.v&&P.goal?Math.min(100,P.v/P.goal*100):0,pale=P.goal?Math.min(100-done,poss/P.goal*100):0;
 var right=poss?num(poss)+' possible today':left+(left===1?' day left':' days left'),words=['','Today’s consult','Today’s two consults','Today’s three consults'][P.n]||'Today’s '+P.n+' consults';
 return '<button class="dy-points" data-dytab="team"><span class="l"><span>'+(P.v==null?'No points for '+mon+' yet':num(P.v)+' of '+num(P.goal)+' points')+'</span><span>'+(wide()?left+(left===1?' day left':' days left'):right)+'</span></span><span class="dy-bar">'+(done?'<i style="width:'+Math.max(done,1.6)+'%"></i>':'')+(pale?'<b style="width:'+pale+'%"></b>':'')+'</span>'+(poss?'<small>'+words+' could add about '+num(poss)+'.</small>':'')+'</button>'}
function dyTaskRow(t){
 var late=t.day!==null&&t.day<TD,meta=late?'since '+dateOf(t.day).getUTCDate()+' '+MON[dateOf(t.day).getUTCMonth()]:t.at?t.at.replace('.',':'):t.ev?t.ev.slice(0,5).replace('.',':'):'';
 return '<div class="dy-row"><button class="dy-tick" data-dy="tick" data-v="'+t.id+'" aria-pressed="'+!!t.done+'" aria-label="Done: '+esc(t.t)+'"><span class="dy-ring">'+dySvg('check',16,2.6)+'</span></button><button class="dy-txt" data-open="'+t.id+'">'+esc(t.t)+'</button>'+(meta?'<span class="dy-meta">'+esc(meta)+'</span>':'')+'</div>'}
/* a To do row that is not a task: tick (optional) on the left, words, a short note or a small button on the right */
function dyRow(tick,txt,tickLabel,right){
 return '<div class="dy-row">'+(tick?'<button class="dy-tick" '+tick+' aria-pressed="false" aria-label="Done: '+esc(tickLabel)+'"><span class="dy-ring">'+dySvg('check',16,2.6)+'</span></button>':'')+txt+(right||'')+'</div>'}
function dyTxt(attr,text){return '<button class="dy-txt" '+attr+'>'+esc(text)+'</button>'}
function dyMeta(s){return s?'<span class="dy-meta">'+esc(s)+'</span>':''}
/* everything the old Today raised for today that is not a task: journal draft, birthdays, TRME check-ins, trip prep, and rows from DYTODO */
function dyExtras(state){
 var rows='',j=state!=='close'&&jrCur();
 if(j)rows+=dyRow('',dyTxt('data-dy="journal"','Journal for '+(dIso(j.date)===isoOf(TD)?'today':'yesterday')+' to check'),'',dySvg('right',20));
 birthdayList().forEach(function(o){var p=o.p;
  rows+=dyRow('','<span class="dy-txt">Birthday '+(o.d===0?'today':o.d===1?'tomorrow':'in '+o.d+' days')+': '+esc(p.n)+'</span>','',p.phone||p.ig?'<button class="dy-small" data-dy="bday" data-v="'+esc(pid(p))+'">Message</button>':'')});
 if(CFG.url)chkList().forEach(function(o){var p=o.p;
  rows+=dyRow('',dyTxt('data-chkin="'+p.id+'|'+o.c.day+'"',p.n+', day '+o.c.day+' check-in'),'',p.phone||p.ig?'<button class="dy-small" data-fwa="'+p.id+'" data-fk="chk'+o.c.day+'" data-ft="Check-in day '+o.c.day+'">Message</button>':'')});
 upTrips().forEach(function(t){(t.prep||[]).forEach(function(p){var id=t.id+':'+p.id;if(TK.indexOf(id)>-1)return;var du=pDue(p);
  if(du.n<=3&&du.n>=-30&&!(p.opens&&dUntil(p.opens.slice(0,10))>0))rows+=dyRow('data-dy="ttick" data-v="'+esc(id)+'"',dyTxt('data-dy="page" data-v="trips"',p.label),p.label,dyMeta(t.name+', '+du.t))})});
 DY.rows={};
 DYTODO.forEach(function(fn){try{(fn()||[]).forEach(function(r){DY.rows[r.id]=r;var v='data-v="'+esc(r.id)+'"';
  rows+=dyRow(r.tick?'data-dy="htick" '+v:'',r.tap?dyTxt('data-dy="htap" '+v,r.text):'<span class="dy-txt">'+esc(r.text)+'</span>',r.text,dyMeta(r.right))})}catch(e){try{console.error(e)}catch(_){}}});
 return rows}
function dyTodo(state){
 var order={morning:0,afternoon:1,evening:2},now=tasks.filter(function(t){return t.day===TD&&!t.done}).sort(function(a,b){return order[a.part]-order[b.part]||String(a.at||'').localeCompare(String(b.at||''))}),
  late=lateTasks().sort(function(a,b){return a.day-b.day}),nod=tasks.filter(function(t){return t.day===null&&!t.done}),rows='';
 var leads=chUnread('leads');
 if(leads)rows+=dyRow('',dyTxt('data-dy="leads"',leads+(leads===1?' new lead':' new leads')),'',dySvg('right',20));
 rows+=dyExtras(state)+now.concat(late).map(dyTaskRow).join('');
 if(nod.length)rows+='<div class="dy-row"><button class="dy-txt" data-dy="nod" aria-expanded="'+DY.nod+'">No date, '+nod.length+'</button></div>'+(DY.nod?nod.map(dyTaskRow).join(''):'');
 return rows?'<h2 class="dy-h">To do</h2>'+rows:''}
function dyEvRows(day){
 return evOn(day).map(function(x){return '<div class="dy-row"><span class="dy-time">'+(x.a==='1'?'All day':x.s.slice(11,16))+'</span><span class="dy-txt">'+esc(x.t)+'</span></div>'}).join('')}
function dyTomorrow(){
 var rows=dyEvRows(TD+1)+tasks.filter(function(t){return t.day===TD+1&&!t.done}).map(dyTaskRow).join('');
 return '<h2 class="dy-h">Tomorrow</h2>'+(rows||'<div class="dy-row"><span class="dy-txt">Nothing yet</span></div>')+'<label class="dy-pick">Another day<input type="date" id="dyday" aria-label="Another day" min="'+isoOf(TD-14)+'"></label>'}
function dyBelow(C){
 var allday=evOn(TD).filter(function(x){return x.a==='1'}),ad=allday.length?'<h2 class="dy-h">All day</h2>'+allday.map(function(x){return '<div class="dy-row"><span class="dy-txt">'+esc(x.t)+'</span></div>'}).join(''):'';
 if(!wide())return '<div class="dy-below">'+dyHabits()+dyPointsBlock()+ad+dyTodo(C.plan.state)+dyTomorrow()+'</div>';
 var q=C.q,wait='';
 if(C.plan.state!=='free'&&q&&q.open.length){var names=q.open.slice(0,3).map(function(x){return CL.bigName(x.p)}),more=q.open.length-names.length;
  wait='<section class="dy-waiting"><h2 class="dy-h">People to message</h2><p>'+esc(names.join(', '))+(more?' and '+more+' more':'')+'. About '+Math.max(5,Math.round(q.open.length*3/5)*5)+' minutes.</p><button data-dy="queue">Start with '+esc(names[0])+'</button></section>'}
 var hab=dyHabits();
 return '<div class="dy-below">'+dyPointsBlock()+wait+ad+dyTodo(C.plan.state)+(hab?'<h2 class="dy-h">'+dyParts()[1]+'</h2>'+hab:'')+dyTomorrow()+'</div>'}

/* ---------- drawing ---------- */
function dyCompute(){
 var now=dyNow(),M=dyModel(),plan=dyPlan(dyEvents(TD),now),close=plan.state==='close';
 /* after midnight the questions are still about the evening before */
 var cday=close&&now<4*60?TD-1:TD,match=dyMatch(M,TD),cm=cday===TD?match:dyMatch(M,cday);
 DY.min=now;
 return {now:now,M:M,plan:plan,match:close?cm:match,cday:cday,q:dyQueue(M,match),pend:dyPending(close?cm:match,cday,cday<TD?1440:now)}}
function dyHtml(){
 var C=dyCompute(),close=C.plan.state==='close',main='',side;
 FR.classList.toggle('dy-close',close);
 if(close){var n=C.pend.length;
  main=dyStrip(C,'Close the day',n?'<span>'+n+(n===1?' question':' questions')+'</span>':'')+dyClosePage(C)}
 else main=dyStrip(C,dyDate(TD),dyEnded(C))+dyAskBlock(C)+(C.plan.state==='meet'?dyMeetHero(C):dyFreeHero(C));
 main+=dyBands(C);
 side=dyBelow(C);
 return wide()?'<div class="dy-main">'+main+'</div><div class="dy-side">'+side+'</div>':'<div class="dy-main">'+main+side+'</div>'}
function dyPaint(keep){
 var app=$('#app'),html=dyHtml(),same=app.classList.contains('dy-today')&&html===DY.html;
 var c=document.querySelector('.dy-strip');
 app.className='app dy-today';
 var y=SC.scrollTop,a=app.querySelector('.wide .dy-main,.dy-main'),b=app.querySelector('.dy-side'),ya=a?a.scrollTop:0,yb=b?b.scrollTop:0;
 if(!same){DY.html=html;app.innerHTML=html;dyFit()}
 SC.scrollTop=keep?y:0;
 if(keep){a=app.querySelector('.dy-main');b=app.querySelector('.dy-side');if(a)a.scrollTop=ya;if(b)b.scrollTop=yb}
 c=app.querySelector('.dy-strip');if(c)dyTheme(getComputedStyle(c).backgroundColor)}
/* long names shrink to two lines (never under 44px); a band drops its note before it cuts the title */
function dyFit(){
 [].forEach.call($('#app').querySelectorAll('.dy-name,.dy-names'),function(n){
  var lines=n.classList.contains('dy-names')?3:2,size=parseFloat(getComputedStyle(n).fontSize),min=lines===3?32:44;
  n.style.overflowWrap='normal';n.style.webkitLineClamp='unset';
  var over=function(){return n.scrollWidth>n.clientWidth+1||n.scrollHeight>parseFloat(getComputedStyle(n).fontSize)*(n.classList.contains('dy-name')?1.2:1.12)*lines+6};
  while(size>min&&over()){size=Math.max(min,size-4);n.style.fontSize=size+'px';if(n.classList.contains('dy-name'))n.style.lineHeight=Math.round(size*1.02)+'px'}
  n.style.overflowWrap='';n.style.webkitLineClamp=''});
 [].forEach.call($('#app').querySelectorAll('.dy-band'),function(b){var n=b.querySelector('.n'),r=b.querySelector('.r');if(r&&n.scrollWidth>n.clientWidth)r.hidden=true});
 /* habits that do not fit on one line go into even columns */
 [].forEach.call($('#app').querySelectorAll('.dy-habits'),function(g){var b=g.children;if(b.length>1&&b[b.length-1].offsetTop>b[0].offsetTop)g.classList.add('even')})}

/* ---------- how did it go: write it, with Undo ---------- */
function dyFindEvent(key){return EV.filter(function(x){return evKey(x)===key})[0]}
function dyAnswer(p,ev,what){
 var key=evKey(ev),iso=isoOf(TD),name=dyTitle(ev.t).name,opt=dyAnswers(ev.t).filter(function(a){return a[0]===what})[0],made='';
 if(!opt)return;
 if(!p){
  if(!CFG.url||!RAW.length){toast(CFG.url?'Your list has not loaded yet. Try again in a moment':'Connect the Sheet first so the answer is saved');return}
  var row=dyNewRow(name,{source:'Calendar'});made=row.id;RAW.push(row);buildPeople();p=byPid(made)}
 var raw=p&&p.raw;if(!raw){toast('Connect the Sheet first so the answer is saved');return}
 var res=dyAnswerSet(raw,what,iso,dyConsult(ev.t));
 var label=opt[2],prev={},e=null;
 Object.keys(res.set).forEach(function(k){prev[k]=raw[k];raw[k]=res.set[k]});
 if(res.touch){e={id:Date.now()+'-'+Math.floor(Math.random()*999),pid:pid(p),date:iso,type:res.touch.type,result:res.touch.result,note:'',method:res.touch.method};TLOG.push(e)}
 var was=EVD.filter(function(d){return d.id===key})[0];
 EVD=EVD.filter(function(d){return d.id!==key});EVD.push({id:key,date:iso,note:label});
 /* yesterday's answers are all this list needs */
 var W=dyWent();Object.keys(W).forEach(function(k){if(k.split('|')[1]<isoOf(TD-7))delete W[k]});
 W[key]={what:what,label:label,name:name};dyStore('hq-went',JSON.stringify(W));
 if(made||Object.keys(res.set).length)savePeople();
 if(e)saveX('touchlog');
 saveX('evdone');haptic(true);render(true);
 toastU(name+': '+label,function(){
  /* the rows may have been read again since: find the person again */
  var now=byPid(pid(p)),r=now&&now.raw||raw;
  Object.keys(prev).forEach(function(k){if(prev[k]===undefined)delete r[k];else r[k]=prev[k]});
  /* the row this answer made goes too */
  if(made)RAW=RAW.filter(function(x){return x.id!==made});
  if(e)TLOG=TLOG.filter(function(x){return x.id!==e.id});
  EVD=EVD.filter(function(d){return d.id!==key});if(was)EVD.push(was);
  var w=dyWent();delete w[key];dyStore('hq-went',JSON.stringify(w));
  if(made||Object.keys(prev).length)savePeople();if(e)saveX('touchlog');saveX('evdone');render(true)})}

/* ---------- message the people waiting, one at a time ---------- */
function dyQueueHtml(){
 var M=dyModel(),q=dyQueue(M,dyMatch(M,TD));
 if(!q||!q.open.length)return '<h3>'+(q&&q.done.length?'Everyone has heard from you today.':'No one is waiting today.')+'</h3><button class="dy-b" data-close="1">Close</button>';
 var left=q.open.filter(function(x){return !DY.skip[x.id]});
 if(!left.length){DY.skip={};left=q.open}
 var x=q.open.filter(function(y){return y.id===DY.pick})[0]||left[0],p=byPid(x.id);DY.pick=x.id;
 var why=dyPlain(CL.dayWhy(M,x.p,dyCats(M)[x.id])),story=dyStory(M,x.p);
 return '<h3>'+esc(CL.bigName(x.p))+'</h3><p><b>'+esc(why)+'</b></p>'+(story&&story!==why?'<p class="soft">'+esc(story)+'</p>':'')+
  (p.phone||p.ig?'<button class="dy-b main" data-dy="send" data-v="'+esc(x.id)+'"><span>Message '+esc(CL.bigName(x.p))+'</span></button>':'')+
  '<button class="dy-b" data-dy="skip" data-v="'+esc(x.id)+'">Later</button><h2 class="dy-h">Everyone today</h2><div>'+
  q.open.concat(q.done).map(function(y){var d=y.status==='done';return '<div class="dy-row">'+(d?'<span class="dy-txt">'+esc(CL.nameOf(y.p))+'</span><span class="dy-meta">Messaged</span>':'<button class="dy-txt" data-dy="pick" data-v="'+esc(y.id)+'">'+esc(CL.nameOf(y.p))+'</button>')+'</div>'}).join('')+'</div>'}
function dyQueueDraw(){var s=document.querySelector('.dy-qs .sheet');if(!s)return;s.innerHTML=dyQueueHtml();s.scrollTop=0}
/* after Message the sheet moves on once he is back in HQ */
function dyHold(){clearTimeout(DY.hold);DY.hold=setTimeout(function(){if(!document.hidden)dyRelease()},1200)}
function dyRelease(){if(!DY.hold)return;clearTimeout(DY.hold);DY.hold=0;dyQueueDraw();render(true)}
window.addEventListener('focus',function(){dyRelease()});
window.addEventListener('pageshow',function(){dyRelease()});

/* ---------- one event, one other day ---------- */
function dyBandSheet(key){
 var ev=dyFindEvent(key);if(!ev)return;
 var M=dyModel(),match=dyMatch(M,TD),p=dyPerson(match,ev),m=match.ev[key],t=dyTitle(ev.t),x=dyTimed([ev])[0],story=p?dyStory(M,p.raw):'',done=evIsDone(ev),place=dyPlace(ev.loc);
 var s=sheet('<h3>'+esc(t.name)+'</h3><p><b>'+esc(dySub(ev.t,x.a,x.b,''))+'</b></p>'+(place?'<p class="soft">'+esc(String(ev.loc).trim())+'</p>':'')+(story?'<p class="soft">'+esc(story)+'</p>':'')+(!p&&m?dyAskWho(M,m.ask):'')+
  dyBtns(ev,p)+'<button class="dy-b" data-dy="mark" data-k="'+esc(key)+'">'+(done?'Mark not done':'Mark done')+'</button><button class="dy-b" data-close="1">Close</button>');
 s.classList.add('dy-sh')}
function dyDaySheet(d){
 var ts=tasks.filter(function(t){return t.day===d}),rows=dyEvRows(d)+ts.map(dyTaskRow).join('');
 var s=sheet('<h3>'+dyDate(d,1)+'</h3><div>'+(rows||'<div class="dy-row"><span class="dy-txt">Nothing on this day</span></div>')+'</div><button class="dy-b" data-close="1">Close</button>');
 s.classList.add('dy-sh')}
document.addEventListener('change',function(e){if(e.target.id!=='dyday')return;var d=dn(e.target.value);e.target.value='';if(d!=null&&dyOn())dyDaySheet(d)});

/* ---------- taps ---------- */
function dyClosest(el){el.closest('.sheet-bg')&&el.closest('.sheet-bg').remove()}
DYACT.msg=function(el){var p=byPid(el.dataset.v);dyClosest(el);if(p&&openWA(p,{type:'Follow-up'}))render(true)};
DYACT.bday=function(el){var p=byPid(el.dataset.v);if(p&&openWA(p,{type:el.dataset.t||'Birthday'}))render(true)};
DYACT.who=function(el){var a=dyWho();a.who[el.dataset.k]=el.dataset.v;
 Object.keys(a.who).forEach(function(k){if(k.slice(0,10)<isoOf(TD-1))delete a.who[k]});
 dyStore('hq-who',JSON.stringify(a));dyClosest(el);render(true)};
DYACT.ans=function(el){var ev=dyFindEvent(el.dataset.k);if(!ev)return;
 var day=dn(ev.s),p=dyPerson(dyMatch(dyModel(),day),ev);
 if(!p&&!dyConsult(ev.t))return;
 dyAnswer(p,ev,el.dataset.w)};
DYACT.hmore=function(){DY.hmore=!DY.hmore;render(true)};
DYACT.ttick=function(el){haptic(false);tickTrip(el.dataset.v);render(true)};
DYACT.htap=function(el){var r=DY.rows[el.dataset.v];if(r&&r.tap)r.tap()};
DYACT.htick=function(el){var r=DY.rows[el.dataset.v];if(r&&r.tick){haptic(false);r.tick();render(true)}};
DYACT.journal=function(){var r=jrCur();if(!r)return;
 var s=sheet('<h3>Journal</h3><p class="dy-draft">'+esc(r.draft)+'</p><button class="dy-b main" data-dy="jok"><span>Save it</span></button><button class="dy-b" data-dy="jedit">Edit</button><button class="dy-b" data-close="1">Close</button>');s.classList.add('dy-sh')};
DYACT.jok=function(el){var r=jrCur();if(r)jrSave(r,r.draft,function(){dyClosest(el)})};
DYACT.jedit=function(el){dyClosest(el);jrEdit()};
DYACT.queue=function(){DY.skip={};DY.pick='';var s=sheet(dyQueueHtml());s.classList.add('dy-sh','dy-qs')};
DYACT.send=function(el){var p=byPid(el.dataset.v);if(p&&openWA(p,{type:'Follow-up',q:1})){DY.pick='';dyHold()}};
DYACT.skip=function(el){DY.skip[el.dataset.v]=1;DY.pick='';dyQueueDraw()};
DYACT.pick=function(el){DY.pick=el.dataset.v;dyQueueDraw()};
DYACT.band=function(el){dyBandSheet(el.dataset.k)};
DYACT.more=function(){DY.all=true;render(true)};
DYACT.nod=function(){DY.nod=!DY.nod;render(true)};
DYACT.leads=function(){ntOpen('chat:leads')};
DYACT.mark=function(el){var k=el.dataset.k,was=EVD.some(function(d){return d.id===k});
 if(was){EVD=EVD.filter(function(d){return d.id!==k});var w=dyWent();delete w[k];dyStore('hq-went',JSON.stringify(w))}else EVD.push({id:k,date:isoOf(TD)});
 haptic(false);saveX('evdone');dyClosest(el);render(true);toast(was?'Marked not done':'Marked done')};
DYACT.hab=function(el){var id=el.dataset.v,k=isoOf(TD),was=HLOG.some(function(l){return l.date===k&&l.hid===id});
 if(was)HLOG=HLOG.filter(function(l){return !(l.date===k&&l.hid===id)});else HLOG.push({date:k,hid:id});
 saveHlog();haptic(false);render(true);
 if(!was&&!HAB.some(function(h){return habDue(h,TD)&&!habDone(h,TD)})){haptic(true);toast('All habits done today')}};
DYACT.tick=function(el){var t=tasks.filter(function(x){return String(x.id)===el.dataset.v})[0];if(!t)return;
 var inSheet=el.closest('.sheet-bg');t.done=!t.done;saveTasks();haptic(false);
 el.setAttribute('aria-pressed',t.done);render(true);
 if(t.done&&!inSheet)toastU('Done: '+t.t.slice(0,40),function(){var n=tasks.filter(function(x){return String(x.id)===String(t.id)})[0];if(n){n.done=false;saveTasks();render(true)}})};
