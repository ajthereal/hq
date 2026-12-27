var CAD={'Closing':7,'Prospect':14,'Warming Partner':14,'TRME Active':14,'Partner':21,'Customer':30,'Relationship':60,'Namelist':14,'Not Now':60};
function cad(st){return CAD[st]||14}
var STAGES=['Namelist','Relationship','Prospect','Closing','TRME Active','Customer','Warming Partner','Partner','Not Now'];
function pid(p){return p.raw&&p.raw.id?p.raw.id:p.n}
var BPC={a:null,n:-1,m:null};
function byPid(id){if(BPC.a!==people||BPC.n!==people.length){BPC.a=people;BPC.n=people.length;BPC.m={};people.forEach(function(p){var k=pid(p);if(!(k in BPC.m))BPC.m[k]=p})}
 var h=BPC.m[id];if(h&&pid(h)===id)return h;return people.filter(function(p){return pid(p)===id})[0]}
function parseNameLines(txt){
 var out=[],bad=0;
 String(txt||'').split(/\r?\n/).forEach(function(line){
  var s=line.replace(/^\s*(?:[-*\u2022]|\d{1,3}[.)])\s+/,'').trim();if(!s)return;
  var name=s,phone='',note='',m=s.match(/\+?\d[\d\s().\-]{6,}\d/);
  if(m&&normPhone(m[0]).length>=9){phone=m[0].trim();name=s.slice(0,m.index);note=s.slice(m.index+m[0].length)}
  else{var sp=s.match(/\s[-\u2013|]\s|[,;|]/);if(sp){name=s.slice(0,sp.index);note=s.slice(sp.index+sp[0].length)}}
  name=name.replace(/[\s,;|:\u2013-]+$/,'').trim();note=note.replace(/^[\s,;|:\u2013-]+/,'').replace(/[\s,;|]+$/,'').trim();
  if(!name){bad++;return}
  out.push({name:name,phone:phone,note:note})});
 out.bad=bad;return out}
/* other names a person goes by: aliases (; separated) and the official Nu Skin name */
function altNames(r){r=r||{};return String(r.aliases||'').split(/[;,]/).concat([String(r.officialName||'')]).map(function(x){return x.trim()}).filter(Boolean)}
/* a live person whose name or other name is exactly this (any case), or null */
function nameTaken(nm){var k=String(nm||'').trim().toLowerCase();if(!k)return null;for(var i=0;i<people.length;i++){var p=people[i];if(isMerged(p))continue;if(p.n.toLowerCase().trim()===k||altNames(p.raw).some(function(x){return x.toLowerCase()===k}))return p}return null}
function normIg(s){var v=String(s||'').trim().replace(/^https?:\/\//i,'').replace(/^www\./i,'').replace(/^instagram\.com\//i,'').replace(/[?#].*$/,'').replace(/^@+/,'').replace(/\/+$/,'');return v.replace(/[^A-Za-z0-9._]/g,'')}
function normPhone(s){var d=String(s||'').replace(/[^0-9]/g,'');if(d.length===8)return '65'+d;if(d.indexOf('620')===0)return '62'+d.slice(3);if(d.indexOf('0')===0)return '62'+d.slice(1);if(d.indexOf('8')===0)return '62'+d;return d}
function sparkN(){var t=isoOf(TD);return TLOG.filter(function(x){return dIso(x.date)===t}).length}
function toastU(m,fn){var d=document.createElement('div');d.className='toast';d.appendChild(document.createTextNode(m));var b=document.createElement('button');b.className='un';b.textContent='Undo';d.appendChild(b);toastPut(d);var t=setTimeout(function(){d.remove()},5200);b.onclick=function(){clearTimeout(t);d.remove();fn();haptic()}}
function contactDone(p,o){o=o||{};var r=p.raw;if(!r){toast('Connect the Sheet first so the contact is saved');return null}
 var prev={lc:r.lastContact||'',nd:r.nextDate||''},nd=dn(r.nextDate);
 r.lastContact=isoOf(TD);
 if(nd==null||nd<=TD)r.nextDate=isoOf(TD+cad(p.st));
 var e={id:Date.now()+'-'+Math.floor(Math.random()*999),pid:pid(p),date:isoOf(TD),type:o.type||'Follow-up',result:o.result||'',note:o.note||''};
 TLOG.push(e);savePeople();saveX('touchlog');
 return {r:r,prev:prev,e:e,next:dn(r.nextDate)-TD}}
function undoContact(u){u.r.lastContact=u.prev.lc;u.r.nextDate=u.prev.nd;TLOG=TLOG.filter(function(x){return x.id!==u.e.id});savePeople();saveX('touchlog')}
/* ---------- Waiting + log step ----------
   Tap Message = person is marked Sent and goes to Waiting (follow-up date in WAIT_DAYS). When they reply, Log asks what happened. */
var WAIT_DAYS=2,OUTC=['Replied','Ordered','No reply','Meeting set','Said yes','Not now'],METH=['Message','Call','Met in person'];
function isOnHold(p){return !!(p.raw&&/^\s*on hold/i.test(String(p.raw.nextAction||'')))}
function isWait(p){return !!(p.raw&&(String(p.raw.waiting)==='1'||isOnHold(p)))}
/* messaged 2 weeks or more ago and never replied: shown on Focus so they do not drop out of sight */
var NRW={'Closing':7,'TRME Active':6,'Prospect':5,'Warming Partner':4,'Customer':3,'Relationship':2,'Namelist':1};
function nrDay(p){var d=dn(p.raw.sentDate);return d==null?dn(p.raw.lastContact):d}
function isHot(p){return !!(p.raw&&/^(1|true|yes|ya|y|hot)$/i.test(String(p.raw.hot||'').trim()))}
function noReplyList(){return grpP().filter(function(p){if(!isWait(p)||isOnHold(p)||p.st==='Not Now'||p.last===0)return false;var d=nrDay(p);return d!=null&&TD-d>=14})
 .sort(function(a,b){return !!(b.phone||b.ig)-!!(a.phone||a.ig)||(NRW[b.st]||0)-(NRW[a.st]||0)||isHot(b)-isHot(a)||nrDay(a)-nrDay(b)})}
function sentAgo(p){var d=dn(p.raw&&p.raw.sentDate);if(d==null)return '';var n=TD-d;return n<=0?'today':n===1?'yesterday':n+' days ago'}
function grpOK(p){return p.st!=='Partner'}
/* rows merged into another person are kept for reference only. grpOK stays as it is: gvMonth uses it, and their purchases still count */
function isMerged(p){return p.st==='Merged'}
function grpP(){return people.filter(function(p){return grpOK(p)&&!isMerged(p)})}
function gvMonth(){var m=isoOf(TD).slice(0,7),tot=0,out={};people.forEach(function(p){if(!grpOK(p))out[pid(p)]=1});
 PUR.forEach(function(x){if(String(x.date||'').slice(0,7)===m&&!out[x.pid])tot+=Number(String(x.gv||'').replace(/,/g,''))||0});return tot}
function markSent(p){var r=p.raw;if(!r)return null;
 var prev={lc:r.lastContact||'',nd:r.nextDate||'',w:r.waiting||'',sa:r.sentDate||''};
 r.lastContact=isoOf(TD);r.sentDate=isoOf(TD);r.waiting='1';r.nextDate=isoOf(TD+WAIT_DAYS);
 var e={id:Date.now()+'-'+Math.floor(Math.random()*999),pid:pid(p),date:isoOf(TD),type:'Sent',result:'',note:'',method:'Message'};
 TLOG.push(e);savePeople();saveX('touchlog');return {r:r,prev:prev,e:e}}
function undoSent(u){u.r.lastContact=u.prev.lc;u.r.nextDate=u.prev.nd;u.r.waiting=u.prev.w;u.r.sentDate=u.prev.sa;TLOG=TLOG.filter(function(x){return x.id!==u.e.id});savePeople();saveX('touchlog')}
var PFIL='All',PLST='',QORD=null,SENT={},SENTU={},QL={},FIX={ids:[],i:0},PILE_DAYS=14,CONTACT_GOAL=3,NAME_GOAL=2;
var PRE={'Ordered':7,'Replied':3,'No reply':2,'Meeting set':1,'Said yes':7,'Not now':30};
function legacyView(v){var m={'Follow-up':['Queue'],'No next step':['Everyone','No next step'],'TRME':['Everyone','TRME Active'],'Pipeline':['Everyone','Prospect'],'Customers':['Everyone','Customer'],'Promo':['Everyone','Buyers'],'Reorder due':['Everyone','Reorder due'],'All':['Everyone','All']}[v]||[v];pview=m[0];if(m[1])PFIL=m[1];QORD=null;SENT={};SENTU={}}
function byname(a,b){return a.n<b.n?-1:1}
function contactedToday(){var s={},d=isoOf(TD);TLOG.forEach(function(x){if(dIso(x.date)===d)s[x.pid]=1});return Object.keys(s).length}
function newNamesToday(){var d=isoOf(TD);return RAW.filter(function(r){return r.added===d}).length}
function isPile(p){return p.next!==null&&p.next<-PILE_DAYS&&['Namelist','Relationship','Prospect'].indexOf(p.st)>-1&&!isWait(p)}
function dueQ(p){return grpOK(p)&&!isMerged(p)&&!isWait(p)&&p.st!=='Not Now'&&p.next!==null&&p.next<=0&&!isPile(p)}
function computeQueue(){var seen={},chk=[],fu=[];
 chkList().forEach(function(o){var k=pid(o.p);if(!grpOK(o.p)||seen[k])return;seen[k]=1;chk.push({id:k,k:'chk',day:o.c.day})});
 reorderList().forEach(function(o){var k=pid(o.p);if(!grpOK(o.p)||seen[k]||isWait(o.p))return;seen[k]=1;chk.push({id:k,k:'reo'})});
 grpP().filter(dueQ).sort(function(a,b){return a.next-b.next||b.last-a.last}).forEach(function(p){var k=pid(p);if(!seen[k])fu.push(k)});
 return {chk:chk,fu:fu}}
function pcounts(){var q=computeQueue();return {Queue:q.chk.length+q.fu.length,Waiting:grpP().filter(isWait).length,Lists:LISTS.filter(function(l){return l.status!=='archived'}).length,Everyone:grpP().length.toLocaleString('en-US')}}
function qrow(p,m){var r=p.raw||{},ex=Number(r.exposures)||0,d=dueTxt(p.next),late=p.next!==null&&p.next<0,sub=esc(p.st||'');
 if(m==='chk'){var cd=chkDue(p);sub+=' · Day '+(cd?cd.day:'')+' check-in due'}
 else if(m==='reo'){sub+=' · reorder '+dueTxt(reoRel(p)).toLowerCase()}
 else if(isWait(p))sub+=sentAgo(p)&&!isOnHold(p)?' · sent '+sentAgo(p):(r.nextAction?' · '+esc(r.nextAction):'');
 else if(r.nextAction)sub+=' · '+esc(r.nextAction);
 var act='';
 if(m==='chk'){var cdd=chkDue(p);act=cdd?'<button class="qb" data-chkin="'+p.id+'|'+cdd.day+'">Log results</button>':''}
 else if(m==='wait'){act='<button class="qb" data-reply="'+p.id+'">Log reply</button>'+((p.phone||p.ig)?'<button class="qb ib alt" data-qmsg="'+p.id+'" aria-label="Chase '+esc(p.n)+'">'+ic('chat',18)+'</button>':'')}
 else act=(p.phone||p.ig)?'<button class="qb ib" data-qmsg="'+p.id+'" aria-label="Message '+esc(p.n)+'">'+ic('chat',18)+'</button>':'<button class="qb ib alt" data-edit="'+p.id+'" aria-label="Add contact for '+esc(p.n)+'">'+ic('uplus',18)+'</button>';
 var due=(d&&m!=='chk'&&m!=='wait')?'<span class="due'+(late?' late':p.next===0?' today':'')+'" style="flex:none">'+d+'</span>':(m==='wait'&&d?'<span class="due'+(late?' late':p.next===0?' today':'')+'" style="flex:none">'+(p.next<=0?'Chase now':'Chase '+d)+'</span>':'');
 return '<div class="qrow'+(wide()&&selPid===p.id?' sel':'')+'" data-pid="'+p.id+'"><button class="qm" data-qopen="'+p.id+'"><span class="av" style="background:'+avc(p)+'">'+esc(String(p.n||'?').charAt(0))+'</span><span class="pn"><b>'+esc(p.n)+'</b>'+(ex?'<em>'+ex+' of 5</em>':'')+'<small>'+(due?due.replace(' style="flex:none"',' style="margin-right:6px"'):'')+sub+'</small></span></button>'+act+'</div>'}
function ghostHtml(p){return '<div class="qghost">'+ic('check',15)+'<span><b>'+esc(p.n)+'</b> sent. Chase '+esc(dueTxt(p.next).toLowerCase())+'</span><button class="qb alt" data-unsent="'+p.id+'" style="margin-left:0">Not sent, undo</button></div>'}
function qlSt(p){if(QL.pid!==pid(p))QL={pid:pid(p),out:'',nd:'',ndM:0,meth:'Message',intr:'',note:'',more:false,path:''};return QL}
function qlogHtml(p){if(!p.raw)return '';var q=qlSt(p);
 var h='<div class="card qlog" data-qlp="'+p.id+'"><h2>Log what happened</h2><div class="chips" style="flex-wrap:wrap">'+OUTC.map(function(o){return '<button class="chip" data-qo="'+o+'" aria-pressed="'+(q.out===o)+'">'+o+'</button>'}).join('')+'</div>';
 if(q.out==='Said yes')h+='<div class="lbl" style="margin-top:10px">They start as</div><div class="chips" style="flex-wrap:wrap"><button class="chip" data-qpath="customer" aria-pressed="'+(q.path==='customer')+'">Customer, start 90 days</button><button class="chip" data-qpath="partner" aria-pressed="'+(q.path==='partner')+'">Partner, moves to Team</button></div>';
 h+='<div class="lbl" style="margin-top:10px">Next follow-up'+(q.nd?' · '+esc(dueTxt(dn(q.nd)-TD)):'')+'</div><div class="chips" style="flex-wrap:wrap">'+[['1','Tomorrow'],['3','3 days'],['7','Next week'],['30','Month']].map(function(x){return '<button class="chip" data-qn="'+x[0]+'" aria-pressed="'+(q.nd===isoOf(TD+Number(x[0])))+'">'+x[1]+'</button>'}).join('')+'<input type="date" data-qd="1" aria-label="Pick a date" value="'+esc(q.nd||'')+'" style="height:30px;width:auto"></div>';
 if(q.more){h+='<div class="lbl" style="margin-top:10px">How</div><div class="chips" style="flex-wrap:wrap">'+METH.map(function(m){return '<button class="chip" data-qm="'+m+'" aria-pressed="'+(q.meth===m)+'">'+m+'</button>'}).join('')+'</div><div class="lbl" style="margin-top:10px">Interest, 1 to 10</div><div class="chips" style="flex-wrap:wrap">'+[1,2,3,4,5,6,7,8,9,10].map(function(i){return '<button class="chip" data-qi="'+i+'" aria-pressed="'+(q.intr===String(i))+'">'+i+'</button>'}).join('')+'</div><input type="text" data-qnote="1" placeholder="What did they like best?" autocomplete="off" value="'+esc(q.note)+'" style="margin-top:10px">'}
 h+='<div style="display:flex;gap:8px;margin-top:12px;align-items:center"><button class="chip" data-qmore="1">'+(q.more?'Less':'More: how, interest, note')+'</button><button class="btn" data-qsave="'+p.id+'" style="margin:0 0 0 auto;width:auto;padding:0 26px">Save</button></div></div>';
 return h}
function qlSave(p){var r=p.raw,q=qlSt(p);if(!r)return;
 if(!q.out){toast('Pick what happened first');return}
 if(q.out==='Said yes'&&!q.path){toast('Pick Customer or Partner first');return}
 var nd=q.nd||isoOf(TD+(PRE[q.out]||3));
 var prev={lc:r.lastContact||'',nd:r.nextDate||'',w:r.waiting||'',sa:r.sentDate||'',st:r.stage||'',ex:r.exposures||'',it:r.interest||'',ts:r.trmeStart||''};
 r.waiting='';r.lastContact=isoOf(TD);r.nextDate=nd;
 if(q.out!=='Not now'&&q.out!=='Ordered')r.exposures=String((Number(r.exposures)||0)+1);
 if(q.intr)r.interest=q.intr;
 var msg=p.n+' logged. Next '+dueTxt(dn(nd)-TD).toLowerCase();
 if(q.out==='Not now')r.stage='Not Now';
 else if(q.out==='Said yes'){
  if(q.path==='partner'){r.stage='Partner';msg=p.n+' is now a Partner and moves to your Team'}
  else{r.stage='TRME Active';if(!r.trmeStart)r.trmeStart=isoOf(TD);msg=p.n+' started the 90 days'}}
 var e={id:Date.now()+'-'+Math.floor(Math.random()*999),pid:pid(p),date:isoOf(TD),type:q.meth,result:q.out,interest:q.intr,note:q.note};
 TLOG.push(e);var wasOrd=q.out==='Ordered';QL={};savePeople();saveX('touchlog');
 document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});haptic();render(true);
 if(wasOrd){var ob=document.createElement('button');ob.dataset.buy=String(p.id);ob.style.display='none';document.body.appendChild(ob);ob.click();ob.remove()}
 toastU(msg,function(){r.lastContact=prev.lc;r.nextDate=prev.nd;r.waiting=prev.w;r.sentDate=prev.sa;r.stage=prev.st;r.exposures=prev.ex;r.interest=prev.it;r.trmeStart=prev.ts;TLOG=TLOG.filter(function(x){return x.id!==e.id});savePeople();saveX('touchlog');render(true)})}
function openLog(p,out){if(!p||!p.raw){toast('Connect the Sheet first so the log is saved');return}
 var q=qlSt(p);if(out&&!q.out){q.out=out;q.nd=isoOf(TD+(PRE[out]||3))}
 sheet('<h3>'+esc(p.n)+'</h3>'+(isOnHold(p)?'<p class="meta" style="margin:0">On hold</p>':isWait(p)?'<p class="meta" style="margin:0">Sent '+esc(sentAgo(p))+', waiting for a reply</p>':'')+qlogHtml(p)+'<button class="btn alt" data-close="1" style="margin-top:0">Close</button>')}
function openFix(){var L=grpP().filter(noNext).map(pid);if(!L.length){toast('Everyone has a next step');return}FIX={ids:L,i:0};sheet('<div id="fxb"></div>');fixDraw()}
function fixDraw(){var b=document.querySelector('#fxb');if(!b)return;
 if(FIX.i>=FIX.ids.length){document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});render(true);toast('All set. Everyone has a next step');haptic(true);return}
 var p=byPid(FIX.ids[FIX.i]);if(!p){FIX.i++;fixDraw();return}
 b.innerHTML='<h3>'+esc(p.n)+'</h3><p class="meta" style="margin:0">'+esc(p.st)+' · '+(FIX.i+1)+' of '+FIX.ids.length+'</p>'+(p.note?'<p class="note" style="margin:6px 0 10px">'+esc(p.note)+'</p>':'')+'<div class="chips" style="flex-wrap:wrap">'+[['1','Tomorrow'],['3','3 days'],['7','Next week'],[String(cad(p.st)),'Usual ('+cad(p.st)+'d)'],['30','Month']].map(function(x){return '<button class="chip" data-fx="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div><div style="display:flex;gap:8px;margin-top:10px"><button class="btn alt" data-fx="skip" style="margin:0">Skip</button><button class="btn alt" data-fx="notnow" style="margin:0">Not now</button><button class="btn alt" data-close="1" style="margin:0">Close</button></div>'}
function openFresh(){var L=grpP().filter(isPile).sort(function(a,b){return a.next-b.next});if(!L.length){toast('No overdue pile');return}
 var by={};L.forEach(function(p){by[p.st]=(by[p.st]||0)+1});
 var b=sheet('<h3>Fresh start</h3><p class="meta" style="margin:0">'+L.length+' people are more than '+PILE_DAYS+' days overdue ('+Object.keys(by).map(function(k){return by[k]+' '+k}).join(', ')+'). They get spread over the next 14 days, a few each day. Check-ins, reorders and anyone in Closing stay as they are.</p><button class="btn" id="frs">Spread '+L.length+' people</button><button class="btn alt" data-close="1" style="margin-top:0">Cancel</button>');
 b.querySelector('#frs').onclick=function(){var prev=L.map(function(p){return {r:p.raw,nd:p.raw.nextDate||''}});
  L.forEach(function(p,i){p.raw.nextDate=isoOf(TD+1+Math.floor(i*14/L.length))});savePeople();b.remove();QORD=null;render(true);
  toastU(L.length+' people spread over 14 days',function(){prev.forEach(function(x){x.r.nextDate=x.nd});savePeople();QORD=null;render(true)})}}
function openGV(){var m=isoOf(TD).slice(0,7),out={};people.forEach(function(p){if(!grpOK(p))out[pid(p)]=1});
 var L=PUR.filter(function(x){return String(x.date||'').slice(0,7)===m&&!out[x.pid]&&(Number(x.gv)||0)>0}).sort(function(a,b){return a.date<b.date?1:-1});
 var h='<h3>Group GV this month</h3><p style="margin:0 0 8px;font-size:28px;font-weight:700">'+gvMonth().toLocaleString('en-US')+'</p>';
 if(!L.length)h+='<p class="meta">No purchases with GV yet this month. Log one from a person\'s details.</p>';
 else h+=L.map(function(x){var p=byPid(x.pid);return '<div class="tline"><small>'+esc(x.date)+' · '+esc(p?p.n:'Unknown')+'</small><b>'+esc(x.product)+' · '+esc(x.gv)+' GV</b></div>'}).join('');
 sheet(h+'<button class="btn alt" data-close="1">Close</button>')}
function doFollow(el){var p=people[el.dataset.fudone],row=el.closest('.task');if(!p)return;
 var u=contactDone(p,{type:el.dataset.ftype||'Follow-up'});if(!u)return;
 row.classList.add('done','pop');burst(row.querySelector('.ck i'),false);haptic(false);
 var sp=$('#spk b');if(sp){sp.textContent=sparkN();sp.parentNode.classList.remove('bump');void sp.offsetWidth;sp.parentNode.classList.add('bump')}
 if(!row.hasAttribute('data-keep'))setTimeout(function(){row.classList.add('leave')},REDUCE?0:380);
 setTimeout(function(){render(true);toastU(p.n+' logged. Next '+dueTxt(u.next),function(){undoContact(u);render(true)})},REDUCE?0:760)}
/* ---- WhatsApp loop: open the chat, and when you come back HQ asks once if it was sent, then logs it ---- */
function toastBtn(m,label,fn,ms){var d=document.createElement('div');d.className='toast';d.appendChild(document.createTextNode(m));var b=document.createElement('button');b.className='un';b.textContent=label;d.appendChild(b);toastPut(d);var t=setTimeout(function(){d.remove()},ms||6000);b.onclick=function(){clearTimeout(t);d.remove();fn()}}
var PENDWA=null;try{PENDWA=JSON.parse(localStorage.getItem('hq-pendwa')||'null')}catch(e){}
/* ---- WhatsApp greeting: two openers, alternated ---- */
function nickOf(p){var r=p.raw||{},v=[p.nick,r.nick,r.nickname];for(var i=0;i<v.length;i++){if(v[i]&&String(v[i]).trim())return String(v[i]).trim()}return String(p.n||'').trim().split(/\s+/)[0]}
var GREETS=['Yooohooo~! {nick} apa kabarnyaa?!?','Haaai~!! {nick} apa kabarnya kamuu??'],GREETN=0;
function listMsg(l,p){if(!l||!String(l.msg||'').trim())return null;return String(l.msg).replace(/\r\n?/g,'\n').replace(/\[name\]|\{name\}/gi,function(){return nickOf(p)})}
function greetFor(p){var n;try{n=parseInt(localStorage.getItem('hq-greet'),10);if(isNaN(n))n=GREETN;localStorage.setItem('hq-greet',String(n+1))}catch(e){n=GREETN}GREETN=n+1;return GREETS[n%2].replace('{nick}',nickOf(p))}
function sentTail(p,o){
 if(o.lid){PENDWA={pid:pid(p),type:o.type||'Follow-up',lid:o.lid||'',day:o.day||'',ts:Date.now()};try{localStorage.setItem('hq-pendwa',JSON.stringify(PENDWA))}catch(e){}}
 var su=markSent(p);if(su){if(o.q){SENT[pid(p)]=1;SENTU[pid(p)]=su}else toastU(p.n+' marked as sent. Waiting for a reply',function(){undoSent(su);render(true)})}
 return true}
function copyText(t,onErr){var ok=false;try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(function(){if(onErr)onErr()});return true}}catch(e){}
 try{var ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,t.length);ok=document.execCommand('copy');ta.remove()}catch(e){}
 return ok}
function openIG(p,o){o=o||{};
 if(!p.ig){toast('Instagram for '+p.n+' is missing. Add it with Edit contact in the details');return false}
 var text=o.text||greetFor(p),bad=function(){toast('Could not copy the greeting. Type it in the Instagram chat')},cp=copyText(text,bad);
 var a=document.createElement('a');a.href='https://ig.me/m/'+p.ig;a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
 if(cp)toast('Greeting copied. Paste it in the Instagram chat');else bad();
 return sentTail(p,o)}
function openWA(p,o){o=o||{};
 if(!p.phone&&p.ig)return openIG(p,o);
 if(!p.phone){toast('WhatsApp number for '+p.n+' is missing. Add it with Edit contact in the details');return false}
 if(p.phone.length<9){toast('Number for '+p.n+' looks incomplete. Fix it with Edit contact in the details');return false}
 var a=document.createElement('a');a.href='https://wa.me/'+p.phone+'?text='+encodeURIComponent(o.text||greetFor(p));a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
 return sentTail(p,o)}
function listDone(lt,mt,pt){if(!pt.raw){toast('Connect the Sheet first so it is saved');return null}
 mt.done='1';mt.doneDate=isoOf(TD);mt.tid='';mt.plc='';mt.pnd='';var u=null;
 if(pt.last!==0){u=contactDone(pt,{type:(isEv(lt)?'Invite: ':'List: ')+lt.name});if(u){mt.tid=u.e.id;mt.plc=u.prev.lc;mt.pnd=u.prev.nd}}
 if(isEv(lt)&&(!mt.status||mt.status==='Not yet'))mt.status='Invited';
 saveX('listmembers');return u||{none:1}}
function logWA(p,w){
 if(w.lid){var lt=lById(w.lid),mt=mOf(w.lid,pid(p));if(lt&&mt&&!mDone(mt)){var lu=listDone(lt,mt,p);if(lu){haptic();render(true);toast(p.n+' logged in '+lt.name)}return}}
 var u=contactDone(p,{type:w.type||'Follow-up'});if(!u)return;haptic();render(true);
 toastU(p.n+' logged. Next '+dueTxt(u.next),function(){undoContact(u);render(true)})}
function askLog(){if(!PENDWA)return;var w=PENDWA;PENDWA=null;try{localStorage.removeItem('hq-pendwa')}catch(e){}
 if(Date.now()-w.ts>6*36e5)return;var p=byPid(w.pid);if(!p)return;
 toastBtn('Did you send it to '+p.n+'?','Log it',function(){logWA(p,w)},9000)}
function evKey(x){return x.id+'|'+x.s}
function evIsDone(x){var k=evKey(x);return EVD.some(function(d){return d.id===k})}
function doEv(el){var k=el.dataset.evdone,row=el.closest('.task'),i=-1;EVD.forEach(function(d,j){if(d.id===k)i=j});
 if(i>-1){EVD.splice(i,1);row.classList.remove('done','pop')}else{EVD.push({id:k,date:isoOf(TD)});row.classList.add('done','pop');burst(row.querySelector('.ck i'),false)}
 el.setAttribute('aria-pressed',i<0);
 haptic(false);saveX('evdone')}
