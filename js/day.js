/* Daylight look: the switch, the shell (three words and the +) and how old pages sit inside it.
   `tab` keeps its old values underneath; DY.tab is which of the three words is lit. */
var DY={look:'old',tab:'today',html:'',min:-1,day:null,cache:{},nod:false,all:false,skip:{},pick:'',hold:0};
var DY_P={check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',plus:'<path d="M12 5v14M5 12h14"/>',right:'<path d="M9 5.5l6.5 6.5L9 18.5"/>',left:'<path d="M15 5.5L8.5 12l6.5 6.5"/>',
 mic:'<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.8"/>'};
function dySvg(n,s,w){return '<svg aria-hidden="true" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(w||1.8)+'" stroke-linecap="round" stroke-linejoin="round">'+DY_P[n]+'</svg>'}
function dyOn(){return DY.look==='day'}
function dyNow(){var d=new Date(Date.now()+7*36e5);return d.getUTCHours()*60+d.getUTCMinutes()}
function dyStore(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}return null}
function dyJson(k,def){try{return JSON.parse(localStorage.getItem(k)||'null')||def}catch(e){return def}}
function dyDate(d,year){var x=dateOf(d);return WD[wdOf(d)]+' '+x.getUTCDate()+' '+RMN[x.getUTCMonth()]+(year&&x.getUTCFullYear()!==dateOf(TD).getUTCFullYear()?' '+x.getUTCFullYear():'')}

function dyFrame(){
 var on=dyOn();document.documentElement.classList.toggle('dayon',on);FR.classList.toggle('day',on);
 if(!on){FR.classList.remove('dy-close');$('#app').className='app';dyTheme('')}
 DY.html=''}
/* the colour behind the browser bar follows the date strip */
function dyTheme(c){[].forEach.call(document.querySelectorAll('meta[name=theme-color]'),function(m){
 if(!m.hasAttribute('data-o'))m.setAttribute('data-o',m.content);m.content=c||m.getAttribute('data-o')})}
function dySetLook(v){
 DY.look=v==='day'?'day':'old';dyStore('hq-look',DY.look);
 document.querySelectorAll('.sheet-bg,.dy-add').forEach(function(x){x.remove()});
 if(DY.look==='old'&&tab==='find')tab='more';
 if(DY.look==='day'){sel=TD}
 dyFrame();SC.scrollTop=0;render()}

function dyTabOf(){return tab==='today'?'today':tab==='team'||tab==='gen'?'team':'find'}
function dyNav(){
 DY.tab=dyTabOf();
 var n=$('#nav'),h='<div class="dy-tabs">'+[['today','Today'],['team','Team'],['find','Find']].map(function(x){return '<button class="dy-tab" data-dytab="'+x[0]+'"'+(DY.tab===x[0]?' aria-current="page"':'')+'>'+x[1]+'</button>'}).join('')+'</div><button class="dy-plus" data-dy="add" aria-label="Add anything">'+dySvg('plus',24,2)+'</button>';
 if(n.innerHTML!==h)n.innerHTML=h}
function dyGo(t){
 document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});
 if(t==='team'){tab='team';teamTab='Focus'}else tab=t;
 if(t==='today')sel=TD;
 DY.html='';render()}

function dyRender(keep){
 try{
  FR.classList.add('day');FR.classList.toggle('wide',wide());
  if(tab==='gen'){tab='team';teamTab='Genealogy'}
  if(tab!=='today')FR.classList.remove('dy-close');
  var app=$('#app');
  if(tab==='today'){dyNav();dyPaint(keep)}
  else if(tab==='find'){dyNav();app.className='app dy-old';app.innerHTML=dyFindPage();if(!keep)SC.scrollTop=0;dyTheme('')}
  else{
   app.className='app dy-old';renderInner(keep);
   if(tab!=='team')app.insertAdjacentHTML('afterbegin','<button class="dy-find-back" data-dytab="find">'+dySvg('left',20,2)+'Find</button>');
   if(tab==='more')app.insertAdjacentHTML('beforeend','<button class="dy-oldb" data-dy="old">Go back to the old HQ</button>');
   dyTheme('')}
 }catch(e){
  try{console.error(e)}catch(_){}
  $('#app').className='app dy-old';DY.html='';
  $('#app').innerHTML='<div class="missed"><b>This screen did not load</b><p class="meta" style="margin:6px 0 0">Something in the data did not look right ('+esc(String(e&&e.message||e).slice(0,90))+'). Nothing was lost.</p><button class="btn" data-dy="retry">Try again</button><button class="btn alt" data-dy="old">Go back to the old HQ</button></div>';
  try{dyNav()}catch(_){}}}

/* the card at the top of the old Today */
function dyOffer(){
 if(dyOn()||dyStore('hq-look-later')===isoOf(TD))return '';
 return '<div class="card dy-offer"><b>The new HQ is ready</b><button class="btn sm" data-dy="try">Try it</button><button class="later" data-dy="later">Not now</button></div>'}

/* ---------- sync: silent when fine ---------- */
function dySyncText(){var s=syncState;return s==='err'?'Not synced':s==='off'?'Not connected':''}
(function(){var f=window.syncDotSet;if(typeof f!=='function')return;window.syncDotSet=function(s){f(s);
 var el=document.getElementById('dysync');if(el){var t=dySyncText();el.textContent=t;el.hidden=!t;var r=document.getElementById('dyended');if(r)r.hidden=!!t}}})();

/* ---------- taps ---------- */
var DYACT={
 add:function(){dyAddOpen()},
 old:function(){dySetLook('old')},
 try:function(){dySetLook('day')},
 later:function(){dyStore('hq-look-later',isoOf(TD));render(true)},
 retry:function(){DY.cache={};DY.html='';render()}};
document.addEventListener('click',function(e){
 var t=e.target.closest('[data-dytab]');if(t){dyGo(t.dataset.dytab);return}
 var el=e.target.closest('[data-dy]');if(!el||!DYACT[el.dataset.dy])return;
 DYACT[el.dataset.dy](el,e)});

/* the screen moves with the clock: redraw Today when the minute changes (renderBg waits while a field is in use) */
function dyTick(){
 if(!dyOn()||document.hidden||tab!=='today'||document.querySelector('.sheet-bg,.dy-add'))return;
 if(dyNow()!==DY.min)renderBg()}
setInterval(dyTick,15000);
document.addEventListener('visibilitychange',function(){if(document.hidden)return;setTimeout(function(){dyRelease();dyTick()},50)});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){if(dyOn()){DY.html='';if(tab==='today')renderBg()}});

(function(){
 var q=/[?&]look=(day|old)\b/.exec(location.search);
 if(q)dyStore('hq-look',q[1]);
 DY.look=(q?q[1]:dyStore('hq-look'))==='day'?'day':'old';
 dyFrame()})();
