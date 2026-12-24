/* RCP attendance page: the whole team, one by one before class. Rules are in class-logic.js.
   Only the classpeople and classlog tabs are written. teamdata (the old lists) is read, never written. */
var CLP=[],CLG=[];try{CLP=JSON.parse(localStorage.getItem('hq-clpeople')||'[]');CLG=JSON.parse(localStorage.getItem('hq-cllog')||'[]')}catch(e){}
XT.classpeople=['hq-clpeople',function(){return CLP},function(r){CLP=r}];
XT.classlog=['hq-cllog',function(){return CLG},function(r){CLG=r}];
var CLS={day:'',from:'today',fromTT:'Focus',q:'',sel:'',hidden:false,f:'all',keep:{}};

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
 CLP=rows;clsSavePeople()}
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
/* who is under who, from the genealogy (newest team snapshot and the rows added by hand), the goals tree and the rising list */
function clsTeams(M){
 var keep=MONPICK,now=[];MONPICK='';try{now=genX()}finally{MONPICK=keep}
 function team(rows){var id={};rows.forEach(function(n){id[n.id]=n});
  return rows.filter(function(n){return n.tree==='team'}).map(function(n){return {name:n.name,up:id[n.parent]?id[n.parent].name:n.hand?n.sp:''}})}
 var snaps={},gens=[team(now)];
 GENALL.forEach(function(r){if(r.tree==='team')(snaps[r.snap]=snaps[r.snap]||[]).push(r)});
 Object.keys(snaps).sort().reverse().slice(1).forEach(function(s){gens.push(team(snaps[s]))});
 var trees=[],alias=[],walk=function(ns){(ns||[]).forEach(function(n){if(n.key&&n.name)alias.push([n.name,n.key]);walk(n.children)})};
 TDATA.filter(function(r){return r.type==='mon'&&r.scope==='tree'}).sort(function(a,b){return String(a.period)<String(b.period)?1:-1}).forEach(function(r){
  var t=jparse(r.note,null);if(t&&t.sections){trees.push(t.sections);t.sections.forEach(function(sc){walk(sc.nodes)})}});
 LEAD.forEach(function(m){if(m.n!=='AJ'&&LKEY[m.n])alias.push([m.n,LKEY[m.n]])});
 var R=risRows(),rising=[];Object.keys(R).sort().reverse().forEach(function(mo){rising=rising.concat(R[mo])});
 return cxTeams({people:M.all,gens:gens,trees:trees,rising:rising,alias:alias,owner:[LKEY['AJ']||'','AJ']})}
/* used by mtgData in monitoring.js */
function clsMtg(o){
 var logs=cxLogs(CLG,'rcp');
 if(!Object.keys(logs).some(function(k){return String(logs[k].came)==='1'})&&!o.rcp.length)return 0;
 o.rcp=cxAddTicks(o.rcp,cxPeople(CLP),logs,LEAD.map(function(m){return {n:m.n,key:LKEY[m.n]||''}}));
 return o.rcp.length}

/* ---------- open and leave ---------- */
function clsOpen(f){
 if(tab!=='class'){CLS.from=tab;CLS.fromTT=teamTab}
 document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});
 var M=clsModel(),t=clsToday();
 CLS.day=clsHasClass(t,M)?t:clsStep(t,-1,M)||t;CLS.q='';CLS.sel='';CLS.hidden=false;CLS.f=f||'all';CLS.keep={};
 tab='class';SC.scrollTop=0;if(typeof DY!=='undefined')DY.html='';render()}
function clsBack(){tab=CLS.from==='class'?'today':CLS.from;teamTab=CLS.fromTT;SC.scrollTop=0;if(typeof DY!=='undefined')DY.html='';render()}

/* ---------- drawing ---------- */
function clsMate(p){return p.of||p.half}
/* what Find looks through: their own names and their partner's */
function clsWords(p){var m=clsMate(p);return (p.name+' '+p.keys.join(' ')+(m?' '+m.name+' '+m.keys.join(' '):'')).toLowerCase()}
function clsRow(M,p,depth,join){
 var day=CLS.day,came=cxCame(p,day,M.rec,M.logs),rem=cxReminded(p,day,M.logs),post=cxStamp(p,day,M.logs,'post'),s=cxStats(p,day,M.dates,M.rec,M.logs),
  line=(post?'Asked to postmeeting '+post+'. ':'')+(rem?'Reminded '+rem+'. ':'')+cxLine(s,p.added,day);
 return '<li class="cls-row'+(depth?' d'+depth:'')+(join?' join':'')+(CLS.sel===p.id&&wide()?' sel':'')+'" data-n="'+esc(clsWords(p))+'"'+(clsMatch(p)?'':' hidden')+'>'+
  '<button class="cls-tick" data-cls="tick" data-v="'+esc(p.id)+'" aria-pressed="'+came+'" aria-label="Joined: '+esc(p.name)+'"><span>'+dySvg('check',18,2.8)+'</span></button>'+
  '<button class="cls-who" data-cls="who" data-v="'+esc(p.id)+'"><b>'+esc(p.name)+'</b><small'+(cxCare(s)?' class="care"':'')+'>'+esc(line)+'</small></button>'+
  '<button class="cls-msg" data-cls="msg" data-v="'+esc(p.id)+'" aria-label="Message '+esc(p.name)+'">'+dySvg('chat',22)+'</button></li>'}
function clsMatch(p){var q=CLS.q.trim().toLowerCase();return !q||clsWords(p).indexOf(q)>-1}
/* the teams in order. A row ticked or unticked under a filter stays until he taps a filter or leaves the day */
function clsList(M,came){
 var by={},f=CLS.f,T=clsTeams(M),h='';M.on.forEach(function(p){by[p.id]=p});
 T.groups.forEach(function(g){
  var n=g.ids.filter(function(id){return came[id]}).length,
   rows=g.ids.filter(function(id){return f==='all'||CLS.keep[id]||(f==='in')===!!came[id]});
  if(!rows.length)return;
  h+='<section class="cls-team"><h2 class="cls-g"><span>'+esc(g.name)+(g.under?'<small>'+esc(g.under)+'</small>':'')+'</span><em>'+n+' of '+g.ids.length+'</em></h2>'+
   (g.key==='none'?'<p class="cls-note">Tap a name to choose who they are under.</p>':'')+
   '<ul class="cls-list">'+rows.map(function(id,i){var m=clsMate(by[id]);return clsRow(M,by[id],T.of[id].depth,!!m&&m.id===rows[i+1])}).join('')+'</ul></section>'});
 return h||'<p class="cls-empty">'+(f==='in'?'Nobody joined yet':'Everyone joined')+'</p>'}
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
 var came={},n=0,all=M.on.length;M.on.forEach(function(p){if(cxCame(p,day,M.rec,M.logs)){came[p.id]=1;n++}});
 h+='<p class="cls-big" role="status">'+(n?n+' of '+all+' joined':all+(all===1?' person':' people'))+'</p>';
 if(day<t||(day===t&&dyNow()>=540)){
  var rem=M.on.filter(function(p){return cxReminded(p,day,M.logs)}),j=rem.filter(function(p){return came[p.id]}).length;
  h+='<p class="cls-after">'+(rem.length?'You reminded '+rem.length+', '+j+' joined':'')+'</p>'}
 h+='<div class="cls-f" role="group" aria-label="Show">'+[['all','All',all],['in','Joined',n],['out','Not joined',all-n]].map(function(b){return '<button data-cls="filter" data-v="'+b[0]+'" aria-pressed="'+(CLS.f===b[0])+'">'+b[1]+' '+b[2]+'</button>'}).join('')+'</div>';
 if(all>15)h+='<input class="cls-q" id="clsq" type="search" placeholder="Find a name" aria-label="Find a name" autocomplete="off" autocorrect="off" enterkeyhint="search" value="'+esc(CLS.q)+'">';
 if(CLS.f==='in'&&day===t){var asked=M.on.filter(function(p){return came[p.id]&&cxStamp(p,day,M.logs,'post')}).length;
  if(asked)h+='<p class="cls-asked">Asked '+asked+' of '+n+' to the postmeeting</p>'}
 h+=clsList(M,came);
 h+='<button class="cls-b cls-add" data-cls="add">Add someone</button>';
 if(M.off.length)h+='<button class="cls-link" data-cls="hidden" aria-expanded="'+CLS.hidden+'">'+(CLS.hidden?'Hide them again':'Show '+M.off.length+' hidden')+'</button>'+
  (CLS.hidden?'<ul class="cls-list">'+M.off.map(function(p){return '<li class="cls-off"><span>'+esc(p.name)+'</span><button class="cls-link" data-cls="on" data-v="'+esc(p.id)+'">Bring back</button></li>'}).join('')+'</ul>':'');
 h+='</div>';
 if(wide()){var sel=CLS.sel&&clsFind(M,CLS.sel);h+='<div class="cls-pane">'+(sel&&!sel.off?clsDetail(M,sel):'<p class="cls-hint">Tap a name to see their last classes.</p>')+'</div>'}
 return h+'</div>'}
/* teams with nobody left step aside while searching */
function clsSearch(){
 var q=CLS.q.trim().toLowerCase();
 document.querySelectorAll('.cls-row').forEach(function(li){li.hidden=!!q&&li.dataset.n.indexOf(q)<0});
 document.querySelectorAll('.cls-team').forEach(function(s){s.hidden=!s.querySelector('.cls-row:not([hidden])')})}
document.addEventListener('input',function(e){if(e.target.id==='clsq'){CLS.q=e.target.value;clsSearch()}
 else if(e.target.id==='clsuq'){var q=e.target.value.trim().toLowerCase();e.target.closest('.sheet').querySelectorAll('.cls-list li').forEach(function(li){li.hidden=li.textContent.toLowerCase().indexOf(q)<0})}});
function clsDraw(){render(true);if(CLS.q)clsSearch()}

/* one person: last 10 classes, number, name, and the two ways off the list */
function clsDetail(M,p){
 var upto=M.dates.filter(function(d){return d<=CLS.day}),came=upto.filter(function(d){return cxCame(p,d,M.rec,M.logs)}).length,v=esc(p.id);
 var dots=upto.slice(-10).map(function(d){var c=cxCame(p,d,M.rec,M.logs),x=dateOf(dn(d));
  return '<li role="img" aria-label="'+x.getUTCDate()+' '+RMN[x.getUTCMonth()]+', '+(c?'came':'did not come')+'"><i class="'+(c?'on':'')+'"></i><span aria-hidden="true">'+x.getUTCDate()+'<br>'+MON[x.getUTCMonth()]+'</span></li>'}).join('');
 return '<div class="cls-detail" data-id="'+v+'"><h3>'+esc(p.name)+'</h3>'+(upto.length?'<p>Came '+came+' of '+upto.length+'</p><ul class="cls-dots">'+dots+'</ul>':'<p>No class on record yet</p>')+
  (clsMate(p)?'<p>'+(p.split?'Counted together with '+esc(clsMate(p).name)+' until '+cxShort(p.split):'Partner: '+esc(clsMate(p).name))+'.</p>':'')+
  '<div class="cls-under"><p><small>Under</small>'+esc(clsTeams(M).of[p.id].under.replace(/^Under /,''))+'</p><button class="cls-b" data-cls="under" data-v="'+v+'">Change</button></div>'+
  '<label>WhatsApp number<span><input type="tel" class="cls-in-phone" inputmode="tel" autocomplete="off" value="'+esc(p.phone)+'" placeholder="'+(clsHqPhone(p)?'From People: '+esc(clsHqPhone(p)):'Not saved')+'"><button class="cls-b" data-cls="phone" data-v="'+v+'">Save</button></span></label>'+
  '<label>Name<span><input type="text" class="cls-in-name" autocomplete="off" value="'+esc(p.name)+'"><button class="cls-b" data-cls="rename" data-v="'+v+'">Rename</button></span></label>'+
  /* a half counted as one again comes back through This is two people */
  p.parts.filter(function(q){return p.ids.indexOf((clsRaw(q.id)||{}).pair)<0}).map(function(q){return '<button class="cls-b" data-cls="split" data-v="'+esc(q.id)+'">Separate '+esc(q.name)+' again</button>'}).join('')+
  (clsMate(p)?'<button class="cls-b" data-cls="one" data-v="'+v+'">Count as one again</button>':'<button class="cls-b" data-cls="two" data-v="'+v+'">This is two people</button>')+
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
/* every row carries every field, so the Sheet keeps the column */
function clsSavePeople(){CLP.forEach(function(r){['under','pair','split'].forEach(function(f){if(r[f]==null)r[f]=''})});saveX('classpeople')}
function clsSaveLog(){CLG.forEach(function(r){if(r.post==null)r.post=''});saveX('classlog')}
function clsStamp(){var m=dyNow();return ('0'+Math.floor(m/60)).slice(-2)+':'+('0'+m%60).slice(-2)}
function clsLog(day,pid_){var id=day+'|rcp|'+pid_,r=CLG.filter(function(x){return x.id===id})[0];
 if(!r){r={id:id,date:day,'class':'rcp',pid:pid_,reminded:'',came:'',at:'',post:''};CLG.push(r)}
 r.at=new Date().toISOString();return r}
function clsTick(id){
 var M=clsModel(),p=clsFind(M,id);if(!p||!clsOpenForEdit())return;
 var day=CLS.day,was=cxCame(p,day,M.rec,M.logs),w=cxTap(p,M.all,day,M.rec,M.logs);
 if(!w){toast('This one is in the attendance list already logged, so it stays ticked');return}
 w.forEach(function(x){clsLog(day,x[0]).came=x[1]});
 if(CLS.f!=='all')CLS.keep[p.id]=1;
 haptic(!was);clsSaveLog();clsDraw()}
/* the number to use: the one saved here, else the one person in People with the same full name */
function clsHqPhone(p){
 var names=p.keys.concat([cxNorm(p.name)]).filter(function(n){return n.indexOf(' ')>-1}),
  hit=people.filter(function(x){return !isMerged(x)&&names.indexOf(cxNorm(x.n))>-1});
 return hit.length===1&&hit[0].phone&&hit[0].phone.length>=9?hit[0].phone:''}
/* ticked today: the invite to the postmeeting, kept in post. Otherwise the reminder or follow-up, kept in reminded */
function clsPostStart(day){var e=EV.filter(function(x){return cxDay(x.s)===day&&cxIsPost(x.t)})[0];return e?String(e.s).slice(11,16):''}
function clsSend(p,phone){
 var M=clsModel(),day=CLS.day,came=cxCame(p,day,M.rec,M.logs),post=came&&day===clsToday(),first=cxFirst(p.name),
  text=post?cxPostText(first,clsPostStart(day)):cxText(first,day,clsToday(),dyNow(),came);
 var a=document.createElement('a');a.href='https://wa.me/'+phone+(text?'?text='+encodeURIComponent(text):'');a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
 clsLog(day,p.id)[post?'post':'reminded']=clsStamp();clsSaveLog();clsDraw()}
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
function clsMerge(keep,gone,name){
 var r=clsRaw(gone),k=clsRaw(keep);if(!r||!k)return;
 var was=r.off,kwas=k.off,nwas=k.name;
 k.off='';r.off='into:'+keep;if(name)k.name=name;clsSavePeople();haptic(true);
 document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});clsDraw();
 toastU(name?'Counted as one: '+name:r.name+' is now counted as '+k.name,function(){clsSet(gone,{off:was});clsSet(keep,{off:kwas,name:nwas});clsSavePeople();clsDraw()})}

/* ---------- a couple: two people, or one ---------- */
function clsTwoSheet(id){
 var p=clsFind(clsModel(),id);if(!p||!clsOpenForEdit())return;
 var w=p.name.split(/[\s&]+/).filter(Boolean);if(w.length!==2)w=['',''];
 document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});
 clsSheet('<h3>Two people in '+esc(p.name)+'</h3><p>Each gets their own row to tick and message. Earlier classes stay shared.</p>'+['First','Second'].map(function(l,i){return '<input type="text" class="cls-two-name" autocomplete="off" aria-label="'+l+' person" placeholder="'+l+' person" value="'+esc(w[i])+'">'}).join('')+'<button class="cls-b main" data-cls="dotwo" data-v="'+esc(p.id)+'">Split into two</button>')}
function clsTwo(id,one,two){
 var M=clsModel(),p=clsFind(M,id);if(!p||clsMate(p)||!clsOpenForEdit())return;
 one=one.trim().replace(/\s+/g,' ');two=two.trim().replace(/\s+/g,' ');
 if(!one||!two){toast('Write both names first');return}
 if(cxNorm(one)===cxNorm(two)){toast('The two names need to differ');return}
 var u=cxSplit(CLP,M.all,p.id,one,two,cxSplitDay(p,clsToday(),isoOf(TD-1),M.rec,M.logs));clsSavePeople();haptic(true);
 document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});clsDraw();
 toastU('Split into '+one+' and '+two,function(){cxUnsplit(CLP,u);if(CLS.sel===u.two)CLS.sel='';clsSavePeople();clsDraw()})}
function clsOne(id){
 var M=clsModel(),p=clsFind(M,id);if(!p||!clsMate(p)||!clsOpenForEdit())return;
 var a=p.of?clsFind(M,p.of.id):p,b=p.of?p:clsFind(M,p.half.id);
 if(CLS.sel===b.id)CLS.sel=a.id;
 clsMerge(a.id,b.id,a.name+' '+b.name)}
function clsHide(id){
 var p=clsFind(clsModel(),id);if(!p)return;
 clsSet(p.id,{off:'1'});clsSavePeople();if(CLS.sel===p.id)CLS.sel='';
 document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});clsDraw();
 toastU(p.name+' is off the list',function(){clsSet(p.id,{off:''});clsSavePeople();clsDraw()})}
function clsAddSheet(){
 if(!clsOpenForEdit())return;
 var opts=clsTeams(clsModel()).choices('').map(function(c){return '<option value="'+esc(c.v)+'">'+esc(c.name)+'</option>'}).join('');
 clsSheet('<h3>Add someone</h3><input type="text" class="cls-new-name" autocomplete="off" aria-label="Name" placeholder="Name"><input type="tel" class="cls-new-phone" inputmode="tel" autocomplete="off" aria-label="WhatsApp number" placeholder="WhatsApp number, if you have it"><select class="cls-new-under" aria-label="Under who"><option value="">Under who, if you know</option>'+opts+'</select><button class="cls-b main" data-cls="addsave">Add</button>')}
function clsAdd(name,phone,under){
 var n=cxNorm(name);if(!n){toast('Write a name first');return}
 var p=clsModel().all.filter(function(q){return cxNorm(q.name)===n||q.keys.indexOf(n)>-1})[0];
 if(p&&!p.off){toast(p.name+' is already on the list');return}
 if(phone){phone=clsGoodPhone(phone);if(!phone)return}
 if(p){clsSet(p.id,phone?{off:'',phone:phone}:{off:''});if(under)clsSet(p.id,{under:under})}
 else CLP.push({id:cxId(n+'|'+Date.now()),name:name.trim().replace(/\s+/g,' '),keys:JSON.stringify([n]),phone:phone||'',off:'',added:clsToday(),under:under||''});
 clsSavePeople();haptic(true);document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});clsDraw();toast((p?p.name:name.trim())+' is on the list')}

/* ---------- under who ---------- */
function clsUnderPick(id){
 var M=clsModel(),p=clsFind(M,id);if(!p||!clsOpenForEdit())return;
 clsSheet('<h3>Who is '+esc(p.name)+' under?</h3><input type="search" id="clsuq" placeholder="Find a name" aria-label="Find a name" autocomplete="off" autocorrect="off"><ul class="cls-list">'+
  clsTeams(M).choices(p.id).map(function(c){return '<li><button class="cls-pick" data-cls="setunder" data-v="'+esc(c.v)+'" data-k="'+esc(p.id)+'">'+esc(c.name)+'</button></li>'}).join('')+'</ul>')}
function clsSetUnder(id,v){
 var p=clsFind(clsModel(),id);if(!p)return;
 var was=p.ids.map(function(i){return [i,(clsRaw(i)||{}).under||'']});
 p.ids.forEach(function(i){clsSet(i,{under:i===p.id?v:''})});clsSavePeople();haptic(true);
 var redraw=function(){document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});clsDraw();
  if(!wide()&&tab==='class'){var M=clsModel(),q=clsFind(M,id);if(q&&!q.off)clsSheet(clsDetail(M,q))}};
 redraw();toastU('Saved for '+p.name,function(){was.forEach(function(w){clsSet(w[0],{under:w[1]})});clsSavePeople();redraw()})}

/* ---------- taps ---------- */
var CLSACT={
 open:function(v){clsOpen(v)},
 back:function(){clsBack()},
 retry:function(){pullTasks(1);clsDraw()},
 day:function(v){if(!v)return;CLS.day=v;CLS.keep={};SC.scrollTop=0;clsDraw()},
 filter:function(v){CLS.f=v;CLS.keep={};clsDraw()},
 under:function(v){document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});clsUnderPick(v)},
 setunder:function(v,el){clsSetUnder(el.dataset.k,v)},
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
 two:function(v){clsTwoSheet(v)},
 dotwo:function(v,el){var i=el.closest('.sheet').querySelectorAll('.cls-two-name');clsTwo(v,i[0].value,i[1].value)},
 one:function(v){clsOne(v)},
 on:function(v){clsSet(v,{off:''});clsSavePeople();haptic(false);clsDraw()},
 hidden:function(){CLS.hidden=!CLS.hidden;clsDraw()},
 add:function(){clsAddSheet()},
 addsave:function(v,el){var s=el.closest('.sheet');clsAdd(s.querySelector('.cls-new-name').value,s.querySelector('.cls-new-phone').value.trim(),s.querySelector('.cls-new-under').value)}};
document.addEventListener('click',function(e){var el=e.target.closest('[data-cls]');if(el&&CLSACT[el.dataset.cls])CLSACT[el.dataset.cls](el.dataset.v,el)});
