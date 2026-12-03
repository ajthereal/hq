var KINDS=['OPP','Convention','Meeting','Other'],STS=['Not yet','Invited','Confirmed','Came'],PRODS=['','TRME','Duo','RESET','Other'];
function isEv(l){return l.kind==='Convention'||l.kind==='Meeting'}
function lById(id){return LISTS.filter(function(l){return l.id===id})[0]}
function mOf(lid,pd){return LM.filter(function(m){return m.lid===lid&&m.pid===pd})[0]}
function mDone(m){return String(m.done)==='1'}
function lastTxt(p){return p.last>=9999?'never contacted':p.last===0?'contacted today':p.last===1?'contacted yesterday':'contacted '+p.last+' days ago'}
function lmRow(l,m){var p=byPid(m.pid);if(!p)return '';var done=mDone(m),k=esc(l.id)+'|'+esc(m.pid);
 var chip=isEv(l)?'<button class="chip" data-lmst="'+k+'" aria-label="Status">'+esc(m.status||'Not yet')+'</button>':'';
 var act=(p.phone||p.ig)?'<button class="qb" data-lwa="'+k+'" aria-label="Message '+esc(p.n)+'">'+ic('chat',15)+(isEv(l)?'':' Message')+'</button>':'<button class="qb alt" data-edit="'+p.id+'">Add contact</button>';
 return '<div class="qrow'+(done?' done':'')+(wide()&&WSEL===p.id&&(tab==='lists'||tab==='work')?' sel':'')+'"><button class="qm" data-pdet="'+p.id+'"><span class="av" style="background:'+avc(p)+'">'+esc(p.n[0])+'</span><span class="pn"><b>'+esc(p.n)+'</b><small>'+esc(p.st)+(p.next!==null?' · next '+dueTxt(p.next):'')+'</small></span></button>'+chip+act+'<button class="ck" data-lmtick="'+k+'" aria-label="Mark as done"><i>'+ic('check',14)+'</i></button></div>'}
var LQ='';
function listsPage(){
 var act=LISTS.filter(function(l){return l.status!=='archived'}),arc=LISTS.filter(function(l){return l.status==='archived'});
 var hd='<div class="top"><div class="stats"><span style="color:var(--mute)">'+act.length+(act.length===1?' active list':' active lists')+'</span></div><div class="capsule"><button data-act="menu" aria-label="Menu">'+ic('dots',20)+'</button><button data-newlist="1" aria-label="New list">'+ic('plus',22)+'</button></div></div><div class="hrow"><h1>Lists</h1></div>'+(CFG.url?'':'<span class="sample">Connect the Sheet first so lists are saved</span>');
 var h='';
 if(!LISTS.length){h+='<div class="selrow"><span style="margin-left:auto"><button class="chip" data-newlist="1">New list</button></span></div><div class="missed"><b>No lists yet</b><p class="meta" style="margin:6px 0 0">Tap New list to make an OPP, Convention or Meeting list. One person can be on many lists and still has one record.</p></div>'}
 else{
  var cur=lById(PLST)||act[0]||arc[0];PLST=cur.id;
  h+=itemHtml({k:'lsel',act:act,arc:arc,l:cur});
  var ms=LM.filter(function(m){return m.lid===cur.id&&byPid(m.pid)}),q=LQ.trim().toLowerCase();
  h+='<div class="search"><label>'+ic('search',18)+'<input id="lq" type="search" placeholder="Search this list" autocomplete="off" value="'+esc(LQ)+'"></label></div>';
  var done=ms.filter(mDone).length;
  h+='<p class="lsub" style="margin:8px 4px">'+esc(cur.kind)+' · '+done+' of '+ms.length+' done'+(cur.status==='archived'?' · archived':'')+'</p>';
  var shown=q?ms.filter(function(m){return byPid(m.pid).n.toLowerCase().indexOf(q)>-1}):ms;
  h+='<div class="list" id="lmlist">'+(shown.length?shown.map(function(m){return lmRow(cur,m)}).join(''):'<div class="empty">'+(ms.length?'Nobody matches.':'Empty. Tap + above to add a name.')+'</div>')+'</div>'}
 if(wide())return hd+'<div class="pwide" style="margin-top:16px;grid-template-columns:minmax(420px,480px) minmax(0,1fr)"><div>'+h+'</div><div class="pdetail" id="pdetail"><p class="note">Pick someone to see their details here.</p></div></div>';
 return hd+'<div style="margin-top:12px">'+h+'</div>'}
function promoItems(){var out=[],seen={},prods=[];PUR.forEach(function(x){if(x.product&&!seen[x.product]){seen[x.product]=1;prods.push(x.product)}});
 out.push({k:'pp',prods:prods});
 if(!pprod){out.push({k:'n',txt:prods.length?'Pick a product to see who has bought it.':'No purchases logged yet. Log one from a person\'s details, or send the data to Claude to merge.'});return out}
 var best={};PUR.filter(function(x){return x.product===pprod}).forEach(function(x){if(!best[x.pid]||x.date>best[x.pid].date)best[x.pid]=x});
 var L=Object.keys(best).map(function(k){var p=byPid(k);return p?{p:p,x:best[k]}:null}).filter(Boolean).sort(function(a,b){return a.x.date<b.x.date?1:-1});
 out.push({k:'n',txt:L.length+' people bought '+pprod});L.forEach(function(o){out.push({k:'pr',p:o.p,x:o.x})});return out}
