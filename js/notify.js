/* ---------- Notifications: Web Push on this device (More > Settings > Notifications), deep links (?go=today | find | monitoring | cleanup | person:<id>) ----------
   Apps Script (notify.gs) keeps the devices in the pushsubs tab and logs every notification in notifs. The public key below is safe in the repo. */
var NT_KEY='BOiW1tblq4i3f9gsEW0Li0tMDPFFoYN-HuFxlf2xSx3Bk8nDBpfdGDuq8_myJcccqa24mXtbJFkd7w_2HB1eucE';
I.bell='<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>';
function ntIOS(){return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
function ntStandalone(){return window.navigator.standalone===true||(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)}
function ntWas(){try{return localStorage.getItem('hq-push-ep')||''}catch(e){return ''}}
function ntSetWas(v){try{if(v)localStorage.setItem('hq-push-ep',v);else localStorage.removeItem('hq-push-ep')}catch(e){}}
/* kind: home (iOS, not on the Home Screen) | none | blocked | ok */
function ntKind(){
 if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))return ntIOS()&&!ntStandalone()?'home':'none';
 if(ntIOS()&&!ntStandalone())return 'home';
 if(Notification.permission==='denied')return 'blocked';
 return 'ok'}
function ntSub(){var k=ntKind();
 if(k==='home')return 'Add HQ to your Home Screen first';
 if(k==='none')return 'Not supported here';
 if(k==='blocked')return 'Blocked in Settings';
 return ntWas()?'On on this device':'Off'}
function ntGetSub(){return navigator.serviceWorker.getRegistration().then(function(r){return r?r.pushManager.getSubscription():null})}
function ntB64(s){var p='='.repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/')),a=new Uint8Array(r.length);for(var i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a}
function ntDevice(){var u=navigator.userAgent;return (/iPad/.test(u)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'iPad':/iPhone/.test(u)?'iPhone':/Mac/.test(u)?'Mac':'Browser')+' · '+isoOf(TD)}
/* plain reason for any Apps Script answer that is not ok */
function ntWhy(j){
 if(!j)return 'No answer from the Apps Script.';
 if(j.error==='token')return 'The secret code does not match. Check Sync.';
 if(j.error==='bad-request'&&!j.message)return 'Update the Apps Script first (notify.gs), then deploy a new version.';
 if(j.error==='server'&&/notifyAction_|hqNotify/.test(j.message||''))return 'Update the Apps Script first (notify.gs), then deploy a new version.';
 if(j.error==='push')return 'The push server said: '+String(j.message||'no reason').slice(0,140);
 return 'Apps Script error'+(j.message?': '+String(j.message).slice(0,120):'')+'.'}
function ntOn(){
 if(!CFG.url)return Promise.reject(new Error('Connect the Sheet first in Sync.'));
 return Notification.requestPermission().then(function(p){
  if(p!=='granted')throw new Error(p==='denied'?'Notifications are blocked. Allow them for HQ in Settings, Notifications, HQ.':'Notifications were not allowed.');
  return navigator.serviceWorker.ready}).then(function(reg){
  return reg.pushManager.getSubscription().then(function(s){return s||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ntB64(NT_KEY)}).catch(function(e){throw new Error('This device could not sign up for notifications ('+String(e&&e.message||e).slice(0,90)+'). Try again, or reopen HQ from the Home Screen.')})})}).then(function(s){
  var j=s.toJSON();
  return postAct({action:'pushsub',op:'add',sub:{endpoint:j.endpoint,keys:j.keys},device:ntDevice()}).then(function(r){if(!r||!r.ok)throw new Error(ntWhy(r));ntSetWas(j.endpoint)})})}
function ntOff(){
 return ntGetSub().then(function(s){if(!s){ntSetWas('');return}var ep=s.endpoint;
  return s.unsubscribe().then(function(){ntSetWas('');if(!CFG.url)return;return postAct({action:'pushsub',op:'remove',sub:{endpoint:ep}}).then(function(r){if(!r||!r.ok)throw new Error('Off on this device, but the Sheet still lists it: '+ntWhy(r))})})})}
function ntRows(){return CFG.url?getTab('notifs',400).then(function(j){if(j.error)throw new Error(ntWhy(j));return (j.rows||[]).filter(function(r){return r.time}).slice(-20).reverse()}):Promise.resolve([])}
function ntGo(u){var m=/[?&]go=([^&#]+)/.exec(u||'');return m?decodeURIComponent(m[1]):''}
function ntList(rows){
 if(!rows.length)return emptyCard('Nothing sent yet','Notifications you get show up here too, so a swiped-away one is not lost.');
 return '<div class="card nt-list" style="margin-top:0">'+rows.map(function(r,i){var bad=r.status!=='sent',g=ntGo(r.url);
  return '<'+(g?'button data-ntgo="'+esc(g)+'"':'div')+' class="lrow nt-row'+(i?'':' first')+'"><b>'+esc(r.title)+'</b>'+(r.body?'<span>'+esc(r.body)+'</span>':'')+'<small class="meta">'+esc(String(r.time).slice(5))+(bad?' · '+esc(r.status)+(r.reason?': '+esc(r.reason):''):'')+'</small></'+(g?'button':'div')+'>'}).join('')+'</div>'}
function ntSheet(){
 var s=sheet('<h3>Notifications</h3><div id="ntbody"><p class="meta" style="margin:0">Checking this device…</p></div><button class="btn alt" data-close="1">Close</button>');
 s.classList.add('ntsheet');
 var msg='';
 function paint(){
  var b=s.querySelector('#ntbody');if(!b)return;var k=ntKind();
  if(k==='home'){b.innerHTML=emptyCard('Add HQ to your Home Screen first','On iPhone and iPad, notifications only work from the Home Screen app. In Safari tap Share, then Add to Home Screen, and open HQ from there.');return}
  if(k==='none'){b.innerHTML=emptyCard('Not supported here','This browser cannot get notifications. Use HQ from the Home Screen on iPhone or iPad, or Safari on Mac.');return}
  if(k==='blocked'){b.innerHTML=emptyCard('Blocked','Notifications for HQ are turned off. Open Settings, Notifications, HQ and allow them, then come back here.');list();return}
  ntGetSub().then(function(sub){
   var was=ntWas(),on=!!sub&&!!was&&sub.endpoint===was,lost=!!was&&!on;
   var h=segc([['on','On'],['off','Off']],on?'on':'off','data-ntset-v','Notifications on this device');
   h+='<p class="meta" style="margin:0">'+(on?'On on this device. Meeting briefs, new quiz leads, failures and the team data reminder.':'Off on this device. Turn on to get meeting briefs, new quiz leads, failures and the team data reminder here.')+'</p>';
   if(lost)h+='<p class="meta nt-warn" style="margin:0">This device had notifications on, but the subscription is gone (iOS drops it sometimes). Tap On to turn them back on.</p>';
   if(msg)h+='<p class="meta nt-warn" style="margin:0" role="alert">'+esc(msg)+'</p>';
   if(on)h+='<button class="btn" data-nttest="1" style="margin-top:0">Send test</button>';
   h+='<div class="lbl">Recent</div><div id="ntrecent"><p class="meta" style="margin:0">Loading…</p></div>';
   b.innerHTML=h;list()}).catch(function(e){b.innerHTML=emptyCard('Could not check this device',esc(String(e&&e.message||e).slice(0,140)))})}
 function list(){var r=s.querySelector('#ntrecent');if(!r){var b=s.querySelector('#ntbody');if(!b)return;b.insertAdjacentHTML('beforeend','<div class="lbl">Recent</div><div id="ntrecent"></div>');r=s.querySelector('#ntrecent')}
  if(!CFG.url){r.innerHTML=emptyCard('Not connected','Connect the Sheet in Sync to see recent notifications.',syncBtn());return}
  ntRows().then(function(rows){var x=s.querySelector('#ntrecent');if(x)x.innerHTML=ntList(rows)}).catch(function(e){var x=s.querySelector('#ntrecent');if(x)x.innerHTML='<p class="meta" style="margin:0">Could not load recent notifications. '+esc(String(e&&e.message||e).slice(0,140))+'</p>'})}
 s.addEventListener('click',function(e){
  var v=e.target.closest('[data-ntset-v]'),t=e.target.closest('[data-nttest]'),g=e.target.closest('[data-ntgo]');
  if(g){s.remove();ntOpen(g.dataset.ntgo);return}
  if(v){var want=v.dataset.ntsetV;v.disabled=true;msg='';
   (want==='on'?ntOn():ntOff()).then(function(){haptic(true);toast(want==='on'?'Notifications are on':'Notifications are off')}).catch(function(err){msg=String(err&&err.message||err);toast('Notifications: '+msg.slice(0,80))}).then(function(){paint();ntTile()});return}
  if(t){t.disabled=true;t.textContent='Sending…';msg='';
   postAct({action:'pushtest'}).then(function(j){if(!j||!j.ok)throw new Error(ntWhy(j));if(!j.sent)throw new Error('The test reached no device'+(j.errors&&j.errors.length?': '+j.errors[0]:'.')+' Turn Off and On again.');toast('Test sent. It should arrive in a few seconds.')}).catch(function(err){msg=String(err&&err.message||err);toast('Test not sent')}).then(function(){paint()})}});
 paint()}
function ntTile(){var t=document.querySelector('[data-ntset] small');if(t)t.textContent=ntSub()}
document.addEventListener('click',function(e){if(e.target.closest('[data-ntset]'))ntSheet()});

/* ---------- deep links ---------- */
function ntOpen(go){
 go=String(go||'');
 document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});
 if(typeof yrOpen==='function'&&yrOpen(go))return;
 if(go==='monitoring'){tab='team';teamTab='Focus';render();return}
 if(go==='people'){tab='work';render();return}
 if(go==='cleanup'){tab='cleanup';render();return}
 if(go==='find'){tab=dyOn()?'find':'more';render();return}
 if(go==='chat'||go.indexOf('chat:')===0){tab='chat';CH.open=go.length>5?go.slice(5):'';if(typeof chMarkOpen==='function')chMarkOpen();render();if(typeof chPull==='function')chPull();return}
 if(go.indexOf('person:')===0){var id=go.slice(7),tries=0;
  (function find(){
   var i=-1;people.forEach(function(p,k){if(i<0&&p.raw&&String(p.raw.id)===id)i=k});
   if(i<0){if(CFG.url&&!PPULLED&&tries++<24){setTimeout(find,500);return}tab='today';sel=TD;render();toast('That person is not in HQ any more');return}
   if(wide()){tab='work';render();WSEL=i;workPane();return}
   tab='work';render();sheet(pdetail(people[i])+'<button class="btn alt" data-close="1">Close</button>')})();return}
 tab='today';sel=TD;render()}
function ntBoot(){var go=ntGo(location.search);if(!go)return;
 try{var u=new URL(location.href);u.searchParams.delete('go');history.replaceState(null,'',u.pathname+u.search+u.hash)}catch(e){}
 ntOpen(go)}
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',function(e){var d=e.data||{};if(d.hqgo)ntOpen(d.hqgo)});
window.addEventListener('load',function(){setTimeout(ntBoot,0)});
