/* RCP attendance page: the whole team, one by one before class. Rules are in class-logic.js.
   Only the classpeople and classlog tabs are written. teamdata (the old lists) is read, never written. */
var CLP=[],CLG=[];try{CLP=JSON.parse(localStorage.getItem('hq-clpeople')||'[]');CLG=JSON.parse(localStorage.getItem('hq-cllog')||'[]')}catch(e){}
XT.classpeople=['hq-clpeople',function(){return CLP},function(r){CLP=r}];
XT.classlog=['hq-cllog',function(){return CLG},function(r){CLG=r}];
var CLS={day:'',from:'today',fromTT:'Focus',q:'',sel:'',hidden:false,ord:null};

/* ---------- data ---------- */
function clsToday(){return isoOf(TD)}
function clsLoaded(){return !!(LOADED.classpeople&&LOADED.classlog&&TLOADED)}
/* nothing can be changed on an empty list that has not been read yet */
function clsOpenForEdit(){return !!(CFG.url&&(CLP.length||LOADED.classpeople))}
/* the first list: only once the Sheet says classpeople is empty and the team data is from today's read */
function clsFill(){
 if(!CFG.url||CLP.length||!clsLoaded()||DIRTY.classpeople)return;
 var P=null;try{P=pvData()}catch(e){pvWarn(e)}if(!P)return;
 var root=LKEY['AJ']||'',tree={},skip=['AJ',root];
 P.tree.sections.forEach(function(sc){var walk=function(ns){ns.forEach(function(n){if(n.key&&n.name){var k=String(n.key).toUpperCase();if(!tree[k])tree[k]=n.name}if(n.children)walk(n.children)})};walk(sc.nodes)});
 if(root&&tree[root])skip.push(tree[root]);
 var brs=monBR(P),have={};brs.forEach(function(b){have[b.key]=1});
 brs=brs.filter(function(b){var base=b.key.replace(/\s*\(\s*LT\s*\)/i,'').trim();return base===b.key||!have[base]});
 var rows=cxFill({brs:brs,lead:LEAD.filter(function(m){return m.n!=='AJ'}).map(function(m){return {n:m.n,key:LKEY[m.n]||''}}),tree:tree,rec:cxRec(TDATA),skip:skip});
 if(!rows.length)return;
 CLP=rows;saveX('classpeople')}
function clsModel(){
 clsFill();
 var rec=cxRec(TDATA),logs=cxLogs(CLG,'rcp'),people=cxPeople(CLP);
 return {rec:rec,logs:logs,all:people,on:people.filter(function(p){return !p.off}),off:people.filter(function(p){return p.off}),dates:cxDates(rec,logs)}}
function clsFind(M,id){return M.all.filter(function(p){return p.ids.indexOf(id)>-1})[0]}
function clsHasClass(day,M){return cxClassDay(day)||M.dates.indexOf(day)>-1||EV.some(function(x){return cxDay(x.s)===day&&cxIsEvent(x.t)})}
/* the class day before or after, never past tomorrow */
function clsStep(day,dir,M){var d=dn(day);for(var i=0;i<400;i++){d+=dir;if(d>TD+1)return '';var s=isoOf(d);if(s===clsToday()||clsHasClass(s,M))return s}return ''}
function clsCameCount(day){var M=clsModel();return M.on.filter(function(p){return cxCame(p,day,M.rec,M.logs)}).length}
/* the line on Team */
function clsSummary(){
 var M=clsModel(),day=clsToday(),n=M.on.filter(function(p){return cxCame(p,day,M.rec,M.logs)}).length;
 if(n)return n+' of '+M.on.length+' today';
 return clsHasClass(day,M)?'Not taken today':'No class today'}
function clsTeamRow(){return '<button class="cls-entry" data-cls="open"><b>RCP attendance</b><span>'+esc(clsSummary())+'</span></button>'}
/* used by mtgData in monitoring.js */
function clsMtg(o){
 var logs=cxLogs(CLG,'rcp');
 if(!Object.keys(logs).some(function(k){return String(logs[k].came)==='1'})&&!o.rcp.length)return 0;
 o.rcp=cxAddTicks(o.rcp,cxPeople(CLP),logs,LEAD.map(function(m){return {n:m.n,key:LKEY[m.n]||''}}));
 return o.rcp.length}

/* ---------- open and leave ---------- */
function clsOpen(){
 if(tab!=='class'){CLS.from=tab;CLS.fromTT=teamTab}
 document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});
 var M=clsModel(),t=clsToday();
 CLS.day=clsHasClass(t,M)?t:clsStep(t,-1,M)||t;CLS.q='';CLS.sel='';CLS.hidden=false;CLS.ord=null;
 tab='class';SC.scrollTop=0;if(typeof DY!=='undefined')DY.html='';render()}
function clsBack(){tab=CLS.from==='class'?'today':CLS.from;teamTab=CLS.fromTT;SC.scrollTop=0;if(typeof DY!=='undefined')DY.html='';render()}

/* ---------- drawing ---------- */
/* the order is fixed when the page opens, so a tick never moves a row */
function clsOrder(M){
 var list=M.on.map(function(p){return {p:p,s:cxStats(p,CLS.day,M.dates,M.rec,M.logs)}}),fresh=cxOrder(list),O=CLS.ord;
 if(!O||O.day!==CLS.day||!O.fixed)CLS.ord=O={day:CLS.day,list:fresh,fixed:clsLoaded()||!navigator.onLine||!inGrace()};
 else fresh.forEach(function(f){if(!O.list.some(function(x){return x.id===f.id})){var i=O.list.length;while(i&&O.list[i-1].g!==f.g)i--;O.list.splice(i||O.list.length,0,f)}});
 var by={};list.forEach(function(x){by[x.p.id]=x});
 return O.list.filter(function(x){return by[x.id]}).map(function(x){return {p:by[x.id].p,s:by[x.id].s,g:x.g}})}
function clsRow(M,x){
 var p=x.p,came=cxCame(p,CLS.day,M.rec,M.logs),rem=cxReminded(p,CLS.day,M.logs),line=(rem?'Reminded '+rem+'. ':'')+cxLine(x.s,p.added,CLS.day);
 return '<li class="cls-row'+(CLS.sel===p.id&&wide()?' sel':'')+'" data-n="'+esc((p.name+' '+p.keys.join(' ')).toLowerCase())+'"'+(clsMatch(p)?'':' hidden')+'>'+
  '<button class="cls-tick" data-cls="tick" data-v="'+esc(p.id)+'" aria-pressed="'+came+'" aria-label="Joined: '+esc(p.name)+'"><span>'+dySvg('check',18,2.8)+'</span></button>'+
  '<button class="cls-who" data-cls="who" data-v="'+esc(p.id)+'"><b>'+esc(p.name)+'</b><small>'+esc(line)+'</small></button>'+
  '<button class="cls-msg" data-cls="msg" data-v="'+esc(p.id)+'" aria-label="Message '+esc(p.name)+'">'+dySvg('chat',22)+'</button></li>'}
function clsMatch(p){var q=CLS.q.trim().toLowerCase();return !q||(p.name+' '+p.keys.join(' ')).toLowerCase().indexOf(q)>-1}
var CLS_HEAD={miss:'Missed last time',never:'Not joined yet',last:'Came last time'};
function clsPage(){
 var M=clsModel(),t=clsToday();if(!CLS.day)CLS.day=t;
 var day=CLS.day,d=dn(day),x=dateOf(d),prev=clsStep(day,-1,M),next=clsStep(day,1,M);
 var backTo={team:'Team',find:'Find',today:'Today'}[CLS.from]||'Back';
 var h='<div class="cls"><div class="cls-col"><div class="cls-top"><button class="cls-back" data-cls="back">'+dySvg('left',20,2)+backTo+'</button><span class="cls-step">'+
  (day!==t?'<button class="cls-today" data-cls="day" data-v="'+t+'">Back to today</button>':'')+
  '<button data-cls="day" data-v="'+prev+'" aria-label="Earlier class"'+(prev?'':' disabled')+'>'+dySvg('left',22,2)+'</button><button data-cls="day" data-v="'+next+'" aria-label="Later class"'+(next?'':' disabled')+'>'+dySvg('right',22,2)+'</button></span></div>'+
  '<h1 class="cls-h">RCP, '+WD[wdOf(d)]+' '+x.getUTCDate()+' '+RMN[x.getUTCMonth()]+'</h1>';
 if(!M.all.length){
  var why=!CFG.url?['Not connected','Connect the Sheet in Sync to see the class list.',syncBtn()]:
   !clsLoaded()?(inGrace()?['Loading the class list','This needs your Sheet the first time.','']:['The class list did not load','HQ could not read your Sheet. Check the connection and try again.','<button class="cls-b" data-cls="retry">Try again</button>']):
   ['No names yet','Upload the Genealogy PDF to fill this list, or add people one by one.','<button class="cls-b" data-cls="add">Add someone</button>'];
  return h+emptyCard(why[0],why[1],why[2])+'</div></div>'}
 var rows=clsOrder(M),came=rows.filter(function(r){return cxCame(r.p,day,M.rec,M.logs)}).length;
 h+='<p class="cls-big" role="status">'+(came?came+' of '+rows.length+' joined':rows.length+(rows.length===1?' person':' people'))+'</p>';
 if(day<t||(day===t&&dyNow()>=540)){
  var rem=rows.filter(function(r){return cxReminded(r.p,day,M.logs)}),j=rem.filter(function(r){return cxCame(r.p,day,M.rec,M.logs)}).length;
  h+='<p class="cls-after">'+(rem.length?'You reminded '+rem.length+', '+j+' joined':'')+'</p>'}
 if(rows.length>15)h+='<input class="cls-q" id="clsq" type="search" placeholder="Find a name" aria-label="Find a name" autocomplete="off" autocorrect="off" enterkeyhint="search" value="'+esc(CLS.q)+'">';
 var g='';
 rows.forEach(function(r){if(r.g!==g){h+=(g?'</ul>':'')+'<h2 class="cls-g">'+CLS_HEAD[r.g]+'</h2><ul class="cls-list">';g=r.g}h+=clsRow(M,r)});
 if(g)h+='</ul>';
 h+='<button class="cls-b cls-add" data-cls="add">Add someone</button>';
 if(M.off.length)h+='<button class="cls-link" data-cls="hidden" aria-expanded="'+CLS.hidden+'">'+(CLS.hidden?'Hide them again':'Show '+M.off.length+' hidden')+'</button>'+
  (CLS.hidden?'<ul class="cls-list">'+M.off.map(function(p){return '<li class="cls-off"><span>'+esc(p.name)+'</span><button class="cls-link" data-cls="on" data-v="'+esc(p.id)+'">Bring back</button></li>'}).join('')+'</ul>':'');
 h+='</div>';
 if(wide()){var s=CLS.sel&&clsFind(M,CLS.sel);h+='<div class="cls-pane">'+(s&&!s.off?clsDetail(M,s):'<p class="cls-hint">Tap a name to see their last classes.</p>')+'</div>'}
 return h+'</div>'}
/* headings with nothing under them step aside while searching */
function clsSearch(){
 var q=CLS.q.trim().toLowerCase();
 document.querySelectorAll('.cls-row').forEach(function(li){li.hidden=!!q&&li.dataset.n.indexOf(q)<0});
 document.querySelectorAll('.cls-g').forEach(function(h){h.hidden=!h.nextElementSibling.querySelector('.cls-row:not([hidden])')})}
document.addEventListener('input',function(e){if(e.target.id==='clsq'){CLS.q=e.target.value;clsSearch()}});
function clsDraw(){render(true);if(CLS.q)clsSearch()}

/* one person: last 10 classes, number, name, and the two ways off the list */
function clsDetail(M,p){
 var upto=M.dates.filter(function(d){return d<=CLS.day}),came=upto.filter(function(d){return cxCame(p,d,M.rec,M.logs)}).length,v=esc(p.id);
 var dots=upto.slice(-10).map(function(d){var c=cxCame(p,d,M.rec,M.logs),x=dateOf(dn(d));
  return '<li role="img" aria-label="'+x.getUTCDate()+' '+RMN[x.getUTCMonth()]+', '+(c?'came':'did not come')+'"><i class="'+(c?'on':'')+'"></i><span aria-hidden="true">'+x.getUTCDate()+'<br>'+MON[x.getUTCMonth()]+'</span></li>'}).join('');
 return '<div class="cls-detail" data-id="'+v+'"><h3>'+esc(p.name)+'</h3>'+(upto.length?'<p>Came '+came+' of '+upto.length+'</p><ul class="cls-dots">'+dots+'</ul>':'<p>No class on record yet</p>')+
  '<label>WhatsApp number<span><input type="tel" class="cls-in-phone" inputmode="tel" autocomplete="off" value="'+esc(p.phone)+'" placeholder="'+(clsHqPhone(p)?'From People: '+esc(clsHqPhone(p)):'Not saved')+'"><button class="cls-b" data-cls="phone" data-v="'+v+'">Save</button></span></label>'+
  '<label>Name<span><input type="text" class="cls-in-name" autocomplete="off" value="'+esc(p.name)+'"><button class="cls-b" data-cls="rename" data-v="'+v+'">Rename</button></span></label>'+
  p.parts.map(function(q){return '<button class="cls-b" data-cls="split" data-v="'+esc(q.id)+'">Separate '+esc(q.name)+' again</button>'}).join('')+
  '<button class="cls-b" data-cls="same" data-v="'+v+'">Same person as...</button>'+
  '<button class="cls-b" data-cls="off" data-v="'+v+'">Doesn\'t need to attend</button></div>'}
function clsSheet(html){var s=sheet(html+'<button class="cls-b" data-close="1">Close</button>');s.classList.add('cls-sh');return s}
/* after a change: redraw the page, and the open detail on the phone */
function clsAfter(){
 var s=document.querySelector('.cls-sh');
 if(s){var box=s.querySelector('.cls-detail'),M=clsModel(),p=box&&clsFind(M,box.dataset.id);s.remove();
  clsDraw();if(p&&!p.off){M=clsModel();clsSheet(clsDetail(M,clsFind(M,p.id)))}}
 else clsDraw()}

/* ---------- changes ---------- */
function clsRaw(id){return CLP.filter(function(r){return r.id===id})[0]}
function clsSet(id,o){var r=clsRaw(id);if(r)Object.assign(r,o);return r}
function clsSavePeople(){saveX('classpeople')}
function clsStamp(){var m=dyNow();return ('0'+Math.floor(m/60)).slice(-2)+':'+('0'+m%60).slice(-2)}
function clsLog(day,pid_){var id=day+'|rcp|'+pid_,r=CLG.filter(function(x){return x.id===id})[0];
 if(!r){r={id:id,date:day,'class':'rcp',pid:pid_,reminded:'',came:'',at:''};CLG.push(r)}
 r.at=new Date().toISOString();return r}
function clsFix(){if(CLS.ord)CLS.ord.fixed=true}
function clsTick(id){
 var M=clsModel(),p=clsFind(M,id);if(!p||!clsOpenForEdit())return;
 var day=CLS.day,was=cxCame(p,day,M.rec,M.logs);clsFix();
 if(was){
  if(cxFromRec(p,day,M.rec)){toast('This one is in the attendance list already logged, so it stays ticked');return}
  p.ids.forEach(function(i){var r=M.logs[day+'|'+i];if(r&&String(r.came)==='1')clsLog(day,i).came=''})}
 else clsLog(day,p.id).came='1';
 haptic(!was);saveX('classlog');clsDraw()}
/* the number to use: the one saved here, else the one person in People with the same full name */
function clsHqPhone(p){
 var names=p.keys.concat([cxNorm(p.name)]).filter(function(n){return n.indexOf(' ')>-1}),
  hit=people.filter(function(x){return !isMerged(x)&&names.indexOf(cxNorm(x.n))>-1});
 return hit.length===1&&hit[0].phone&&hit[0].phone.length>=9?hit[0].phone:''}
function clsSend(p,phone){
 var M=clsModel(),day=CLS.day,text=cxText(p.name.split(' ')[0],day,clsToday(),dyNow(),cxCame(p,day,M.rec,M.logs));
 var a=document.createElement('a');a.href='https://wa.me/'+phone+(text?'?text='+encodeURIComponent(text):'');a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
 clsFix();clsLog(day,p.id).reminded=clsStamp();saveX('classlog');clsDraw()}
function clsMessage(id){
 var p=clsFind(clsModel(),id);if(!p||!clsOpenForEdit())return;
 var phone=normPhone(p.phone);if(phone.length<9)phone=clsHqPhone(p);
 if(phone){clsSend(p,phone);return}
 var s=clsSheet('<h3>Number for '+esc(p.name)+'</h3><p>HQ has no number for this name, so it cannot open WhatsApp. Type it once and it is saved for next time.</p><input type="tel" class="cls-new-phone" inputmode="tel" autocomplete="off" aria-label="WhatsApp number" placeholder="0812..."><button class="cls-b main" data-cls="savesend" data-v="'+esc(p.id)+'">Save and open WhatsApp</button>')}
function clsGoodPhone(v){var n=normPhone(v);if(n.length<9){toast('That number looks incomplete');return ''}return n}
function clsSamePick(id){
 var M=clsModel(),p=clsFind(M,id);if(!p)return;
 var others=M.all.filter(function(q){return q.id!==p.id}).sort(function(a,b){return a.name<b.name?-1:1});
 clsSheet('<h3>Who is the same as '+esc(p.name)+'?</h3><p>Their classes are counted together under '+esc(p.name)+'.</p><ul class="cls-list">'+others.map(function(q){return '<li><button class="cls-pick" data-cls="merge" data-v="'+esc(q.id)+'" data-k="'+esc(p.id)+'">'+esc(q.name)+'</button></li>'}).join('')+'</ul>')}
function clsMerge(keep,gone){
 var r=clsRaw(gone),k=clsRaw(keep);if(!r||!k)return;
 var was=r.off,kwas=k.off;
 k.off='';r.off='into:'+keep;clsSavePeople();haptic(true);
 document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});clsDraw();
 toastU(r.name+' is now counted as '+k.name,function(){clsSet(gone,{off:was});clsSet(keep,{off:kwas});clsSavePeople();clsDraw()})}
function clsHide(id){
 var p=clsFind(clsModel(),id);if(!p)return;
 clsSet(p.id,{off:'1'});clsSavePeople();if(CLS.sel===p.id)CLS.sel='';
 document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});clsDraw();
 toastU(p.name+' is off the list',function(){clsSet(p.id,{off:''});clsSavePeople();clsDraw()})}
function clsAddSheet(){
 if(!clsOpenForEdit())return;
 clsSheet('<h3>Add someone</h3><input type="text" class="cls-new-name" autocomplete="off" aria-label="Name" placeholder="Name"><input type="tel" class="cls-new-phone" inputmode="tel" autocomplete="off" aria-label="WhatsApp number" placeholder="WhatsApp number, if you have it"><button class="cls-b main" data-cls="addsave">Add</button>')}
function clsAdd(name,phone){
 var n=cxNorm(name);if(!n){toast('Write a name first');return}
 var p=clsModel().all.filter(function(q){return cxNorm(q.name)===n||q.keys.indexOf(n)>-1})[0];
 if(p&&!p.off){toast(p.name+' is already on the list');return}
 if(phone){phone=clsGoodPhone(phone);if(!phone)return}
 if(p)clsSet(p.id,phone?{off:'',phone:phone}:{off:''});
 else CLP.push({id:cxId(n+'|'+Date.now()),name:name.trim().replace(/\s+/g,' '),keys:JSON.stringify([n]),phone:phone||'',off:'',added:clsToday()});
 clsSavePeople();haptic(true);document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});clsDraw();toast((p?p.name:name.trim())+' is on the list')}

/* ---------- taps ---------- */
var CLSACT={
 open:function(){clsOpen()},
 back:function(){clsBack()},
 retry:function(){pullTasks(1);clsDraw()},
 day:function(v){if(!v)return;CLS.day=v;CLS.ord=null;SC.scrollTop=0;clsDraw()},
 tick:function(v){clsTick(v)},
 msg:function(v){clsMessage(v)},
 who:function(v){var M=clsModel(),p=clsFind(M,v);if(!p)return;if(wide()){CLS.sel=p.id;clsDraw()}else clsSheet(clsDetail(M,p))},
 savesend:function(v,el){var n=clsGoodPhone(el.closest('.sheet').querySelector('.cls-new-phone').value),p=clsFind(clsModel(),v);if(!n||!p)return;
  clsSet(p.id,{phone:n});clsSavePeople();el.closest('.sheet-bg').remove();clsSend(p,n)},
 phone:function(v,el){var raw=el.closest('.cls-detail').querySelector('.cls-in-phone').value.trim(),n=raw?clsGoodPhone(raw):'';if(raw&&!n)return;
  clsSet(v,{phone:n});clsSavePeople();toast('Number saved');clsAfter()},
 rename:function(v,el){var name=el.closest('.cls-detail').querySelector('.cls-in-name').value.trim().replace(/\s+/g,' '),r=clsRaw(v);if(!r)return;
  if(!name){toast('Write a name first');return}
  var keys=cxList(r.keys),n=cxNorm(name),taken=clsModel().all.some(function(q){return q.id!==v&&q.keys.indexOf(n)>-1});
  if(!taken&&keys.indexOf(n)<0)keys.push(n);
  clsSet(v,{name:name,keys:JSON.stringify(keys)});clsSavePeople();toast('Renamed');clsAfter()},
 same:function(v){document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});clsSamePick(v)},
 merge:function(v,el){clsMerge(el.dataset.k,v)},
 split:function(v){clsSet(v,{off:''});clsSavePeople();toast('Separated');clsAfter()},
 off:function(v){clsHide(v)},
 on:function(v){clsSet(v,{off:''});clsSavePeople();haptic(false);clsDraw()},
 hidden:function(){CLS.hidden=!CLS.hidden;clsDraw()},
 add:function(){clsAddSheet()},
 addsave:function(v,el){var s=el.closest('.sheet');clsAdd(s.querySelector('.cls-new-name').value,s.querySelector('.cls-new-phone').value.trim())}};
document.addEventListener('click',function(e){var el=e.target.closest('[data-cls]');if(el&&CLSACT[el.dataset.cls])CLSACT[el.dataset.cls](el.dataset.v,el)});
