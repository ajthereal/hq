/* Daylight Find: one search field over everything on the device, and a plain list of the other pages. */
var DYF={q:'',y:0,sel:null,more:false,key:null,idx:null};

function dySyncRow(){
 var s=computeSync();
 if(s==='off')return 'Not connected';if(s==='err')return 'Not synced';if(s==='idle')return 'Syncing';
 if(!LASTOK)return 'Synced';
 var d=new Date(LASTOK+7*36e5);return 'Synced '+dyClock(d.getUTCHours()*60+d.getUTCMinutes())}

/* ---------- the index, built again only when the data changes ---------- */
function dyFindData(){
 var buys={},notes={};
 PUR.forEach(function(x){if(x.product)(buys[x.pid]=buys[x.pid]||[]).push({name:String(x.product),date:String(dIso(x.date)||x.date||'')})});
 TLOG.forEach(function(t){if(t.note)(notes[t.pid]=notes[t.pid]||[]).push(String(t.note))});
 var ppl=people.filter(function(p){return !isMerged(p)}).map(function(p){var r=p.raw||{},id=pid(p);
  return {id:id,name:p.n,nick:[r.nick||r.nickname||p.nick||''].concat(altNames(r)).join(' '),texts:[r.nextAction,r.notes,r.tags,r.market,r.source].concat(notes[id]||[]).concat(altNames(r).length?['Also called '+altNames(r).join(', ')]:[]),products:buys[id]||[],last:String(dIso(r.lastContact)||'')}});
 var other=tasks.filter(function(t){return !t.done}).map(function(t){return {kind:'Task',text:t.t,go:['task',t.id]}});
 LISTS.filter(function(l){return l.status!=='archived'}).forEach(function(l){other.push({kind:'List',text:l.name,members:LM.filter(function(m){return m.lid===l.id}).map(function(m){return m.pid}),go:['list',l.id]})});
 (TR.trips||[]).forEach(function(t){var w=[];(t.days||[]).forEach(function(d){w.push(d.title||'');(d.items||[]).forEach(function(i){w.push(i.title||'',i.name||'',i.place||'')})});
  other.push({kind:'Trip',text:t.name,more:(t.codes||'')+' '+w.join(' '),go:['trips']})});
 (RC.items||[]).forEach(function(it){other.push({kind:'Recording',text:rcName(it),go:['recordings']})});
 return {people:ppl,other:other}}
function dyIdx(){
 var k=[people,TLOG,TLOG.length,PUR,PUR.length,tasks,tasks.length,LISTS,LM,LM.length,TR,RC.items,(RC.items||[]).length];
 if(!DYF.key||!k.every(function(x,i){return x===DYF.key[i]})){DYF.idx=dyIndex(dyFindData());DYF.key=k}
 return DYF.idx}

/* ---------- drawing ---------- */
function dyMenuRows(){
 var n=people.filter(function(p){return !isMerged(p)}).length,l=LISTS.filter(function(x){return x.status!=='archived'}).length,u=chUnreadAll(),w=0;
 try{if(CFG.url){stkReady();if(STK.loaded)w=stkGroupsBy(STK.bal,'owed',isoOf(TD)).length}}catch(e){}
 var due=0;try{if(HPL.length){var hd=hpDue(HPL,HV,HL,isoOf(TD));due=hd.now.concat(hd.soon).filter(function(e){return hxPerson(e.plan.pid)}).length}}catch(e){}
 var cc=typeof clnCount==='function'?clnCount():0;
 var rows=[['work','People',n?num(n):''],['cleanup','Clean up',cc?cc+' to review':''],['lists','Lists',l?l+' active':''],['recordings','Recordings',''],['trips','Trips',''],['class','Class attendance',''],['chat','Messages from HQ',u?u+' unread':''],['stock','Stock',w?w+(w===1?' person':' people')+' waiting':''],['health','Health',due?due+' due':''],['money','Paid off','Once a month'],['more','Settings',dySyncRow()]];
 return '<div class="dy-findp">'+rows.map(function(r){return '<button data-dy="page" data-v="'+r[0]+'">'+r[1]+'<small>'+esc(r[2])+'</small></button>'}).join('')+'</div>'}
function dyByPid(){var o={};people.forEach(function(p){o[pid(p)]=p});return o}
function dyMonthDay(iso){var d=dn(iso);if(d==null)return '';var x=dateOf(d);return x.getUTCDate()+' '+MON[x.getUTCMonth()]+(x.getUTCFullYear()!==dateOf(TD).getUTCFullYear()?' '+x.getUTCFullYear():'')}
function dyResults(){
 if(!dyWords(DYF.q).length)return dyMenuRows();
 var res=dySearch(DYF.q,dyIdx()),P=dyByPid(),wait={};
 if(!res.people.length&&!res.other.length)return '<div class="dy-none"><p>Nobody matches. Add '+esc(DYF.q.trim())+'?</p><button class="dy-add-new" data-dy="addq">Add '+esc(DYF.q.trim())+'</button></div>';
 noReplyList().forEach(function(p){wait[pid(p)]=1});
 var shown=res.people.slice(0,DYF.more?200:20),h='';
 if(shown.length)h+='<ul class="dy-hits">'+shown.map(function(x){var p=P[x.id];if(!p)return '';
  var why=x.why&&x.why.product?'Bought '+x.why.product+' on '+dyMonthDay(x.why.date):x.why,r=p.raw||{},buys=PUR.filter(function(b){return b.pid===x.id}).map(function(b){return String(dIso(b.date)||'')}).filter(Boolean).sort();
  var first=buys[0]||dIso(r.trmeStart),state=dyState({stage:p.st,days:p.last,since:first?RMN[+first.slice(5,7)-1]+(first.slice(0,4)!==isoOf(TD).slice(0,4)?' '+first.slice(0,4):''):'',noReply:!!wait[x.id]});
  return '<li><button class="dy-hit" data-dy="open" data-v="'+esc(x.id)+'"'+(DYF.sel===x.id&&wide()?' aria-current="true"':'')+'><b>'+esc(p.n)+'</b>'+(why?'<span class="why">'+esc(dyPlain(why))+'</span>':'')+'<span class="state">'+esc(state)+'</span></button>'+
   (p.phone||p.ig?'<button class="dy-round" data-dy="bday" data-t="Follow-up" data-v="'+esc(x.id)+'" aria-label="Message '+esc(p.n)+'">'+dySvg('chat',23)+'</button>':'')+'</li>'}).join('')+'</ul>';
 if(res.people.length>shown.length&&!DYF.more)h+='<button class="dy-showmore" data-dy="showmore">Show more</button>';
 var other=res.other.slice(0,DYF.more?200:20);
 if(other.length)h+='<ul class="dy-other">'+other.map(function(o){
  if(o.kind==='Bought'){var p=P[o.id];return p?'<li><button data-dy="open" data-v="'+esc(o.id)+'"><span>'+esc(p.n)+'</span><small>Bought '+esc(dyMonthDay(o.date))+'</small></button></li>':''}
  return '<li><button '+(o.go[0]==='task'?'data-open="'+esc(o.go[1])+'"':'data-dy="goto" data-v="'+esc(o.go[0])+'" data-k="'+esc(o.go[1]||'')+'"')+'><span>'+esc(o.text)+'</span><small>'+esc(o.right)+'</small></button></li>'}).join('')+'</ul>';
 return h}
function dyFindPage(){
 return '<div class="dy-find"><div class="dy-fcol"><div class="dy-field"><label>'+ic('search',23)+'<input id="dyq" type="search" aria-label="Find anything" placeholder="Name, place, product" autocomplete="off" autocorrect="off" enterkeyhint="search" value="'+esc(DYF.q)+'"></label><button class="dy-clear" data-dy="clear" aria-label="Clear"'+(DYF.q?'':' hidden')+'>Clear</button></div><div id="dyres">'+dyResults()+'</div></div>'+
  (wide()?'<div class="dy-fpane" id="pdetail">'+dyPane()+'</div>':'')+'</div>'}
function dyPane(){var p=DYF.sel&&byPid(DYF.sel);return p?pdetail(p):''}
function dyFindDraw(){
 var el=$('#dyres');if(!el)return;el.innerHTML=dyResults();
 var c=document.querySelector('.dy-clear');if(c)c.hidden=!DYF.q}
/* what scrolls: the results column on iPad, the screen on iPhone */
function dyScroller(){return (wide()&&document.querySelector('.dy-fcol'))||SC}
function dyFindGo(q){DYF.q=q;DYF.more=false;DYF.y=0;DYF.sel=null;tab='find';SC.scrollTop=0;render()}

document.addEventListener('input',function(e){if(e.target.id!=='dyq')return;DYF.q=e.target.value;DYF.more=false;dyScroller().scrollTop=0;dyFindDraw()});
document.addEventListener('keydown',function(e){if(e.target.id==='dyq'&&e.key==='Enter')e.target.blur()});
DYACT.clear=function(){DYF.q='';DYF.more=false;var i=$('#dyq');if(i){i.value='';i.focus()}dyFindDraw()};
DYACT.showmore=function(){DYF.more=true;dyFindDraw()};
DYACT.findq=function(el){dyFindGo(el.dataset.v)};
DYACT.addq=function(){dyAddOpen(DYF.q.trim(),'Person')};
/* a person: in a sheet on iPhone, beside the results on iPad */
DYACT.open=function(el){
 var p=byPid(el.dataset.v);if(!p)return;
 if(wide()){DYF.sel=el.dataset.v;var pane=$('#pdetail');if(pane){pane.innerHTML=pdetail(p);pane.scrollTop=0}
  document.querySelectorAll('.dy-hit').forEach(function(b){b.toggleAttribute('aria-current',b.dataset.v===DYF.sel)});return}
 sheet(pdetail(p)+'<button class="btn alt" data-close="1">Close</button>')};
function dyLeave(){DYF.y=dyScroller().scrollTop;SC.scrollTop=0}
DYACT.goto=function(el){var v=el.dataset.v;dyLeave();if(v==='list'){PLST=el.dataset.k;tab='lists'}else tab=v;render()};
DYACT.page=function(el){var v=el.dataset.v;
 /* Stock and Health are their own apps; their HQ link comes back here */
 if(v==='stock'||v==='health'){location.href=v+'/';return}
 dyLeave();if(v==='money'){yrGo('money');return}if(v==='class'){clsOpen();return}
 tab=v;if(v==='chat')CH.open='';render()};
