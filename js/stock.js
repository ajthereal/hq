/* ---------- Stock: pickups from Nu Skin and handovers to customers. The log lives in its own Sheet (Apps Script: stocklog, stockadd) ---------- */
/*STK-LOGIC-START*/
function stkIds(s){var out=[],m=String(s||'').match(/(?:IN|ORD)-\d+/gi);if(m)m.forEach(function(x){out.push(x.toUpperCase())});return out}
function stkClosed(notes){var out=[],re=/closes\s+((?:(?:IN|ORD)-\d+(?:\s*(?:,|and|&|\+)\s*)?)+)/gi,m;while((m=re.exec(String(notes||'')))){stkIds(m[1]).forEach(function(x){out.push(x)})}return out}
function stkSuper(notes){var out=[],re=/(?:updates|split of)\s+(IN-\d+)/gi,m;while((m=re.exec(String(notes||'')))){out.push(m[1].toUpperCase())}return out}
function stkDayNum(s){var m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?Math.floor(Date.UTC(+m[1],+m[2]-1,+m[3])/864e5):null}
/* Open items: IN rows that no later IN replaces (updates / Split of) and no OUT closes. today = yyyy-MM-dd */
function stkOpen(rows,today){
 var gone={},t=stkDayNum(today);
 rows.forEach(function(r){var ty=String(r['Type']||'').toUpperCase();
  if(ty==='IN')stkSuper(r['Notes']).forEach(function(id){gone[id]=1});
  if(ty==='OUT')stkClosed(r['Notes']).forEach(function(id){gone[id]=1})});
 /* ORD ids are closed by a later IN or OUT row, handled in stkOrders. Only IN ids matter here */
 var out=[];
 rows.forEach(function(r){if(String(r['Type']||'').toUpperCase()!=='IN')return;var id=String(r['Entry ID']||'').trim().toUpperCase();if(!id||gone[id])return;
  var d=stkDayNum(r['Date']);
  out.push({id:id,date:String(r['Date']||'').slice(0,10),customer:String(r['Customer']||'').trim(),items:String(r['Items']||''),invoice:String(r['Invoice']||''),via:String(r['Ordered via']||''),photo:String(r['Photo link']||''),notes:String(r['Notes']||''),days:d==null||t==null?0:Math.max(0,t-d)})});
 return out}
/* "Nu Skin Alam Sutera" is the old name of WIC Alam Sutera. Old rows are never edited, only shown with the new name */
function stkPlace(p){p=String(p||'').trim();return /^nu skin alam sutera$/i.test(p)?'WIC Alam Sutera':p}
/* Open orders: ORDER rows that no later row closes (Notes "closes ORD-xxx"). mode: pickup | home | client */
function stkOrders(rows,today){
 var done={},t=stkDayNum(today),out=[];
 rows.forEach(function(r){var ty=String(r['Type']||'').toUpperCase();if(ty==='IN'||ty==='OUT')stkClosed(r['Notes']).forEach(function(id){if(/^ORD-/.test(id))done[id]=1})});
 rows.forEach(function(r){if(String(r['Type']||'').toUpperCase()!=='ORDER')return;var id=String(r['Entry ID']||'').trim().toUpperCase();if(!id||done[id])return;
  var loc=String(r['Location']||'').trim(),dl=/^delivery/i.test(loc),cl=/client/i.test(loc),d=stkDayNum(r['Date']);
  out.push({id:id,date:String(r['Date']||'').slice(0,10),customer:String(r['Customer']||'').trim(),items:String(r['Items']||''),invoice:String(r['Invoice']||''),via:String(r['Ordered via']||''),photo:String(r['Photo link']||''),notes:String(r['Notes']||''),
   mode:dl?(cl?'client':'home'):'pickup',place:dl?(cl?'Client direct':'My home'):stkPlace(loc),days:d==null||t==null?0:Math.max(0,t-d)})});
 return out}
/* Splits open orders into the two waiting groups */
function stkStages(rows,today){var o=stkOrders(rows,today);return{pickup:o.filter(function(x){return x.mode==='pickup'}),delivery:o.filter(function(x){return x.mode!=='pickup'}),handover:stkOpen(rows,today).filter(function(x){return x.customer}),instock:stkOpen(rows,today).filter(function(x){return !x.customer})}}
/* Groups by customer (case-insensitive), the customer waiting longest first, items oldest first */
function stkGroups(open){
 var m={},order=[];
 open.forEach(function(x){var k=x.customer.toLowerCase();if(!m[k]){m[k]={name:x.customer||'My stock',list:[],max:0};order.push(k)}m[k].list.push(x);if(x.days>m[k].max)m[k].max=x.days});
 var g=order.map(function(k){return m[k]});
 g.forEach(function(x){x.list.sort(function(a,b){return b.days-a.days||(a.id<b.id?-1:1)})});
 g.sort(function(a,b){return b.max-a.max||(a.name.toLowerCase()<b.name.toLowerCase()?-1:1)});
 return g}
/* The n most recent distinct item texts from IN rows (newest first) */
function stkRecent(rows,n){
 var seen={},out=[],i,L=rows.filter(function(r){var t=String(r['Type']||'').toUpperCase();return t==='IN'||t==='ORDER'});
 L=L.slice().sort(function(a,b){var x=String(a['Logged at']||a['Date']||''),y=String(b['Logged at']||b['Date']||'');return x<y?1:x>y?-1:0});
 for(i=0;i<L.length&&out.length<n;i++){var it=String(L[i]['Items']||'').trim(),k=it.toLowerCase();if(!it||seen[k])continue;seen[k]=1;out.push(it)}
 return out}
function stkNames(rows,extra){
 var seen={},out=[];
 rows.forEach(function(r){var c=String(r['Customer']||'').trim(),k=c.toLowerCase();if(c&&!seen[k]){seen[k]=1;out.push(c)}});
 (extra||[]).forEach(function(c){c=String(c||'').trim();var k=c.toLowerCase();if(c&&!seen[k]){seen[k]=1;out.push(c)}});
 return out.sort(function(a,b){return a.toLowerCase()<b.toLowerCase()?-1:1})}
/*STK-LOGIC-END*/
var STK={rows:[],err:'',loaded:false,t:0};
try{var _sk=JSON.parse(localStorage.getItem('hq-stock')||'null');if(_sk&&_sk.length){STK.rows=_sk;STK.loaded=true}}catch(e){}
function stkSave(){try{localStorage.setItem('hq-stock',JSON.stringify(STK.rows.slice(-400)))}catch(e){}}
function stkPull(force){if(!CFG.url)return;if(!force&&Date.now()-STK.t<45000)return;STK.t=Date.now();
 getTab('stocklog').then(function(j){
  if(j&&j.rows){STK.rows=j.rows;STK.loaded=true;STK.err='';stkSave()}
  else STK.err=j&&j.error==='token'?'The secret code does not match, so the stock log could not be read.':j&&j.error==='server'?'The Sheet could not be read'+(j.message?': '+String(j.message).slice(0,90):'')+'.':'Apps Script is out of date, so the stock log could not be read. Paste the latest apps-script.gs, then Deploy, Manage deployments, Edit, New version.';
  if(!document.querySelector('.sheet-bg')&&(tab==='stock'||tab==='more'))render(true)}).catch(function(){STK.err='Could not reach your Sheet. '+(STK.loaded?'These are the last entries saved on this device.':'Check your connection and try again.');STK.t=0;if(!document.querySelector('.sheet-bg')&&tab==='stock')render(true)})}
function stkSub(){if(!CFG.url)return 'Connect the Sheet first';if(!STK.loaded)return 'Picked up and handed over';var g=stkStages(STK.rows,isoOf(TD)),n=g.pickup.length+g.delivery.length+g.handover.length;return n?n+' waiting':'Nothing waiting'}
function stkErr(j,what){if(!j)return 'No answer from the Sheet. '+what+' was not saved.';if(j.error==='bad-request'&&j.message)return String(j.message)+'. '+what+' was not saved.';if(j.error==='not-found'&&j.message)return String(j.message)+'. '+what+' was not saved.';return actErr(j,what)}
function stkDays(n){return n===0?'today':n===1?'1 day':n+' days'}
function stkRow(x,btn){
 return '<div class="stk-r"><div class="stk-t"><b>'+esc(x.items)+'</b><small>'+esc((x.invoice?x.invoice+' · ':'')+dLab(x.date)+' · '+x.id)+'</small></div><span class="stk-d'+(x.days>=7?' old':'')+'">'+stkDays(x.days)+'</span><div class="stk-a">'+(x.photo?'<a class="chip" href="'+esc(x.photo)+'" target="_blank" rel="noopener">Photo</a>':'')+btn+'</div></div>'}
/* One waiting group: title, then customers. sub(x) gives the small place label, btn(x) the action button */
function stkGroup(title,list,empty,sub,btn,ico){
 var h='<div class="gp"><span class="gpb aft">'+ic(ico||'inbox',16)+title+' <em>'+list.length+'</em></span></div>';
 if(!list.length)return h+'<p class="note" style="margin:0 4px 6px">'+esc(empty)+'</p>';
 stkGroups(list).forEach(function(g){
  h+='<div class="stk-c"><b>'+esc(g.name)+'</b><span class="meta">'+g.list.length+(g.list.length===1?' item':' items')+'</span></div><div class="list">'+g.list.map(function(x){var sb=sub(x);return stkRow(sb?Object.assign({},x,{invoice:(x.invoice?x.invoice+' · ':'')+sb}):x,btn(x))}).join('')+'</div>'});
 return h}
var STKQ='';
function stkHit(a){var q=STKQ.trim().toLowerCase();return !q||a.join(' ').toLowerCase().indexOf(q)>-1}
function stkBody(){
 var S=stkStages(STK.rows,isoOf(TD)),h='',F=function(l){return l.filter(function(x){return stkHit([x.items,x.customer,x.invoice,x.id,x.notes])})};
 h+=stkGroup('Waiting for pickup',F(S.pickup),'No orders waiting at Nu Skin.',function(x){return x.place},function(x){return '<button class="chip stk-go" data-stk="pick:'+esc(x.id)+'">Picked up</button>'},'clock');
 h+=stkGroup('Waiting for delivery',F(S.delivery),'No deliveries on the way.',function(x){return x.place},function(x){return '<button class="chip stk-go" data-stk="arr:'+esc(x.id)+'">Arrived</button>'},'plane');
 h+=stkGroup('Waiting for handover',F(S.handover),(STKQ?'Nothing matches.':'Everything picked up has been handed over.'),function(x){return ''},function(x){return '<button class="chip stk-go" data-stk="out:'+esc(x.id)+'">Handed over</button>'},'inbox');
 h+=stkGroup('In stock',F(S.instock),'No loose stock logged.',function(x){return ''},function(x){return '<button class="chip stk-go" data-stk="out:'+esc(x.id)+'">Handed over</button>'},'inbox');
 var H=STK.rows.filter(function(r){return stkHit([r['Items'],r['Customer'],r['Invoice'],r['Entry ID'],r['Notes']])}).slice().sort(function(a,b){var x=String(a['Logged at']||''),y=String(b['Logged at']||'');return x<y?1:x>y?-1:0}).slice(0,30);
 h+='<div class="gp"><span class="gpb nod">'+ic('clock',16)+'History <em>'+H.length+'</em></span></div>';
 h+=H.length?'<div class="list">'+H.map(function(r){var ty=String(r['Type']).toUpperCase(),out=ty==='OUT',ord=ty==='ORDER',loc=stkPlace(r['Location']);
  return '<div class="stk-r"><span class="stk-ty '+(out?'o':ord?'d':'i')+'">'+(ord?'ORDER':out?'OUT':'IN')+'</span><div class="stk-t"><b>'+esc(r['Customer']||'')+'</b><small>'+esc(r['Items']||'')+'</small><small>'+esc(dLab(r['Date'])+(loc?' · '+loc:'')+' · '+(r['Entry ID']||''))+'</small></div>'+(r['Photo link']?'<a class="chip" href="'+esc(r['Photo link'])+'" target="_blank" rel="noopener">Photo</a>':'')+'</div>'}).join('')+'</div>':'<p class="note">No entries yet.</p>';
 return h}
function stockPage(){
 var top='<div class="top"><div class="stats"><span style="color:var(--mute)">Nu Skin orders and pickups</span></div><div class="capsule"><button data-act="menu" aria-label="Menu">'+ic('dots',20)+'</button><button data-stk="order" aria-label="New order">'+ic('plus',22)+'</button></div></div><div class="hrow"><h1>Stock</h1></div>';
 if(!CFG.url)return top+'<p class="note">Connect the Sheet first in Sync.</p>';
 var h=top;
 if(STK.err)h+='<div class="flag" style="margin:6px 0">'+esc(STK.err)+'</div>';
 if(!STK.loaded)return h+'<div class="missed"><b>Loading the stock log</b><p class="meta" style="margin:6px 0 0">If this stays empty, check your connection.</p><button class="btn" data-stk="order">+ New order</button></div>';
 var S=null;
 h+='<div class="stk-new"><button class="btn" data-stk="order" style="margin:0">+ New order</button><button class="chip" data-stk="in">+ Stock in (already picked up)</button></div>';
 h+='<div class="search" style="position:static;padding:0 0 10px"><label>'+ic('search',18)+'<input id="sq" type="search" placeholder="Search items, names, invoice" autocomplete="off" value="'+esc(STKQ)+'"></label></div><div id="stkbody">'+stkBody()+'</div>';
 return h+'<p class="meta gfoot"><button class="chip" data-stk="pull">Refresh</button></p>'}
/* Resizes on the device: longest side 1600px, JPEG 0.8. Resolves {name,mime,base64,kb} */
function stkPhoto(file,name){return new Promise(function(res,rej){
 var u=URL.createObjectURL(file),im=new Image();
 im.onload=function(){var w=im.naturalWidth,h=im.naturalHeight,k=Math.min(1,1600/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
  var d=c.toDataURL('image/jpeg',0.8),b=d.slice(d.indexOf(',')+1);res({name:name,mime:'image/jpeg',base64:b,kb:Math.round(b.length*0.75/1024)})};
 im.onerror=function(){URL.revokeObjectURL(u);rej(new Error('The photo could not be opened'))};im.src=u})}
/* o.kind: 'order' (new order), 'in' (default, stock in), 'out' (handover, o.closes = IN id), 'client' (delivered straight to the client, o.closes = ORD id).
   An IN with o.closesOrd closes that order (pickup or home delivery) */
function stkForm(o){
 o=o||{};var kind=o.kind||(o.type==='OUT'?'out':'in'),out=kind==='out'||kind==='client',ord=kind==='order',photo=null,busy=false,mode='pickup',place='Jakarta Showcase';
 var names=stkNames(STK.rows,(typeof people!=='undefined'?people:[]).map(function(p){return p.n})),rec=out?[]:stkRecent(STK.rows,8);
 var title=ord?'New order':kind==='client'?'Delivered to client':out?'Handed over':o.closesOrd?(o.home?'Arrived home':'Picked up'):'Stock in (already picked up)';
 var cl=o.closes||o.closesOrd;
 var s=sheet('<h3>'+title+'</h3>'+(cl?'<p class="meta" style="margin:0">This closes '+esc(cl)+'.</p>':'')+
  (ord?'<div class="seg" style="margin-top:0"><button class="chip" aria-pressed="true" data-md="pickup">Pickup at Nu Skin</button><button class="chip" data-md="delivery">Delivery</button></div><div class="lbl" id="sml">Pickup place</div><div class="chips" id="spl" style="flex-wrap:wrap"></div>':'')+
  '<div class="lbl">Date</div><input id="sd" type="date" value="'+isoOf(TD)+'">'+
  '<div class="lbl">Invoice</div><input id="si" type="text" placeholder="Invoice number" autocomplete="off" value="'+esc(o.invoice||'')+'">'+
  '<div class="lbl">Customer</div><input id="sc" type="text" list="stkcl" placeholder="Name" autocomplete="off" value="'+esc(o.customer||'')+'"><datalist id="stkcl">'+names.map(function(n){return '<option value="'+esc(n)+'">'}).join('')+'</datalist>'+
  (out?'':'<div class="lbl">Ordered via (optional)</div><input id="sv" type="text" placeholder="WhatsApp, event, Nu Skin app" autocomplete="off" value="'+esc(o.via||'')+'">')+
  '<div class="lbl">Items</div><input id="st" type="text" placeholder="2 TrimShake vanilla" autocomplete="off" value="'+esc(o.items||'')+'">'+
  (rec.length?'<div class="chips" style="flex-wrap:wrap">'+rec.map(function(x,i){return '<button class="chip" data-rec="'+i+'" style="min-height:36px">'+esc(x.length>34?x.slice(0,33)+'…':x)+'</button>'}).join('')+'</div>':'')+
  (kind==='in'||kind==='in-order'||(!out&&!ord)?'<div class="lbl">Location</div><input id="sl" type="text" autocomplete="off" value="'+esc(o.location||'WIC Alam Sutera')+'">':'')+
  '<div class="lbl">Notes</div><input id="sn" type="text" placeholder="Optional" autocomplete="off">'+
  (ord?'':'<div class="lbl">Photo (optional)</div><input id="sp" type="file" accept="image/*" capture="environment"><p class="meta" id="spm" style="margin:0"></p>')+
  '<div class="flag stkerr" style="margin:0" hidden></div><button class="btn" id="ss" style="margin-top:0">Save</button><button class="btn alt" data-close="1" style="margin-top:0">Cancel</button>');
 var $s=function(q){return s.querySelector(q)},err=function(m){var e=$s('.stkerr');e.textContent=m;e.hidden=!m};
 var PL={pickup:[['Jakarta Showcase','Jakarta Showcase'],['WIC Alam Sutera','WIC Alam Sutera']],delivery:[['Delivery: my home','My home'],['Delivery: client direct','Client direct']]};
 function drawPl(){if(!ord)return;$s('#sml').textContent=mode==='pickup'?'Pickup place':'Deliver to';$s('#spl').innerHTML=PL[mode].map(function(p){return '<button class="chip" aria-pressed="'+(p[0]===place)+'" data-pl="'+esc(p[0])+'">'+esc(p[1])+'</button>'}).join('');
  [].forEach.call(s.querySelectorAll('[data-md]'),function(b){b.setAttribute('aria-pressed',b.dataset.md===mode)})}
 drawPl();
 s.addEventListener('click',function(e){var m=e.target.closest('[data-md]');if(m){mode=m.dataset.md;place=PL[mode][0][0];drawPl();return}
  var p=e.target.closest('[data-pl]');if(p){place=p.dataset.pl;drawPl();return}
  var c=e.target.closest('[data-rec]');if(!c)return;var t=rec[+c.dataset.rec],f=$s('#st');f.value=f.value.trim()?f.value.trim().replace(/[,\s]+$/,'')+', '+t:t});
 var tyName=ord?'ORDER':out?'OUT':'IN';
 if($s('#sp'))$s('#sp').onchange=function(){var f=this.files&&this.files[0];photo=null;if(!f){$s('#spm').textContent='';return}$s('#spm').textContent='Getting the photo ready...';
  var d=$s('#sd').value||isoOf(TD),inv=$s('#si').value.trim()||'stock';
  stkPhoto(f,d+' '+tyName+' '+inv.replace(/[\\\/:*?"<>|]+/g,'-')+'.jpg').then(function(p){photo=p;$s('#spm').textContent='Photo ready, '+p.kb+' KB'}).catch(function(x){photo=null;$s('#spm').textContent='';err(String(x&&x.message||x).slice(0,100)+'. You can save without a photo.')})};
 $s('#ss').onclick=function(){if(busy)return;err('');
  var v=function(q){var e=$s(q);return e?e.value.trim():''},d=v('#sd'),cu=v('#sc'),it=v('#st');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)){err('Pick a date');return}if(!cu){err('Write the customer name');return}if(!it){err('Write the items');return}
  if(!CFG.url){err('Connect the Sheet first in Sync. Nothing was saved.');return}
  var inv=v('#si');if(photo)photo.name=d+' '+tyName+' '+(inv||'stock').replace(/[\\\/:*?"<>|]+/g,'-')+'.jpg';
  var loc=ord?place:kind==='client'?'Delivery: client direct':out?'':v('#sl');
  var body={action:'stockadd',type:tyName,date:d,invoice:inv,customer:cu,orderedVia:v('#sv'),items:it,location:loc,notes:v('#sn')};
  if(out)body.closes=o.closes;else if(o.closesOrd)body.closes=o.closesOrd;
  if(photo)body.photo={name:photo.name,mime:photo.mime,base64:photo.base64};
  busy=true;var b=this;b.disabled=true;b.textContent=photo?'Saving with photo...':'Saving...';
  postAct(body).then(function(j){busy=false;
   if(j&&j.ok){s.remove();toast('Saved '+j.id);haptic(true);STK.rows.push(j.row);STK.loaded=true;stkSave();if(tab==='stock')render(true);stkPull(true)}
   else{b.disabled=false;b.textContent='Save';err(stkErr(j,'The entry'))}
  }).catch(function(){busy=false;b.disabled=false;b.textContent='Save';err('Could not reach the Sheet. The entry may not have been saved. Check History before you try again.');stkPull(true)})}}
