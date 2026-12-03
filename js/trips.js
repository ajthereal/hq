
/* ---------- Trips (data lives in the Sheet tab "trips", Claude keeps it fresh) ---------- */
var TR={trips:[],cards:[],past:[],upd:''},TK=[],moreView='';
try{TR=JSON.parse(localStorage.getItem('hq-trips')||'null')||TR;TK=JSON.parse(localStorage.getItem('hq-tticks')||'[]')}catch(e){}
function jparse(s,d){try{return JSON.parse(s)}catch(e){return d}}
function pullTrips(){if(!CFG.url)return;Promise.all([getTab('trips'),getTab('tripticks')]).then(function(a){if(a[0].error||a[1].error)return;
 var n={trips:[],cards:[],past:[],upd:''};a[0].rows.forEach(function(r){var j=jparse(r.json,null);if(!j)return;if(r.kind==='trip'){j.id=r.id;n.trips.push(j)}else if(r.kind==='cards')n.cards=j;else if(r.kind==='past')n.past=j;else if(r.kind==='meta')n.upd=j.updated||''});
 n.trips.sort(function(x,y){return x.start<y.start?-1:1});TR=n;if(TKD)postTab('tripticks',TK.map(function(x){return {id:x}})).then(function(j){if(j.ok)TKD=0}).catch(function(){});else TK=a[1].rows.map(function(r){return r.id});
 try{localStorage.setItem('hq-trips',JSON.stringify(TR));localStorage.setItem('hq-tticks',JSON.stringify(TK))}catch(e){}
 if(!document.querySelector('.sheet-bg')&&tab==='trips')render(true)}).catch(function(){})}
function tripSub(){if(!CFG.url||!TR.trips.length)return 'No trips yet';var t=upTrips()[0];return t?t.name+', '+fmtShort(t.start)+' to '+fmtShort(t.end):'No upcoming trips'}
function tzDate(d){return new Date(d.length===10?d+'T00:00:00+07:00':d)}
function upTrips(){var now=Date.now();return TR.trips.filter(function(t){return tzDate(t.end).getTime()+864e5>now})}
function fmtShort(d){var x=new Date(d.slice(0,10)+'T12:00:00Z');return WD[x.getUTCDay()].slice(0,3)+' '+x.getUTCDate()+' '+MON[x.getUTCMonth()]}
function dUntil(d){return Math.ceil((tzDate(d)-Date.now())/864e5)}
function relD(n){return n<0?'passed':n===0?'today':n===1?'tomorrow':'in '+n+' days'}
function lhm(iso){return iso.slice(11,16)}
function offOf(iso){var m=iso.match(/([+-])(\d\d):(\d\d)$/);return m?(m[1]==='-'?-1:1)*(+m[2]+ +m[3]/60):0}
function homeHM(iso){var d=new Date(new Date(iso).getTime()+7*36e5);return String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')}
function allFl(){var o=[];TR.trips.forEach(function(t){(t.days||[]).forEach(function(d){(d.items||[]).forEach(function(i){if(i.type==='flight')o.push({t:t,f:i})})})});return o.sort(function(a,b){return new Date(a.f.dep)-new Date(b.f.dep)})}
function tRefs(r){return (r||[]).map(function(x){return '<span class="tp-ref"><small>'+esc(x[0])+'</small><code>'+esc(x[1])+'</code>'+(x[2]?'<button class="chip sm" data-tcopy="'+esc(x[1])+'">Copy</button>':'')+'</span>'}).join('')}
function tFacts(f){return f&&f.length?'<dl class="tp-facts">'+f.map(function(x){return '<div><dt>'+esc(x[0])+'</dt><dd>'+esc(x[1])+'</dd></div>'}).join('')+'</dl>':''}
function tStop(s,iso,end){var home=offOf(iso)!==7?esc(s.tz)+' · '+homeHM(iso)+' Jakarta':esc(s.tz);return '<div class="tp-stop'+(end?' end':'')+'"><b>'+esc(s.code)+'</b><small>'+esc(s.city)+'</small><span>'+lhm(iso)+'</span><small>'+home+'</small></div>'}
function tFlight(f){var past=new Date(f.arr)<new Date(),h='<div class="card tp"><div class="tp-top"><small>'+esc(f.carrier)+' · '+esc(f.fno)+'</small><span class="tp-pill '+(past?'':f.status==='waitlisted'?'warn':'ok')+'">'+(past?'Flown':f.status==='waitlisted'?'Waitlist':'Confirmed')+'</span></div>';
 h+='<div class="tp-route">'+tStop(f.from,f.dep)+'<div class="tp-leg">'+ic('right',18)+'<small>'+esc(f.dur||'')+'</small></div>'+tStop(f.to,f.arr,1)+'</div>'+tFacts(f.facts);
 if(f.live&&!past)h+='<div class="tp-note '+(/delay|changed|cancel/.test(f.live.state)?'warn':'')+'"><b>'+esc(f.live.state)+'</b> · '+esc(f.live.text)+'</div>';
 if(f.tip)h+='<div class="tp-note">'+esc(f.tip)+'</div>';
 if(f.lounge&&!past)h+='<div class="tp-note"><b>Lounge</b> · '+esc(f.lounge.name)+'<br>'+esc(f.lounge.how)+(f.lounge.warn?'<br><b>'+esc(f.lounge.warn)+'</b>':'')+'</div>';
 return h+'<div class="tp-foot">'+tRefs(f.refs)+(f.paid?'<small>'+esc(f.paid)+'</small>':'')+'</div></div>'}
function tHotel(x){var h='<div class="card tp"><div class="tp-top"><small>'+esc(x.kind||'Stay')+'</small></div><h2>'+esc(x.name)+'</h2><p>'+esc(x.addr||'')+'</p><div class="tp-stay"><div><small>Check in</small><b>'+esc(x.inDate)+'</b><small>'+esc(x.inRule||'')+'</small></div><div><small>Check out</small><b>'+esc(x.outDate)+'</b><small>'+esc(x.outRule||'')+'</small></div></div>'+tFacts(x.facts);
 if(x.note)h+='<div class="tp-note">'+esc(x.note)+'</div>';if(x.tip)h+='<div class="tp-note">'+esc(x.tip)+'</div>';
 return h+'<div class="tp-foot">'+tRefs(x.refs)+(x.map&&/^https:\/\//i.test(x.map)?'<a class="chip sm" href="'+esc(x.map)+'" target="_blank" rel="noopener">Map</a>':'')+'</div></div>'}
function tItem(i){if(i.type==='flight')return tFlight(i);if(i.type==='hotel')return tHotel(i);
 if(i.type==='gap')return '<div class="tp-note warn">'+safeHtml(i.html)+'</div>';if(i.type==='plain')return '<div class="tp-note">'+safeHtml(i.html)+'</div>';
 if(i.type==='fold')return '<details class="tp-fold"><summary>'+esc(i.title)+'</summary><p>'+safeHtml(i.html)+'</p></details>';return ''}
function pDue(p){var n=dUntil(p.due),on=p.opens?dUntil(p.opens.slice(0,10)):null;if(on!==null&&on>0)return {t:'opens '+fmtShort(p.opens),soon:false,n:on};return {t:n<0?'overdue':'before '+fmtShort(p.due),soon:n<=3,n:n}}
function tripHead(t){var n=dUntil(t.start),nt=Math.round((tzDate(t.end)-tzDate(t.start))/864e5),fl=0,left=0;(t.days||[]).forEach(function(d){(d.items||[]).forEach(function(i){if(i.type==='flight')fl++})});(t.prep||[]).forEach(function(p){if(TK.indexOf(t.id+':'+p.id)<0)left++});
 return '<div class="card tp-hero"><small>'+esc(t.codes||'')+'</small><h2>'+esc(t.name)+'</h2><p>'+fmtShort(t.start)+' to '+fmtShort(t.end)+' · '+nt+' nights</p><div class="tp-pills"><span class="tp-pill ok">'+(n>0?'Departs '+relD(n):'In progress')+'</span><span class="tp-pill">'+fl+' flights</span><span class="tp-pill'+(left?' warn':' ok')+'">'+(left?left+' prep items open':'Ready to go')+'</span></div></div>'}
function tripBlock(t){var h=tripHead(t);
 if((t.prep||[]).length){h+='<div class="list">'+t.prep.map(function(p){var done=TK.indexOf(t.id+':'+p.id)>-1,du=pDue(p);return '<div class="task grow'+(done?' done':'')+'"><div class="tb" style="padding:12px 4px 12px 14px"><b>'+esc(p.label)+'</b><small class="'+(du.soon&&!done?'tp-soon':'')+'">'+du.t+'</small><small style="display:block;margin-top:3px">'+safeHtml(p.detail||'')+'</small></div><button class="ck" data-ttick="'+esc(t.id+':'+p.id)+'" aria-label="Done"><i>'+ic('check',14)+'</i></button></div>'}).join('')+'</div>'}
 (t.days||[]).forEach(function(d){var dt=new Date(d.date+'T12:00:00Z');h+='<div class="tp-day"><div class="tp-date"><small>'+WD[dt.getUTCDay()].slice(0,3)+'</small><b>'+dt.getUTCDate()+'</b><small>'+MON[dt.getUTCMonth()]+'</small></div><div style="min-width:0">'+(d.items||[]).map(tItem).join('')+'</div></div>'});
 return h}
function safeHtml(s){
 var d=new DOMParser().parseFromString('<body>'+String(s==null?'':s)+'</body>','text/html'),ok={B:1,STRONG:1,I:1,EM:1,U:1,BR:1,SMALL:1,SPAN:1,P:1,UL:1,OL:1,LI:1,A:1,CODE:1,DIV:1};
 function walk(n){var out='';Array.prototype.forEach.call(n.childNodes,function(c){
  if(c.nodeType===3){out+=esc(c.textContent);return}
  if(c.nodeType!==1)return;var t=c.tagName;
  if(!ok[t]){if(t!=='SCRIPT'&&t!=='STYLE')out+=walk(c);return}
  if(t==='BR'){out+='<br>';return}
  if(t==='A'){var h=c.getAttribute('href')||'';out+=/^(https?:|tel:|mailto:)/i.test(h)?'<a href="'+esc(h)+'" target="_blank" rel="noopener">'+walk(c)+'</a>':walk(c);return}
  var g=t.toLowerCase();out+='<'+g+'>'+walk(c)+'</'+g+'>'});return out}
 return walk(d.body)}
function tripsPage(){
 var top='<div class="top"><div class="stats"><span style="color:var(--mute)">'+(TR.upd?'Updated '+esc(TR.upd):'')+'</span></div><div class="capsule"><button data-act="menu" aria-label="Menu">'+ic('dots',20)+'</button></div></div><div class="hrow"><h1>Trips</h1></div>';
 if(!CFG.url)return top+'<p class="note">Connect the Sheet first in Sync.</p>';
 var ups=upTrips(),h=top;
 if(!TR.trips.length)return h+'<div class="missed"><b>No trips yet</b><p class="meta" style="margin:6px 0 0">Tell Claude: "update my trip". Claude reads Gmail and fills the trips tab in the Sheet.</p></div>';
 var nx=allFl().filter(function(x){return new Date(x.f.dep)>new Date()})[0];
 if(nx){var ms=new Date(nx.f.dep)-Date.now(),dd=Math.floor(ms/864e5),hh=Math.floor(ms%864e5/36e5),mm=Math.floor(ms%36e5/6e4);
  h+='<div class="tp-board"><small>Next departure · '+esc(nx.t.name)+'</small><div><b>'+esc(nx.f.from.code)+' → '+esc(nx.f.to.code)+'</b><span>'+(dd?dd+'d ':'')+hh+'h '+mm+'m</span></div><small>'+esc(nx.f.fno)+' · '+fmtShort(nx.f.dep)+' · '+lhm(nx.f.dep)+' '+esc(nx.f.from.tz)+'</small></div>'}
 var due=[];ups.forEach(function(t){(t.prep||[]).forEach(function(p){if(TK.indexOf(t.id+':'+p.id)>-1)return;var n=dUntil(p.due);if(n<=14)due.push({n:n,t:t.name,l:p.label,w:pDue(p).t})})});due.sort(function(a,b){return a.n-b.n});
 if(due.length)h+=gp('tdue','late','alert','Due in 2 weeks',due.length)+(collapsed.tdue?'':'<div class="list">'+due.map(function(x){return '<div class="task"><div class="tb" style="padding:12px 14px"><b>'+esc(x.l)+'</b><small>'+esc(x.t)+' · '+x.w+' · '+relD(x.n)+'</small></div></div>'}).join('')+'</div>');
 ups.forEach(function(t){h+=tripBlock(t)});
 if((TR.cards||[]).length)h+='<details class="tp-fold"><summary>Cards: lounge and perks</summary>'+TR.cards.map(function(c){return '<p><b>'+esc(c.name)+'</b><br>'+(c.lines||[]).map(esc).join('<br>')+'</p>'}).join('')+'</details>';
 if((TR.past||[]).length)h+='<details class="tp-fold"><summary>Past trips</summary>'+TR.past.map(function(p){return '<p><b>'+esc(p.name)+'</b> · '+esc(p.dates)+'<br>'+(p.lines||[]).map(esc).join('<br>')+'</p>'}).join('')+'</details>';
 return h}
function tickTrip(id){var i=TK.indexOf(id);if(i>-1)TK.splice(i,1);else TK.push(id);try{localStorage.setItem('hq-tticks',JSON.stringify(TK))}catch(e){}
 if(CFG.url){setSync('idle');TKD=1;postTab('tripticks',TK.map(function(x){return {id:x}})).then(function(j){if(j.ok)TKD=0;setSync(j.ok?'ok':'err');if(!j.ok)toast('Could not save the tick to the Sheet. It is kept here and will be sent again.')}).catch(function(){setSync('err');toast('Could not save the tick to the Sheet. It is kept here and will be sent again.')})}haptic(false);render(true)}
var TKD=0;
