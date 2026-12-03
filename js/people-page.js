
/* ---------- People ---------- */
function byNext(a,b){var x=a.next===null?999:a.next,y=b.next===null?999:b.next;return x-y||(a.n<b.n?-1:1)}
function filterPeople(){
 var q=pq.trim().toLowerCase();
 if(q)return {mode:'search',list:people.filter(function(p){return (p.n+' '+p.note+' '+esc(p.st||'')+' '+(p.tags||'')).toLowerCase().indexOf(q)>-1}).sort(function(a,b){return a.n<b.n?-1:1})};
 var L;
 if(pview==='Follow-up')L=grpP().filter(function(p){return p.next!==null&&p.next<=7&&p.st!=='Not Now'}).sort(function(a,b){return a.next-b.next||a.last-b.last});
 else if(pview==='No next step')L=people.filter(noNext).sort(function(a,b){return b.last-a.last});
 else if(pview==='TRME')L=people.filter(function(p){return p.st==='TRME Active'}).sort(byNext);
 else if(pview==='Waiting')L=grpP().filter(isWait).sort(byNext);
 else if(pview.indexOf('L:')===0)L=[];
 else if(pview==='Pipeline')L=people.filter(function(p){return ['Relationship','Prospect','Closing'].indexOf(p.st)>-1}).sort(byNext);
 else if(pview==='Customers')L=people.filter(function(p){return p.st==='Customer'||p.st==='TRME Active'}).sort(function(a,b){var x=reoRel(a),y=reoRel(b);x=x===null?99999:x;y=y===null?99999:y;return x-y});
 else if(pview==='Promo')L=[];
 else L=grpP().sort(function(a,b){return a.n<b.n?-1:1});
 return {mode:pview,list:L}}
function counts(){var c={};c['Follow-up']=grpP().filter(function(p){return p.next!==null&&p.next<=7&&p.st!=='Not Now'}).length;
 c['No next step']=people.filter(noNext).length;
 c.TRME=people.filter(function(p){return p.st==='TRME Active'}).length;
 c.Pipeline=people.filter(function(p){return ['Relationship','Prospect','Closing'].indexOf(p.st)>-1}).length;
 c.Customers=people.filter(function(p){return p.st==='Customer'||p.st==='TRME Active'}).length;c.Waiting=grpP().filter(isWait).length;c.All=grpP().length;c.Promo=PUR.length;return c}
var PITEMS=[],PSHOWN=0,PIO=null;
function buildItems(){
 var out=[],q=pq.trim();
 if(q){var ql=q.toLowerCase(),L=people.filter(function(p){return (p.n+' '+p.note+' '+(p.st||'')+' '+(p.tags||'')).toLowerCase().indexOf(ql)>-1}).sort(byname);
  out.push({k:'n',txt:L.length+' results for "'+q+'"'});L.forEach(function(p){out.push({k:'qr',p:p,m:isWait(p)?'wait':'fu'})});return out}
 if(pview==='Queue'){if(!QORD)QORD=computeQueue();
  var nn=grpP().filter(noNext).length,pile=grpP().filter(isPile).length;
  if(nn||pile)out.push({k:'strips',nn:nn,pile:pile});
  var ch=[],fu=[];
  QORD.chk.forEach(function(e){var p=byPid(e.id);if(!p)return;if(SENT[e.id]){ch.push({k:'ghost',p:p});return}if(e.k==='chk'&&!chkDue(p))return;if(e.k==='reo'&&!reo(p))return;ch.push({k:'qr',p:p,m:e.k})});
  QORD.fu.forEach(function(id){var p=byPid(id);if(!p)return;if(SENT[id]){fu.push({k:'ghost',p:p});return}if(!dueQ(p))return;fu.push({k:'qr',p:p,m:'fu'})});
  if(ch.length){out.push({k:'g',cls:'eve',icon:'spark',label:'Check-ins and reorders',n:ch.length});out=out.concat(ch)}
  if(fu.length){out.push({k:'g',cls:'morning',icon:'sun',label:'Follow up',n:fu.length});out=out.concat(fu)}
  if(!ch.length&&!fu.length)out.push({k:'n',txt:'Nothing due. Add names with + or open Everyone.'});
  return out}
 if(pview==='Waiting'){var W=grpP().filter(isWait).sort(byNext);
  [['Chase now','late','alert',function(p){return p.next<=0}],['Waiting for a reply','eve','clock',function(p){return p.next>0}]].forEach(function(g){var x=W.filter(g[3]);if(!x.length)return;out.push({k:'g',cls:g[1],icon:g[2],label:g[0],n:x.length});x.forEach(function(p){out.push({k:'qr',p:p,m:'wait'})})});
  if(!out.length)out.push({k:'n',txt:'Nobody is waiting. Tap Message on someone and they show up here.'});return out}
 if(pview==='Lists'){var act=LISTS.filter(function(l){return l.status!=='archived'}),arc=LISTS.filter(function(l){return l.status==='archived'});
  if(!LISTS.length){out.push({k:'lsel',act:act,arc:arc,l:null});out.push({k:'n',txt:'No lists yet. Tap New list to make an OPP, Convention or Meeting list. One person can be on many lists.'});return out}
  var cur=lById(PLST)||act[0]||arc[0];PLST=cur.id;out.push({k:'lsel',act:act,arc:arc,l:cur});
  var ms=LM.filter(function(m){return m.lid===cur.id});
  out.push({k:'n',txt:cur.kind+' · '+ms.filter(function(m){return byPid(m.pid)&&mDone(m)}).length+' of '+ms.length+' done'});
  ms.forEach(function(m){out.push({k:'lm',l:cur,m:m})});if(!ms.length)out.push({k:'n',txt:'Empty. Tap + above to add a name.'});return out}
 var f=PFIL,L;out.push({k:'fsel'});
 if(f==='Buyers')return out.concat(promoItems());
 if(f==='All')L=grpP().sort(byname);
 else if(f==='Reorder due')L=grpP().filter(function(p){var r=reoRel(p);return r!==null&&r<=7}).sort(function(a,b){return reoRel(a)-reoRel(b)});
 else if(f==='No next step')L=grpP().filter(noNext).sort(function(a,b){return b.last-a.last});
 else L=grpP().filter(function(p){return p.st===f}).sort(byNext);
 if(f==='No next step'&&L.length)out.push({k:'fixb',n:L.length});
 if(!L.length)out.push({k:'n',txt:'Nobody here.'});
 var cur2='';L.forEach(function(p){if(f==='All'){var l=p.n[0].toUpperCase();if(l!==cur2){cur2=l;out.push({k:'l',l:l})}}out.push({k:'qr',p:p,m:isWait(p)?'wait':'fu'})});
 return out}
function rowHtml(p){
 var d=dueTxt(p.next),cls=p.next!==null&&p.next<0?' late':p.next===0?' today':'',last=p.last>=9999?'not logged':p.last===0?'today':p.last+'d ago';
 return '<div class="prow'+(wide()&&selPid===p.id?' sel':'')+'" data-pid="'+p.id+'"><button class="phead" data-ptoggle="'+p.id+'"><span class="av" style="background:'+avc(p)+'">'+esc(String(p.n||'?').charAt(0))+'</span><span class="pn"><b>'+esc(p.n)+'</b><small>'+esc(p.st||'')+' · '+last+'</small>'+(isWait(p)?'<small class="na">Sent '+sentAgo(p)+', waiting for a reply</small>':'')+(p.raw?(p.raw.nextAction?'<small class="na">'+esc(p.raw.nextAction)+'</small>':p.st==='Not Now'?'':'<small class="nn" data-next="'+p.id+'">No next step yet</small>'):'')+'</span>'+(d?'<span class="due'+cls+'">'+d+'</span>':'')+'</button><div class="pact" hidden><button class="main" data-msg="'+p.id+'">Message</button><button data-log="'+p.id+'">Log</button><button data-pdet="'+p.id+'">Open</button><button data-next="'+p.id+'">Next</button></div></div>'}
function itemHtml(it){
 if(it.k==='pp')return '<div class="chips" style="margin:6px 0 10px;flex-wrap:wrap">'+it.prods.map(function(x){return '<button class="chip" data-pprod="'+esc(x)+'" aria-pressed="'+(pprod===x)+'">'+esc(x)+'</button>'}).join('')+'</div>';
 if(it.k==='pr'){var dn2=it.p.raw&&it.p.last===0;return '<div class="task'+(dn2?' done':'')+'" style="margin-bottom:6px"><span class="av" style="background:'+avc(it.p)+'">'+esc(it.p.n[0])+'</span><button class="tb" data-pdet="'+it.p.id+'"><b>'+esc(it.p.n)+'</b><small>'+esc(it.x.product)+' · '+esc(it.x.date)+'</small></button><button class="ck" data-promo="'+it.p.id+'" aria-label="Already offered"><i>'+ic('check',14)+'</i></button></div>'}
 if(it.k==='qr')return qrow(it.p,it.m);
 if(it.k==='ghost')return ghostHtml(it.p);
 if(it.k==='strips')return '<div class="qstrips">'+(it.nn?'<button class="qs warn" data-fix="1">'+it.nn+' have no next step · Fix</button>':'')+(it.pile?'<button class="qs" data-fresh="1">Overdue pile '+it.pile+' · Fresh start</button>':'')+'</div>';
 if(it.k==='fixb')return '<div class="qstrips"><button class="qs warn" data-fix="1">'+it.n+' have no next step · Fix them one by one</button></div>';
 if(it.k==='fsel'){var fo=['All'].concat(STAGES.filter(function(x){return x!=='Partner'})).concat(['Reorder due','No next step','Buyers']);return '<div class="selrow"><select class="psel" id="pfil" aria-label="Filter">'+fo.map(function(x){return '<option value="'+esc(x)+'"'+(x===PFIL?' selected':'')+'>'+esc(x==='Buyers'?'Product buyers':x)+'</option>'}).join('')+'</select></div>'}
 if(it.k==='lsel'){var lo=function(l){return '<option value="'+esc(l.id)+'"'+(it.l&&l.id===it.l.id?' selected':'')+'>'+esc(l.name)+' ('+LM.filter(function(m){return m.lid===l.id}).length+')</option>'};
  return '<div class="selrow">'+(it.l?'<select class="psel" id="plst" aria-label="List">'+it.act.map(lo).join('')+(it.arc.length?'<optgroup label="Archived">'+it.arc.map(lo).join('')+'</optgroup>':'')+'</select>':'')+'<span style="display:flex;gap:6px;margin-left:auto;align-items:center">'+(it.l?'<button class="rb" data-bulk="'+esc(it.l.id)+'" aria-label="Paste many names">'+ic('list',16)+'</button><button class="rb" data-laddm="'+esc(it.l.id)+'" aria-label="Add a name">'+ic('plus',16)+'</button><button class="rb" data-lmenu="'+esc(it.l.id)+'" aria-label="List menu">'+ic('dots',16)+'</button>':'')+'<button class="chip" data-newlist="1">New list</button></span></div>'}
 if(it.k==='lm')return lmRow(it.l,it.m);
 if(it.k==='r')return rowHtml(it.p);
 if(it.k==='l')return '<div class="letter" id="L'+it.l+'">'+it.l+'</div>';
 if(it.k==='n')return '<p class="note" style="margin:4px 0 10px">'+esc(it.txt)+'</p>';
 return '<div class="gp" style="margin:16px 0 8px"><span class="gpb '+it.cls+'">'+ic(it.icon,16)+it.label+' <em>'+it.n+'</em></span></div>'}
function appendChunk(){
 var el=$('#plist');if(!el)return;var end=Math.min(PSHOWN+40,PITEMS.length),h='';
 for(var i=PSHOWN;i<end;i++)h+=itemHtml(PITEMS[i]);
 var s=$('#psent');s.insertAdjacentHTML('beforebegin',h);PSHOWN=end;
 if(PSHOWN>=PITEMS.length){s.hidden=true;if(PIO)PIO.disconnect()}}
function renderPeopleBody(){
 PITEMS=buildItems();PSHOWN=0;
 $('#plist').innerHTML='<div class="sent" id="psent"></div>';
 if(!PITEMS.length)$('#plist').insertAdjacentHTML('afterbegin','<p class="note">No match. Try another word.</p>');
 appendChunk();
 if(PIO)PIO.disconnect();
 if('IntersectionObserver' in window){PIO=new IntersectionObserver(function(e){if(e[0].isIntersecting)appendChunk()},{root:SC,rootMargin:'600px'});PIO.observe($('#psent'))}
 var rail=$('#rail');var show=tab==='people'&&pview==='Everyone'&&PFIL==='All'&&!pq.trim();rail.hidden=!show;
 if(show){var letters={};people.forEach(function(p){letters[p.n[0].toUpperCase()]=1});rail.innerHTML=Object.keys(letters).sort().map(function(l){return '<button data-jump="'+l+'" aria-label="Jump to '+l+'">'+l+'</button>'}).join('')}
 if(wide()&&$('#pdetail')){var p=people[selPid];$('#pdetail').innerHTML=p?pdetail(p):'<p class="note">Pick someone to see their details and log what happened.</p>'}}
var FACTS=['Has 2 kids, the youngest is in kindergarten','Office job, irregular lunch hours','Likes running on weekend mornings','Partner is skeptical about supplements','Just moved to BSD','Tried keto, stopped at week 3','Birthday in December'];
var TPT=['WhatsApp','Call','Met up','Zoom'],TPR=['Replies fast','Has not replied','Interested','Asked for a little time','Send a plate photo'];
function pdetail(p){
 if(p.raw)return pdetailReal(p);
 var r=rng(p.id+3),h='<div class="card" style="margin-top:0"><div style="display:flex;gap:12px;align-items:center"><span class="av" style="background:'+avc(p)+';width:52px;height:52px;font-size:22px">'+esc(String(p.n||'?').charAt(0))+'</span><div style="min-width:0"><h2 style="font-size:21px">'+esc(p.n)+'</h2><div class="meta">'+esc(p.st||'')+' · last contact '+(p.last===0?'today':p.last+' days ago')+'</div></div></div>';
 h+='<div style="display:flex;gap:7px;margin-top:12px;flex-wrap:wrap"><button class="btn sm main" data-msg="'+p.id+'">Message</button><button class="btn sm alt" data-log="'+p.id+'">Log</button><button class="btn sm alt" data-next="'+p.id+'">Next: '+(p.next===null?'none yet':dueTxt(p.next))+'</button></div></div>';
 if(p.st==='TRME Active'){var day=Math.floor(r()*80)+3;h+='<div class="card"><h2>TRME</h2><p>Day '+day+' of 90</p><div class="trk"><b style="width:'+(day/90*100)+'%"></b></div><div class="meta">Last check-in '+Math.floor(r()*4+1)+' days ago</div></div>'}
 if(p.st==='Prospect'||p.st==='Closing'||p.st==='TRME Active'||p.st==='Customer'){h+='<div class="card"><h2>Prysm</h2><p>Score '+(50+Math.floor(r()*26))+' · measured '+Math.floor(r()*30+3)+' days ago</p></div>'}
 h+='<div class="card"><h2>Worth remembering</h2><div class="tline"><b>'+esc(p.note)+'</b></div><div class="tline">'+FACTS[Math.floor(r()*FACTS.length)]+'</div><div class="tline">'+FACTS[Math.floor(r()*FACTS.length)]+'</div></div>';
 h+='<div class="card"><h2>Contact history</h2>';
 var ago=p.last;for(var i=0;i<4;i++){h+='<div class="tline"><b>'+TPT[Math.floor(r()*4)]+'</b> · '+(ago===0?'today':ago+' days ago')+'<small>'+TPR[Math.floor(r()*5)]+'</small></div>';ago+=Math.floor(r()*12)+2}
 return h+'</div>'}
function pdetailReal(p){
 var r=p.raw,fm=function(x){var d=dn(x);return d==null?'':dueTxt(d-TD)+' ('+x+')'};
 var h='<div class="card" style="margin-top:0"><div style="display:flex;gap:12px;align-items:center"><span class="av" style="background:'+avc(p)+';width:52px;height:52px;font-size:22px">'+esc(p.n[0])+'</span><div style="min-width:0"><h2 style="font-size:21px">'+esc(p.n)+'</h2><div class="meta">'+esc(p.st)+(r.market?' · '+esc(r.market):'')+'</div></div></div>';
 h+='<div style="display:flex;gap:7px;margin-top:12px;flex-wrap:wrap"><button class="btn sm main" data-msg="'+p.id+'">Message</button>'+(p.ig&&p.phone?'<button class="btn sm alt" data-igm="'+p.id+'">Instagram</button>':'')+'<button class="btn sm alt" data-next="'+p.id+'">Next: '+(p.next===null?'none yet':dueTxt(p.next))+'</button><button class="btn sm alt" data-pstage="'+p.id+'">Stage: '+esc(p.st)+'</button><button class="btn sm alt" data-edit="'+p.id+'">Edit contact</button></div></div>';
 h+=qlogHtml(p);
 var rows=[['Next step',r.nextAction],['Follow-up',fm(r.nextDate)],['Last contact',fm(r.lastContact)],['Last order',fm(r.lastOrder)],['Tag',r.tags],['Phone',r.phone],['Instagram',p.ig],['Email',r.email],['Sponsor',r.sponsor],['Birthday',r.birthday],['TRME start',r.trmeStart],['Sent',isWait(p)?sentAgo(p)+', waiting for a reply':''],['Interest',r.interest?r.interest+' of 10':''],['Exposures',r.exposures]].filter(function(x){return x[1]});
 if(rows.length)h+='<div class="card">'+rows.map(function(x,i){return '<div class="tline"><small>'+x[0]+'</small><b>'+esc(x[1])+'</b></div>'}).join('')+'</div>';
 var ro=reo(p);if(ro)h+='<div class="flag" style="margin-top:10px">Reorder: '+dueTxt(ro.rel)+'</div>';
 var t0=dn(r.trmeStart);if(p.st==='TRME Active'&&t0!=null){var age=TD-t0;h+='<div class="card"><h2>90 days</h2><p>Day '+Math.min(age,90)+' of 90</p><div class="trk"><b style="width:'+Math.min(100,age/90*100)+'%"></b></div>'+CHKD.map(function(d){var rs=resOf(pid(p),d),due=t0+d-TD;return '<div class="tline"><small>Day '+d+' · '+esc(dueTxt(due))+'</small>'+(rs?'<b>Logged'+(rs.weight?' · '+esc(rs.weight)+' kg':'')+'</b>':'<button class="btn sm alt" data-chkin="'+p.id+'|'+d+'">Log results</button>')+'</div>'}).join('')+'</div>'}
 var pu=PUR.filter(function(x){return x.pid===pid(p)}).sort(function(a,b){return a.date<b.date?1:-1});
 h+='<div class="card"><h2>Purchases</h2>'+(pu.length?pu.map(function(x){return '<div class="tline"><small>'+esc(x.date)+'</small><b>'+esc(x.product)+(x.gv?' · '+esc(x.gv)+' GV':'')+'</b></div>'}).join(''):'<p class="meta" style="margin:6px 0">Nothing logged yet.</p>')+'<button class="btn sm alt" data-buy="'+p.id+'">Log purchase</button></div>';
 var ls=LM.filter(function(m){return m.pid===pid(p)}).map(function(m){var l=lById(m.lid);return l?'<div class="tline"><small>'+esc(l.kind)+(l.status==='archived'?' · archived':'')+'</small><b>'+esc(l.name)+(m.status?' · '+esc(m.status):'')+(m.product?' · '+esc(m.product):'')+'</b></div>':''}).join('');
 if(ls)h+='<div class="card"><h2>On lists</h2>'+ls+'</div>';
 if(r.notes)h+='<div class="card"><h2>Notes</h2><div class="note" style="white-space:pre-wrap;margin-top:6px">'+esc(r.notes)+'</div></div>';
 if(r.verify)h+='<div class="flag" style="margin-top:10px">This comes from old notes and you have not checked it yet.</div>';
 return h}
function people_(){
 var c=pcounts();
 var h='<div class="top"><div class="stats"><span style="color:var(--mute)">Contacted '+contactedToday()+'/'+CONTACT_GOAL+' · New names '+newNamesToday()+'/'+NAME_GOAL+'</span></div><div class="capsule"><button data-act="menu" aria-label="Menu">'+ic('dots',20)+'</button><button data-addp="1" aria-label="Add person">'+ic('plus',22)+'</button></div></div>';
 h+='<div class="hrow"><h1>My Group</h1>'+(CFG.url?'<button class="chip" data-gv="1" style="margin-left:auto">GV '+gvMonth().toLocaleString('en-US')+'</button>':'')+'</div>'+(CFG.url?'':'<span class="sample">Sample data, 420 people</span>');
 var left='<div class="search"><label>'+ic('search',18)+'<input id="pq" type="search" placeholder="Search anyone in your group" autocomplete="off" value="'+esc(pq)+'"></label></div><div class="tabs4" id="pchips">'+['Queue','Waiting','Lists','Everyone'].map(function(v){return '<button class="chip" data-pv="'+v+'" aria-pressed="'+(pview===v&&!pq)+'">'+v+' <em>'+c[v]+'</em></button>'}).join('')+'</div><div id="plist" style="margin-top:4px"></div>';
 if(wide())return h+'<div class="pwide"><div>'+left+'</div><div class="pdetail" id="pdetail"></div></div>';
 return h+left}
