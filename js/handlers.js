document.addEventListener('click',function(e){var el=e.target.closest('[data-stk]');if(!el)return;var v=el.dataset.stk;
 if(v==='in'||v==='order'){if(!CFG.url){toast('Connect the Sheet first in Sync');return}stkForm({kind:v});return}
 if(v==='pull'){stkPull(true);toast('Refreshing');return}
 if(v.indexOf('out:')===0){var id=v.slice(4),x=stkOpen(STK.rows,isoOf(TD)).filter(function(r){return r.id===id})[0];if(!x){toast('That item is not waiting any more. Refresh the list.');return}
  stkForm({kind:'out',closes:x.id,customer:x.customer,invoice:x.invoice,items:x.items});return}
 if(v.indexOf('pick:')===0||v.indexOf('arr:')===0){var oid=v.slice(v.indexOf(':')+1),y=stkOrders(STK.rows,isoOf(TD)).filter(function(r){return r.id===oid})[0];if(!y){toast('That order is not waiting any more. Refresh the list.');return}
  var base={customer:y.customer,invoice:y.invoice,items:y.items,via:y.via};
  if(y.mode==='client')stkForm(Object.assign(base,{kind:'client',closes:y.id}));
  else if(y.mode==='home')stkForm(Object.assign(base,{kind:'in',closesOrd:y.id,home:1,location:'Home'}));
  else stkForm(Object.assign(base,{kind:'in',closesOrd:y.id,location:y.place}))}});
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target&&e.target.id==='qcap'){e.preventDefault();quickAdd()}});
document.addEventListener('click',function(e){
 var el=e.target.closest('[data-genup],[data-jr],[data-brain],[data-gall],[data-gvol],[data-gpast],[data-gtog],[data-gwa],[data-gt],[data-tgset],[data-today],[data-tab],[data-done],[data-fold],[data-day],[data-add],[data-open],[data-act],[data-pv],[data-ptoggle],[data-msg],[data-igm],[data-log],[data-next],[data-pdet],[data-jump],[data-tt],[data-mpick],[data-fpick],[data-fp],[data-fretry],[data-rs],[data-rm],[data-rmo],[data-rop],[data-copy],[data-wa],[data-addp],[data-goto],[data-ct],[data-cmove],[data-cv],[data-idea],[data-mode],[data-theme-set],[data-gotab],[data-sync],[data-impor],[data-hab],[data-trips],[data-hx],[data-tback],[data-ttick],[data-tcopy],[data-fudone],[data-evdone],[data-pprod],[data-promo],[data-newlist],[data-laddm],[data-lmenu],[data-lmst],[data-lmprod],[data-lmtick],[data-buy],[data-edit],[data-hs],[data-fwa],[data-lwa],[data-score],[data-rwa],[data-bdwa],[data-chkin],[data-chkwa],[data-bulk],[data-tmove],[data-nbwa],[data-pstage],[data-qopen],[data-qmsg],[data-reply],[data-unsent],[data-fix],[data-fresh],[data-gv],[data-qo],[data-qpath],[data-qn],[data-qmore],[data-qm],[data-qi],[data-qsave],[data-fx],[data-qcap]');if(!el)return;
 var d=el.dataset;
 if(d.genup){genPick();return}
 if(d.jr){if(d.jr==='ok'){var jr0=jrCur();if(jr0)jrSave(jr0,jr0.draft)}else jrEdit();return}
 if(d.brain){brainSheet();return}
 if(d.gt){GTAB=d.gt;render(true);return}
 if(d.gall){gAll(d.gall==='1');return}
 if(d.gvol){GVOL=!GVOL;render(true);return}
 if(d.gpast){GPAST=!GPAST;render(true);return}
 if(d.gtog){var gn=genX().filter(function(x){return x.id===d.gtog})[0];if(!gn)return;var gp0=gPerson(gn);
  if(d.gname&&gp0){sheet(pdetail(gp0)+'<button class="btn alt" data-close="1">Close</button>');return}
  if(gKids(gn.id).length){GOPEN[gn.id]=!gOpen(gn);render(true)}
  else toast(String(gn.name).replace(/\s*\(LT\)\s*/i,'')+' is not in your People tab yet');return}
 if(d.gwa){var wn=genX().filter(function(x){return x.id===d.gwa})[0],wp=wn&&gPerson(wn);
  if(!wp){toast('This person is not in People. Add them first');return}
  openWA(wp,{type:'Follow-up'});return}
 if(d.qopen){var qid=+d.qopen;if(wide()){selPid=qid;document.querySelectorAll('.qrow').forEach(function(r){r.classList.toggle('sel',+r.dataset.pid===qid)});$('#pdetail').innerHTML=pdetail(people[qid]);return}
  sheet(pdetail(people[qid])+'<button class="btn alt" data-close="1">Close</button>');return}
 if(d.qmsg){var mp=people[d.qmsg];if(!mp)return;if(openWA(mp,{type:'Follow-up',q:1}))render(true);return}
 if(d.reply){var rp=people[d.reply];if(rp)openLog(rp,'Replied');return}
 if(d.unsent){var up=people[d.unsent];if(!up)return;var us=SENTU[pid(up)];if(us)undoSent(us);delete SENT[pid(up)];delete SENTU[pid(up)];render(true);toast(up.n+' is back in your queue');return}
 if(d.fix){openFix();return}
 if(d.fresh){openFresh();return}
 if(d.gv){openGV();return}
 if(d.fx){var fp=byPid(FIX.ids[FIX.i]);if(fp&&fp.raw){if(d.fx==='notnow'){fp.raw.stage='Not Now';savePeople()}else if(d.fx!=='skip'){fp.raw.nextDate=isoOf(TD+Number(d.fx));savePeople()}}FIX.i++;fixDraw();render(true);return}
 if(d.qo||d.qpath||d.qn||d.qmore||d.qm||d.qi){var qc=el.closest('.qlog');if(!qc)return;var qp=people[+qc.dataset.qlp],q=qlSt(qp);
  if(d.qo){q.out=d.qo;if(!q.ndM)q.nd=isoOf(TD+PRE[d.qo]);if(d.qo!=='Said yes')q.path=''}
  if(d.qpath)q.path=d.qpath;
  if(d.qn){q.nd=isoOf(TD+Number(d.qn));q.ndM=1}
  if(d.qmore)q.more=!q.more;
  if(d.qm)q.meth=d.qm;
  if(d.qi)q.intr=q.intr===d.qi?'':d.qi;
  qc.outerHTML=qlogHtml(qp);return}
 if(d.qsave){var sp2=people[+d.qsave];if(sp2)qlSave(sp2);return}
 if(d.impor){if(!CFG.url){toast('Connect the Sheet first in Sync');return}var ib=sheet('<h3>Import contacts</h3><p class="meta" style="margin:0">Paste the result of Copy from the import page. This replaces the contact list in your Sheet.</p><textarea id="it" rows="5" style="width:100%;border-radius:16px;border:1px solid var(--line);background:var(--bg);color:var(--ink);padding:10px;font:12px ui-monospace,monospace" aria-label="Contact data"></textarea><button class="btn" id="ig" style="margin-top:0">Import</button>');ib.querySelector('#ig').onclick=function(){try{var a=JSON.parse(ib.querySelector('#it').value);if(!Array.isArray(a)||!a.length||!a[0].name)throw 0;var go=function(){RAW=a.map(function(r){var o={};Object.keys(r).forEach(function(k){o[k]=r[k]==null?'':String(r[k])});return o});savePeople();ib.remove();tab='people';render();toast(RAW.length+' people added to People');haptic(true)};if(RAW.length>=10&&a.length<RAW.length*0.5){var cf=sheet('<h3>Replace the contact list?</h3><p class="meta" style="margin:0;font-size:13.5px;line-height:1.5;color:var(--ink)">The list you pasted has '+a.length+' people and your Sheet has '+RAW.length+'. Importing replaces all of them. The Sheet keeps a safety copy of the old tab.</p><button class="btn" id="cfy">Replace anyway</button><button class="btn alt" data-close="1">Cancel</button>');cf.querySelector('#cfy').onclick=function(){cf.remove();go()};return}go()}catch(e){toast('The text does not match. Copy it again from the import page.')}};return}
 if(d.tgset){tgSheet();return}
 if(d.sync){var sb=sheet('<h3>Connect Google Sheet</h3><p class="meta" style="margin:0">Paste your Apps Script address and the secret code you made. Both are stored only on this device.</p><input id="su" type="url" placeholder="Apps Script address (https://script.google.com/...)" value="'+esc(CFG.url)+'" autocomplete="off"><input id="st" type="text" placeholder="Secret code" value="'+esc(CFG.token)+'" autocomplete="off"><button class="btn" id="sg" style="margin-top:0">Connect</button>'+(CFG.url?'<a class="btn alt" id="sw" style="margin-top:0;display:block;text-align:center;text-decoration:none" target="_blank" rel="noopener" href="https://ajthereal.github.io/worship/#connect='+encodeURIComponent(btoa(JSON.stringify({url:CFG.url,token:CFG.token})))+'">Open Worship (connected)</a><button class="btn alt" id="sx" style="margin-top:0">Disconnect</button>':''));
  sb.querySelector('#sg').onclick=function(){var u=sb.querySelector('#su').value.trim(),k=sb.querySelector('#st').value.trim();if(!/^https?:\/\//.test(u)||!k){toast('Enter the address and code first');return}
   fetch(u+'?token='+encodeURIComponent(k)+'&name=tasks').then(function(r){return r.json()}).then(function(j){if(j.error){toast(j.error==='token'?'Secret code does not match':'The Sheet answered with an error ('+j.error+'). Check the Apps Script deployment.');return}if(!Array.isArray(j.rows)){toast('That address did not answer like HQ\'s Apps Script. Check the address.');return}
    var had=tasks.slice();CFG={url:u,token:k};try{localStorage.setItem('hq-sync',JSON.stringify(CFG))}catch(e){}tasks=j.rows.map(normTask);try{localStorage.setItem('hq-tasks2',JSON.stringify(tasks))}catch(e){}pullPeople();pullX();sb.remove();render();toast('Connected. Your Sheet has '+tasks.length+' notes');haptic(true)}).catch(function(){toast('Could not reach that address. Check it and your connection.')})};
  var sx=sb.querySelector('#sx');if(sx)sx.onclick=function(){CFG={url:'',token:''};try{localStorage.removeItem('hq-sync');localStorage.removeItem('hq-tasks2')}catch(e){}sb.remove();location.reload()};return}
 if(d.mode){setMode(d.mode);return}
 if(d.themeSet){setTheme(d.themeSet);return}
 if(d.tab){tab=d.tab;if(tab==='content')pullPipeline();render();return}
 if(d.hx){hxAct(d.hx);return}
 if(d.trips){tab='trips';pullTrips();render();return}
 if(d.tback){moreView='';render();return}
 if(d.ttick){var trw=el.closest('.task'),tid=d.ttick;if(trw&&TK.indexOf(tid)<0){if(trw.classList.contains('pop'))return;trw.classList.add('done','pop');var tci=trw.querySelector('.ck i');tci&&burst(tci,false);haptic(false);if(tab==='today')setTimeout(function(){trw.classList.add('leave')},REDUCE?0:380);setTimeout(function(){tickTrip(tid)},REDUCE?0:(tab==='today'?760:300))}else tickTrip(tid);return}
 if(d.tcopy){try{navigator.clipboard.writeText(d.tcopy);toast('Copied')}catch(e){toast(d.tcopy)}return}
 if(d.hab){toggleHab(el);return}
 if(d.done){completeTask(el);return}
 if(d.qcap){quickAdd();return}
 if(d.fold){collapsed[d.fold]=!isCol(d.fold,d.def==='1');render(true);return}
 if(d.day){goDay(+d.day);return}
 if(d.today){goDay(TD);return}
 if(d.add){addSheet(d.add);return}
 if(d.addp){if(!CFG.url){toast('Connect the Sheet first so the people are saved');return}
  var act2=LISTS.filter(function(l){return l.status!=='archived'}),pickL='';
  var ab=sheet('<h3>Add names</h3><textarea id="bt" rows="8" placeholder="One name per line. Add a phone number or note after the name, like: Budi 0812 3456 7890" autocomplete="off" autocapitalize="words"></textarea>'+(act2.length?'<div class="lbl">Also add to a list (optional)</div><div class="chips" style="flex-wrap:wrap">'+act2.map(function(l){return '<button class="chip" data-al="'+esc(l.id)+'" aria-pressed="false">'+esc(l.name)+'</button>'}).join('')+'</div>':'')+'<div id="bp" class="note" style="margin:0">Type or paste names. A preview shows here before anything is saved.</div><button class="btn" id="bgo" style="margin-top:0" disabled>Save</button><button class="btn alt" data-close="1" style="margin-top:0">Close</button>'),bt=ab.querySelector('#bt'),bpv=ab.querySelector('#bp'),bgo=ab.querySelector('#bgo'),PR={nw:[],ex:[]};
  var lname=function(){var l=pickL&&lById(pickL);return l?l.name:''};
  var prev=function(){var L=parseNameLines(bt.value),seen={},nm={},ph={};PR={nw:[],ex:[]};
   RAW.forEach(function(r){if(r.name)nm[String(r.name).toLowerCase().trim()]=r;var q=normPhone(r.phone);if(q.length>=9)ph[q]=r});
   var dup=0;L.forEach(function(x){var k=x.name.toLowerCase();if(seen[k]){dup++;return}seen[k]=1;var q=normPhone(x.phone),r=nm[k]||(q.length>=9?ph[q]:null);if(r)PR.ex.push({x:x,r:r});else PR.nw.push(x)});
   if(!L.length&&!L.bad){bpv.textContent='Type or paste names. A preview shows here before anything is saved.';bgo.disabled=true;bgo.textContent='Save';return}
   var h='';
   if(PR.nw.length)h+='<b>'+PR.nw.length+' new</b> as Namelist: '+PR.nw.slice(0,8).map(function(x){return esc(x.name)+(x.phone?' ('+esc(x.phone)+')':'')}).join(', ')+(PR.nw.length>8?' and '+(PR.nw.length-8)+' more':'')+'.';
   if(PR.ex.length)h+=(h?'<br>':'')+'<b>'+PR.ex.length+' already in HQ</b>, not duplicated: '+PR.ex.slice(0,5).map(function(e){return esc(e.r.name)+' ('+esc(e.r.stage||'')+')'}).join(', ')+(PR.ex.length>5?' and '+(PR.ex.length-5)+' more':'')+'.'+(lname()?' They are still added to '+esc(lname())+'.':'');
   if(dup)h+=(h?'<br>':'')+dup+' repeated in your text, counted once.';
   if(L.bad)h+=(h?'<br>':'')+L.bad+(L.bad>1?' lines have':' line has')+' no name and will be skipped.';
   if(lname()&&PR.nw.length)h+='<br>New people are added to '+esc(lname())+'.';
   bpv.innerHTML=h;var n=PR.nw.length;bgo.disabled=!(n||(PR.ex.length&&lname()));bgo.textContent=n?'Save '+n+' new '+(n>1?'people':'person'):(PR.ex.length&&lname()?'Add to '+lname():'Save')};
  bt.addEventListener('input',prev);
  ab.addEventListener('click',function(e){var c=e.target.closest('[data-al]');if(!c)return;pickL=pickL===c.dataset.al?'':c.dataset.al;ab.querySelectorAll('[data-al]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.al===pickL)});prev()});
  bgo.onclick=function(){prev();if(bgo.disabled)return;var ids=[],i=0,BL=pickL&&lById(pickL);
   PR.nw.forEach(function(x){var id=x.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+Date.now().toString(36)+(i++);RAW.push({added:isoOf(TD),id:id,name:x.name,stage:'Namelist',tags:'',market:'',phone:x.phone,email:'',lastContact:'',lastOrder:'',nextDate:'',nextAction:'',hot:'',notes:x.note,verify:'',trmeStart:'',sponsor:'',birthday:'',created:isoOf(TD)});ids.push(id)});
   if(BL){PR.ex.forEach(function(e){if(e.r.id)ids.push(e.r.id)});var ad=0;ids.forEach(function(id){if(!mOf(BL.id,id)){LM.push({lid:BL.id,pid:id,status:isEv(BL)?'Not yet':'',product:'',added:isoOf(TD),done:'',doneDate:'',tid:'',plc:'',pnd:''});ad++}});if(ad)saveX('listmembers')}
   var nw=PR.nw.length,ex=PR.ex.length;if(nw)savePeople();ab.remove();render(true);toast((nw?nw+' added to Namelist':'')+(nw&&ex?', ':'')+(ex?ex+' already in HQ':'')+(BL?' · list '+BL.name:''));haptic(true)};
  bt.focus();return}
 if(d.goto){var g=d.goto.split(':');tab=g[0];if(g[0]==='people'){legacyView(g[1]);pq=''}else if(g[0]==='team')teamTab=MTABS.indexOf(g[1])>-1?g[1]:'Focus';render();return}
 if(d.open){var tk=tasks.filter(function(x){return x.id==d.open})[0];sheet('<h3>'+esc(tk.t)+'</h3><p class="meta" style="margin:0">'+(tk.ev?esc(tk.ev)+' · 2 hours on the AJ Jonathan calendar':((tk.at?esc(tk.at)+' · ':'')+esc(tk.dur||'')))+'</p>'+(tk.go==='team'?'<button class="btn" data-close="1" data-gotab="team" style="margin-top:0">Open Monitoring</button>':'')+(tk.ev?'<button class="btn alt" data-close="1" data-tdone="'+tk.id+'" style="margin-top:0">'+(tk.done?'Mark not done':'Mark done')+'</button>':'')+'<div class="lbl">Move date</div><div class="chips" style="flex-wrap:wrap"><button class="chip" data-tmove="'+tk.id+'|1">Tomorrow</button><button class="chip" data-tmove="'+tk.id+'|2">In 2 days</button><button class="chip" data-tmove="'+tk.id+'|7">Next week</button></div>');return}
 if(d.tmove){var tm2=d.tmove.split('|'),tt=tasks.filter(function(x){return String(x.id)===tm2[0]})[0];if(!tt)return;tt.day=TD+Number(tm2[1]);saveTasks();document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});render(true);toast('Moved to '+dueTxt(tt.day-TD));haptic();return}
 if(d.pv){pview=d.pv;QORD=null;SENT={};SENTU={};pq='';render();return}
 if(d.ptoggle){var id=+d.ptoggle;
  if(wide()){selPid=id;document.querySelectorAll('.prow').forEach(function(r){r.classList.toggle('sel',+r.dataset.pid===id)});$('#pdetail').innerHTML=pdetail(people[id]);return}
  var row=el.closest('.prow'),pa=row.querySelector('.pact'),was=!pa.hidden;document.querySelectorAll('.pact').forEach(function(x){x.hidden=true});pa.hidden=was;return}
 if(d.pdet){if((tab==='work'||tab==='lists')&&wide()){WSEL=+d.pdet;workPane();return}sheet(pdetail(people[d.pdet])+'<button class="btn alt" data-close="1">Close</button>');return}
 if(d.igm){var igp=people[d.igm];if(igp&&openIG(igp,{type:'Follow-up'}))render(true);return}
 if(d.msg){var p=people[d.msg];if(p&&openWA(p,{type:'Follow-up'}))render(true);return}
 if(d.log){var lp=people[d.log];if(!lp)return;document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});openLog(lp);return}
 if(d.fudone){doFollow(el);return}
 if(d.fwa){var fp=people[d.fwa];if(fp&&openWA(fp,{type:el.dataset.ft||'Follow-up'}))render(true);return}
 if(d.score){scoreSheet();return}
 if(d.chkin){var ck=d.chkin.split('|'),cp=people[ck[0]],cd=+ck[1];if(!cp)return;var old=resOf(pid(cp),cd)||{};
  var cb=sheet('<h3>'+esc(cp.n)+' · day '+cd+'</h3><input id="cw" type="text" inputmode="decimal" placeholder="Weight (kg)" autocomplete="off" value="'+esc(old.weight||'')+'"><input id="cb" type="text" inputmode="numeric" placeholder="Body age" autocomplete="off"><input id="cl" type="text" inputmode="decimal" placeholder="Lean mass (kg)" autocomplete="off"><input id="cn" type="text" placeholder="Short note" autocomplete="off"><button class="btn" id="cs" style="margin-top:0">Save</button><button class="btn alt" data-close="1" style="margin-top:0">Close</button>');
  cb.querySelector('#cs').onclick=function(){var g=function(i){return cb.querySelector(i).value.trim()};
   RES.push({id:'r'+Date.now().toString(36),pid:pid(cp),day:String(cd),date:isoOf(TD),weight:g('#cw'),bodyAge:g('#cb'),lean:g('#cl'),note:g('#cn')});saveX('results');
   contactDone(cp,{type:'Check-in day '+cd});cb.remove();render(true);toast('Results for '+cp.n+' logged');haptic()};return}
 if(d.bulk){var BL=lById(d.bulk);if(!BL)return;if(!CFG.url){toast('Connect the Sheet first so the people are saved');return}
  var bk=sheet('<h3>Paste many names into '+esc(BL.name)+'</h3><textarea id="bt" rows="8" placeholder="One name per line" style="width:100%"></textarea><button class="btn" id="bgo" style="margin-top:0">Add</button><button class="btn alt" data-close="1" style="margin-top:0">Close</button><p class="meta" style="margin:0">Names already in your data are not duplicated, just added to the list.</p>');
  bk.querySelector('#bgo').onclick=function(){var seen={},names=bk.querySelector('#bt').value.split(/\n/).map(function(x){return x.replace(/^[\s\-*\u2022\d.)]+/,'').trim()}).filter(function(x){if(!x)return false;var k=x.toLowerCase();if(seen[k])return false;seen[k]=1;return true});
   if(!names.length){toast('No names yet');return}
   var nw=0,ad=0,i=0;names.forEach(function(nm){var ex=people.filter(function(p){return p.n.toLowerCase()===nm.toLowerCase()})[0];
    if(!ex){RAW.push({added:isoOf(TD),id:nm.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+Date.now().toString(36)+(i++),name:nm,stage:'Namelist',tags:'',market:'',phone:'',email:'',lastContact:'',lastOrder:'',nextDate:'',nextAction:'',hot:'',notes:'',verify:'',trmeStart:'',sponsor:'',birthday:'',created:isoOf(TD)});buildPeople();ex=people[people.length-1];nw++}
    if(!mOf(BL.id,pid(ex))){LM.push({lid:BL.id,pid:pid(ex),status:isEv(BL)?'Not yet':'',product:'',added:isoOf(TD),done:'',doneDate:'',tid:'',plc:'',pnd:''});ad++}});
   savePeople();saveX('listmembers');bk.remove();render(true);toast(nw+' new people, '+ad+' added to '+BL.name);haptic()};return}
 if(d.lwa){var lk=d.lwa.split('|'),lw=lById(lk[0]),pw=byPid(lk[1]);if(lw&&pw&&openWA(pw,{type:'List: '+lw.name,lid:lw.id,text:listMsg(lw,pw)||undefined})){var lmm=mOf(lk[0],lk[1]);if(lmm&&!mDone(lmm)){lmm.done='1';lmm.doneDate=isoOf(TD);if(isEv(lw)&&(!lmm.status||lmm.status==='Not yet'))lmm.status='Invited';saveX('listmembers')}render(true)}return}
 if(d.evdone){doEv(el);return}
 if(d.pprod){pprod=pprod===d.pprod?'':d.pprod;render(true);return}
 if(d.promo){var pr=people[d.promo];if(!pr)return;if(pr.raw&&pr.last===0){toast(pr.n+' already logged today');return}var prw=el.closest('.task'),pu2=contactDone(pr,{type:'Promo '+pprod});if(!pu2)return;prw.classList.add('done','pop');burst(prw.querySelector('.ck i'),false);haptic(false);setTimeout(function(){render(true);toastU(pr.n+' logged as promo '+pprod+'. Next '+dueTxt(pu2.next),function(){undoContact(pu2);render(true)})},REDUCE?0:560);return}
 if(d.newlist){var kind='OPP',nb2=sheet('<h3>New list</h3><input id="ln" type="text" placeholder="List name, e.g. OPP November" autocomplete="off"><div class="lbl">Type</div><div class="chips" style="flex-wrap:wrap">'+KINDS.map(function(k){return '<button class="chip" data-lk="'+k+'">'+k+'</button>'}).join('')+'</div><button class="btn" id="lc" style="margin-top:0">Create list</button>');
  var sk=function(){nb2.querySelectorAll('[data-lk]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.lk===kind)})};sk();
  nb2.addEventListener('click',function(e){var c=e.target.closest('[data-lk]');if(c){kind=c.dataset.lk;sk()}});
  nb2.querySelector('#lc').onclick=function(){var n=nb2.querySelector('#ln').value.trim();if(!n){toast('Enter a list name first');return}LISTS.push({id:'l'+Date.now().toString(36),name:n,kind:kind,status:'active',created:isoOf(TD),archived:''});saveX('lists');nb2.remove();render(true);toast('List created. Tap + on the list to add names');haptic()};return}
 if(d.laddm){var L0=lById(d.laddm);if(!L0)return;
  var ab2=sheet('<h3>Add to '+esc(L0.name)+'</h3><input id="am" type="text" placeholder="Type a name" autocomplete="off"><div id="amr" class="chips" style="flex-wrap:wrap"></div>'),inp=ab2.querySelector('#am'),res=ab2.querySelector('#amr');
  var show=function(){var q=inp.value.trim().toLowerCase();if(!q){res.innerHTML='<p class="meta" style="margin:0">People already in your data show up here, so there are no duplicates.</p>';return}
   var m=people.filter(function(p){return p.n.toLowerCase().indexOf(q)>-1}).slice(0,8),ex=people.some(function(p){return p.n.toLowerCase()===q});
   res.innerHTML=m.map(function(p){var inl=!!mOf(L0.id,pid(p));return '<button class="chip" data-amp="'+p.id+'">'+esc(p.n)+(inl?' (already there)':'')+'</button>'}).join('')+(ex?'':'<button class="chip" data-amnew="1">+ New person: '+esc(inp.value.trim())+'</button>')};
  show();inp.addEventListener('input',show);
  ab2.addEventListener('click',function(e){var c=e.target.closest('[data-amp],[data-amnew]');if(!c)return;var p;
   if(c.dataset.amp!==undefined){p=people[+c.dataset.amp]}else{var nm=inp.value.trim();if(!nm)return;if(!CFG.url){toast('Connect the Sheet first so the new person is saved');return}
    RAW.push({added:isoOf(TD),id:nm.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+Date.now().toString(36),name:nm,stage:'Namelist',tags:'',market:'',phone:'',email:'',lastContact:'',lastOrder:'',nextDate:'',nextAction:'',hot:'',notes:'',verify:'',trmeStart:'',sponsor:'',birthday:'',created:isoOf(TD)});savePeople();p=people[people.length-1]}
   if(!p)return;
   if(mOf(L0.id,pid(p))){toast(p.n+' is already on this list');return}
   LM.push({lid:L0.id,pid:pid(p),status:isEv(L0)?'Not yet':'',product:'',added:isoOf(TD),done:'',doneDate:'',tid:'',plc:'',pnd:''});saveX('listmembers');inp.value='';show();render(true);toast(p.n+' added to '+L0.name);haptic()});
  inp.focus();return}
 if(d.lmenu){var L1=lById(d.lmenu);if(!L1)return;var isA=L1.status==='archived',ms1=LM.filter(function(m){return m.lid===L1.id});
  var mb=sheet('<h3>'+esc(L1.name)+'</h3><p class="meta" style="margin:0">'+esc(L1.kind)+' · '+ms1.length+' names'+(isA?' · archived '+esc(L1.archived):'')+'</p>'+(isA?ms1.map(function(m){var p=byPid(m.pid);return p?'<div class="tline"><small>'+esc(m.status||m.product||'')+'</small><b>'+esc(p.n)+'</b></div>':''}).join(''):'')+'<div class="lbl">WhatsApp message</div><textarea id="lmsg" rows="6" placeholder="Hi kak [name] ..." style="width:100%;border-radius:12px;border:1px solid var(--line);background:var(--card2);padding:10px;font:inherit;color:var(--ink)">'+esc(L1.msg||'')+'</textarea><p class="meta" style="margin:0">Use [name] for their name. Leave empty to use the usual greeting.</p><button class="btn alt" id="lms" style="margin-top:0">Save message</button><button class="btn" id="lar" style="margin-top:0">'+(isA?'Reactivate':'Archive list')+'</button><button class="btn alt" data-close="1" style="margin-top:0">Close</button><p class="meta" style="margin:0">Archive deletes nothing. The data stays for reference and personal follow-ups still show in Today.</p>');
  mb.querySelector('#lms').onclick=function(){L1.msg=mb.querySelector('#lmsg').value.replace(/\r\n?/g,'\n').trim();saveX('lists');toast('Message saved for '+L1.name);haptic()};
  mb.querySelector('#lar').onclick=function(){L1.status=isA?'active':'archived';L1.archived=isA?'':isoOf(TD);saveX('lists');mb.remove();render(true);toastU(isA?'List is active again':'List archived',function(){L1.status=isA?'archived':'active';L1.archived=isA?isoOf(TD):'';saveX('lists');render(true)})};return}
 if(d.lmst||d.lmprod){var ky=(d.lmst||d.lmprod).split('|'),mm=mOf(ky[0],ky[1]);if(!mm)return;if(d.lmst)mm.status=STS[(STS.indexOf(mm.status||'Not yet')+1)%STS.length];else mm.product=PRODS[(PRODS.indexOf(mm.product||'')+1)%PRODS.length];saveX('listmembers');haptic(false);render(true);return}
 if(d.lmtick){var kt=d.lmtick.split('|'),lt=lById(kt[0]),mt=mOf(kt[0],kt[1]),pt=byPid(kt[1]);if(!lt||!mt||!pt)return;
  var lrow=el.closest('.task,.qrow');
  if(mDone(mt)){
   var hadT=mt.tid&&pt.raw&&TLOG.some(function(x){return x.id===mt.tid&&dIso(x.date)===isoOf(TD)});
   if(hadT)undoContact({r:pt.raw,prev:{lc:mt.plc||'',nd:mt.pnd||''},e:{id:mt.tid}});
   mt.done='';mt.doneDate='';mt.tid='';mt.plc='';mt.pnd='';saveX('listmembers');haptic(false);render(true);toast('Unticked '+pt.n);return}
  var lu2=null;
  if(!pt.raw){toast('Connect the Sheet first so it is saved');return}
  mt.done='1';mt.doneDate=isoOf(TD);mt.tid='';mt.plc='';mt.pnd='';
  if(pt.last!==0){lu2=contactDone(pt,{type:(isEv(lt)?'Invite: ':'List: ')+lt.name});if(lu2){mt.tid=lu2.e.id;mt.plc=lu2.prev.lc;mt.pnd=lu2.prev.nd}}
  if(isEv(lt)&&(!mt.status||mt.status==='Not yet'))mt.status='Invited';
  saveX('listmembers');
  lrow.classList.add('done','pop');burst(lrow.querySelector('.ck i'),false);haptic(false);
  setTimeout(function(){render(true);
   if(lu2)toastU(pt.n+' ticked and logged. Next '+dueTxt(lu2.next),function(){undoContact(lu2);mt.done='';mt.doneDate='';mt.tid='';mt.plc='';mt.pnd='';saveX('listmembers');render(true)});
   else toast(pt.n+' ticked on this list')},REDUCE?0:560);return}
 if(d.buy){var bp=people[d.buy];if(!bp)return;if(!bp.raw){toast('Connect the Sheet first so the purchase is saved');return}
  document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});
  var bb=sheet('<h3>Purchase: '+esc(bp.n)+'</h3><div class="lbl">What did they order?</div><textarea id="bo" rows="3" placeholder="e.g. 2 TRME, 1 RESET, toothpaste. Write it any way you like" autocomplete="off"></textarea><div class="lbl">Date</div><input id="bd" type="date" value="'+isoOf(TD)+'"><button class="btn" id="bs" style="margin-top:0">Save</button>');
  setTimeout(function(){var t=bb.querySelector('#bo');if(t)t.focus()},50);
  bb.querySelector('#bs').onclick=function(){var nm=bb.querySelector('#bo').value.trim().replace(/\s*\n\s*/g,', '),dv=bb.querySelector('#bd').value;if(!nm){toast('Write what they ordered first');return}if(!dv){toast('Pick a date first');return}
   PUR.push({id:'p'+Date.now().toString(36),pid:pid(bp),date:dv,product:nm,qty:'',days:'',gv:''});if(!bp.raw.lastOrder||dv>bp.raw.lastOrder)bp.raw.lastOrder=dv;savePeople();saveX('purchases');bb.remove();render(true);toast('Purchase logged');haptic()};return}
 if(d.pstage){var sp=people[d.pstage];if(!sp||!sp.raw){toast('Connect the Sheet first so the stage is saved');return}document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});
  var sb=sheet('<h3>Stage: '+esc(sp.n)+'</h3><div class="chips" style="flex-wrap:wrap">'+STAGES.map(function(g){return '<button class="chip" data-sg="'+g+'" aria-pressed="'+(g===sp.st)+'">'+g+'</button>'}).join('')+'</div><button class="btn alt" data-close="1" style="margin-top:0">Close</button>');
  sb.addEventListener('click',function(e){var c=e.target.closest('[data-sg]');if(!c)return;var ns=c.dataset.sg,old=sp.raw.stage;if(ns===old){sb.remove();return}sp.raw.stage=ns;savePeople();sb.remove();render(true);haptic();toastU(sp.n+' moved to '+ns,function(){sp.raw.stage=old;savePeople();render(true)})});return}
 if(d.edit){var ep=people[d.edit];if(!ep||!ep.raw)return;var wideEd=window.matchMedia&&window.matchMedia('(min-width:740px)').matches;document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});
  var eb=sheet('<h3>Contact: '+esc(ep.n)+'</h3>'+(wideEd?'<input id="enk" type="text" placeholder="Nickname for WhatsApp greeting" value="'+esc(ep.raw.nick||'')+'" autocomplete="off">':'')+'<input id="ep" type="tel" placeholder="WhatsApp number" value="'+esc(ep.raw.phone||'')+'" autocomplete="off"><input id="eig" type="text" placeholder="Instagram username" value="'+esc(ep.raw.ig||'')+'" autocomplete="off" autocapitalize="off"><input id="ee" type="email" placeholder="Email" value="'+esc(ep.raw.email||'')+'" autocomplete="off"><input id="eb" type="text" placeholder="Birthday, e.g. 24 November" value="'+esc(ep.raw.birthday||'')+'" autocomplete="off"><button class="btn" id="es" style="margin-top:0">Save</button>');
  eb.querySelector('#es').onclick=function(){var ph=eb.querySelector('#ep').value.trim(),em=eb.querySelector('#ee').value.trim();if(ph&&normPhone(ph).length<9){toast('Number looks incomplete. Enter the full number, e.g. 0812...');return}if(em&&!/^\S+@\S+\.\S+$/.test(em)){toast('The email format is not right');return}ep.raw.phone=ph;ep.raw.email=em;ep.raw.ig=normIg(eb.querySelector('#eig').value);ep.raw.birthday=eb.querySelector('#eb').value.trim();if(eb.querySelector('#enk'))ep.raw.nick=eb.querySelector('#enk').value.trim();savePeople();eb.remove();render(true);toast('Contact saved');haptic()};return}
 if(d.next){var pp=people[d.next];var nb=sheet('<h3>Follow-up '+esc(pp.n)+'</h3><div class="chips" style="flex-wrap:wrap"><button class="chip" data-nx="1">Tomorrow</button><button class="chip" data-nx="3">3 days</button><button class="chip" data-nx="7">Next week</button><button class="chip" data-nx="30">Next month</button></div><input id="nd" type="date" aria-label="Pick a date"><input id="nt2" type="text" placeholder="Next step (optional)" value="'+esc(pp.raw?pp.raw.nextAction||'':'')+'" autocomplete="off"><button class="btn" id="ns" style="margin-top:0">Save</button>');
  var pick=null;nb.addEventListener('click',function(e){var c=e.target.closest('[data-nx]');if(c){pick=TD+Number(c.dataset.nx);nb.querySelector('#nd').value=isoOf(pick);nb.querySelectorAll('[data-nx]').forEach(function(x){x.setAttribute('aria-pressed',x===c)})}});
  nb.querySelector('#ns').onclick=function(){var v=nb.querySelector('#nd').value;if(!v){toast('Pick a date first');return}if(pp.raw){pp.raw.nextDate=v;pp.raw.nextAction=nb.querySelector('#nt2').value.trim();savePeople()}nb.remove();render(true);toast('Follow-up saved');haptic()};return}
 if(d.jump){var idx=PITEMS.findIndex(function(x){return x.k==='l'&&x.l===d.jump});while(PSHOWN<=idx&&PSHOWN<PITEMS.length)appendChunk();var t2=document.getElementById('L'+d.jump);if(t2)t2.scrollIntoView({block:'start'});return}
 if(d.tt){teamTab=MTABS.indexOf(d.tt)>-1?d.tt:'Focus';render();return}
 if(d.mpick){monWheel();return}
 if(d.fpick){focPick();return}
 if(d.fp){var fmo=monMonth(),fs=(monSel(fmo)||[]).slice(),fi=fs.indexOf(d.fp);if(fi<0)fs.push(d.fp);else fs.splice(fi,1);focSet(fmo,fs);el.setAttribute('aria-pressed',fi<0);render(true);return}
 if(d.fretry){focPush(monMonth());toast('Trying again');return}
 if(d.rs){RIS.mo=d.rs;render(true);return}
 if(d.hs){histSel=d.hs;render(true);return}
 if(d.rm){RH.m=d.rm==='l'?'l':'g';rhSave();render(true);return}
 if(d.rmo){RH.mo=d.rmo;RH.open='';rhSave();render(true);return}
 if(d.rop){RH.open=RH.open===d.rop?'':d.rop;render(true);return}
 if(d.copy){var rt=reportText();if(rt.indexOf('No data yet')===0){toast('No team volume yet, report not copied');return}copy(rt,'Copied. Open WhatsApp and paste.');return}
 if(d.wa){var wq=String(d.wa).toLowerCase(),wp=people.filter(function(x){return String(x.n||'').toLowerCase().indexOf(wq)>=0&&x.phone&&x.phone.length>=9})[0];if(wp){var wl=document.createElement('a');wl.href='https://wa.me/'+wp.phone+'?text='+encodeURIComponent(greetFor(wp));wl.target='_blank';wl.rel='noopener';document.body.appendChild(wl);wl.click();wl.remove()}else toast('WhatsApp number for '+d.wa+' is not in the People tab');return}
 if(d.ct){ctSel=+d.ct;plSel='';render(true);if(wide())ctSheet();return}
 if(d.cmove){var c=ctById(ctSel);c.st=d.cmove;saveCt();haptic();render(true);if(document.querySelector('.ctsheet'))ctSheet();toast('Moved to '+d.cmove);return}
 if(d.cv){ctView=d.cv;render();return}
 if(d.idea){var v=$('#idea').value.trim();if(!v){toast('Write the idea first');return}if(CFG.url){CT.push({id:Date.now(),t:v,type:'Reel',pillar:'',st:'Idea'});saveCt();render(true);toast('Idea saved')}else{toast('Not connected to the Sheet, idea not saved');return}haptic();if($('#idea'))$('#idea').value='';return}
 if(d.gotab){tab=d.gotab;if(tab==='content')pullPipeline();render();return}
 if(d.act==='rcn'){tab='work';collapsed.rcn=false;render();setTimeout(function(){var l=document.querySelector('[data-fold="rcn"]');l&&l.scrollIntoView({behavior:'smooth',block:'start'})},150);return}
 if(d.act==='m1'||d.act==='m2'){var q=d.act==='m1'?'.gpb.late':'.nodate';var go=function(){var l=document.querySelector(q);l&&l.scrollIntoView({behavior:'smooth',block:'center'})};if(tab!=='today'){tab='today';render();setTimeout(go,150)}else go();return}
  if(d.act==='m3'){toast('Tomorrow has '+tasks.filter(function(x){return x.day===TD+1}).length+' items');return}
 if(d.act==='menu'){var si=syncInfo();var sm=sheet('<h3>Settings</h3><div class="syrow" data-s="'+si.s+'"><i></i><span>'+esc(si.t)+'</span></div>'+(si.s==='err'?'<button class="btn alt" id="syretry" style="margin-top:6px">Try again</button>':'')+(si.code?'<button class="btn alt" data-close="1" data-sync="1" style="margin-top:6px">Re-enter secret code</button>':'')+'<div class="lbl">Appearance</div><div class="chips"><button class="chip" data-theme-set="auto">Auto</button><button class="chip" data-theme-set="light">Light</button><button class="chip" data-theme-set="dark">Dark</button></div><div class="lbl">Sync</div><button class="btn alt" data-close="1" data-sync="1" style="margin-top:10px">'+(CFG.url?'Set up sync':'Connect Google Sheet')+'</button>');sm.querySelectorAll('[data-theme-set]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.themeSet===theme)});var sr=sm.querySelector('#syretry');if(sr)sr.onclick=function(){sm.remove();toast('Trying again...');pullTasks()};return}
});
