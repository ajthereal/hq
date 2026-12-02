// Bao: caches only the app shell. Calls to Apps Script always go to the network, so data is never stale.
const V='bao-v3';
const SHELL=['./','manifest.webmanifest','icons/bowl-192.png','icons/bowl-180.png','fonts/nunito-latin-wght-normal.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET')return;
 if(new URL(req.url).origin!==self.location.origin)return;
 e.respondWith(new Promise(res=>{
  let done=false;
  const give=r=>{if(!done){done=true;res(r)}};
  const cached=()=>caches.match(req,{ignoreSearch:true}).then(m=>m||(req.mode==='navigate'?caches.match('./'):null));
  const t=setTimeout(()=>{cached().then(m=>{if(m)give(m)})},4000);
  fetch(req,{cache:'no-cache'}).then(r=>{
   clearTimeout(t);
   if(r&&r.ok){const c=r.clone();caches.open(V).then(x=>x.put(req,c))}
   give(r);
  }).catch(()=>{clearTimeout(t);cached().then(m=>give(m||Response.error()))});
 }));
});
