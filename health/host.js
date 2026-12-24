/* What HQ's sync and health scripts expect from the rest of HQ, without loading it. postAct is a one-line copy;
   tests/healthapp.test.js fails if it drifts. app.js supplies render and pullTasks. */
function syncDotSet(){}
function postAct(o){o.token=CFG.token;return fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(o)}).then(function(r){return r.json()})}
function renderBg(){if(!document.querySelector('.sheet-bg'))render()}
