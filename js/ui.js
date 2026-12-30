
/* ---------- preview mode and theme ---------- */
var DEV={phone:[390,844],ipad:[1024,768],mac:[1280,800]};
/* iPhone dibuka of home screen: tinggi 100% lebih pendek of layar, jadi pakai 100vh supaya penuh to bawah */
function fixVh(){var h=navigator.standalone?'100vh':'';if(document.body.style.height!==h)document.body.style.height=h}
function fit(){
 fixVh();
 var st=$('#stage'),fw=$('#fwrap');
 if(mode==='auto'){fw.style.width='100%';fw.style.height='100%';FR.style.width='100%';FR.style.height='100%';FR.style.transform='none';FR.classList.remove('dev')}
 else{var d=DEV[mode],aw=st.clientWidth-16,ah=st.clientHeight-8,s=Math.min(1,aw/d[0],ah/d[1]);
  fw.style.width=Math.round(d[0]*s)+'px';fw.style.height=Math.round(d[1]*s)+'px';FR.style.width=d[0]+'px';FR.style.height=d[1]+'px';FR.style.transform='scale('+s+')';FR.classList.add('dev')}
 var was=FR.classList.contains('wide');
 if(was!==wide())render(true)}
function setMode(m){mode=m;document.querySelectorAll('[data-mode]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.mode===m)});fit();render(true)}
function setTheme(t){theme=t;var r=document.documentElement;if(t==='auto')r.removeAttribute('data-theme');else r.setAttribute('data-theme',t);
 document.querySelectorAll('[data-theme-set]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.themeSet===t)});try{localStorage.setItem('hq-theme',t)}catch(e){}}

/* ---------- events ---------- */
document.addEventListener('change',function(e){var t=e.target;
 if(t.id==='plst'){PLST=t.value;LQ='';if(tab==='lists')render(true);else renderPeopleBody();return}
 if(t.id==='pfil'){PFIL=t.value;renderPeopleBody();var rl=$('#rail');return}
 if(t.dataset&&t.dataset.qd){QL.nd=t.value;QL.ndM=1;var qc=t.closest('.qlog');if(qc){var qp=people[+qc.dataset.qlp];if(qp)qc.outerHTML=qlogHtml(qp)}}});
document.addEventListener('input',function(e){var t=e.target;if(t.dataset&&t.dataset.qnote)QL.note=t.value;if(t.id==='lq'){LQ=t.value;var cur=lById(PLST),L=$('#lmlist');if(cur&&L){var q=LQ.trim().toLowerCase(),ms=LM.filter(function(m){return m.lid===cur.id&&byPid(m.pid)&&(!q||byPid(m.pid).n.toLowerCase().indexOf(q)>-1)});L.innerHTML=ms.length?ms.map(function(m){return lmRow(cur,m)}).join(''):'<div class="empty">Nobody matches.</div>'}}});
document.addEventListener('input',function(e){if(e.target.id==='sq'){STKQ=e.target.value;var sb=$('#stkbody');if(sb)sb.innerHTML=stkBody();return}});
document.addEventListener('input',function(e){if(e.target.id==='gq'){GQ=e.target.value.trim().toLowerCase();var gl=$('#glist');if(gl)gl.innerHTML=dyOn()?dyGenList():gList();return}});
document.addEventListener('input',function(e){if(e.target.id==='pq'){pq=e.target.value;renderPeopleBody();var ch=$('#pchips');if(ch)ch.querySelectorAll('[data-pv]').forEach(function(b){b.setAttribute('aria-pressed',!pq&&b.dataset.pv===pview)})}});
function completeTask(el){
 var t=tasks.filter(function(x){return x.id==el.dataset.done})[0],row=el.closest('.task'),wasLate=lateTasks().length;
 t.done=!t.done;saveTasks();
 if(t.done){
  row.classList.add('done','pop');burst(row.querySelector('.ck i'),false);haptic(false);
  var sp=$('#spk b');if(sp){sp.textContent=sparkN();sp.parentNode.classList.remove('bump');void sp.offsetWidth;sp.parentNode.classList.add('bump')}
  var gone=t.day===null||t.day<TD;
  setTimeout(function(){if(gone)row.classList.add('leave')},REDUCE?0:380);
  setTimeout(function(){render(true);if(wasLate>0&&lateTasks().length===0){haptic(true);toast('Nothing overdue. Nothing missed.');var f=$('#spk');f&&burst(f,true)}},REDUCE?0:760);
 }else{row.classList.remove('done','pop');haptic(false);setTimeout(function(){render(true)},120)}}
/* ---------- Genealogy PDF upload, Brain note ---------- */
function postAct(o){o.token=CFG.token;return fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(o)}).then(function(r){return r.json()})}
function actErr(j,what){if(!j)return 'No answer from the Sheet. '+what+' was not saved.';if(j.error==='token')return 'The secret code does not match. '+what+' was not saved.';if(j.error==='bad-request')return 'Apps Script is out of date. Paste the latest apps-script.gs, then Deploy, Manage deployments, Edit, New version. '+what+' was not saved.';if(j.error==='exists')return 'That as-of date is already in the Sheet. Nothing was written.';if(j.error==='not-found')return 'The row is not in the Sheet. '+what+' was not saved.';if(j.error==='check')return String(j.message||'The numbers did not pass the check')+'. Nothing was written.';return 'Sheet error'+(j.message?(': '+String(j.message).slice(0,80)):'')+'. '+what+' was not saved.'}
