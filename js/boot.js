if(window.ResizeObserver){new ResizeObserver(function(){fit()}).observe($('#stage'))}
window.addEventListener('resize',fit);
var saved='auto';try{saved=localStorage.getItem('hq-theme')||'auto'}catch(e){}
setTheme(saved);
mode='auto';document.querySelectorAll('[data-mode]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.mode===mode)});
if('serviceWorker' in navigator&&location.protocol.indexOf('http')===0)navigator.serviceWorker.register("sw.js").catch(function(){});
buildPeople();fit();render();
/* HQ no longer picks its own people: Top 5 and the old day list are gone (30 Dec 2026). The Sheet tab top3 stays */
try{['hq-day','hq-top3','hq-base-top3'].forEach(function(k){localStorage.removeItem(k)});if(PEND.top3)PEND.top3=false}catch(e){}
/* Library and Content moved to their own apps (14 Dec 2026): clear what they kept on this device */
try{var lbnd=localStorage.getItem('hq-lbnd');['hq-books','hq-bookprog','hq-booknotes','hq-lb-set','hq-lb-tts','hq-content','hq-pipeline','hq-plstat','hq-plcmd'].forEach(function(k){if(!(lbnd&&k==='hq-booknotes'))localStorage.removeItem(k)});if(window.indexedDB&&!lbnd)indexedDB.deleteDatabase('hq-lib');if(PEND.content)PEND.content=false;localStorage.removeItem('hq-base-content')}catch(e){}
pullTasks(1);setTimeout(askLog,1200);
document.addEventListener('visibilitychange',function(){if(document.hidden)return;if(Math.floor((Date.now()+7*36e5)/864e5)!==TD&&!rcPlaying()&&!document.querySelector('.sheet-bg')&&!RC.open){location.reload();return}setTimeout(askLog,500)});
/* a new day starts while the app stays open (an iPad left on the desk): reload once nothing is in progress */
setInterval(function(){if(Math.floor((Date.now()+7*36e5)/864e5)!==TD&&!rcPlaying()&&!document.querySelector('.sheet-bg')&&!RC.open)location.reload()},60000);
/* tell him when a new version of HQ was published */
var BUILD='',NEWV=0;
function newVer(){if(NEWV)return;NEWV=1;toastBtn('A new version of HQ is ready.','Reload',function(){location.reload()},20000)}
/* the shell opens from the saved copy, so a new service worker taking over (not only a change seen later) also means a new version */
if('serviceWorker' in navigator&&navigator.serviceWorker.controller)navigator.serviceWorker.addEventListener('controllerchange',newVer);
/* the page tag alone misses deploys that only change js or css, so the sw.js version (V, bumped on every deploy) is part of the tag */
function buildTag(){
 var page=fetch(location.pathname,{method:'HEAD',cache:'no-store'}).then(function(r){return r.headers.get('etag')||r.headers.get('last-modified')||''}).catch(function(){return ''});
 var sw=fetch('sw.js',{cache:'no-store'}).then(function(r){return r.ok?r.text():''}).then(function(t){var m=/V\s*=\s*['"]([^'"]+)['"]/.exec(t||'');return m?m[1]:''}).catch(function(){return ''});
 return Promise.all([page,sw]).then(function(a){return a[1]?a[0]+'|'+a[1]:''})}
if(location.protocol.indexOf('http')===0){buildTag().then(function(t){BUILD=t});
 document.addEventListener('visibilitychange',function(){if(document.hidden)return;if(!BUILD){buildTag().then(function(t){BUILD=t});return}buildTag().then(function(t){if(t&&t!==BUILD){BUILD=t;newVer()}})})}
