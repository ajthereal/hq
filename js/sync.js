/* ---- sync with Google Sheet through Apps Script ---- */
var CFG={url:'',token:''};try{CFG=JSON.parse(localStorage.getItem('hq-sync')||'null')||CFG}catch(e){}
var syncState=CFG.url?'idle':'off',pushT=null;
/* ---- sync safety: never overwrite the Sheet with data that was not loaded from it, and say plainly when sync fails ---- */
function persisted(key,on){var o={};try{o=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch(e){}return new Proxy(o,{set:function(t,k,v){t[k]=v;try{localStorage.setItem(key,JSON.stringify(t))}catch(e){}if(on)on(k);return true}})}
/* PEND and DIRTY are kept on the device, so an edit that was not sent yet (offline, or the app was closed too soon) is sent on the next start instead of being overwritten by the older Sheet copy */
var SYNCOK={},PEND=persisted('hq-pend',mgKeep),SERR={};
/* WAT: when the last write of each tab started or ended, WIN: writes still running. A read that began before WAT, or while a write runs, is older than the save and is ignored */
var WAT={},WIN={};
var GUARDKEY={tasks:'hq-tasks2',people:'hq-people',habitlog:'hq-hlog',tripticks:'hq-tticks'};
var HASCACHE={};Object.keys(GUARDKEY).forEach(function(n){try{HASCACHE[n]=localStorage.getItem(GUARDKEY[n])!==null}catch(e){HASCACHE[n]=false}});
/* the sync message shows once (5 s, tap to retry), then steps aside; the small sync dot and the reader footer keep a quiet Offline mark */
var SBSEEN='',SBT=null;
/* one answer for the sync light: off (no Sheet), idle (amber, a request is running), err (red, an error or unsent changes), ok (green) */
var INFL=0,LASTOK=0,WASERR=false;
/* startup grace: for the first 20 s an error stays amber and silent (slow connection), it is retried at 6 s and 14 s, and only a real failure shows red and the banner after that */
var GRACEAT=Date.now();
function inGrace(){return Date.now()-GRACEAT<20000}
function computeSync(){var s='ok';
 try{if(!CFG.url)s='off';else if(INFL>0)s='idle';else if(syncMsg()||Object.keys(PEND).some(function(k){return PEND[k]===true}))s=inGrace()?'idle':'err'}catch(e){s='err'}
 syncState=s;
 if(document.body)document.body.dataset.slight=s;
 syncDotSet(s);
 if(s==='err')WASERR=true;
 else if(s==='ok'&&WASERR){WASERR=false;if(typeof FR!=='undefined'&&FR)toast('Synced')}
 else if(s==='off')WASERR=false;
 return s}
function syncInfo(){var s=computeSync(),m=syncMsg(),t;
 if(s==='off')t='Not connected to a Sheet';
 else if(s==='idle')t='Syncing...';
 else if(s==='err')t='Not synced: '+(m||'some changes have not been sent yet.');
 else{var d=LASTOK?new Date(LASTOK):null;t=d?'Synced, last at '+('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2):'Connected to your Sheet'}
 return {s:s,t:t,code:/^Secret code does not match/.test(m)}}
function syncMsg(){var m='';Object.keys(SERR).forEach(function(k){if(!m&&SERR[k])m=SERR[k]});return m}
function syncMark(){var m=syncMsg(),o=document.getElementById('lboff');if(o)o.textContent=m?(/^Offline/.test(m)?'Offline':'Not synced'):''}
function syncBanner(){var m=syncMsg(),b=document.getElementById('syncbar');syncMark();computeSync();
 if(!m){if(b)b.remove();SBSEEN='';return}
 if(inGrace())return;
 if(m===SBSEEN)return;
 SBSEEN=m;
 if(!b){b=document.createElement('button');b.id='syncbar';b.type='button';b.setAttribute('style','position:absolute;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:45;padding:10px 14px;border:0;border-radius:14px;background:var(--btn);color:var(--btn-ink);font:600 13px/1.35 inherit;text-align:center');b.onclick=function(){clearTimeout(SBT);b.remove();pullTasks(1)};(typeof FR!=='undefined'&&FR?FR:document.body).appendChild(b)}
 b.textContent=m+' Tap to try again.';
 clearTimeout(SBT);SBT=setTimeout(function(){var x=document.getElementById('syncbar');if(x)x.remove()},5000)}
window.addEventListener('online',function(){if(CFG.url)pullTasks(1)});
[6000,14000].forEach(function(ms){setTimeout(function(){if(CFG.url&&INFL===0&&inGrace()&&(syncMsg()||Object.keys(PEND).some(function(k){return PEND[k]===true})))pullTasks(1)},ms)});
setTimeout(function(){syncBanner();computeSync()},Math.max(0,GRACEAT+20000-Date.now())+100);
/* coming back from another app: iOS resumes the page before the network is ready, so the grace window starts again (only if the page was hidden for more than 3 s) */
var HIDAT=0,RESUMET=[];
function pendingSync(){return !!(syncMsg()||Object.keys(PEND).some(function(k){return PEND[k]===true}))}
function appResumed(){
 RESUMET.forEach(clearTimeout);RESUMET=[];
 GRACEAT=Date.now();
 var b=document.getElementById('syncbar');if(b)b.remove();clearTimeout(SBT);SBSEEN='';
 computeSync();
 if(CFG.url)pullTasks();
 [6000,14000].forEach(function(ms){RESUMET.push(setTimeout(function(){if(CFG.url&&INFL===0&&inGrace()&&pendingSync())pullTasks(1)},ms))});
 RESUMET.push(setTimeout(function(){syncBanner();computeSync()},20100))}
document.addEventListener('visibilitychange',function(){
 if(document.visibilityState==='hidden'){HIDAT=Date.now();return}
 if(document.visibilityState==='visible'&&HIDAT&&Date.now()-HIDAT>3000){HIDAT=0;appResumed()}});
window.addEventListener('pageshow',function(e){if(e.persisted&&HIDAT&&Date.now()-HIDAT>3000){HIDAT=0;appResumed()}});
function syncReason(j){if(!j||!j.error)return '';if(j.error==='token')return 'Secret code does not match, data is not synced.';if(j.error==='empty-refused')return 'The Sheet refused an empty save, your data in the Sheet is safe.';if(j.error==='bad-request')return 'Apps Script refused the data. Update the Apps Script from the HQ repo.';if(j.error==='not-loaded')return 'Data has not loaded from the Sheet, so saving is on hold.';if(j.error==='stale')return 'The Sheet changed while saving. HQ will try again.';return 'Sheet error'+(j.message?(': '+String(j.message).slice(0,60)):'')+'.'}
var FLUSH={tasks:function(){pushTasks()},people:function(){savePeople()},habitlog:function(){saveHlog()},tripticks:function(){postTab('tripticks',TK.map(function(x){return {id:x}})).then(function(j){setSync(j.ok?'ok':'err')}).catch(function(){setSync('err')})}};
var _fetch0=window.fetch.bind(window);
/* Sheet reads give up after 15 s (they count as a failure, so retries and the sync light do not hang). Writes and file parts are never aborted. */
function _fetch(u,init){if(!CFG.url||String(u).indexOf(CFG.url)!==0||(init&&init.method&&init.method!=='GET')||/[?&]name=_file/.test(String(u)))return _fetch0(u,init);
 var ac=window.AbortController?new AbortController():null;if(!ac)return _fetch0(u,init);
 var t=setTimeout(function(){ac.abort()},15000),o=Object.assign({},init||{},{signal:ac.signal});
 return _fetch0(u,o).then(function(r){clearTimeout(t);return r},function(e){clearTimeout(t);throw e})}
/* one request for many whole-tab reads. Old Apps Script: the answer is JSON with no tabs, so BATCH=false for this session and every tab is read on its own.
   An answer that is not JSON (a Google error or quota page) counts as a failed read for those tabs, batch stays on.
   Each tab is then handed to the normal read path below (window.fetch) through PREB, so the sync checks run the same for both. PREBAT is when the batch read began. */
var BATCH=null,PREB={},PREBAT=0;
function batchRead(names){if(!CFG.url||BATCH===false)return Promise.resolve();
 INFL++;computeSync();var fin=function(){INFL=Math.max(0,INFL-1);computeSync()},fail=function(){names.forEach(function(n){PREB[n]={netfail:1}})};PREBAT=Date.now();
 return _fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name=tasks&names='+names.join(',')+'&days=400').then(function(r){return r.json().then(function(j){
  if(!j||!j.tabs){BATCH=false;return}
  BATCH=true;names.forEach(function(n){var t=j.tabs[n];if(t&&!t.error&&Array.isArray(t.rows))PREB[n]=t})},fail)},
  fail).then(fin,fin)}
/* ---- merge on save: other tools (the journal, the quiz-leads sync, Claude) add rows to the same Sheet tabs. A save never
   overwrites the tab blindly: HQ reads the Sheet again, keeps every row added or changed there since HQ last read it,
   applies only the changes made on this device, then writes. Rows that came from elsewhere also show up here right away. ---- */
var MGBASE={};
/* one toast per app session when the device refuses to store more */
var FULLTOLD=0;function lsFull(){if(FULLTOLD)return;FULLTOLD=1;toast('Device storage is full. Recent changes may not be saved.')}
function mgCanon(r){if(!r||typeof r!=='object')return String(r);var k=Object.keys(r).sort(),o=[];k.forEach(function(x){var v=r[x];if(v==null||v==='')return;if(typeof v==='object')v=JSON.stringify(v);o.push(x+'\u0001'+String(v))});return o.join('\u0002')}
function mgStr(r){var o={};Object.keys(r).forEach(function(k){var v=r[k];o[k]=v==null?'':(typeof v==='object'?JSON.stringify(v):String(v))});return o}
function mgId(r){return r&&r.id!=null&&r.id!==''?'id:'+r.id:'row:'+mgCanon(r)}
var MG={
 tasks:{arr:function(){return tasks},from:function(r){return normTask(r)},cache:'hq-tasks2',key:function(r){var s=shiftId(r);return s?'id:'+s:mgId(r)},fix:function(r){return shiftId(r)?normTask(r):r}},
 /* fields: two apps can change different things about one person */
 people:{fields:true,arr:function(){return RAW},cache:'hq-people',after:function(){buildPeople()},key:function(r){return r.id?'id:'+r.id:'nm:'+String(r.name||'').trim().toLowerCase()}},
 habitlog:{arr:function(){return HLOG},cache:'hq-hlog',key:function(r){return r.hid?'h:'+r.date+'|'+r.hid:mgId(r)}},
 tripticks:{arr:function(){return TK},from:function(r){return r.id},to:function(x){return {id:x}},cache:'hq-tticks',key:function(r){return 'id:'+r.id}},
 listmembers:{key:function(r){return 'm:'+r.lid+'|'+r.pid}}
};
function mgCfg(n){var c=MG[n];if(!c&&XT[n])c=MG[n]={};if(!c)return null;
 if(XT[n]){if(!c.arr)c.arr=XT[n][1];if(!c.cache)c.cache=XT[n][0]}
 if(!c.key)c.key=mgId;if(!c.from)c.from=function(r){return r};if(!c.to)c.to=function(x){return x};return c}
function mgBase(n){if(MGBASE[n])return MGBASE[n];try{var b=JSON.parse(localStorage.getItem('hq-base-'+n)||'null');if(b)MGBASE[n]=b;return b}catch(e){return null}}
/* the base lives in memory. It goes to the device only while a save for that tab is waiting (PEND or DIRTY), so a save queued before a reload still finds it */
function mgSetBase(n,rows){MGBASE[n]=rows.map(mgStr);mgKeep(n)}
function mgKeep(n){var w=PEND[n]===true||(typeof DIRTY!=='undefined'&&DIRTY[n]===true);
 try{if(!w)localStorage.removeItem('hq-base-'+n);else if(MGBASE[n])localStorage.setItem('hq-base-'+n,JSON.stringify(MGBASE[n]))}catch(e){if(w)lsFull()}}
/* three-way merge: base = the Sheet as HQ last read it, local = this device now, remote = the Sheet now */
function mgMerge(n,base,localEls,remote){var c=mgCfg(n),K=c.key,cmpS=function(r){return mgCanon(mgStr(c.to(c.from(r))))},cmpL=function(x){return mgCanon(mgStr(c.to(x)))};
 var local=localEls.map(function(x){return c.to(x)});
 if(c.fix){remote=remote.map(c.fix);if(base)base=base.map(c.fix)}
 if(n==='people'){var lid={};local.forEach(function(r){if(r.id)lid[String(r.name||'').trim().toLowerCase()]=r.id});var rid={};remote.forEach(function(r){if(r.id)rid[r.id]=1});
  var fix=function(r){if(!r.id){var g=lid[String(r.name||'').trim().toLowerCase()];if(g&&!rid[g]){r=Object.assign({},r,{id:g})}}return r};remote=remote.map(fix);if(base)base=base.map(fix)}
 var B={},L={},used={},out=[],ext=[];
 if(base)base.forEach(function(r){var k=K(r);if(!(k in B))B[k]=r});
 local.forEach(function(r,i){var k=K(r);if(!(k in L))L[k]=i});
 remote.forEach(function(r){var k=K(r);
  if(k in L&&!used[k]){used[k]=1;var x=localEls[L[k]];
   if(base&&k in B&&cmpL(x)===cmpS(B[k])){out.push(r);if(cmpS(r)!==cmpS(B[k]))ext.push({op:'upd',k:k,r:r})}
   else if(c.fields){/* each field: the one changed here, else the Sheet's */var mine=mgStr(local[L[k]]),was=base&&k in B?mgStr(B[k]):null,o=mgStr(r);
    Object.keys(mine).forEach(function(f){if(was?mine[f]!==(was[f]||''):mine[f]!=='')o[f]=mine[f];else if(!(f in o))o[f]=mine[f]});out.push(o);ext.push({op:'fill',k:k,r:o,was:mine})}
   else out.push(local[L[k]]);return}
  if(base&&k in B&&!used[k]){var b=B[k];/* gone on this device: keep it only if the Sheet changed it meanwhile */if(cmpS(r)!==cmpS(b)){out.push(r);ext.push({op:'add',k:k,r:r})}return}
  out.push(r);if(!used[k])ext.push({op:'add',k:k,r:r})});
 local.forEach(function(r,i){var k=K(r);if(used[k]||L[k]!==i)return;used[k]=1;
  if(base&&k in B){/* removed from the Sheet by someone else: drop it here too, unless edited on this device */if(cmpL(localEls[i])!==cmpS(B[k])){out.push(r)}else ext.push({op:'del',k:k})}
  else out.push(r)});
 return {rows:out,ext:ext}}
/* bring rows that came from the Sheet into this device's list, without touching anything edited here meanwhile */
function mgApply(n,ext){if(!ext.length)return;var c=mgCfg(n),A=c.arr(),K=c.key,base=mgBase(n),B={};if(base)base.forEach(function(r){B[K(r)]=r});
 var idx={};A.forEach(function(x,i){idx[K(c.to(x))]=i});var del={};
 ext.forEach(function(e,j){var i=idx[e.k];
  if(e.op==='fill'){if(i!=null)Object.keys(e.r).forEach(function(f){if(String(A[i][f]==null?'':A[i][f])===(e.was[f]||''))A[i][f]=e.r[f]});return}
  if(e.op==='add'){if(i==null){A.push(c.from(e.r,A.length+j));idx[e.k]=A.length-1}return}
  if(i==null)return;var same=!B[e.k]||mgCanon(mgStr(c.to(A[i])))===mgCanon(mgStr(c.to(c.from(B[e.k]))));if(!same)return;
  if(e.op==='del')del[i]=1;else{var v=c.from(e.r,i);if(v&&typeof v==='object'&&typeof A[i]==='object'){Object.keys(A[i]).forEach(function(q){if(!(q in v))delete A[i][q]});Object.assign(A[i],v)}else A[i]=v}});
 for(var i=A.length-1;i>=0;i--)if(del[i])A.splice(i,1);
 try{localStorage.setItem(c.cache,JSON.stringify(A))}catch(e){}
 if(c.after)c.after();
 if(!document.querySelector('.sheet-bg'))setTimeout(function(){try{renderBg()}catch(e){}},0)}
var MGQ={};
function mgWrite(n,init){var body;try{body=JSON.parse(init.body)}catch(e){return _fetch(CFG.url,init)}
 var run=function(again){var c=mgCfg(n),els=c.arr().slice(),base=mgBase(n);
  return _fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name='+encodeURIComponent(n)).then(function(r){return r.json()}).then(function(j){
   if(!j||j.error||!Array.isArray(j.rows))return new Response(JSON.stringify(j&&j.error?j:{error:'server',message:'could not read the Sheet before saving'}),{status:200});
   var m=mgMerge(n,base,els,j.rows);body.rows=m.rows;body.base=j.rows.length;
   if(!m.rows.length&&j.rows.length>=2)return new Response(JSON.stringify({error:'empty-refused'}),{status:200});
   return _fetch(CFG.url,{method:'POST',headers:init.headers||{'Content-Type':'text/plain'},body:JSON.stringify(body)}).then(function(r){
    return r.clone().json().then(function(k){if(k&&k.ok){mgSetBase(n,m.rows);mgApply(n,m.ext)}else if(k&&k.error==='stale'&&!again)return run(true);return r},function(){return r})})})};
 var p=(MGQ[n]||Promise.resolve()).catch(function(){}).then(function(){return run()});MGQ[n]=p;return p}
function tabOf(u,init){if(!CFG.url||String(u).indexOf(CFG.url)!==0)return null;
 if(init&&init.method==='POST'){try{var b=JSON.parse(init.body);return b.action?null:{k:'w',n:b.name}}catch(e){return null}}
 var m=/[?&]name=([^&]+)/.exec(String(u));return m?{k:'r',n:decodeURIComponent(m[1])}:null}
window.fetch=function(u,init){var t=tabOf(u,init);if(!t)return _fetch(u,init);var n=t.n,g=GUARDKEY[n]!==undefined;
 if(t.k==='w'&&g&&!SYNCOK[n]){
  if(HASCACHE[n]){PEND[n]=true}else{SERR[n]='The '+n+' data has not loaded from the Sheet yet. Your last change was not sent, so the Sheet is not overwritten.';syncBanner()}
  return Promise.resolve(new Response(JSON.stringify({error:'not-loaded'}),{status:200}))}
 INFL++;computeSync();
 var fin=function(){INFL=Math.max(0,INFL-1);computeSync()},rq,t0=Date.now();
 if(t.k==='w'){WAT[n]=t0;WIN[n]=(WIN[n]||0)+1;var wend=function(){WIN[n]=Math.max(0,WIN[n]-1);WAT[n]=Date.now()},wfin=fin;fin=function(){wend();wfin()}}
 try{var pre=t.k==='r'&&PREB[n];if(pre){delete PREB[n];t0=PREBAT}
  rq=pre?(pre.netfail?Promise.reject(new TypeError('offline')):Promise.resolve(new Response(JSON.stringify(pre),{status:200}))):(t.k==='w'&&mgCfg(n)?mgWrite(n,init):_fetch(u,init))}catch(e){fin();throw e}
 var out=rq.then(function(r){
  return r.clone().json().then(function(j){
   if(t.k==='w'){if(j&&j.ok){PEND[n]=false;SERR[n]='';LASTOK=Date.now()}else{SERR[n]=syncReason(j);PEND[n]=(j&&j.error==='empty-refused')?false:true}syncBanner();return r}
   if(j&&j.error){SERR[n]=syncReason(j);syncBanner();return r}
   SERR[n]='';LASTOK=Date.now();syncBanner();
   if(t0<(WAT[n]||0)||WIN[n]>0)return Promise.reject(new Error('older than the last save'));
   if(Array.isArray(j.rows)&&mgCfg(n)&&!PEND[n]&&!DIRTY[n])mgSetBase(n,j.rows);
   if(g){SYNCOK[n]=true;if(PEND[n]&&FLUSH[n]){PEND[n]=false;setTimeout(FLUSH[n],0);return Promise.reject(new Error('local edits pending'))}}
   return r},function(){return r})
 },function(err){if(t.k==='w'&&g)PEND[n]=true;SERR[n]='Offline or the Sheet cannot be reached. Changes are saved on this device and sent when you are connected.';syncBanner();throw err});
 out.then(fin,fin);return out};
try{var _t=JSON.parse(localStorage.getItem('hq-tasks2')||'null');if(Array.isArray(_t))tasks=_t}catch(e){}
function setSync(){computeSync()}
computeSync();
