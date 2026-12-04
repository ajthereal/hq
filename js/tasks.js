function normPart(p,dated){p=String(p||'').toLowerCase().trim();if(p==='morning'||p==='afternoon'||p==='evening')return p;return dated?'morning':undefined}
var idSeq=0;function normTask(r){var dd=r.date?dn(r.date):null;if(dd==null&&typeof r.day==='string'&&/[-\s]/.test(r.day))dd=dn(r.day);return {id:Number(r.id)||(Date.now()+(idSeq++)),t:r.t,day:dd!=null?dd:(r.day===''||r.day==null||isNaN(Number(r.day)))?null:Number(r.day),part:normPart(r.part,dd!=null||(r.day!==''&&r.day!=null&&!isNaN(Number(r.day)))),dur:r.dur||undefined,at:r.at||undefined,ic:r.ic||'spark',c:r.c||'sand',ev:r.ev||undefined,go:r.go||undefined,done:r.done===true||/^(true|1|yes)$/i.test(String(r.done==null?'':r.done).trim())}}
function pushTasks(){if(!CFG.url)return;setSync('idle');fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:CFG.token,name:'tasks',rows:tasks})}).then(function(r){return r.json()}).then(function(j){setSync(j.ok?'ok':'err')}).catch(function(){setSync('err')})}
var TGL=[];try{TGL=JSON.parse(localStorage.getItem('hq-tglog')||'[]')}catch(e){}
function pullTg(){getTab('tglog').then(function(j){if(j.error||!j.rows)return;TGL=j.rows.slice(-20);try{localStorage.setItem('hq-tglog',JSON.stringify(TGL))}catch(e){}}).catch(function(){})}
function tgSub(){var l=TGL[TGL.length-1];if(!l)return 'Not set up yet';if(l.status==='failed')return 'Last send failed, tap to see why';return 'Last: '+l.kind+' '+(l.status==='quiet'?'skipped, on track':'sent')+', '+String(l.time).slice(5).replace(' ',' at ')}
function tgSheet(){var l=TGL[TGL.length-1],fail=l&&l.status==='failed';
 sheet('<h3>Telegram reminders</h3>'+(l?'<p class="meta" style="margin:0">'+(fail?'The last '+esc(l.kind)+' message did not go out ('+esc(l.time)+'). '+esc(l.note||'No reason given.')+' Open Apps Script and run telegramSetup again.':'Working. Last: '+esc(l.kind)+' '+(l.status==='quiet'?'skipped because you were on track':'sent')+' at '+esc(String(l.time).slice(11))+'.')+'</p>':'')+'<p class="meta" style="margin:0">Morning plan around 06:45. Midday check around 13:00, only if you are behind. Evening wrap around 20:30, only if something is left.</p>'+(l?'':'<p class="meta" style="margin:0">To turn it on: make a bot with @BotFather in Telegram, tap Start in your new bot, then add telegram.gs from the HQ repo to your Apps Script, paste the bot token on line 6 and run telegramSetup.</p>')+'<button class="btn alt" data-close="1">Close</button>')}
var PTAT=0,PTNAMES=['tglog','people','top3','touchlog','lists','listmembers','purchases','evdone','results','tasks','teamhist','habits','habitlog','content','pipeline','pipelinestatus','trips','tripticks','teamdata','treenodes','journaldraft','books','bookprog','booknotes'];
/* one batch read for every whole-tab pull (old Apps Script: falls back to one GET per tab). Skipped when the last pull began under 30 s ago, unless forced. */
function pullTasks(force){if(!CFG.url)return;if(!force&&Date.now()-PTAT<30000)return;PTAT=Date.now();
 batchRead(PTNAMES.concat(Object.keys(XT))).then(function(){pullTg();pullPeople();pullTop3();pullX();pullEvents();pullHabits();pullContent();pullPipeline();pullBooks();pullTrips();pullTeam();pullGen();pullJournal();getTab('tasks').then(function(j){if(j.error){setSync('err');return}tasks=j.rows.filter(function(r){return r.t}).map(normTask);try{localStorage.setItem('hq-tasks2',JSON.stringify(tasks))}catch(e){}setSync('ok');if(j.rows.some(function(r){return !r.id||r.date}))pushTasks();if(!document.querySelector('.sheet-bg'))renderBg()}).catch(function(){setSync('err')});PRE={}})}
var EV=[];try{EV=JSON.parse(localStorage.getItem('hq-events')||'[]')}catch(e){}
function pullEvents(){if(!CFG.url)return;fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name=events&from='+isoOf(TD-14)+'&to='+isoOf(TD+60)).then(function(r){return r.json()}).then(function(j){if(j.error||!j.rows)return;EV=j.rows;try{localStorage.setItem('hq-events',JSON.stringify(EV))}catch(e){}if(!document.querySelector('.sheet-bg'))renderBg()}).catch(function(){});getTab('teamhist').then(function(j){if(j.error||!j.rows)return;THIST=j.rows.filter(function(r){return r.date&&r.name});try{localStorage.setItem('hq-thist',JSON.stringify(THIST))}catch(e){}if(!document.querySelector('.sheet-bg'))renderBg()}).catch(function(){})}
function hm(s){return s.slice(11,13)+'.'+s.slice(14,16)}
function evOn(d){return EV.filter(function(x){return x.a==='1'?(dn(x.s)<=d&&d<=dn(x.e)):dn(x.s)===d}).sort(function(a,b){return a.s<b.s?-1:1})}
function evTime(x){return x.a==='1'?'All day':hm(x.s)+' → '+hm(x.e)}
function evPart(x){var h=+x.s.slice(11,13);return h<12?'morning':h<17?'afternoon':'evening'}
/* calendar events: a small part-of-day dot and a calendar icon, no tick circle. Tapping the event still marks it done (and again to undo) */
function evRow(x){var d=evIsDone(x);return '<div class="task evt'+(d?' done':'')+'"><span class="evdot" aria-hidden="true"></span><button class="tb" data-evdone="'+esc(evKey(x))+'" aria-pressed="'+d+'" aria-label="'+esc(x.t)+', '+evTime(x)+'. Tap to mark done"><b>'+esc(x.t)+'</b><small>'+ic('cal',13)+' '+evTime(x)+(x.loc?' · '+esc(x.loc.slice(0,40)):'')+'</small></button></div>'}
var HAB=[],HLOG=[];try{HAB=JSON.parse(localStorage.getItem('hq-habits')||'[]');HLOG=JSON.parse(localStorage.getItem('hq-hlog')||'[]')}catch(e){}
function getTab(n){return fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name='+n+(n==='teamdata'||n==='treenodes'?'&days=400':'')).then(function(r){return r.json()})}
function postTab(n,rows){return fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:CFG.token,name:n,rows:rows})}).then(function(r){return r.json()})}
function pullHabits(){if(!CFG.url)return;Promise.all([getTab('habits'),getTab('habitlog')]).then(function(a){if(a[0].error||a[1].error)return;HAB=a[0].rows.filter(function(h){return h.name}).map(function(h,i){h.id=h.id||('h'+i+'-'+h.name.toLowerCase().replace(/[^a-z0-9]+/g,''));return h});HLOG=a[1].rows;try{localStorage.setItem('hq-habits',JSON.stringify(HAB));localStorage.setItem('hq-hlog',JSON.stringify(HLOG))}catch(e){}if(!document.querySelector('.sheet-bg'))renderBg()}).catch(function(){})}
var pushH=null;function saveHlog(){PEND.habitlog=true;try{localStorage.setItem('hq-hlog',JSON.stringify(HLOG))}catch(e){}clearTimeout(pushH);pushH=setTimeout(function(){if(!CFG.url)return;setSync('idle');postTab('habitlog',HLOG).then(function(j){setSync(j.ok?'ok':'err')}).catch(function(){setSync('err')})},600)}
function isoWd(d){return (d+3)%7+1}
function habDue(h,d){var x=String(h.days||'').toLowerCase().replace(/\s/g,'');return !x||x==='daily'||x==='setiap hari'||x.split(',').indexOf(String(isoWd(d)))>-1}
var HLK=null,HLKA=null,HLKN=-1;
/* Set of date|hid, rebuilt when HLOG is replaced or changes length */
function habDone(h,d){if(HLKA!==HLOG||HLKN!==HLOG.length){HLKA=HLOG;HLKN=HLOG.length;HLK={};HLOG.forEach(function(l){HLK[l.date+'|'+l.hid]=1})}return HLK[isoOf(d)+'|'+h.id]===1}
function habStreak(h){var d=TD,n=0;if(!habDone(h,d))d--;for(var i=0;i<400;i++,d--){if(!habDue(h,d))continue;if(habDone(h,d))n++;else break}return n}
function habRow(h,d){var dn_=habDone(h,d),st=habStreak(h),tm=(h.time||'').replace(':','.');
 return '<div class="task'+(dn_?' done':'')+'"><div class="ic '+(h.c||'mint')+'">'+ic(h.ic||'spark',17)+'</div><div class="tb"><b>'+esc(h.name)+'</b><small>'+(tm?tm+' · ':'')+(st?ic('flame',12)+' '+st+(st===1?' day':' days'):'Starts today')+'</small></div><button class="ck" data-hab="'+esc(h.id)+'" data-hday="'+d+'" aria-label="Done"><i>'+ic('check',14)+'</i></button></div>'}
function habPart(h){var x=String(h.part||'').toLowerCase();return /morn/.test(x)?'morning':/noon|lunch/.test(x)?'noon':/even|night/.test(x)?'evening':''}
function toggleHab(el){var id=el.dataset.hab,d=+el.dataset.hday,k=isoOf(d),row=el.closest('.task'),was=HLOG.some(function(l){return l.date===k&&l.hid===id});
 if(was)HLOG=HLOG.filter(function(l){return !(l.date===k&&l.hid===id)});else HLOG.push({date:k,hid:id});saveHlog();
 var all=HAB.filter(function(h){return habDue(h,d)}),left=all.filter(function(h){return !habDone(h,d)}).length;
 if(!was){row.classList.add('done','pop');burst(row.querySelector('.ck i'),false);haptic(false);setTimeout(function(){render(true);if(!left){haptic(true);toast('All habits done today');var f=$('#spk');f&&burst(f,true)}},REDUCE?0:560)}
 else{row.classList.remove('done','pop');haptic(false);setTimeout(function(){render(true)},120)}}
var RAW=[];try{RAW=JSON.parse(localStorage.getItem('hq-people')||'[]')}catch(e){}
var PPULLED=false;
/* Top 3 people: picked once per day and then fixed, so ticked people stay (done) and nobody new is added. Picks live in the Sheet tab top3 (date, pid, why, kind, ft). */
var T3=[];try{T3=JSON.parse(localStorage.getItem('hq-top3')||'[]')}catch(e){}
function saveTop3(){PEND.top3=true;try{localStorage.setItem('hq-top3',JSON.stringify(T3))}catch(e){}if(!CFG.url)return;setSync('idle');postTab('top3',T3).then(function(j){setSync(j.ok?'ok':'err')}).catch(function(){setSync('err')})}
function pullTop3(){if(!CFG.url)return;getTab('top3').then(function(j){if(j.error||!j.rows)return;T3=j.rows.filter(function(r){return r.date&&r.pid});try{localStorage.setItem('hq-top3',JSON.stringify(T3))}catch(e){}if(!document.querySelector('.sheet-bg'))renderBg()}).catch(function(){})}
var pushP=null;
/* dates are text yyyy-mm-dd; rows that were typed as real dates in the Sheet come back like "Tue Oct 13 2026 00:00:00 GMT+0700", read those too */
var DNMON=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function dn(s){s=String(s||'');var m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return Math.floor(Date.UTC(+m[1],+m[2]-1,+m[3])/864e5);
 m=s.match(/^(?:[A-Za-z]{3},? )?([A-Za-z]{3}) (\d{1,2}),? (\d{4})/);if(m){var i=DNMON.indexOf(m[1].toLowerCase());if(i>-1)return Math.floor(Date.UTC(+m[3],i,+m[2])/864e5)}return null}
function dIso(s){var d=dn(s);return d==null?'':isoOf(d)}
function isoOf(d){return new Date(d*864e5).toISOString().slice(0,10)}
function buildPeople(){if(!CFG.url)return;people=RAW.map(function(r,i){if(!r.id)r.id=String(r.name||'p').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+i;var nx=dn(r.nextDate),lc=dn(r.lastContact),lo=dn(r.lastOrder);return {id:i,n:String(r.name||'').trim()||'No name',st:r.stage,next:nx==null?null:nx-TD,last:lc==null?9999:TD-lc,ord:lo==null?null:TD-lo,note:r.nextAction||r.notes||'',tags:r.tags||'',phone:normPhone(r.phone),ig:normIg(r.ig),raw:r}})}
function savePeople(){PEND.people=true;try{localStorage.setItem('hq-people',JSON.stringify(RAW))}catch(e){lsFull()}buildPeople();clearTimeout(pushP);pushP=setTimeout(function(){if(!CFG.url)return;setSync('idle');fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:CFG.token,name:'people',rows:RAW})}).then(function(r){return r.json()}).then(function(j){setSync(j.ok?'ok':'err')}).catch(function(){setSync('err')})},800)}
function pullPeople(){if(!CFG.url)return;getTab('people').then(function(j){if(j.error||!j.rows||!j.rows.length)return;RAW=j.rows;try{localStorage.setItem('hq-people',JSON.stringify(RAW))}catch(e){}buildPeople();PPULLED=true;if(!document.querySelector('.sheet-bg')&&!pq)renderBg()}).catch(function(){})}
function saveTasks(){PEND.tasks=true;try{localStorage.setItem('hq-tasks2',JSON.stringify(tasks))}catch(e){}clearTimeout(pushT);pushT=setTimeout(pushTasks,600)}
var WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
/* ---------- contact log, lists, purchases (extra Sheet tabs) ---------- */
var TLOG=[],LISTS=[],LM=[],PUR=[],EVD=[],RES=[],LOADED={},DIRTY=persisted('hq-dirty');
try{TLOG=JSON.parse(localStorage.getItem('hq-tlog')||'[]');LISTS=JSON.parse(localStorage.getItem('hq-lists')||'[]');LM=JSON.parse(localStorage.getItem('hq-lm')||'[]');PUR=JSON.parse(localStorage.getItem('hq-pur')||'[]');EVD=JSON.parse(localStorage.getItem('hq-evd')||'[]');RES=JSON.parse(localStorage.getItem('hq-res')||'[]')}catch(e){}
var XT={touchlog:['hq-tlog',function(){return TLOG},function(r){TLOG=r}],lists:['hq-lists',function(){return LISTS},function(r){LISTS=r}],listmembers:['hq-lm',function(){LM.forEach(function(m){['done','doneDate','tid','plc','pnd'].forEach(function(k){if(m[k]==null)m[k]=''})});return LM},function(r){LM=r}],purchases:['hq-pur',function(){return PUR},function(r){PUR=r}],evdone:['hq-evd',function(){return EVD},function(r){EVD=r}],results:['hq-res',function(){return RES},function(r){RES=r}]};
var XPT={};
/* saveX waits 1.5 s per tab so a run of taps is one write; DIRTY is set at once (kept on the device, so an unsent change is sent on the next start), and a pending write goes out when the page is hidden */
function saveX(n){var x=XT[n];try{localStorage.setItem(x[0],JSON.stringify(x[1]()))}catch(e){lsFull()}
 if(!CFG.url)return;DIRTY[n]=true;
 if(!LOADED[n]){toast('Not in the Sheet yet, '+n+' has not loaded. I will try again later');return 0}
 clearTimeout(XPT[n]);XPT[n]=setTimeout(function(){xSend(n)},1500)}
function xSend(n){XPT[n]=0;var x=XT[n];setSync('idle');postTab(n,x[1]()).then(function(j){if(j.ok){DIRTY[n]=false;setSync('ok')}else{DIRTY[n]=true;setSync('err');toast('Could not save '+n+' to the Sheet, still safe on this device')}}).catch(function(){DIRTY[n]=true;setSync('err');toast('Could not save '+n+'. Check your connection, your data is still safe on this device')})}
document.addEventListener('visibilitychange',function(){if(!document.hidden)return;Object.keys(XPT).forEach(function(n){if(XPT[n]){clearTimeout(XPT[n]);xSend(n)}})});
function pullX(){if(!CFG.url)return;Object.keys(XT).forEach(function(n){getTab(n).then(function(j){if(j.error||!j.rows)return;LOADED[n]=true;if(DIRTY[n]){saveX(n);return}XT[n][2](j.rows);try{localStorage.setItem(XT[n][0],JSON.stringify(j.rows))}catch(e){}if(!document.querySelector('.sheet-bg')&&!pq)renderBg()}).catch(function(){})})}
/* ---------- Family Health ----------
   Child reference: WHO 2007 growth reference for 5-19 years (public LMS tables, months 60-228).
   Names, birth dates and measurements live only in the Google Sheet tabs healthpeople, healthlog, healthvisits, never in this repo. */
