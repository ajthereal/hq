/* What js/stock.js expects from HQ, without loading the rest of HQ. CFG, isoOf, getTab, postAct, lsFull and normPhone
   are one-line copies of the HQ ones; tests/stockapp.test.js fails if one drifts from its original. */
var CFG={url:'',token:''};try{CFG=JSON.parse(localStorage.getItem('hq-sync')||'null')||CFG}catch(e){}
function isoOf(d){return new Date(d*864e5).toISOString().slice(0,10)}
function getTab(n,tail){return fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name='+n+(n==='teamdata'||n==='treenodes'?'&days=400':'')+(tail?'&tail='+tail:'')).then(function(r){return r.json()})}
function postAct(o){o.token=CFG.token;return fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(o)}).then(function(r){return r.json()})}
var FULLTOLD=0;function lsFull(){if(FULLTOLD)return;FULLTOLD=1;toast('Device storage is full. Recent changes may not be saved.')}
function normPhone(s){var d=String(s||'').replace(/[^0-9]/g,'');if(d.length===8)return '65'+d;if(d.indexOf('620')===0)return '62'+d.slice(3);if(d.indexOf('0')===0)return '62'+d.slice(1);if(d.indexOf('8')===0)return '62'+d;return d}
/* HQ's people as last saved on this device, for name suggestions and the Message button */
var people=[];try{people=(JSON.parse(localStorage.getItem('hq-people')||'[]')||[]).filter(function(r){return r.name&&r.stage!=='Merged'}).map(function(r){return{n:String(r.name),phone:normPhone(r.phone)}})}catch(e){}
