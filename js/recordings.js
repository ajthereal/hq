
/* base64 to bytes, and a plain message sheet (both came from the old Library tab) */
function lbB64(s){var a=atob(s),u=new Uint8Array(a.length);for(var i=0;i<a.length;i++)u[i]=a.charCodeAt(i);return u}
function lbMsg(title,text){var s=sheet('<h3>'+esc(title)+'</h3><p class="meta" style="margin:0;font-size:13.5px;line-height:1.5;color:var(--ink)">'+esc(text)+'</p><button class="btn alt" data-close="1">Close</button>');return s}
/* ---------- Recordings (meeting audio: the Drive folder "Meeting Recordings" is listed through Apps Script, files are saved on this device in pieces so a broken download can resume, played with speed control, loop, bookmarks and lock screen controls) ---------- */
var RC={items:[],prog:{},have:{},dl:{},q:'',f:'All',cur:null,live:0,open:0,speed:2,gs:2,vid:0,fs:0,vt:0,prev:2,loop:null,rep:0,scrub:0,v:0,err:'',folder:'',pt:0,sv:0,busy:0,url:''};
try{RC.items=JSON.parse(localStorage.getItem('hq-reclist')||'[]');RC.prog=JSON.parse(localStorage.getItem('hq-recprog')||'{}');RC.speed=+localStorage.getItem('hq-recspeed')||2;RC.gs=RC.speed;RC.folder=localStorage.getItem('hq-recfolder')||'';RC.v=+localStorage.getItem('hq-recv')||0}catch(e){}
var RCCH=3*1024*1024,RCPRE=[1,1.5,2,2.5,3],RCPAL=['eve','aft','morning','late'];
var RCSIL='data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
var RA=document.createElement('audio');RA.id='rcaud';RA.preload='auto';RA.setAttribute('playsinline','');RA.style.display='none';document.body.appendChild(RA);
try{RA.preservesPitch=true;RA.webkitPreservesPitch=true}catch(e){}
/* video: RA stays the only thing that makes sound and keeps time. RV is a muted picture that follows it, so locking the phone (which pauses video) never stops the audio */
var RV=document.createElement('video');RV.id='rcvid';RV.className='rc-v';RV.muted=true;RV.defaultMuted=true;RV.preload='auto';
['muted','playsinline','webkit-playsinline','disablepictureinpicture'].forEach(function(a){RV.setAttribute(a,'')});RV.setAttribute('x-webkit-airplay','deny');
var RVH=document.createElement('div');RVH.id='rcvhold';RVH.style.display='none';document.body.appendChild(RVH);RVH.appendChild(RV);
function rcNo(){}
function rcSave(){try{
 localStorage.setItem('hq-reclist',JSON.stringify(RC.items.filter(function(x){return x.src!=='local'})));
 localStorage.setItem('hq-recprog',JSON.stringify(RC.prog));localStorage.setItem('hq-recspeed',String(RC.gs));localStorage.setItem('hq-recfolder',RC.folder);localStorage.setItem('hq-recv',String(RC.v))}catch(e){}}
/* small helpers */
function rcItem(id){return RC.items.filter(function(x){return x.id===id})[0]}
function rcOn(id){var m=RC.have[id];return !!(m&&m.done)}
function rcPg(id){return RC.prog[id]||(RC.prog[id]={m:[]})}
function rcName(it){var p=RC.prog[it.id];return (p&&p.n)||String(it.name||'Recording').replace(/\.[a-z0-9]{2,4}$/i,'')}
function rcFmt(s){s=Math.max(0,Math.round(s||0));var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+('0'+m).slice(-2):m)+':'+('0'+x).slice(-2)}
function rcLen(s){var m=Math.round(s/60);if(m<1)return 'Under 1 min';return m>=60?Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':''):m+' min'}
function rcMB(b){return b>=1e9?(b/1e9).toFixed(1)+' GB':b>=1e6?Math.round(b/1e6)+' MB':Math.max(1,Math.round(b/1e3))+' KB'}
function rcD(ts){return new Date((+ts||Date.now())+7*36e5)}
function rcDate(ts){var d=rcD(ts);return WD[d.getUTCDay()].slice(0,3)+' '+d.getUTCDate()+' '+MON[d.getUTCMonth()]}
function rcPal(id){var h=0,s=String(id);for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;var k=RCPAL[h%RCPAL.length];return '--tbg:var(--'+k+'-bg);--tink:var(--'+k+'-ink)'}
function rcIsVid(it){var m=String(it&&(it.mime||(RC.have[it.id]||{}).mime)||'');return /^video\//i.test(m)||/\.(mp4|m4v|mov)$/i.test(String(it&&it.name||''))}
function rcTile(it){var d=rcD(it.ts);return '<span class="rc-tile" style="'+rcPal(it.id)+'"><b>'+d.getUTCDate()+'</b><small>'+MON[d.getUTCMonth()]+'</small>'+(rcIsVid(it)?'<i class="rc-vb" aria-label="Video">'+ic('video',11)+'</i>':'')+'</span>'}
function rcMime(n){var e=(String(n).match(/\.([a-z0-9]+)$/i)||[])[1];e=e&&e.toLowerCase();return {m4a:'audio/mp4',mp3:'audio/mpeg',wav:'audio/wav',aac:'audio/aac',caf:'audio/x-caf',mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime'}[e]||'audio/mp4'}
function rcSp(v){return String(+v.toFixed(2))}
function rcPct(id){var p=RC.prog[id];if(!p)return 0;if(p.fin)return 100;return p.d>0&&p.p>0?Math.min(99,Math.round(p.p/p.d*100)):0}
function rcDevBytes(){var n=0;Object.keys(RC.have).forEach(function(k){var m=RC.have[k];n+=m.done?m.size:Math.min(m.size,m.got*(m.cs||RCCH))});return n}
function rcSub(){var n=RC.items.length,o=Object.keys(RC.have).filter(rcOn).length;return n?n+' recordings'+(rcInit.d?', '+o+' on this device':''):'Audio and video, offline'}
function rcBuf(b){return b.arrayBuffer?b.arrayBuffer():new Promise(function(ok,no){var r=new FileReader();r.onload=function(){ok(r.result)};r.onerror=function(){no(r.error)};r.readAsArrayBuffer(b)})}
/* IndexedDB: "meta" holds one record per file, "chunks" holds the 3 MB pieces (key = id:00000) */
function rcDB(){return new Promise(function(ok,no){
 if(rcDB.p)return ok(rcDB.p);
 if(!window.indexedDB)return no(new Error('nodb'));
 var r=indexedDB.open('hq-rec',1);
 r.onupgradeneeded=function(){var d=r.result;d.createObjectStore('meta');d.createObjectStore('chunks')};
 r.onsuccess=function(){var d=r.result;d.onclose=function(){rcDB.p=null};d.onversionchange=function(){d.close();rcDB.p=null};rcDB.p=d;ok(d)};
 r.onerror=function(){no(r.error||new Error('nodb'))}})}
/* iOS can drop the database connection after HQ sat in the background; then reconnect once (same as the Library) instead of downloading again */
function rcTx(stores,mode,fn,again){return rcDB().then(function(d){return new Promise(function(ok,no){
 var t,q;try{t=d.transaction(stores,mode);q=fn(t)}catch(e){no(e);return}
 t.oncomplete=function(){ok(q&&q.result)};
 t.onerror=t.onabort=function(){no(t.error||new Error('idb'))}})}).catch(function(e){if(again||(e&&e.message==='nodb'))throw e;rcDB.p=null;return rcTx(stores,mode,fn,1)})}
function rcKey(id,i){return id+':'+('0000'+i).slice(-5)}
function rcRange(id){return IDBKeyRange.bound(id+':',id+':￿')}
function rcBlob(id){var m=RC.have[id];if(!m)return Promise.reject(new Error('missing'));
 return rcTx(['chunks'],'readonly',function(t){return t.objectStore('chunks').getAll(rcRange(id))}).then(function(a){
  if(!a||a.length!==m.n)throw new Error('missing');return new Blob(a,{type:m.mime||rcMime(m.name)})})}
function rcWipe(id){if(RC.dl[id])RC.dl[id].stop=1;return rcTx(['chunks','meta'],'readwrite',function(t){t.objectStore('chunks').delete(rcRange(id));t.objectStore('meta').delete(id)}).then(function(){delete RC.have[id];delete RC.dl[id]})}
/* runs once, the first time the Recordings tab is shown */
function rcInit(){
 if(rcInit.d)return;rcInit.d=1;
 try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
 rcTx(['meta'],'readonly',function(t){return t.objectStore('meta').getAll()}).then(function(all){
  RC.have={};(all||[]).filter(function(m){if(m.src==='local'&&!m.done){rcWipe(m.id).catch(function(){});return false}return true}).forEach(function(m){RC.have[m.id]=m;if(m.src==='local'&&!rcItem(m.id))RC.items.push({id:m.id,name:m.name,size:m.size,mime:m.mime,ts:m.ts,src:'local'})});
  /* a copy that only exists on this device stays listed even if it left the Drive folder */
  Object.keys(RC.have).forEach(function(k){var m=RC.have[k];if(!rcItem(k))RC.items.push({id:k,name:m.name,size:m.size,mime:m.mime,ts:m.ts,src:m.src==='local'?'local':'drive',gone:m.src==='local'?0:1})});
  rcRefresh()}).catch(function(e){RC.err='Recordings saved on this device could not be read. '+rcWhy(e);toast(RC.err);rcRefresh()});
 RC.inp=document.createElement('input');RC.inp.type='file';RC.inp.multiple=true;RC.inp.accept='audio/*,video/*,.m4a,.mp3,.wav,.aac,.mp4,.m4v,.mov,.caf';RC.inp.style.display='none';document.body.appendChild(RC.inp);
 RC.inp.addEventListener('change',function(){var f=RC.inp.files;if(f&&f.length)rcAddFiles(Array.prototype.slice.call(f));RC.inp.value=''});
 rcMSInit()}
function rcRefresh(){if(tab==='recordings'&&!document.querySelector('.sheet-bg')&&document.activeElement!==document.getElementById('rcq'))render(true);rcMini()}
/* plain reasons */
function rcWhy(e){
 var m=String(e&&e.message||e);
 if(e&&e.name==='QuotaExceededError'||m==='quota')return 'This device is out of storage. Free some space, or remove a recording you finished from this device.';
 if(m==='nosync')return 'HQ is not connected to your Google Sheet yet. Connect it first in Sync.';
 if(m==='token')return 'The secret code does not match, so Apps Script refused. Check it in Sync.';
 if(m==='old-script')return 'Your Apps Script is the old version. Paste the new apps-script.gs from the HQ repo and deploy a new version.';
 if(m==='not-in-folder')return 'That file is not in the Meeting Recordings folder, so Apps Script refused it.';
 if(m==='size')return 'The download came back incomplete. Try again.';
 if(m==='changed')return 'The file changed in Drive. The partial copy was removed, tap to save it again.';
 if(m.indexOf('server:')===0)return 'Apps Script could not read the file from Drive: '+m.slice(7,100);
 if(e&&e.name==='SyntaxError')return 'Apps Script sent back an answer HQ cannot read. It may need a new deployment.';
 if(e&&e.name==='TypeError')return 'Could not reach Apps Script. Check your internet connection.';
 if(m==='nodb'||m==='idb')return 'This browser would not let HQ save files on the device.';
 return m.slice(0,140)}
/* ---------- list from Drive, progress from the Sheet ---------- */
function rcMergeMarks(l,arr){(arr||[]).forEach(function(x){
 if(!x||!x.u)return;l.m=l.m||[];var o=l.m.filter(function(y){return y.u===x.u})[0];
 if(!o)l.m.push(x);else if((+x.ts||0)>(+o.ts||0))l.m[l.m.indexOf(o)]=x})}
function rcMergeProg(rows){(rows||[]).forEach(function(r){
 if(!r.id)return;var l=rcPg(r.id),t=+r.ts||0;
 rcMergeMarks(l,jparse(r.marks,[]));
 if(t>(l.t||0)&&RC.cur!==r.id){l.p=+r.pos||0;l.t=t;l.fin=r.fin==='1'?1:0;if(r.title)l.n=r.title;else delete l.n}
 if(+r.dur>0)l.d=+r.dur})}
function rcPull(manual){
 RC.pt=Date.now();
 if(!CFG.url){RC.v=0;return}
 if(RC.busy)return;RC.busy=1;RC.pt=Date.now();
 getTab('_info').then(function(j){
  if(j.error)throw new Error(j.error==='token'?'token':'server:'+(j.message||j.error));
  var v=(j.rows&&j.rows[0]&&+j.rows[0].v)||1;RC.v=v;rcSave();
  if(v<2)return 0;
  return fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name=_rec').then(function(r){return r.json()}).then(function(k){
   if(k.error)throw new Error(k.error==='server'?'server:'+(k.message||''):k.error);
   var drive=(k.rows||[]).map(function(x){return {id:x.id,name:x.name,size:+x.size||0,mime:x.mime,ts:+x.ts||Date.now(),src:'drive'}});
   if(k.folder)RC.folder=k.folder;
   var keep=RC.items.filter(function(x){return x.src==='local'||(RC.have[x.id]&&!drive.some(function(d){return d.id===x.id}))}).map(function(x){if(x.src!=='local')x.gone=1;return x});
   drive.forEach(function(d){var h=RC.have[d.id];if(h&&h.size!==d.size&&h.done){d.changed=1}});
   RC.items=keep.concat(drive).sort(function(a,b){return b.ts-a.ts});RC.err='';rcSave();
   return getTab('recprog').then(function(p){if(!p.error&&p.rows){rcMergeProg(p.rows);rcSave()}})})
 }).then(function(){RC.err=''}).catch(function(e){RC.err=rcWhy(e);if(manual)toast(RC.err)}).then(function(){RC.busy=0;rcRefresh()})}
/* progress and bookmarks go to the Sheet tab "recprog". Same rule as the Library: read and merge first, and push nothing if the read fails */
var RCP={busy:0,t:0,tries:0};
function rcPushQ(){if(!CFG.url||RC.v<2)return;RCP.q=1;clearTimeout(RCP.t);RCP.t=setTimeout(rcPushAll,8000)}
function rcPushAll(){
 if(!CFG.url||RC.v<2)return;if(RCP.busy){RCP.t=setTimeout(rcPushAll,4000);return}RCP.busy=1;RCP.q=0;
 getTab('recprog').then(function(j){
  if(j.error||!j.rows)throw j;rcMergeProg(j.rows);rcSave();
  var rows=Object.keys(RC.prog).filter(function(k){return k.indexOf('local-')!==0&&RC.prog[k].t}).map(function(k){var p=RC.prog[k];return {id:k,pos:Math.round(p.p||0),dur:Math.round(p.d||0),ts:p.t,fin:p.fin?'1':'0',title:p.n||'',marks:JSON.stringify(p.m||[])}});
  if(!rows.length)return {ok:1};
  return postTab('recprog',rows)}).then(function(j){if(j&&j.error)throw j;RCP.busy=0;RCP.tries=0}).catch(function(){
  RCP.busy=0;if(RCP.tries<2){RCP.tries++;RCP.t=setTimeout(rcPushAll,15000)}else{RCP.tries=0;RC.err='Could not save your listening progress to the Sheet. It is kept on this device and will retry.';toast(RC.err)}})}
function rcShown(){if(Date.now()-RC.pt>45000)rcPull()}
/* ---------- downloading from Drive (resumable) ---------- */
var RCQ=[],RCBL=1;
function rcFetchPart(id,i,tries){
 return fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name=_file&id='+encodeURIComponent(id)+'&part='+i).then(function(r){return r.json()}).then(function(j){
  if(j.error)throw new Error(j.error==='server'?'server:'+(j.message||''):j.error);
  if(typeof j.data!=='string'||!j.n)throw new Error('old-script');
  return j}).catch(function(e){
  var t=tries||0,m=String(e&&e.message||e);
  if(t<2&&(m.indexOf('server:')===0||(e&&(e.name==='TypeError'||e.name==='SyntaxError'))))return new Promise(function(ok){setTimeout(ok,1500*(t+1))}).then(function(){return rcFetchPart(id,i,t+1)});
  throw e})}
function rcGet(it){
 var st=RC.dl[it.id];
 if(st&&(st.run||st.wait)){ /* tapping a running download pauses it */
  st.stop=1;st.wait=0;RCQ=RCQ.filter(function(x){return x!==it.id});if(!st.run){st.stop=0}rcRefresh();return}
 if(!CFG.url){toast('Connect the Sheet first in Sync');return}
 if(RC.v<2&&RC.v!==0){toast('Update your Apps Script first, see the note on this page');return}
 if(it.size>150e6&&!it.ok){
  var s=sheet('<h3>Large file</h3><p class="meta" style="margin:0;font-size:13.5px;line-height:1.5;color:var(--ink)">'+esc(rcName(it))+' is '+rcMB(it.size)+'. It will take a while and use that much space on this device. For meetings, an audio-only m4a or mp3 is much smaller.</p><button class="btn" data-rcgo="1">Save it anyway</button><button class="btn alt" data-close="1">Cancel</button>');
  s.querySelector('[data-rcgo]').onclick=function(){s.remove();it.ok=1;rcGet(it)};return}
 RC.dl[it.id]={wait:1,err:'',i:(RC.have[it.id]&&RC.have[it.id].got)||0,n:(RC.have[it.id]&&RC.have[it.id].n)||0};
 RCQ.push(it.id);rcPump();rcRefresh()}
function rcPump(){
 if(Object.keys(RC.dl).some(function(k){return RC.dl[k].run}))return;
 var id=RCQ.shift();if(!id)return;var it=rcItem(id);if(!it)return rcPump();
 rcRun(it)}
function rcRun(it){
 var id=it.id,st=RC.dl[id];st.run=1;st.wait=0;st.stop=0;st.err='';
 var i=(RC.have[id]&&!RC.have[id].done&&RC.have[id].got)||0;
 if(RC.have[id]&&RC.have[id].done)i=0;
 function fin(){st.run=0;rcPump();rcRefresh()}
 function fail(e){
  var m=String(e&&e.message||e);
  if(m==='changed'){rcWipe(id).then(function(){RC.dl[id]={err:rcWhy(e)};rcPump();rcRefresh()});return}
  st.err=rcWhy(e);toast(st.err);fin()}
 function step(){
  if(RC.dl[id]!==st){st.run=0;return}
  if(st.stop){st.stop=0;st.run=0;rcPump();rcRefresh();return}
  return rcFetchPart(id,i).then(function(j){
   var m0=RC.have[id];
   if(m0&&i>0&&m0.size!==j.size)throw new Error('changed');
   var u=lbB64(j.data),buf=u.buffer,want=(i+1<j.n)?RCCH:j.size-(j.n-1)*RCCH;
   if(buf.byteLength!==want)throw new Error('size');
   var meta=(i>0&&m0)||{id:id,name:it.name,ts:it.ts,src:'drive',got:0,done:0};
   meta.size=j.size;meta.n=j.n;meta.mime=j.mime||it.mime||rcMime(it.name);meta.got=i+1;meta.done=(i+1>=j.n)?1:0;
   function put(v){return rcTx(['chunks','meta'],'readwrite',function(t){t.objectStore('chunks').put(v,rcKey(id,i));t.objectStore('meta').put(meta,id)})}
   return (RCBL?put(new Blob([buf])).catch(function(e){if(e&&e.name==='DataCloneError'){RCBL=0;return put(buf)}throw e}):put(buf)).then(function(){
    RC.have[id]=meta;st.i=i+1;st.n=j.n;rcBar(id);
    if(meta.done){st.run=0;rcDone(it);rcPump();return}
    i++;return step()})
  }).catch(fail)}
 var start=i>0?Promise.resolve():rcTx(['chunks'],'readwrite',function(t){t.objectStore('chunks').delete(rcRange(id))});
 start.then(step).catch(fail)}
function rcDone(it){
 haptic(true);rcRefresh();rcProbe(it.id);
 toastBtn(rcName(it)+' is saved on this device','Play',function(){rcPlay(it.id)},7000)}
function rcBar(id){
 var st=RC.dl[id],m=RC.have[id],it=rcItem(id);if(!st||!it)return;
 var done=Math.min(it.size,((st.i||0)*(st.cs||RCCH))),pc=it.size?Math.round(done/it.size*100):0;
 document.querySelectorAll('[data-rcbar="'+id+'"]').forEach(function(b){b.style.width=Math.max(2,pc)+'%'});
 document.querySelectorAll('[data-rctxt="'+id+'"]').forEach(function(b){b.textContent='Saving '+rcMB(done)+' of '+rcMB(it.size)});
 document.querySelectorAll('[data-rcpc="'+id+'"]').forEach(function(b){b.textContent=pc+'%'})}
/* add files from this device (Files app, Voice Memos share) */
function rcAddFiles(files){
 var P=Promise.resolve();
 files.forEach(function(f){P=P.then(function(){return rcAddOne(f)})});
 P.then(rcRefresh)}
function rcBigOk(f){
 if(f.size<=1.5e9)return Promise.resolve(1);
 return new Promise(function(ok){
  var s=sheet('<h3>Large file</h3><p class="meta" style="margin:0;font-size:13.5px;line-height:1.5;color:var(--ink)">This is '+rcMB(f.size)+' and will use that much space on this device.</p><button class="btn" data-rcgo="1">Add it anyway</button><button class="btn alt" data-close="1">Cancel</button>'),dn=0;
  function fin(v){if(dn)return;dn=1;ok(v)}
  s.querySelector('[data-rcgo]').onclick=function(){s.remove();fin(1)};
  s.addEventListener('click',function(){setTimeout(function(){if(!s.parentNode)fin(0)},0)})})}
function rcAddOne(f){
 var ok=/^(audio|video)\//.test(f.type)||/\.(m4a|mp3|mp4|m4v|mov|wav|aac|caf)$/i.test(f.name);
 if(!ok){toast(f.name+' is not an audio or video file');return Promise.resolve()}
 if(RC.items.some(function(x){return x.src==='local'&&x.name===f.name&&x.size===f.size})){toast(f.name+' is already here');return Promise.resolve()}
 return rcBigOk(f).then(function(go){return go?rcAddRun(f):0})}
function rcAddRun(f){
 /* local files are kept as 32 MB Blobs, not ArrayBuffers: Safari stores Blobs on disk, so a 2 GB movie never has to sit in memory */
 var CS=32*1024*1024,id='local-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),n=Math.max(1,Math.ceil(f.size/CS)),mime=f.type||rcMime(f.name),useBlob=1;
 var meta={id:id,name:f.name,size:f.size,mime:mime,ts:f.lastModified||Date.now(),n:n,cs:CS,got:0,done:0,src:'local'};
 var it={id:id,name:f.name,size:f.size,mime:mime,ts:meta.ts,src:'local'},st=RC.dl[id]={run:1,i:0,n:n,cs:CS};
 RC.items.unshift(it);RC.have[id]=meta;rcRefresh();
 function put(i,v){return rcTx(['chunks','meta'],'readwrite',function(t){t.objectStore('chunks').put(v,rcKey(id,i));t.objectStore('meta').put(meta,id)})}
 function step(i){
  if(i>=n){meta.done=1;return rcTx(['meta'],'readwrite',function(t){t.objectStore('meta').put(meta,id)})}
  var sl=f.slice(i*CS,Math.min(f.size,(i+1)*CS));
  meta.got=i+1;meta.done=(i+1>=n)?1:0;
  function viaBuf(){return rcBuf(sl).then(function(buf){return put(i,buf)})}
  var w=useBlob?put(i,sl).catch(function(e){if(e&&e.name==='DataCloneError'){useBlob=0;return viaBuf()}throw e}):viaBuf();
  return w.then(function(){st.i=i+1;rcBar(id);return i+1>=n?0:step(i+1)})}
 return step(0).then(function(){st.run=0;delete RC.dl[id];rcProbe(id);toast('Added '+rcName(it));rcPump()}).catch(function(e){
  delete RC.dl[id];RC.items=RC.items.filter(function(x){return x.id!==id});rcWipe(id).catch(function(){});toast(rcWhy(e));rcPump()})}
/* duration: read the mp4/m4a header (works without playing), else ask an audio element */
function rcMp4Dur(b){
 function box(off,end){
  if(off+8>end)return Promise.resolve(0);
  return rcBuf(b.slice(off,off+16)).then(function(ab){
   var v=new DataView(ab),size=v.getUint32(0),type=String.fromCharCode(v.getUint8(4),v.getUint8(5),v.getUint8(6),v.getUint8(7)),hdr=8;
   if(size===1){size=v.getUint32(8)*4294967296+v.getUint32(12);hdr=16}else if(size===0)size=end-off;
   if(size<hdr)return 0;
   if(type==='moov')return box(off+hdr,off+size);
   if(type==='mvhd')return rcBuf(b.slice(off+hdr,off+hdr+32)).then(function(x){var d=new DataView(x),ts,du;
    if(d.getUint8(0)===1){ts=d.getUint32(20);du=d.getUint32(24)*4294967296+d.getUint32(28)}else{ts=d.getUint32(12);du=d.getUint32(16)}
    return ts?du/ts:0});
   return box(off+size,end)})}
 return box(0,b.size).catch(function(){return 0})}
function rcAudDur(b){return new Promise(function(ok){
 var a=new Audio(),u=URL.createObjectURL(b),t=setTimeout(function(){done(0)},4000);
 function done(d){clearTimeout(t);a.onloadedmetadata=a.onerror=null;a.removeAttribute('src');URL.revokeObjectURL(u);ok(d)}
 a.preload='metadata';a.onloadedmetadata=function(){done(isFinite(a.duration)?a.duration:0)};a.onerror=function(){done(0)};a.src=u})}
function rcProbe(id){
 if(RC.prog[id]&&RC.prog[id].d)return;
 rcBlob(id).then(function(b){return rcMp4Dur(b).then(function(d){return d||rcAudDur(b)})}).then(function(d){
  if(d>0){rcPg(id).d=d;rcSave();rcRefresh()}}).catch(function(){})}
/* ---------- audio element ---------- */
function rcPlaying(){return RC.live&&!RA.paused&&!RA.ended}
/* RV follows RA. It only plays while it is on screen (full player or full screen view) and the page is visible */
function rcVOn(){return !!(RC.vid&&RV.getAttribute('src'))}
function rcVWant(){return rcVOn()&&rcPlaying()&&!document.hidden&&RV.parentNode&&RV.parentNode.id!=='rcvhold'}
function rcVSeek(){if(!rcVOn())return;try{RV.currentTime=RA.currentTime}catch(e){}}
function rcVSync(hard){
 if(!rcVOn())return;
 if(!rcVWant()){if(!RV.paused)RV.pause();return}
 if(hard||(Math.abs(RV.currentTime-RA.currentTime)>0.35&&!RV.seeking&&Date.now()-RC.vt>1500)){RC.vt=Date.now();try{RV.currentTime=RA.currentTime}catch(e){}}
 if(RV.playbackRate!==RA.playbackRate)RV.playbackRate=RA.playbackRate;
 if(RV.paused){var p=RV.play();if(p&&p.catch)p.catch(rcNo)}}
function rcVClear(){try{RV.pause();RV.removeAttribute('src');RV.load()}catch(e){}}
function rcVPark(){var sl=document.getElementById('rcvslot');if(RC.fs)return;if(sl&&RC.open){if(RV.parentNode!==sl)sl.appendChild(RV)}else if(RV.parentNode!==RVH)RVH.appendChild(RV)}
RV.addEventListener('loadedmetadata',function(){
 if(!RC.vid)return;
 if(!RV.videoWidth){ /* an mp4 with sound only: treat it like audio */
  RC.vid=0;rcVClear();rcFsClose();RVH.appendChild(RV);RC.speed=RC.gs;RA.defaultPlaybackRate=RC.speed;RA.playbackRate=RC.speed;rcDrawFull();rcMini();rcRefresh();return}
 var sl=document.getElementById('rcvslot');if(sl)sl.style.aspectRatio=Math.min(2.4,Math.max(1.2,RV.videoWidth/RV.videoHeight))+'';
 rcVSeek();rcVSync(1)});
function rcBlocked(e){rcPP();if(e&&e.name==='NotAllowedError')toast('Tap play to start')}
function rcUnlock(){if(RC.unl||RC.live)return;try{RA.src=RCSIL;var p=RA.play();if(p&&p.then)p.then(function(){RC.unl=1}).catch(function(){});else RC.unl=1}catch(e){}}
function rcPlay(id,at){
 var it=rcItem(id);if(!it)return;
 if(!rcOn(id)){rcGet(it);return}
 rcUnlock();
 if(RC.cur===id&&RC.live){if(at!=null)RA.currentTime=at;var pr=RA.play();if(pr&&pr.catch)pr.catch(rcBlocked);rcOpenFull();return}
 if(RC.live){rcPos(1);RA.pause()}
 rcVClear();rcFsClose();RC.cur=id;RC.live=0;RC.loop=null;var tok=RC.tok=(RC.tok||0)+1;
 RC.vid=rcIsVid(it)?1:0;RC.speed=RC.vid?(rcPg(id).s||1):RC.gs;
 if(RC.once)RA.removeEventListener('loadedmetadata',RC.once);
 rcOpenFull();rcDrawFull();rcMini();
 rcBlob(id).then(function(b){
  if(RC.cur!==id||tok!==RC.tok)return;
  if(RC.url)URL.revokeObjectURL(RC.url);
  RC.url=URL.createObjectURL(b);
  var p=rcPg(id),st=at!=null?at:(p.fin?0:Math.max(0,(p.p||0)-2));
  var once=function(){RA.removeEventListener('loadedmetadata',once);
   if(st>0&&isFinite(RA.duration))RA.currentTime=Math.min(st,Math.max(0,RA.duration-1));
   if(isFinite(RA.duration)&&RA.duration>0){p.d=RA.duration}
   rcVSeek();rcTick(1);rcDrawFull();rcMS()};
  RC.once=once;RA.addEventListener('loadedmetadata',once);
  RC.live=1;RA.src=RC.url;RA.defaultPlaybackRate=RC.speed;RA.playbackRate=RC.speed;
  if(RC.vid){RV.muted=true;RV.defaultPlaybackRate=RC.speed;RV.playbackRate=RC.speed;RV.src=RC.url}
  var pr2=RA.play();if(pr2&&pr2.catch)pr2.catch(rcBlocked);
  rcMS()}).catch(function(e){
  if(tok!==RC.tok)return;
  RC.cur=null;RC.live=0;RC.vid=0;rcVClear();rcCloseFull();rcMini();
  var s=lbMsg(rcName(it),String(e&&e.message)==='missing'?'The saved copy on this device is incomplete. Remove it and save it again from Drive.':rcWhy(e));
  if(it.src!=='local'&&String(e&&e.message)==='missing'){delete RC.have[id];rcWipe(id).catch(function(){});rcRefresh()}})}
function rcToggle(){
 if(!RC.cur)return;
 if(!RC.live)return;
 if(RA.paused||RA.ended){var p=RA.play();if(p&&p.catch)p.catch(rcBlocked)}else RA.pause()}
function rcSeek(t){if(!RC.live)return;var d=RA.duration;RA.currentTime=Math.max(0,isFinite(d)?Math.min(d-0.2,t):t);rcVSeek();rcTick(1);rcPos(0)}
function rcSkip(s){if(!RC.live)return;rcSeek((RA.currentTime||0)+s)}
function rcSetSpeed(v){
 v=Math.round(Math.min(3,Math.max(.5,v))*20)/20;RC.speed=v;if(v!==1)RC.prev=v;
 if(RC.vid&&RC.cur)rcPg(RC.cur).s=v;else RC.gs=v; /* a video keeps its own speed, audio keeps the global one */
 RA.defaultPlaybackRate=v;RA.playbackRate=v;if(rcVOn())RV.playbackRate=v;rcSave();rcSpeedUI();rcMS()}
function rcStop(){
 rcPos(1);RA.pause();RC.live=0;RC.cur=null;RC.loop=null;rcFsClose();rcVClear();RC.vid=0;
 try{RA.removeAttribute('src');RA.load()}catch(e){}
 if(RC.url){URL.revokeObjectURL(RC.url);RC.url=''}
 try{if(navigator.mediaSession){navigator.mediaSession.metadata=null;navigator.mediaSession.playbackState='none'}}catch(e){}
 rcCloseFull();rcMini();rcRefresh();rcPushQ()}
/* position is saved every few seconds, on pause, and when the app goes to the background */
function rcPos(force){
 var id=RC.cur;if(!id||!RC.live||!isFinite(RA.currentTime))return;
 var p=rcPg(id);if(RA.ended)return;
 p.p=RA.currentTime;if(isFinite(RA.duration)&&RA.duration>0)p.d=RA.duration;p.t=Date.now();
 if(force||Date.now()-RC.sv>4000){RC.sv=Date.now();rcSave()}}
RA.addEventListener('play',function(){if(!RC.live)return;var p=rcPg(RC.cur);if(p.fin){p.fin=0;p.p=0}rcPP();rcMS();rcLoopWatch();rcVSync(1)});
RA.addEventListener('pause',function(){if(!RC.live)return;if(RC.vid)RV.pause();rcPos(1);rcPP();rcMS();rcPushQ();rcRefresh()});
RA.addEventListener('ended',function(){
 if(!RC.live)return;
 if(RC.vid)RV.pause();
 if(RC.rep){RA.currentTime=0;var p=RA.play();if(p&&p.catch)p.catch(rcBlocked);return}
 var q=rcPg(RC.cur);q.fin=1;q.p=0;q.t=Date.now();rcSave();rcPushQ();rcPP();rcTick(1);rcRefresh()});
RA.addEventListener('timeupdate',function(){if(!RC.live)return;var L=RC.loop;if(L&&L.b!=null&&RA.currentTime>=L.b&&RA.currentTime<L.b+30)RA.currentTime=L.a;rcVSync(0);rcTick();rcPos(0)});
RA.addEventListener('durationchange',function(){if(RC.live)rcTick(1)});
RA.addEventListener('seeked',function(){if(RC.live){rcVSeek();rcMS()}});
RA.addEventListener('ratechange',function(){if(rcVOn())RV.playbackRate=RA.playbackRate});
RA.addEventListener('error',function(){
 if(!RC.live||!RA.error)return;
 var c=RA.error.code;toast(c===4?'This device cannot play this file type. Add an m4a, mp3 or mp4 copy.':'Could not play this recording. Remove it from this device and save it again.');rcPP()});
window.addEventListener('pagehide',function(){rcPos(1)});
document.addEventListener('visibilitychange',function(){if(document.hidden){rcPos(1);rcPushQ();if(RCP.q){clearTimeout(RCP.t);rcPushAll()}if(rcVOn())RV.pause()}else rcVSync(1)});
/* loop a section and repeat the whole recording */
var RCLT=0;
function rcLoopWatch(){
 clearInterval(RCLT);if(!RC.loop||RC.loop.b==null)return;
 RCLT=setInterval(function(){
  var L=RC.loop;if(!L||L.b==null||!rcPlaying()){clearInterval(RCLT);return}
  var t=RA.currentTime;if(t>=L.b)RA.currentTime=L.a},60)}
function rcLoopTap(){
 if(!RC.live)return;var t=Math.round(RA.currentTime*10)/10;
 if(!RC.loop){RC.loop={a:t};toast('Loop starts at '+rcFmt(t)+'. Tap again where it should end.')}
 else if(RC.loop.b==null){
  if(t<=RC.loop.a+0.5){toast('Pick an end later than the start');return}
  RC.loop.b=t;RA.currentTime=RC.loop.a;rcLoopWatch();toast('Looping '+rcFmt(RC.loop.a)+' to '+rcFmt(t))}
 else{RC.loop=null;clearInterval(RCLT);toast('Loop cleared')}
 haptic();rcDrawFull()}
/* bookmarks */
function rcMarks(id){return (rcPg(id).m||[]).filter(function(x){return !x.d}).sort(function(a,b){return a.t-b.t})}
function rcMark(){
 var id=RC.cur;if(!id||!RC.live)return;var p=rcPg(id);p.m=p.m||[];
 p.m.push({u:'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),t:Math.round(RA.currentTime*10)/10,n:'',ts:Date.now(),d:0});
 p.t=Date.now();rcSave();rcPushQ();haptic();toast('Bookmark added at '+rcFmt(RA.currentTime));rcDrawFull()}
function rcMarkEdit(u){
 var id=RC.cur,p=rcPg(id),x=(p.m||[]).filter(function(y){return y.u===u})[0];if(!x)return;
 var s=sheet('<h3>Bookmark at '+rcFmt(x.t)+'</h3><input id="rcmn" type="text" placeholder="What is here? (optional)" autocomplete="off" value="'+esc(x.n||'')+'"><button class="btn" id="rcms">Save</button><button class="btn alt" id="rcmd">Delete bookmark</button><button class="btn alt" data-close="1">Cancel</button>');
 var inp=s.querySelector('#rcmn');setTimeout(function(){inp.focus()},60);
 function save(){x.n=inp.value.trim().slice(0,80);x.ts=Date.now();p.t=Date.now();rcSave();rcPushQ();s.remove();rcDrawFull()}
 s.querySelector('#rcms').onclick=save;inp.addEventListener('keydown',function(e){if(e.key==='Enter')save()});
 s.querySelector('#rcmd').onclick=function(){x.d=1;x.ts=Date.now();p.t=Date.now();rcSave();rcPushQ();s.remove();rcDrawFull();haptic()}}
/* ---------- UI: list ---------- */
function rcRow(it){
 var on=rcOn(it.id),st=RC.dl[it.id],m=RC.have[it.id],p=RC.prog[it.id]||{},pc=rcPct(it.id),now=RC.cur===it.id,sub,line='',go;
 var meta=rcDate(it.ts)+(p.d?' · '+rcLen(p.d):'')+' · '+rcMB(it.size);
 if(st&&st.run||st&&st.wait){
  var d=Math.min(it.size,(st.i||0)*(st.cs||RCCH)),pcd=it.size?Math.round(d/it.size*100):0;
  line=st.wait?'<small>Waiting for the other download</small>':'<small data-rctxt="'+esc(it.id)+'">Saving '+rcMB(d)+' of '+rcMB(it.size)+'</small>';
  sub='<div class="rc-bar"><i data-rcbar="'+esc(it.id)+'" style="width:'+Math.max(2,pcd)+'%"></i></div>';
  go='<span data-rcpc="'+esc(it.id)+'">'+(st.wait?'..':pcd+'%')+'</span>'}
 else if(st&&st.err){line='<small class="bad">'+esc(st.err.length>70?'Stopped. Tap to try again':st.err)+'</small>';sub='';go=ic('dl',20)}
 else if(!on&&m&&m.got>0){line='<small>Paused at '+Math.round(Math.min(m.size,m.got*(m.cs||RCCH))/m.size*100)+'%. Tap to continue</small>';sub='';go=ic('dl',20)}
 else if(on){
  line='<small class="on">'+(pc>=100?'Finished':pc>0?pc+'% listened'+(p.d?' · '+rcLen(Math.max(0,p.d-p.p))+' left':''):'Saved on this device')+(it.changed?' · newer copy in Drive':'')+'</small>';
  sub=pc>0&&pc<100?'<div class="rc-bar"><i style="width:'+pc+'%"></i></div>':'';
  go=ic(now&&rcPlaying()?'pause':'play',20)}
 else{line='<small>In Drive. Tap to save</small>';sub='';go=ic('dl',20)}
 return '<div class="rc-row'+(now?' now':'')+'"><button class="rc-main" data-rc="tap" data-rid="'+esc(it.id)+'">'+rcTile(it)+'<span class="rc-info"><b>'+esc(rcName(it))+'</b><small>'+meta+'</small>'+line+sub+'</span></button><button class="rc-go'+(on?'':' dim')+'" data-rc="tap" data-rid="'+esc(it.id)+'" aria-label="'+(on?'Play':st&&(st.run||st.wait)?'Pause download':'Save on this device')+' '+esc(rcName(it))+'">'+go+'</button><button class="rc-more" data-rc="opt" data-rid="'+esc(it.id)+'" aria-label="Options for '+esc(rcName(it))+'">'+ic('dots',18)+'</button></div>'}
function rcMatch(it){var q=RC.q.trim().toLowerCase();return !q||rcName(it).toLowerCase().indexOf(q)>=0}
function rcFilter(L){
 if(RC.f==='In progress')return L.filter(function(x){var c=rcPct(x.id);return c>0&&c<100});
 if(RC.f==='On device')return L.filter(function(x){return rcOn(x.id)});
 if(RC.f==='Finished')return L.filter(function(x){return rcPct(x.id)>=100});
 return L}
function rcChips(){
 var c=[['All',RC.items.length],['In progress',RC.items.filter(function(x){var p=rcPct(x.id);return p>0&&p<100}).length],['On device',RC.items.filter(function(x){return rcOn(x.id)}).length],['Finished',RC.items.filter(function(x){return rcPct(x.id)>=100}).length]];
 return c.map(function(x){return '<button class="chip" data-rc="f" data-v="'+x[0]+'" aria-pressed="'+(RC.f===x[0])+'">'+x[0]+' <em>'+x[1]+'</em></button>'}).join('')}
function rcListHtml(){
 var L=rcFilter(RC.items.filter(rcMatch)),h='';
 if(RC.f==='All'&&!RC.q.trim()){
  var c=RC.items.filter(function(x){var p=rcPct(x.id);return rcOn(x.id)&&p>0&&p<100}).sort(function(a,b){return (RC.prog[b.id].t||0)-(RC.prog[a.id].t||0)})[0];
  if(c){var cp=RC.prog[c.id];h+='<div class="lbl rc-sec">Continue listening</div><button class="rc-cont" data-rc="tap" data-rid="'+esc(c.id)+'">'+rcTile(c)+'<span class="rc-info"><b>'+esc(rcName(c))+'</b><small>'+(cp.d?rcLen(Math.max(0,cp.d-cp.p))+' left':rcPct(c.id)+'% listened')+' · from '+rcFmt(cp.p)+'</small><div class="rc-bar"><i style="width:'+rcPct(c.id)+'%"></i></div></span><span class="rc-go" style="pointer-events:none">'+ic('play',24)+'</span></button><div class="lbl rc-sec">All recordings</div>'}}
 if(!L.length)return h+'<p class="note">'+(RC.items.length?'Nothing here.':'')+'</p>';
 return h+'<div class="rc-list">'+L.map(rcRow).join('')+'</div>'}
function rcHelp(){
 if(!CFG.url)return emptyCard('No recordings yet','Connect the Sheet in Sync to see the recordings in your Drive. You can still add a file from this device.',syncBtn());
 if(RC.v===1)return '<div class="rc-help"><b>One update first</b><p>Recordings need the newer Apps Script. You only do this once.</p><ol><li>Open your HQ script at script.google.com.</li><li>Replace everything with the latest apps-script.gs from the HQ repo, and put your own secret code back in the TOKEN line.</li><li>Run authDrive once and allow access.</li><li>Deploy, Manage deployments, edit, New version, Deploy.</li></ol><button class="btn" data-rc="refresh">I did it, check again</button></div>';
 if(RC.err)return '<p class="note">'+esc(RC.err)+'</p>';

 if((RC.busy||!RC.pt)&&!RC.items.length)return '<p class="note">Checking your Drive folder...</p>';
 if(!RC.items.length)return emptyCard('Nothing here yet','Tap Add audio or video to pick a file from Photos or Files. Or put recordings in the Drive folder called Meeting Recordings, then tap Refresh.');
 return ''}
function recordingsPage(){
 var rm=RC.items.length?RC.items.length+' recordings':'';var top=topBar(rm)+'<div class="hrow"><h1>Recordings</h1><small>'+(rcDevBytes()?rcMB(rcDevBytes())+' on this device':'')+'</small></div>'+subMeta(rm);
 var acts='<div class="chips rc-acts"><button class="chip" data-rc="add">'+ic('plus',16)+'Add audio or video</button>'+(CFG.url?'<button class="chip" data-rc="refresh">'+ic('refresh',16)+(RC.busy?'Checking…':'Refresh')+'</button>':'')+(RC.folder?'<a class="chip" href="'+esc(RC.folder)+'" target="_blank" rel="noopener">Drive folder</a>':'')+'</div>';
 var help=rcHelp();
 if(!RC.items.length)return top+help+acts;
 return top+'<div class="search"><label>'+ic('search',18)+'<input id="rcq" type="search" placeholder="Search recordings" autocomplete="off" value="'+esc(RC.q)+'"></label></div>'+help+acts+'<div class="chips" id="rcchips" style="margin-top:8px">'+rcChips()+'</div><div id="rclist">'+rcListHtml()+'</div>'}
function rcDraw(){var l=document.getElementById('rclist'),c=document.getElementById('rcchips');if(l)l.innerHTML=rcListHtml();if(c)c.innerHTML=rcChips()}
/* options sheet for one recording */
function rcOptions(id){
 var it=rcItem(id);if(!it)return;var on=rcOn(id),p=RC.prog[id]||{},fin=rcPct(id)>=100;
 var s=sheet('<h3>'+esc(rcName(it))+'</h3><p class="meta" style="margin:0">'+rcDate(it.ts)+' · '+rcMB(it.size)+(it.src==='local'?' · only on this device':'')+'</p>'
  +'<button class="btn alt" data-o="rename" style="margin-top:0">Rename</button>'
  +(on?'<button class="btn alt" data-o="fin" style="margin-top:0">'+(fin?'Mark as not listened':'Mark as listened')+'</button>':'')
  +(it.src!=='local'?'<a class="btn alt" style="display:grid;place-items:center;margin-top:0" href="https://drive.google.com/file/d/'+esc(id)+'/view" target="_blank" rel="noopener">Open in Drive</a>':'')
  +(RC.cur===id?'<button class="btn alt" data-o="stop" style="margin-top:0">Stop and close player</button>':'')
  +(on||RC.have[id]?'<button class="btn alt" data-o="rm" style="margin-top:0;color:var(--crit)">Remove from this device</button>':'')
  +'<button class="btn" data-close="1" style="margin-top:0">Close</button>');
 s.addEventListener('click',function(e){var b=e.target.closest('[data-o]');if(!b)return;var o=b.dataset.o;
  if(o==='rename'){s.remove();rcRename(id)}
  else if(o==='fin'){var q=rcPg(id);if(fin){q.fin=0;q.p=0}else{q.fin=1;q.p=0}q.t=Date.now();rcSave();rcPushQ();s.remove();rcRefresh();rcDrawFull()}
  else if(o==='stop'){s.remove();rcStop()}
  else if(o==='rm'){s.remove();rcConfirmRemove(id)}})}
function rcRename(id){
 var it=rcItem(id);if(!it)return;
 var s=sheet('<h3>Rename</h3><input id="rcrn" type="text" autocomplete="off" value="'+esc(rcName(it))+'"><button class="btn" id="rcrs">Save</button><button class="btn alt" id="rcrr">Use the file name again</button><button class="btn alt" data-close="1">Cancel</button>');
 var inp=s.querySelector('#rcrn');setTimeout(function(){inp.focus();inp.select()},60);
 function save(){var v=inp.value.trim().slice(0,120);var p=rcPg(id);if(v)p.n=v;else delete p.n;p.t=Date.now();rcSave();rcPushQ();s.remove();rcRefresh();rcDrawFull();rcMini()}
 s.querySelector('#rcrs').onclick=save;inp.addEventListener('keydown',function(e){if(e.key==='Enter')save()});
 s.querySelector('#rcrr').onclick=function(){inp.value=String(it.name).replace(/\.[a-z0-9]{2,4}$/i,'');save()}}
function rcConfirmRemove(id){
 var it=rcItem(id);if(!it)return;var loc=it.src==='local';
 var s=sheet('<h3>Remove from this device?</h3><p class="meta" style="margin:0;font-size:13.5px;line-height:1.5;color:var(--ink)">'+(loc?'This file only exists on this device, so removing it deletes it for good.':'It frees '+rcMB(it.size)+'. The recording stays in Drive and you can save it again any time. Your position and bookmarks are kept.')+'</p><button class="btn" id="rcyes" style="background:var(--crit);color:#fff">Remove</button><button class="btn alt" data-close="1">Cancel</button>');
 s.querySelector('#rcyes').onclick=function(){
  s.remove();if(RC.cur===id)rcStop();
  rcWipe(id).then(function(){
   if(loc||it.gone){RC.items=RC.items.filter(function(x){return x.id!==id});delete RC.prog[id]}
   rcSave();rcRefresh();toast('Removed from this device')}).catch(function(e){toast(rcWhy(e))})}}
/* ---------- UI: mini player ---------- */
function rcMini(){
 var el=document.getElementById('rcmini'),it=RC.cur&&rcItem(RC.cur),show=!!it&&!RC.open;
 if(!el){el=document.createElement('div');el.id='rcmini';el.className='rc-mini';el.hidden=true;FR.appendChild(el)}
 FR.classList.toggle('hasmini',show);
 if(!show){el.hidden=true;return}
 el.hidden=false;
 el.innerHTML='<div class="in"><button class="rc-mm" data-rc="max" aria-label="Open player">'+rcTile(it)+'<span class="rc-mt"><b>'+esc(rcName(it))+'</b><small id="rcmsub"></small></span></button><button class="rc-spd2" data-rc="cyc" id="rcmsp" aria-label="Change speed"></button><button class="rc-ib" data-rc="b15" aria-label="Back 15 seconds">'+ic('back',22)+'</button><button class="rc-ib rc-mpp" data-rc="pp" data-rcpp="1" data-sz="20"></button><i class="rc-mbar"><s id="rcmb"></s></i></div>';
 rcPP();rcSpeedUI();rcTick(1)}
/* ---------- UI: full player ---------- */
function rcOpenFull(){
 if(RC.open)return;RC.open=1;
 var d=document.createElement('div');d.className='rc-full';d.id='rcfull';d.setAttribute('role','dialog');d.setAttribute('aria-label','Recording player');
 FR.appendChild(d);rcDrawFull();rcMini();
 var top=d.querySelector('.rc-top'),y0=0,dy=0;
 d.addEventListener('touchstart',function(e){var t=e.target.closest('.rc-top');if(!t||e.touches.length!==1)return;y0=e.touches[0].clientY;dy=0},{passive:true});
 d.addEventListener('touchmove',function(e){if(!y0)return;dy=Math.max(0,e.touches[0].clientY-y0);var c=d.querySelector('.rc-card');if(c)c.style.transform='translateY('+dy+'px)'},{passive:true});
 d.addEventListener('touchend',function(){if(!y0)return;var c=d.querySelector('.rc-card');y0=0;if(dy>90){rcCloseFull();return}if(c){c.style.transition='transform .2s';c.style.transform='';setTimeout(function(){c.style.transition=''},220)}})}
function rcCloseFull(){
 var d=document.getElementById('rcfull');RC.open=0;rcFsClose();
 if(d&&d.contains(RV))RVH.appendChild(RV);rcVSync(0);
 if(d){if(REDUCE)d.remove();else{d.classList.add('out');setTimeout(function(){d.remove()},220)}}
 rcMini();rcRefresh()}
function rcSpeedUI(){
 var v=document.getElementById('rcsv');if(v)v.innerHTML='<span>'+rcSp(RC.speed)+'×</span><small>'+(RC.speed===1?'Normal speed. Tap to go back to '+rcSp(RC.prev||2)+'×':'Tap to hear it at normal speed')+'</small>';
 document.querySelectorAll('[data-rcsp]').forEach(function(b){b.setAttribute('aria-pressed',+b.dataset.rcsp===RC.speed)});
 var m=document.getElementById('rcmsp');if(m)m.textContent=rcSp(RC.speed)+'×';
 m=document.getElementById('rcfsp');if(m)m.textContent=rcSp(RC.speed)+'×';
 rcTick(1)}
function rcPP(){
 var pl=rcPlaying();
 document.querySelectorAll('[data-rcpp]').forEach(function(b){var z=+b.dataset.sz||34;b.innerHTML=!RC.live&&RC.cur?'<span style="font-size:11px;font-weight:700">...</span>':ic(pl?'pause':'play',z);b.setAttribute('aria-label',pl?'Pause':'Play')});
 if(tab==='recordings'&&RC.cur){var r=document.querySelector('.rc-row.now .rc-go');if(r)r.innerHTML=ic(pl?'pause':'play',20)}
 try{if(navigator.mediaSession)navigator.mediaSession.playbackState=RC.live?(pl?'playing':'paused'):'none'}catch(e){}}
function rcTick(f){
 var id=RC.cur;if(!id)return;
 var t=RC.live?(RA.currentTime||0):((RC.prog[id]||{}).p||0),d=RC.live&&isFinite(RA.duration)&&RA.duration>0?RA.duration:((RC.prog[id]||{}).d||0);
 ['rcsc','rcsc2'].forEach(function(k){var sc=document.getElementById(k);
  if(sc){if(d&&+sc.max!==Math.round(d))sc.max=Math.round(d);if(f||Date.now()-RC.scrub>700)sc.value=Math.round(t);sc.style.setProperty('--p',d?(Math.min(100,t/d*100))+'%':'0%')}});
 var a2=document.getElementById('rcel2'),b2=document.getElementById('rcrem2');if(a2)a2.textContent=rcFmt(t);if(b2)b2.textContent=d?'-'+rcFmt(Math.max(0,d-t)):'';
 var a=document.getElementById('rcel'),b=document.getElementById('rcrem'),c=document.getElementById('rcleft');
 if(a)a.textContent=rcFmt(t);if(b)b.textContent=d?'-'+rcFmt(Math.max(0,d-t)):'';
 if(c){var left=Math.max(0,d-t)/RC.speed;c.textContent=!d?'':left<60?'Less than a minute left':'About '+rcLen(left)+' left at '+rcSp(RC.speed)+'×'}
 var ms=document.getElementById('rcmsub');if(ms)ms.textContent=rcFmt(t)+(d?' / '+rcFmt(d):'');
 var mb=document.getElementById('rcmb');if(mb)mb.style.width=d?Math.min(100,t/d*100)+'%':'0%'}
function rcLoopBar(){
 var L=RC.loop,d=RC.live&&isFinite(RA.duration)?RA.duration:0;
 if(!L||L.b==null||!d)return '';
 return '<i class="rc-lp" style="left:'+(L.a/d*100)+'%;width:'+Math.max(.6,(L.b-L.a)/d*100)+'%"></i>'}
function rcDrawFull(){
 var el=document.getElementById('rcfull'),it=RC.cur&&rcItem(RC.cur);if(!el)return;if(!it){if(el.contains(RV))RVH.appendChild(RV);el.remove();RC.open=0;return}
 var d=rcD(it.ts),p=rcPg(it.id),mk=rcMarks(it.id),L=RC.loop;
 var loopTxt=!L?'Loop section':L.b==null?'Set loop end ('+rcFmt(L.a)+')':'Looping '+rcFmt(L.a)+' to '+rcFmt(L.b)+' · clear';
 var rcS=[el.scrollTop,(el.querySelector('.rc-card')||{}).scrollTop||0];
 if(el.contains(RV))RVH.appendChild(RV); /* keep RV alive while the markup is rebuilt */
 el.innerHTML='<div class="rc-card"><div class="rc-top"><button class="rc-ib" data-rc="min" aria-label="Minimise player">'+ic('chev',26)+'</button><span class="rc-lab">'+(RC.vid?'Video':'Recording')+'</span><button class="rc-ib" data-rc="optc" aria-label="More options">'+ic('dots',22)+'</button></div>'
 +'<div class="rc-body">'+(RC.vid?'<div class="rc-vid" id="rcvslot" data-rc="fs" role="button" aria-label="Full screen video"></div>':'<div class="rc-cover" style="'+rcPal(it.id)+'"><small>'+MON[d.getUTCMonth()]+'</small><b>'+d.getUTCDate()+'</b><small>'+WD[d.getUTCDay()].slice(0,3)+'</small></div>')
 +'<h2 class="rc-ti">'+esc(rcName(it))+'</h2><p class="rc-su">'+rcDate(it.ts)+(p.d?' · '+rcLen(p.d):'')+' · '+rcMB(it.size)+'</p>'
 +'<div class="rc-sc"><input id="rcsc" type="range" min="0" max="'+Math.max(1,Math.round(p.d||1))+'" step="1" value="'+Math.round(p.p||0)+'" aria-label="Position in recording">'+rcLoopBar()+'<div class="rc-times"><span id="rcel">0:00</span><span id="rcrem"></span></div><p class="rc-left" id="rcleft"></p></div>'
 +'<div class="rc-tr"><button class="rc-sk" data-rc="b15" aria-label="Back 15 seconds">'+ic('back',58)+'<i>15</i></button><button class="rc-pp" data-rc="pp" data-rcpp="1" data-sz="34"></button><button class="rc-sk" data-rc="f30" aria-label="Forward 30 seconds">'+ic('fwd',58)+'<i>30</i></button></div>'
 +'<div class="card rc-spd"><div class="lbl">Speed</div><div class="rc-sph"><button class="rc-rb" data-rc="sm" aria-label="Slower">−</button><button class="rc-sv" id="rcsv" data-rc="s1"></button><button class="rc-rb" data-rc="sp" aria-label="Faster">+</button></div><div class="chips">'+RCPRE.map(function(v){return '<button class="chip" data-rc="spd" data-rcsp="'+v+'" aria-pressed="'+(RC.speed===v)+'">'+rcSp(v)+'×</button>'}).join('')+'</div></div>'
 +'<div class="rc-tools">'+(RC.vid?'<button class="chip" data-rc="fs">'+ic('video',16)+'Full screen</button>':'')+'<button class="chip" data-rc="mark">'+ic('mark',16)+'Bookmark</button><button class="chip" data-rc="loop" aria-pressed="'+(!!L)+'">'+ic('repeat',16)+esc(loopTxt)+'</button><button class="chip" data-rc="rep" aria-pressed="'+(!!RC.rep)+'">'+ic('repeat',16)+'Repeat all</button></div>'
 +'<div class="lbl" style="margin:18px 0 4px">Bookmarks</div>'
 +(mk.length?mk.map(function(x,i){return '<div class="rc-mk"><button class="chip" data-rc="go" data-t="'+x.t+'" aria-label="Jump to '+rcFmt(x.t)+'">'+rcFmt(x.t)+'</button><button class="rc-mn'+(x.n?'':' empty')+'" data-rc="mn" data-u="'+esc(x.u)+'">'+esc(x.n||'Bookmark '+(i+1))+'</button></div>'}).join(''):'<p class="note" style="margin:0">Tap Bookmark to mark a moment you want to hear again.</p>')
 +'</div></div>';
 var sl=document.getElementById('rcvslot');if(sl&&!RC.fs){sl.appendChild(RV);rcVSync(1)}
 rcPP();rcSpeedUI();rcTick(1)}
/* ---------- full screen video view (an HQ overlay, not the native one, so the muted picture never takes over from the audio) ---------- */
var RCFT=0;
function rcFsPing(){var d=document.getElementById('rcfs');if(!d)return;d.classList.add('show');clearTimeout(RCFT);RCFT=setTimeout(function(){d.classList.remove('show')},3000)}
function rcFsOpen(){
 if(RC.fs||!RC.vid||!RC.cur)return;var it=rcItem(RC.cur);if(!it)return;
 RC.fs=1;var d=document.createElement('div');d.className='rc-fs';d.id='rcfs';d.setAttribute('role','dialog');d.setAttribute('aria-label','Full screen video');
 d.innerHTML='<div class="rc-fsv" id="rcfsv"></div><div class="rc-fsc"><div class="rc-fst"><button class="rc-ib" data-rc="fsx" aria-label="Close full screen">'+ic('chev',26)+'</button><b>'+esc(rcName(it))+'</b></div>'
 +'<div class="rc-fsm"><button class="rc-sk" data-rc="b15" aria-label="Back 15 seconds">'+ic('back',58)+'<i>15</i></button><button class="rc-pp" data-rc="pp" data-rcpp="1" data-sz="34"></button><button class="rc-sk" data-rc="f30" aria-label="Forward 30 seconds">'+ic('fwd',58)+'<i>30</i></button></div>'
 +'<div class="rc-fsb rc-sc"><input id="rcsc2" type="range" min="0" max="'+Math.max(1,Math.round(rcPg(it.id).d||1))+'" step="1" value="0" aria-label="Position in video"><div class="rc-times"><span id="rcel2">0:00</span><button class="rc-spd2" data-rc="cyc" id="rcfsp" aria-label="Change speed"></button><span id="rcrem2"></span></div></div></div>';
 d.addEventListener('click',function(e){
  if(e.target.closest('button,input')){rcFsPing();return}
  if(d.classList.contains('show')){d.classList.remove('show');clearTimeout(RCFT)}else rcFsPing()});
 document.body.appendChild(d);d.querySelector('#rcfsv').appendChild(RV);
 rcPP();rcSpeedUI();rcTick(1);rcVSync(1);rcFsPing()}
function rcFsClose(){
 var d=document.getElementById('rcfs');clearTimeout(RCFT);
 if(!RC.fs&&!d)return;RC.fs=0;
 if(d&&d.contains(RV))RVH.appendChild(RV);
 if(d)d.remove();
 rcVPark();rcVSync(1)}
/* lock screen and headphone controls */
function rcMSInit(){
 if(!('mediaSession' in navigator))return;
 var ms=navigator.mediaSession;
 function on(a,f){try{ms.setActionHandler(a,f)}catch(e){}}
 on('play',function(){if(RC.live){var p=RA.play();if(p&&p.catch)p.catch(function(){})}});
 on('pause',function(){RA.pause()});
 on('seekbackward',function(d){rcSkip(-((d&&d.seekOffset)||15))});
 on('seekforward',function(d){rcSkip((d&&d.seekOffset)||30)});
 on('seekto',function(d){if(d&&d.seekTime!=null)rcSeek(d.seekTime)});
 on('previoustrack',null);on('nexttrack',null)}
function rcMS(){
 if(!('mediaSession' in navigator)||!RC.cur)return;
 var it=rcItem(RC.cur);if(!it)return;
 try{navigator.mediaSession.metadata=new MediaMetadata({title:rcName(it),artist:RC.vid?'HQ':'HQ Recordings',album:rcDate(it.ts)})}catch(e){}
 try{if(RC.live&&isFinite(RA.duration)&&RA.duration>0)navigator.mediaSession.setPositionState({duration:RA.duration,playbackRate:RC.speed,position:Math.min(RA.currentTime||0,RA.duration)})}catch(e){}}
/* clicks */
document.addEventListener('click',function(e){
 var el=e.target.closest('[data-rc]');if(!el)return;
 var a=el.dataset.rc,id=el.dataset.rid;
 if(a==='tap'){
  var it=rcItem(id);if(!it)return;
  if(rcOn(id)){if(RC.cur===id&&RC.live&&RC.open===0&&el.classList.contains('rc-go')){rcToggle();return}rcPlay(id)}else rcGet(it);return}
 if(a==='opt'){rcOptions(id);return}
 if(a==='optc'){rcOptions(RC.cur);return}
 if(a==='f'){RC.f=el.dataset.v;rcDraw();return}
 if(a==='add'){if(RC.inp)RC.inp.click();return}
 if(a==='refresh'){if(!CFG.url){toast('Connect the Sheet first in Sync');return}RC.pt=0;rcPull(true);rcRefresh();return}
 if(a==='fs'){if(RC.fs)rcFsClose();else rcFsOpen();return}
 if(a==='fsx'){rcFsClose();return}
 if(a==='max'){rcOpenFull();return}
 if(a==='min'){rcCloseFull();return}
 if(a==='pp'){if(!RC.live){return}rcToggle();haptic();return}
 if(a==='b15'){rcSkip(-15);haptic();return}
 if(a==='f30'){rcSkip(30);haptic();return}
 if(a==='sm'){rcSetSpeed(RC.speed-0.05);return}
 if(a==='sp'){rcSetSpeed(RC.speed+0.05);return}
 if(a==='spd'){rcSetSpeed(+el.dataset.rcsp);haptic();return}
 if(a==='s1'){rcSetSpeed(RC.speed===1?(RC.prev||2):1);haptic();return}
 if(a==='cyc'){var nx=RCPRE.filter(function(v){return v>RC.speed+0.001})[0];rcSetSpeed(nx||1);haptic();return}
 if(a==='mark'){rcMark();return}
 if(a==='loop'){rcLoopTap();return}
 if(a==='rep'){RC.rep=RC.rep?0:1;haptic();rcDrawFull();return}
 if(a==='go'){rcSeek(+el.dataset.t);if(RA.paused){var p=RA.play();if(p&&p.catch)p.catch(rcBlocked)}haptic();return}
 if(a==='mn'){rcMarkEdit(el.dataset.u);return}});
document.addEventListener('input',function(e){
 var t=e.target;if(!t)return;
 if(t.id==='rcq'){RC.q=t.value;rcDraw();return}
 if((t.id==='rcsc'||t.id==='rcsc2')&&RC.live){RC.scrub=Date.now();RA.currentTime=+t.value;if(t.id==='rcsc2')rcFsPing();rcTick(0)}});
document.addEventListener('keydown',function(e){
 if(!RC.open)return;
 var t=e.target;if(t&&(t.tagName==='INPUT'&&t.type!=='range'||t.tagName==='TEXTAREA'))return;
 if(document.querySelector('.sheet-bg'))return;
 if(e.key===' '){if(t&&t.tagName==='BUTTON')return;e.preventDefault();rcToggle()}
 else if(e.key==='ArrowLeft'){e.preventDefault();rcSkip(-15)}
 else if(e.key==='ArrowRight'){e.preventDefault();rcSkip(30)}
 else if(e.key==='ArrowUp'){e.preventDefault();rcSetSpeed(RC.speed+0.05)}
 else if(e.key==='ArrowDown'){e.preventDefault();rcSetSpeed(RC.speed-0.05)}
 else if(e.key==='Escape'){if(RC.fs)rcFsClose();else rcCloseFull()}});
