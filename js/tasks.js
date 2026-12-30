function normPart(p,dated){p=String(p||'').toLowerCase().trim();if(p==='morning'||p==='afternoon'||p==='evening')return p;return dated?'morning':undefined}
/* rows some tool once wrote in the wrong columns: a date in id, the title in t, a name in day. They get a fixed id made from those two, so every read and merge sees the same task */
function shiftId(r){if(!r||!r.t||!isNaN(Number(r.id))||dn(r.id)==null)return 0;var s=r.id+'|'+r.t,h=2166136261;for(var i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return 9e14+(h>>>0)}
var idSeq=0;function normTask(r){var sh=shiftId(r);if(sh)return {id:sh,t:r.t,day:dn(r.id),part:'morning',ic:'spark',c:'sand',done:false};var dd=r.date?dn(r.date):null;if(dd==null&&typeof r.day==='string'&&/[-\s]/.test(r.day))dd=dn(r.day);return {id:Number(r.id)||(Date.now()+(idSeq++)),t:r.t,day:dd!=null?dd:(r.day===''||r.day==null||isNaN(Number(r.day)))?null:Number(r.day),part:normPart(r.part,dd!=null||(r.day!==''&&r.day!=null&&!isNaN(Number(r.day)))),dur:r.dur||undefined,at:r.at||undefined,ic:r.ic||'spark',c:r.c||'sand',ev:r.ev||undefined,go:r.go||undefined,done:r.done===true||/^(true|1|yes)$/i.test(String(r.done==null?'':r.done).trim())}}
function pushTasks(){if(!CFG.url)return;setSync('idle');fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:CFG.token,name:'tasks',rows:tasks})}).then(function(r){return r.json()}).then(function(j){setSync(j.ok?'ok':'err')}).catch(function(){setSync('err')})}
var PTAT=0,PTNAMES=['people','crmday','crmcfg','touchlog','lists','listmembers','purchases','evdone','results','tasks','teamhist','habits','habitlog','trips','tripticks','teamdata','treenodes'];
/* one batch read for every whole-tab pull (old Apps Script: falls back to one GET per tab). Skipped when the last pull began under 2 min ago, unless forced (opening the app always forces it). */
function pullTasks(force){if(!CFG.url)return;if(!force&&Date.now()-PTAT<120000)return;PTAT=Date.now();
 batchRead(PTNAMES.concat(Object.keys(XT))).then(function(){pullPeople();pullCloserDay();pullCloserCfg();pullX();pullEvents();pullHabits();pullTrips();pullTeam();pullGen();getTab('tasks').then(function(j){if(j.error){setSync('err');return}tasks=j.rows.filter(function(r){return r.t}).map(normTask);try{localStorage.setItem('hq-tasks2',JSON.stringify(tasks))}catch(e){}setSync('ok');if(j.rows.some(function(r){return !r.id||r.date||shiftId(r)}))pushTasks();if(!document.querySelector('.sheet-bg'))renderBg()}).catch(function(){setSync('err')});PREB={}})}
var EV=[];try{EV=JSON.parse(localStorage.getItem('hq-events')||'[]')}catch(e){}
function pullEvents(){if(!CFG.url)return;fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name=events&from='+isoOf(TD-14)+'&to='+isoOf(TD+60)).then(function(r){return r.json()}).then(function(j){if(j.error||!j.rows)return;EV=j.rows;try{localStorage.setItem('hq-events',JSON.stringify(EV))}catch(e){}if(!document.querySelector('.sheet-bg'))renderBg()}).catch(function(){});getTab('teamhist').then(function(j){if(j.error||!j.rows)return;THIST=j.rows.filter(function(r){return r.date&&r.name});try{localStorage.setItem('hq-thist',JSON.stringify(THIST))}catch(e){}if(!document.querySelector('.sheet-bg'))renderBg()}).catch(function(){})}
function hm(s){return s.slice(11,13)+'.'+s.slice(14,16)}
function evOn(d){return EV.filter(function(x){return x.a==='1'?(dn(x.s)<=d&&d<=dn(x.e)):dn(x.s)===d}).sort(function(a,b){return a.s<b.s?-1:1})}
function evTime(x){return x.a==='1'?'All day':hm(x.s)+' → '+hm(x.e)}
function evPart(x){var h=+x.s.slice(11,13);return h<12?'morning':h<17?'afternoon':'evening'}
/* calendar events: a small part-of-day dot and a calendar icon, no tick circle. Tapping the event still marks it done (and again to undo) */
function evRow(x){var d=evIsDone(x);return '<div class="task evt'+(d?' done':'')+'"><span class="evdot" aria-hidden="true"></span><button class="tb" data-evdone="'+esc(evKey(x))+'" aria-pressed="'+d+'" aria-label="'+esc(x.t)+', '+evTime(x)+'. Tap to mark done"><b>'+esc(x.t)+'</b><small>'+ic('cal',13)+' '+evTime(x)+(x.loc?' · '+esc(x.loc.slice(0,40)):'')+'</small></button></div>'}
var HAB=[],HLOG=[];try{HAB=JSON.parse(localStorage.getItem('hq-habits')||'[]');HLOG=JSON.parse(localStorage.getItem('hq-hlog')||'[]')}catch(e){}
/* tail: only the last rows of an append-only tab (an older Apps Script ignores it and sends the whole tab) */
function getTab(n,tail){return fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name='+n+(n==='teamdata'||n==='treenodes'?'&days=400':'')+(tail?'&tail='+tail:'')).then(function(r){return r.json()})}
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
/* Today's people are picked by Closer (tab crmday, one row, written only by Closer): HQ reads it and never writes it.
   crmcfg is Closer's settings (reorder window and so on), read only, so both apps agree on who is still waiting */
var CDAY=null,CDAYREAD=false,CDAYERR='',CDAYAT=0,CCFG=[];
try{CDAY=JSON.parse(localStorage.getItem('hq-crmday')||'null');CCFG=JSON.parse(localStorage.getItem('hq-crmcfg')||'[]')}catch(e){}
function pullCloserDay(){if(!CFG.url)return;CDAYAT=Date.now();
 getTab('crmday').then(function(j){
  if(j.error||!Array.isArray(j.rows))throw new Error(syncReason(j)||'Apps Script answered '+(j.error||'without the tab')+'.');
  var d=CL.dayRow(j.rows);if(!d&&j.rows.length)throw new Error('The crmday row in the Sheet is not readable.');
  CDAY=d?d.state:null;CDAYREAD=true;CDAYERR='';try{localStorage.setItem('hq-crmday',JSON.stringify(CDAY))}catch(e){}
 }).catch(function(e){CDAYERR=e&&e.name!=='Error'?'The Sheet could not be reached.':String(e&&e.message||e).slice(0,140)}).then(function(){if(!document.querySelector('.sheet-bg'))renderBg()})}
function pullCloserCfg(){if(!CFG.url)return;getTab('crmcfg').then(function(j){if(j.error||!j.rows)return;CCFG=j.rows;try{localStorage.setItem('hq-crmcfg',JSON.stringify(CCFG))}catch(e){}if(!document.querySelector('.sheet-bg'))renderBg()}).catch(function(){})}
/* back from Closer: read its list again at once, the full reload above waits 2 minutes between runs */
document.addEventListener('visibilitychange',function(){if(!document.hidden&&CFG.url&&typeof CL!=='undefined'&&Date.now()-CDAYAT>5000)pullCloserDay()});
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
var TLOG=[],LISTS=[],LM=[],PUR=[],EVD=[],RES=[],LOADED={},DIRTY=persisted('hq-dirty',mgKeep);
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
