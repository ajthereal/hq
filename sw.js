const V='hq-v73';
const SHELL=['./','manifest.webmanifest','css/app.css','css/day.css','js/core.js','js/press.js','js/kit.js','js/sync.js','js/tasks.js','js/data-who.js','js/health.js','js/people.js','js/lists.js','js/sample.js','js/today.js','js/people-page.js','js/spot-logic.js','js/goals-logic.js','js/monitoring.js','js/more.js','js/recordings.js','js/genealogy.js','js/render.js','js/trips.js','js/ui.js','js/gen-import.js','js/brain-note.js','js/stock.js','js/crm.js','js/handlers.js','js/notify.js','js/chat.js','js/closer-logic.js','js/day-logic.js','js/day.js','js/day-today.js','js/auto-watch.js','js/day-add.js','js/day-team.js','js/day-goals.js','js/day-gen.js','js/group-logic.js','js/group.js','js/day-find.js','js/year-logic.js','js/day-year.js','js/class-logic.js','js/day-class.js','js/cleanup.js','js/boot.js','assets/fonts/gabarito-500.woff2','assets/fonts/gabarito-600.woff2','assets/fonts/gabarito-700.woff2','assets/fonts/hanken-grotesk-latin-wght-normal.woff2','assets/fonts/hanken-grotesk-latin-ext-wght-normal.woff2','icons/icon-192.png','icons/apple-touch-icon.png'];
// The Stock app (stock/) shares this worker and cache
SHELL.push('stock/','stock/stock.css','stock/host.js','stock/stock-logic.js','stock/app.js','stock/manifest.webmanifest','stock/icons/icon-192.png','stock/icons/apple-touch-icon.png');
// The Health app (health/), and the plan logic it shares with HQ
SHELL.push('js/health-plan.js','js/health-due.js','health/','health/health.css','health/host.js','health/app.js','health/manifest.webmanifest','health/icons/icon-192.png','health/icons/apple-touch-icon.png');
const SHELLP=new Set(SHELL.map(u=>new URL(u,self.location).pathname));
// Install saves the whole set or fails: one file that does not download keeps the old full set in use (no mix of old and new files).
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>c.add(new Request(u,{cache:'reload'}))))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='hq-year-photos').map(x=>caches.delete(x)))));self.clients.claim()});
// Only HQ's own files are cached. Google Sheet / Apps Script calls always go to the network,
// so an old copy of your data is never served as if it were fresh.
// Cache first: HQ opens at once, even on a slow connection. A cached file is served as it is, with no refresh;
// only one of HQ's own files (SHELL) that is not cached is fetched and saved; other pages on this site (bao) are never cached here. A new version (V bumped) installs as one full set,
// and boot.js shows "A new version of HQ is ready" when sw.js changes.
// sw.js itself and any request that asks for no-store/reload (the version check in boot.js) always go to the network.
// A navigation that is not cached falls back to the saved './' page. ?query URLs (?go=today) match the saved page.
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin||req.headers.has('range'))return;
 if(req.cache==='no-store'||req.cache==='reload'||/\/sw\.js$/.test(u.pathname))return;
 const nav=req.mode==='navigate',own=SHELLP.has(u.pathname);
 e.respondWith(caches.match(req,{ignoreSearch:true}).then(m=>{
  if(m)return m;
  return fetch(req).then(r=>{if(own&&r&&r.ok){const c=r.clone();e.waitUntil(caches.open(V).then(x=>x.put(req,c)))}return r})
   .catch(()=>nav?caches.match((/\/(stock|health)(\/|$)/.exec(u.pathname)||[0,'.'])[1]+'/').then(x=>x||Response.error()):Response.error());
 }));
});
// Web Push from HQ's Apps Script (notify.gs). Tapping a notification opens HQ at its deep link (?go=...).
self.addEventListener('push',e=>{
 let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data?e.data.text():''}}
 const o={body:d.body||'',icon:'icons/icon-192.png',badge:'icons/icon-192.png',data:{url:d.url||'./'}};
 if(d.tag)o.tag=d.tag;
 e.waitUntil(self.registration.showNotification(d.title||'HQ',o));
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 const target=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;
 const m=/[?&]go=([^&#]+)/.exec(target),go=m?decodeURIComponent(m[1]):'';
 e.waitUntil((async()=>{
  const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const scope=self.registration.scope;
  for(const c of list){if(c.url.indexOf(scope)===0){try{await c.focus();if(go)c.postMessage({hqgo:go});return}catch(x){}}}
  if(self.clients.openWindow)await self.clients.openWindow(target);
 })());
});
