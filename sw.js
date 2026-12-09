const V='hq-v42';
const SHELL=['./','manifest.webmanifest','css/app.css','js/core.js','js/press.js','js/kit.js','js/sync.js','js/tasks.js','js/data-who.js','js/health.js','js/people.js','js/lists.js','js/sample.js','js/content.js','js/today.js','js/people-page.js','js/monitoring.js','js/content-page.js','js/library.js','js/recordings.js','js/genealogy.js','js/render.js','js/trips.js','js/ui.js','js/gen-import.js','js/journal.js','js/stock.js','js/handlers.js','js/notify.js','js/chat.js','js/boot.js','assets/fonts/gabarito-500.woff2','assets/fonts/gabarito-600.woff2','assets/fonts/gabarito-700.woff2','icons/icon-192.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))));self.clients.claim()});
// Only HQ's own files are cached. Google Sheet / Apps Script calls always go to the network,
// so an old copy of your data is never served as if it were fresh.
// Cache first: HQ opens at once, even on a slow connection. Every hit also refreshes its copy in the background,
// so the next open has the new files (boot.js shows "A new version of HQ is ready" when sw.js changes).
// sw.js itself and any request that asks for no-store/reload (the version check in boot.js) always go to the network.
// A navigation that is not cached falls back to the saved './' page. ?query URLs (?go=today) match the saved page.
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin||req.headers.has('range'))return;
 if(req.cache==='no-store'||req.cache==='reload'||/\/sw\.js$/.test(u.pathname))return;
 const nav=req.mode==='navigate';
 const refresh=fetch(req,{cache:'no-cache'}).then(r=>{if(r&&r.ok){const c=r.clone();caches.open(V).then(x=>x.put(nav?'./':req,c))}return r});
 e.respondWith(caches.match(req,{ignoreSearch:true}).then(m=>{
  if(m){e.waitUntil(refresh.catch(()=>{}));return m}
  return refresh.catch(()=>nav?caches.match('./').then(x=>x||Response.error()):Response.error());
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
