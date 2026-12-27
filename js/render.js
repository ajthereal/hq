/* Link to AJ's Claude Project "Log" */
const LOG_URL='https://claude.ai/code/project/chan_01FiUoQ8sJweNmxrqjrNv38j';
var PGRP=['work','people','lists'];
function navOn(k){return tab===k||(k==='work'&&(PGRP.indexOf(tab)>-1||tab==='cleanup'))||(k==='more'&&!wide()&&['trips','health','recordings','stock'].indexOf(tab)>-1)}
function gseg(){return segc([['work','Focus'],['people','My group'],['lists','Lists']],tab,'data-tab','People views')}
function renderNav(){
 if(typeof dyOn==='function'&&dyOn()){dyNav();return}
 var late=lateTasks().length,n=$('#nav');
 if(wide()){
  n.innerHTML='<div class="side"><div class="brand">HQ</div>'+SIDE.map(function(g){return '<div class="grp">'+g[0]+'</div>'+g[1].map(function(x){return '<button class="it" data-tab="'+x[0]+'"'+(navOn(x[0])?' aria-current="page"':'')+'>'+ic(x[1],20)+x[2]+(x[0]==='today'&&late?'<span class="bd">'+late+'</span>':'')+(x[0]==='chat'&&chUnreadAll()?'<span class="bd">'+chUnreadAll()+'</span>':'')+'</button>'}).join('')}).join('')+'<div class="foot" style="padding:12px 0 0"><button class="it" data-tab="more"'+(tab==='more'?' aria-current="page"':'')+'>'+ic('gear',20)+'Settings &amp; sync</button></div></div>';return}
 n.innerHTML='<div class="in"><div class="pillnav">'+NAV.map(function(x){return '<button data-tab="'+x[0]+'"'+(navOn(x[0])?' aria-current="page"':'')+'>'+ic(x[1],22)+x[2]+(x[0]==='today'&&late?'<span class="bd" aria-label="'+late+' overdue">'+late+'</span>':'')+(x[0]==='chat'&&chUnreadAll()?'<span class="bd" aria-label="'+chUnreadAll()+' unread">'+chUnreadAll()+'</span>':'')+'</button>'}).join('')+'</div></div>'}
function render(keep){
 if(tab!=='team')MONPICK='';
 if(typeof dyOn==='function'&&dyOn()){dyRender(keep);return}
 try{renderInner(keep)}catch(e){
  try{console.error(e)}catch(_){}
  $('#app').innerHTML='<div class="missed"><b>This screen did not load</b><p class="meta" style="margin:6px 0 0">Something in the data did not look right ('+esc(String(e&&e.message||e).slice(0,90))+'). Nothing was lost. Try another tab, or reopen HQ.</p><button class="btn" data-tab="today">Back to Today</button></div>';
  try{renderNav()}catch(_){}}}
var RBP=0,RBT=0;
/* background syncs must not rebuild the screen while a field is being typed in */
function renderBg(){if(RBT)return;RBT=setTimeout(function(){RBT=0;var a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&$('#app').contains(a)){RBP=1;return}render(true)},120)}
document.addEventListener('focusout',function(){if(!RBP)return;setTimeout(function(){if(!RBP)return;var a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&$('#app').contains(a))return;RBP=0;if(!document.querySelector('.sheet-bg'))render(true)},350)});
function renderInner(keep){
 if(tab==='gen'){tab='team';teamTab='Genealogy'}
 if(tab!=='people'){QORD=null;SENT={};SENTU={}}
 FR.classList.toggle('wide',wide());
 renderNav();
 var y=SC.scrollTop;
 /* Recordings reads the device store the first time its tab is shown (runs once) */
 if(tab==='recordings')rcInit();
 $('#app').innerHTML={today:today,work:work_,people:people_,team:team,trips:tripsPage,health:healthPage,stock:stockPage,chat:chatPage,lists:listsPage,recordings:recordingsPage,more:more,'class':clsPage,cleanup:cleanupPage}[tab]();
 $('#rail').hidden=true;
 if(PGRP.indexOf(tab)>-1){var hr=document.querySelector('#app .hrow');if(hr){var h1=hr.querySelector('h1');if(h1)h1.textContent='People';hr.insertAdjacentHTML('beforeend','<a class="chip" href="'+LOG_URL+'" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">'+ic('chat',16)+'Log</a>');var col=wide()&&document.querySelector('#app .pwide>div');if(col)col.insertAdjacentHTML('afterbegin',gseg());else hr.insertAdjacentHTML('afterend',gseg())}}
 if(tab==='people')renderPeopleBody();
 if(tab==='work'||tab==='lists')workPane();
 if(tab==='recordings')rcShown();
 if(tab==='stock')stkPull();
 SC.scrollTop=keep?y:0;cueAll()}
function addSheet(part){
 var mt=false,when=part==='nod'?'nod':'today',pt=(part==='afternoon'||part==='evening'||part==='morning')?part:'morning',du='15m';
 var s=sheet('<h3>Add</h3><input id="nt" type="text" placeholder="What needs doing?" autocomplete="off"><div class="lbl">When</div><div class="chips"><button class="chip" data-w="today">Today</button><button class="chip" data-w="tom">Tomorrow</button><button class="chip" data-w="nod">No date</button></div><div class="lbl">Time of day</div><div class="chips"><button class="chip" data-p="morning">Morning</button><button class="chip" data-p="afternoon">Afternoon</button><button class="chip" data-p="evening">Evening</button></div><div class="lbl">Meeting</div><div class="chips"><button class="chip" data-m="1">Meeting, 2 hours on the calendar</button></div><input id="mtm" type="time" value="10:00" style="display:none"><div class="lbl">Duration</div><div class="chips"><button class="chip" data-d="5m">5m</button><button class="chip" data-d="15m">15m</button><button class="chip" data-d="30m">30m</button><button class="chip" data-d="1h">1h</button></div><p class="meta" style="margin:0">Even without a date it still shows in Today, under No date.</p><button class="btn" id="sv" style="margin-top:0">Save</button><button class="btn alt" data-brain="1" data-close="1" style="margin-top:0">Brain note</button>');
 function sync(){s.querySelectorAll('[data-w]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.w===when)});s.querySelectorAll('[data-p]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.p===pt)});s.querySelectorAll('[data-d]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.d===du)});s.querySelectorAll('[data-m]').forEach(function(b){b.setAttribute('aria-pressed',mt)});s.querySelector('#mtm').style.display=mt?'block':'none'}
 sync();
 s.addEventListener('click',function(e){var b=e.target.closest('[data-w],[data-p],[data-d],[data-m]');if(!b)return;if(b.dataset.m)mt=!mt;if(b.dataset.w)when=b.dataset.w;if(b.dataset.p)pt=b.dataset.p;if(b.dataset.d)du=b.dataset.d;sync()});
 s.querySelector('#sv').onclick=function(){var v=s.querySelector('#nt').value.trim();if(!v){toast('Write something first');return}
  if(mt){if(!CFG.url){toast('Connect the Sheet first in Sync');return}if(when==='nod'){toast('Pick Today or Tomorrow for a meeting');return}
   var dd=when==='tom'?TD+1:TD,tm=s.querySelector('#mtm').value||'10:00';s.remove();toast('Adding to calendar…');
   fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:CFG.token,action:'event',title:v,date:isoOf(dd),time:tm,minutes:120})}).then(function(r){return r.json()}).then(function(j){if(j.ok){toast('On the calendar, 2 hours');haptic(true);pullEvents()}else toast(j.error==='token'?'Could not add: the secret code does not match.':j.error==='server'&&j.message?'Could not add to the calendar: '+String(j.message).slice(0,120):'Could not add to the calendar. The Apps Script may need the latest version.')}).catch(function(e){toast(e&&e.name==='SyntaxError'?'Could not add to the calendar. Apps Script answered with an error page, so it may need a new deployment.':'Could not add to the calendar. Check your connection and try again.')});return}
  addTask(v,when==='nod'?null:when==='tom'?TD+1:TD,pt,du);s.remove();tab='today';sel=TD;render();haptic();toast(when==='nod'?'Added to No date':'Added to Today')}}
