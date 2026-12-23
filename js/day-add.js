/* Daylight Add: one box. quickParse reads the date and time, the words pick Task, Meeting or Person, and he can change any of it. */
var DYA=null;
/* one new Namelist row, the same shape everywhere */
function dyNewRow(name,extra){
 var id=name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+Date.now().toString(36);
 return Object.assign({added:isoOf(TD),id:id,name:name,stage:'Namelist',tags:'',market:'',phone:'',email:'',lastContact:'',lastOrder:'',nextDate:'',nextAction:'',hot:'',notes:'',verify:'',trmeStart:'',sponsor:'',birthday:'',created:isoOf(TD)},extra||{})}
/* first and full names of the people in the list, for "who is this about" */
function dyNames(){
 var o={};people.forEach(function(p){if(isMerged(p)||!p.raw)return;
  [p.n,CL.bigName(p.raw)].forEach(function(n){var k=String(n).toLowerCase().trim();if(k.length<3)return;(o[k]=o[k]||[]);if(o[k].indexOf(p)<0)o[k].push(p)})});
 return o}
function dyKnown(text){
 var w=String(text).toLowerCase().split(/[^a-z0-9'.]+/).filter(Boolean);
 for(var len=4;len>0;len--)for(var i=0;i+len<=w.length;i++){var k=w.slice(i,i+len).join(' ');if(DYA.names.hasOwnProperty(k))return {word:k,list:DYA.names[k]}}
 return {word:'',list:[]}}
function dyRead(){
 var text=DYA.ta.value.trim(),q=text?quickParse(text):{t:'',day:null,at:'',part:'morning'},k=dyKnown(text);
 var kind=DYA.kind||dyKind(text,q,k.list.length),day=DYA.day!==undefined?DYA.day:q.day,at=DYA.at!==undefined?DYA.at:q.at;
 if(DYA.who&&k.word!==DYA.whoWord)DYA.who=null;
 return {text:text,q:q,kind:kind,day:day,at:at,known:k,who:DYA.who||(k.list.length===1?k.list[0]:null)}}
function dyWhenText(r){
 if(r.day===null)return r.at?r.at.replace('.',':'):'No date';
 var at=r.at?r.at.replace('.',':'):r.kind==='Meeting'?'10:00':'';
 return (r.day===TD?'Today':r.day===TD+1?'Tomorrow':dyDate(r.day,1))+(at?', '+at:'')}
function dyWhoText(r){
 if(r.kind==='Person'){var l=parseNameLines(r.text)[0];return l?l.name+(dyHas(l.name)?', in your list':', new'):'Type a name'}
 if(r.who)return r.who.n+', in your list';
 return r.known.list.length?r.known.list.length+' people, tap to pick':'Nobody from your list'}
function dyHas(name){var k=String(name).toLowerCase().trim();return people.some(function(p){return !isMerged(p)&&p.n.toLowerCase().trim()===k})}

function dyAddOpen(text,kind){
 if(document.querySelector('.dy-add'))return;
 var box=document.createElement('div');box.className='dy-add';
 box.innerHTML='<div class="dy-addp dyc-'+dyHourKey(Math.floor(dyNow()/60))+'" role="dialog" aria-modal="true" aria-label="Add"><header class="dy-addh"><h2>Add</h2><button data-a="x">Cancel</button></header>'+
  '<label for="dyta">Type it or say it</label><textarea id="dyta" autocomplete="off"></textarea><div class="dy-kinds" role="group" aria-label="What it is">'+['Task','Meeting','Person'].map(function(k){return '<button data-a="kind" data-v="'+k+'">'+k+'</button>'}).join('')+'</div>'+
  '<div class="dy-info"></div><p class="dy-err" role="alert" hidden></p><button class="dy-save" data-a="save">Save</button></div>';
 FR.appendChild(box);
 DYA={box:box,ta:box.querySelector('textarea'),kind:'',day:undefined,at:undefined,who:null,whoWord:'',edit:'',busy:false,names:dyNames()};
 DYA.ta.addEventListener('input',function(){dyAddErr('');dyAddDraw()});
 box.addEventListener('click',dyAddTap);
 box.addEventListener('change',dyAddField);
 box.addEventListener('input',function(e){if(e.target.dataset.f==='who')dyWhoList(e.target.value)});
 if(text){DYA.ta.value=text;DYA.kind=kind||''}
 dyAddDraw();
 /* focus inside the tap, so iOS opens the keyboard with its microphone */
 DYA.ta.focus()}
function dyAddClose(){if(DYA){DYA.box.remove();DYA=null;render(true)}}
function dyAddErr(m){var e=DYA&&DYA.box.querySelector('.dy-err');if(e){e.textContent=m;e.hidden=!m}if(m)toast(m)}
function dyAddDraw(){
 var r=dyRead();
 DYA.ta.classList.toggle('long',DYA.ta.value.length>34);
 [].forEach.call(DYA.box.querySelectorAll('[data-a="kind"]'),function(b){b.setAttribute('aria-pressed',b.dataset.v===r.kind)});
 var edit='';
 if(DYA.edit==='when')edit='<div class="dy-edit"><input type="date" data-f="date" aria-label="Date" value="'+(r.day===null?'':isoOf(r.day))+'"><input type="time" data-f="time" aria-label="Time" value="'+(r.at?r.at.replace('.',':'):'')+'"><button data-a="nodate">No date</button></div>';
 if(DYA.edit==='who')edit='<div class="dy-edit"><input type="text" data-f="who" aria-label="Who" placeholder="Name in your list" autocomplete="off"><div class="dy-edit" id="dywl" style="padding:0"></div></div>';
 var row=function(id,label,val){return '<button data-a="'+id+'" aria-expanded="'+(DYA.edit===id)+'"><span>'+label+'</span><b>'+esc(val)+'</b></button>'};
 DYA.box.querySelector('.dy-info').innerHTML=(r.kind==='Person'?'':row('when','When',dyWhenText(r))+(DYA.edit==='when'?edit:''))+row('who','Who',dyWhoText(r))+(DYA.edit==='who'&&r.kind!=='Person'?edit:'');
 if(DYA.edit==='who')dyWhoList('')}
function dyWhoList(q){
 var el=DYA.box.querySelector('#dywl');if(!el)return;q=String(q).toLowerCase().trim();
 var k=dyKnown(DYA.ta.value),L=q?people.filter(function(p){return !isMerged(p)&&p.n.toLowerCase().indexOf(q)>-1}):k.list;
 DYA.found=L.slice(0,6);
 el.innerHTML=DYA.found.map(function(p,i){return '<button data-a="pick" data-v="'+i+'">'+esc(p.n)+'</button>'}).join('')}
function dyAddField(e){
 var f=e.target.dataset.f;
 if(f==='date'){DYA.day=e.target.value?dn(e.target.value):null}
 else if(f==='time'){DYA.at=e.target.value?e.target.value.replace(':','.'):'';if(DYA.at&&dyRead().day===null)DYA.day=TD}
 else return;
 /* only the line of text changes: redrawing would close the picker */
 var b=DYA.box.querySelector('[data-a="when"] b');if(b)b.textContent=dyWhenText(dyRead())}
function dyAddTap(e){
 if(e.target===DYA.box){dyAddClose();return}
 var b=e.target.closest('[data-a]');if(!b)return;var a=b.dataset.a;
 if(a==='x'){dyAddClose();return}
 if(a==='save'){dyAddSave();return}
 if(a==='kind'){DYA.kind=b.dataset.v;DYA.edit='';dyAddErr('')}
 else if(a==='when'||a==='who'){
  if(a==='who'&&dyRead().kind==='Person'){DYA.ta.focus();return}
  DYA.edit=DYA.edit===a?'':a}
 else if(a==='nodate'){DYA.day=null;DYA.at='';DYA.edit=''}
 else if(a==='pick'){var p=DYA.found[+b.dataset.v],k=dyKnown(DYA.ta.value);DYA.who=p;DYA.whoWord=k.word;DYA.edit=''}
 dyAddDraw()}
/* a person picked by hand: their full name goes into the title, in place of the word that matched */
function dyTitleWith(r){
 var t=r.q.t,p=DYA.who;if(!p)return t;
 var w=r.known.word,i=w?t.toLowerCase().indexOf(w):-1;
 if(t.toLowerCase().indexOf(p.n.toLowerCase())>-1)return t;
 return i>-1?t.slice(0,i)+p.n+t.slice(i+w.length):t+' with '+p.n}

function dyAddSave(){
 if(!DYA||DYA.busy)return;var r=dyRead();
 if(!r.text){dyAddErr('Write something first');return}
 if(r.kind==='Task'){
  addTask(dyTitleWith(r),r.day,r.q.part,'15m',r.at||undefined);haptic();var w=dyWhenText(r);dyAddClose();toast(r.day===null?'Added with no date':'Added for '+w);return}
 if(!CFG.url){dyAddErr(r.kind==='Person'?'Connect the Sheet first so the people are saved':'Connect the Sheet first in Sync');return}
 if(r.kind==='Person'){
  var x=parseNameLines(r.text)[0];if(!x){dyAddErr('Type a name');return}
  if(dyHas(x.name)){dyAddErr(x.name+' is already in your list');return}
  RAW.push(dyNewRow(x.name,{phone:x.phone,notes:x.note}));
  savePeople();haptic(true);dyAddClose();toast(x.name+' added to Namelist');return}
 if(r.day===null){dyAddErr('Pick a day for the meeting');return}
 var me=DYA,btn=me.box.querySelector('.dy-save'),time=r.at?r.at.replace('.',':'):'10:00';
 me.busy=true;btn.disabled=true;btn.textContent='Adding to calendar…';dyAddErr('');
 var fail=function(m){me.busy=false;btn.disabled=false;btn.textContent='Save';if(DYA===me)dyAddErr(m);else toast(m)};
 fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:CFG.token,action:'event',title:dyTitleWith(r),date:isoOf(r.day),time:time,minutes:120})}).then(function(x){return x.json()}).then(function(j){
  if(j.ok){if(DYA===me)dyAddClose();toast('On the calendar, 2 hours');haptic(true);pullEvents()}
  else fail(j.error==='token'?'Could not add: the secret code does not match.':j.error==='server'&&j.message?'Could not add to the calendar: '+String(j.message).slice(0,120):'Could not add to the calendar. The Apps Script may need the latest version.')
 }).catch(function(e){fail(e&&e.name==='SyntaxError'?'Could not add to the calendar. Apps Script answered with an error page, so it may need a new deployment.':'Could not add to the calendar. Check your connection and try again.')})}
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&DYA)dyAddClose()});
