/* The Group PDF in the app: upload and preview, the Group tree from it, matching names to HQ, and "Needs you". Rules in group-logic.js. */
var GF=[];try{GF=JSON.parse(localStorage.getItem('hq-gfile')||'[]')}catch(e){}
XT.groupfile=['hq-gfile',function(){return GF},function(r){GF=r}];
/* two devices can change different things about one person: merged field by field (sync.js) */
MG.groupfile={fields:true};
var GFN={all:false};

function gfBefore(){return MONPICK?MONPICK+'-32':''}
function gfOn(){var b=gfBefore();return GF.some(function(r){return r.key&&r.key!=='_file'&&!(b&&r.asof>=b)})}
function gfHqById(){return gfById(RAW)}

/* the Group tree from the file, in file order, with the people of the old snapshot who are not in it shown as past */
function gfNodes(base){
 if(!gfOn())return base;
 var cur=gfSorted(gfCur(GF,gfBefore())),byId=gfHqById(),out=[],left={},root='';
 var old=base.filter(function(n){return n.tree==='group'});
 cur.forEach(function(r){var id='g:'+r.key,gone=r.gone==='1';if(String(r.lvl)==='0'&&!gone)root=id;
  var k=gfNorm(r.name);(left[k]=left[k]||[]).push(id);
  out.push({id:id,tree:'group',name:r.name,parent:r.up?'g:'+r.up:'',past:gone?'1':'0',status:r.title,hq:r.pid&&r.pid!=='-'?gfLive(r.pid,byId):'',last:r.last,key:r.key})});
 var map={},extra=[];
 old.forEach(function(n){if(!n.parent){map[n.id]=root;return}var l=left[gfNorm(n.name)];if(l&&l.length)map[n.id]=l.shift();else{map[n.id]='old:'+n.id;extra.push(n)}});
 extra.forEach(function(n){out.push({id:map[n.id],tree:'group',name:n.name,parent:map[n.parent]||root,past:'1',status:n.status==='Root'?'':n.status,hq:n.hq,last:n.last})});
 return base.filter(function(n){return n.tree!=='group'}).concat(out)}
/* date of the newest Group file shown, '' without one */
function gfStampDay(){return gfNewest(GF,gfBefore())}

/* ---------- upload ---------- */
/* the Sheet's copy of the two tabs this needs; rejects with a plain reason */
function gfRead(){
 return Promise.all([getTab('groupfile'),getTab('people')]).then(function(a){
  a.forEach(function(j){if(!j||j.error||!Array.isArray(j.rows))throw new Error(syncReason(j)||'The Sheet did not send its rows.')});
  LOADED.groupfile=true;
  if(!DIRTY.groupfile){GF=a[0].rows;try{localStorage.setItem('hq-gfile',JSON.stringify(GF))}catch(e){lsFull()}}
  if(!PEND.people&&a[1].rows.length){RAW=a[1].rows;try{localStorage.setItem('hq-people',JSON.stringify(RAW))}catch(e){}buildPeople()}})}
function gfStart(pages,asof,fail,wait){
 var P=gfParse(pages);
 if(!asof)P.errors.push('The PDF has no creation date and the file name is not yyyymmddhhmm, so the as-of date is unknown');
 if(P.errors.length){fail('The PDF did not pass the check','Nothing was saved. '+(P.rows.length?P.rows.length+' lines were read.':''),P.errors);return}
 return gfRead().then(function(){
  var newest=gfNewest(GF);
  if(newest>asof){fail('This file is older','HQ already has a Group file of '+dLab(newest)+', and this one is of '+dLab(asof)+'. Nothing was saved.');return}
  wait.remove();gfPreview(P,asof)},function(e){fail('Could not read the Sheet','The PDF was read fine, but nothing was saved. '+String(e&&e.name==='Error'?e.message:'Check your connection and try again.'))})}
function gfList(label,list,note){
 return '<div class="lbl">'+label+' ('+list.length+')</div>'+list.slice(0,12).map(function(r){return '<div class="lt"><b>'+esc(gCase(r.name))+'</b><span class="meta">'+esc(note?note(r):'')+'</span></div>'}).join('')+(list.length>12?'<p class="meta" style="margin:0">and '+(list.length-12)+' more</p>':'')}
function gfPreview(P,asof){
 var had=gfNewest(GF),plan=gfPlan(GF,P.rows,asof),n=P.rows.length-1;
 var h='<h3>Genealogy PDF</h3><p class="meta" style="margin:0">Group · '+pLab(P.period)+' · as of '+dLab(asof)+' · '+n+' people</p>';
 if(plan.same)h+='<p class="meta" style="margin:0">Nothing changed since this file was saved.</p>';
 else if(had===asof)h+='<p class="meta" style="margin:0">There is already a Group file for this day. Saving replaces that day.</p>';
 if(!had)h+='<p class="meta" style="margin:0">This is the first Group file, so everyone is new.</p>';
 var order=function(r){return r.last?'ordered '+dLab(r.last):'no order yet'},sub=plan.added.filter(function(r){return r.lvl!=='0'});
 h+=gfList('New',sub,order)+gfList('Left',plan.left,order)+gfList('Ordered since last time',plan.newer,order);
 h+='<button class="btn" id="gps">Save</button><button class="btn alt" data-close="1" style="margin-top:0">Cancel</button>';
 var sb=sheet(h),b=sb.querySelector('#gps');
 b.onclick=function(){b.disabled=true;b.textContent='Saving...';
  gfSave(P,asof).then(function(done){sb.remove();haptic(true);GTAB='group';render(true);gfDone(done,asof)},function(why){
   b.disabled=false;b.textContent='Save';var m=sb.querySelector('.gperr');if(!m){m=document.createElement('div');m.className='flag gperr';m.style.margin='0';b.parentNode.insertBefore(m,b)}m.textContent='Nothing was saved. '+why})}}
/* matching goes into the same write as the file; people is only touched after the file is in the Sheet */
function gfSave(P,asof){
 return gfRead().then(function(){
  var newest=gfNewest(GF);if(newest>asof)return Promise.reject('A newer Group file, of '+dLab(newest)+', is in the Sheet now.');
  var before=gfCur(GF),plan=gfPlan(GF,P.rows,asof),was=GF,now=gfCur(plan.rows);
  var people=gfSorted(now).filter(function(r){return r.gone!=='1'}),m=gfMatch(people,RAW),auto=Object.keys(m.auto);
  auto.forEach(function(k){now[k].pid=m.auto[k]});
  var fresh=m.unclear.filter(function(u){return !before[u.key]||before[u.key].gone==='1'}).length;
  var done={n:P.rows.length-1,matched:auto.length,unclear:m.unclear.length,fresh:fresh};
  var finish=function(){var f=gfFillAll(people);done.birthdays=f.birthdays;done.orders=f.orders;return done};
  if(plan.same&&!auto.length)return finish();
  GF=plan.rows;
  var back=function(why){GF=was;PEND.groupfile=false;SERR.groupfile='';syncBanner();computeSync();return Promise.reject(why)};
  return postTab('groupfile',GF).then(function(j){
   if(!j||!j.ok)return back(syncReason(j)||'The Sheet did not accept it.');
   DIRTY.groupfile=false;try{localStorage.setItem('hq-gfile',JSON.stringify(GF))}catch(e){lsFull()}
   return finish()},function(){return back('The Sheet could not be reached. Check your connection and try again.')})},
  function(e){return Promise.reject(e&&e.name==='Error'?e.message:'The Sheet could not be reached. Check your connection and try again.')})}
/* birthdays and order dates for everyone linked; saves people only when something was filled */
function gfFillAll(people){
 var byId=gfHqById(),n={birthdays:0,orders:{}};
 people.forEach(function(p){var id=p.pid&&p.pid!=='-'?gfLive(p.pid,byId):'';if(!id||String(p.lvl)==='0')return;
  var did=gfFill(byId[id],p);if('birthday' in did)n.birthdays++;if('lastOrder' in did)n.orders[id]=1});
 n.orders=Object.keys(n.orders).length;
 if(n.birthdays||n.orders)savePeople();
 return n}
function gfSumText(d){
 var p=function(n,a,b){return n+' '+(n===1?a:b)};
 return 'Saved. '+p(d.n,'person','people')+'. '+(d.matched?p(d.matched,'name','names')+' matched to HQ. ':'')+'Filled in HQ: '+p(d.birthdays,'birthday','birthdays')+' and '+p(d.orders,'order date','order dates')+'.'}
/* the match sheet opens by itself only when this file brought names that need it */
function gfDone(d,asof){
 if(d.fresh){gfMatchSheet(null,gfSumText(d));return}
 var b=sheet('<h3>Group of '+dLab(asof)+'</h3><p>'+gfSumText(d)+'</p>'+(d.unclear?'<button class="dy-b" data-m="1">Match names</button>':'')+'<button class="dy-b main" data-close="1">Close</button>');
 b.classList.add('dy-sh','gm-sheet');
 b.addEventListener('click',function(e){if(e.target.closest('[data-m]')){b.remove();gfMatchSheet()}})}

/* ---------- match names to HQ ---------- */
/* current people of the newest file, level 0 included */
function gfPeople(){return gfSorted(gfCur(GF)).filter(function(r){return r.gone!=='1'})}
function gfOpenOnes(){return gfPeople().filter(function(r){return String(r.lvl)!=='0'&&!r.pid})}
function gfAbout(r,cur){
 var up=cur[r.up];return [up&&String(up.lvl)!=='0'?'under '+gCase(up.name):'',r.market,r.last?'last order '+dLab(r.last):'no order yet'].filter(Boolean).join(' · ')}
function gfHqLabel(id){var p=byPid(id);return p?esc(p.n)+(p.st?' <small>'+esc(p.st)+'</small>':''):''}
function gfSet(key,value){
 var r=gfCur(GF)[key];if(!r)return;r.pid=value;saveX('groupfile')}
function gfAdd(r){
 var cur=gfCur(GF),own=gfOwn(gfPeople()),up=cur[r.up];
 var row=dyNewRow(gCase(r.name),{stage:r.last?'Customer':'Namelist',sponsor:up?gCase(up.name):'',source:'Nu Skin Group',market:r.market,phone:own.phone(r),email:own.email(r),birthday:r.birth,lastOrder:r.last});
 RAW.push(row);savePeople();return row}
function gfMatchSheet(only,note){
 if(!CFG.url){toast('Connect the Sheet first in Sync');return}
 var cur=gfCur(GF),m=gfMatch(gfPeople(),RAW),list=gfOpenOnes().filter(function(r){return !only||only.indexOf(r.key)>-1}),sugs={},undo={};
 m.unclear.forEach(function(u){sugs[u.key]=u.sug});
 /* someone added to HQ since the file was saved shows as the first suggestion */
 Object.keys(m.auto).forEach(function(k){sugs[k]=[m.auto[k]]});
 var word=function(act,label,id){return '<button data-gm="'+act+'"'+(id?' data-id="'+esc(id)+'"':'')+'>'+label+'</button>'};
 var ask=function(r){return '<b>'+esc(gCase(r.name))+'</b><small>'+esc(gfAbout(r,cur))+'</small>'+
  (sugs[r.key]||[]).map(function(id){var l=gfHqLabel(id);return l?'<button class="gm-sug" data-gm="link" data-id="'+esc(id)+'">'+l+'</button>':''}).join('')+
  '<div class="gm-acts">'+word('else','Someone else')+word('add','Add to HQ')+word('out','Leave out')+'</div>'};
 var h='<h3>Match names</h3>'+(note?'<p class="soft">'+esc(note)+'</p>':'')+
  (list.length?'<p class="soft">Who are these in HQ? Close any time and carry on later.</p>':'<p class="soft">Everyone has an answer.</p>')+
  list.map(function(r,i){return '<div class="gm-p" data-i="'+i+'">'+ask(r)+'</div>'}).join('')+'<button class="dy-b main" data-close="1">Close</button>';
 var sb=sheet(h);sb.classList.add('dy-sh','gm-sheet');
 var found=function(box,q){
  var v=q.trim().toLowerCase();
  box.innerHTML=v?people.filter(function(p){return !isMerged(p)&&p.raw&&(p.n+' '+altNames(p.raw).join(' ')).toLowerCase().indexOf(v)>-1}).slice(0,6).map(function(p){return '<button class="gm-sug" data-gm="link" data-id="'+esc(pid(p))+'">'+gfHqLabel(pid(p))+'</button>'}).join('')||'<small>Nobody in HQ by that name.</small>':''};
 sb.addEventListener('input',function(e){if(e.target.classList.contains('gm-q'))found(e.target.nextElementSibling,e.target.value)});
 sb.addEventListener('click',function(e){
  if(e.target===sb||e.target.closest('[data-close]')){render(true);return}
  var b=e.target.closest('[data-gm]');if(!b)return;
  var box=b.closest('.gm-p'),r=list[+box.dataset.i],act=b.dataset.gm,now=gfCur(GF)[r.key];
  if(act==='else'){if(!box.querySelector('.gm-q')){b.parentNode.insertAdjacentHTML('afterend','<input type="search" class="gm-q" placeholder="Search HQ people" aria-label="Search HQ people" autocomplete="off"><div></div>');box.querySelector('.gm-q').focus()}return}
  if(act==='undo'){var u=undo[r.key];if(u){gfSet(r.key,'');if(u.row){Object.keys(u.did).forEach(function(f){u.row[f]=u.did[f]});if(Object.keys(u.did).length)savePeople()}delete undo[r.key]}box.innerHTML=ask(r);return}
  /* never a second person for someone who already has an answer */
  if(!now||now.pid){box.innerHTML='<small>Already answered.</small>';return}
  var said;
  if(act==='out'){gfSet(r.key,'-');undo[r.key]={};said='Left out'}
  else if(act==='add'){var row=gfAdd(now);gfSet(r.key,row.id);said='Added to HQ'}
  else{var id=b.dataset.id,hq=gfHqById()[id];if(!hq)return;gfSet(r.key,id);var did=gfFill(hq,now);if(Object.keys(did).length)savePeople();undo[r.key]={row:hq,did:did};
   var filled=[];if('birthday' in did)filled.push('birthday');if('lastOrder' in did)filled.push('order date');said='Linked to '+String(hq.name)+(filled.length?', '+filled.join(' and ')+' filled':'')}
  haptic(false);box.innerHTML='<b>'+esc(gCase(r.name))+'</b><small>'+esc(said)+'</small>'+(undo[r.key]?'<div class="gm-acts">'+word('undo','Undo')+'</div>':'')})}

/* ---------- Needs you ---------- */
function gfNeedList(){
 var cur=gfCur(GF),byId=gfHqById(),bought={};
 PUR.forEach(function(x){var d=dIso(x.date),id=gfLive(x.pid,byId)||x.pid;if(d&&(!bought[id]||d>bought[id]))bought[id]=d});
 var list=gfPeople().filter(function(r){return String(r.lvl)!=='0'}).map(function(r){
  var id=r.pid&&r.pid!=='-'?gfLive(r.pid,byId):'',h=id?byId[id]:{};
  return {key:r.key,pid:r.pid==='-'?'-':id,birth:r.birth||h.birthday,join:r.join,last:r.last,hqLast:dIso(h.lastOrder),bought:bought[id]||'',contacted:dIso(h.lastContact),stage:h.stage||''}});
 return gfNeeds(list,isoOf(TD))}
function gfLeg(r,cur){var seen={};while(r&&+r.lvl>1&&!seen[r.key]){seen[r.key]=1;r=cur[r.up]}return r?r.name:''}
function gfTop(){
 if(GTAB!=='group'||!gfOn()||GQ)return '';
 var cur=gfCur(GF),open=gfOpenOnes().length,L=gfNeedList(),show=GFN.all?L:L.slice(0,6);
 var h=open?'<button class="dy-line gn-open" data-dy="gfmatch">'+(open===1?'1 person is':open+' people are')+' not matched to HQ yet</button>':'';
 if(L.length)h+='<section class="gn-need"><h2>Needs you</h2><ul>'+show.map(function(x){var r=cur[x.key],under=+r.lvl>1?' · under '+gCase(gfLeg(r,cur)):'';
  return '<li><button data-dy="gfneed" data-v="'+esc(x.key)+'"><b>'+esc(gCase(r.name))+'</b><span>'+esc(x.text+under)+'</span></button></li>'}).join('')+'</ul>'+
  (L.length>6?'<button class="gn-word" data-dy="gfall">'+(GFN.all?'Show fewer':'Show all '+L.length)+'</button>':'')+'</section>';
 return h}
var DYGEN_TOP=window.DYGEN_TOP||[];DYGEN_TOP.push(gfTop);
DYACT.gfmatch=function(){gfMatchSheet()};
DYACT.gfall=function(){GFN.all=!GFN.all;render(true)};
DYACT.gfneed=function(el){
 var key=el.dataset.v,r=gfCur(GF)[key];if(!r)return;
 var id=r.pid&&r.pid!=='-'?gfLive(r.pid,gfHqById()):'',p=id&&byPid(id);
 if(p){sheet(pdetail(p)+'<button class="btn alt" data-close="1">Close</button>');return}
 var m=/(\d\d)-(\d\d)$/.exec(r.birth||''),ph=gfOwn(gfPeople()).phone(r),line=function(a,b){return b?'<p><span class="soft">'+a+'</span> '+esc(b)+'</p>':''};
 var b=sheet('<h3>'+esc(gCase(r.name))+'</h3>'+line('Birthday',m?+m[2]+' '+MON[+m[1]-1]:'')+line('Joined',r.join?dLab(r.join):'')+line('Last order',r.last?dLab(r.last):'None yet')+line('Market',r.market)+line('Phone',ph?'+'+ph:'')+
  (r.pid?'':'<button class="dy-b main" data-m="1">Match to HQ</button>')+'<button class="dy-b" data-close="1">Close</button>');
 b.classList.add('dy-sh','gm-sheet');
 b.addEventListener('click',function(e){if(e.target.closest('[data-m]')){b.remove();gfMatchSheet([key])}})};
