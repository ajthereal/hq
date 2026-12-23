/* ---------- Stock: where every Nu Skin item is and who it belongs to. Data: stock Sheet tabs Products and Moves (Apps Script: stockv2, stockmove). The old Log tab stays in the Sheet as history ---------- */
/*STK-LOGIC-START*/
var STKPL={rack:1,owed:1,lent:1,onway:1};
var STKGROUPS=['TRME','Supplements','Skin','Other'];
var STKMON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function stkN(s){return String(s==null?'':s).trim().toLowerCase()}
function stkQty(v){var n=parseInt(v,10);return isNaN(n)?0:n}
function stkMonth(s){var m=String(s||'').match(/^(\d{4})-(\d{2})/);return m?m[1]+'-'+m[2]:''}
function stkDayNum(s){var m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?Math.floor(Date.UTC(+m[1],+m[2]-1,+m[3])/864e5):null}
function stkDaysSince(since,today){var a=stkDayNum(since),b=stkDayNum(today);return a==null||b==null?0:Math.max(0,b-a)}
function stkMonLab(e){var m=stkMonth(e);return m?STKMON[+m.slice(5)-1]+' '+m.slice(0,4):'No expiry'}
function stkAddMonths(ym,n){var y=+ym.slice(0,4),m=+ym.slice(5,7)-1+n;y+=Math.floor(m/12);m=((m%12)+12)%12;return y+'-'+('0'+(m+1)).slice(-2)}
/* red = expired (month before this month), amber = expires within 6 months */
function stkFlag(exp,today){exp=stkMonth(exp);if(!exp)return '';var cm=String(today).slice(0,7);if(exp<cm)return 'red';if(exp<=stkAddMonths(cm,6))return 'amber';return ''}
function stkExpCmp(a,b){a=stkMonth(a);b=stkMonth(b);if(a===b)return 0;if(!a)return 1;if(!b)return -1;return a<b?-1:1}
function stkActive(p){return stkN(p&&p.Active)!=='no'}
function stkFind(prods,name){var k=stkN(name),i;for(i=0;i<prods.length;i++)if(stkN(prods[i].Name)===k)return prods[i];return null}
/* Balances. One move subtracts Qty from its From and adds it to its To, only for rack, owed, lent and onway.
   rack is kept per product and expiry month, the others per person and product. since = oldest date still open */
function stkAdd(st,pl,mv,d){
 var p=String(mv.Product||'').trim(),per=String(mv.Person||'').trim(),ex=stkMonth(mv.Expiry),k=pl==='rack'?'rack|'+stkN(p)+'|'+ex:pl+'|'+stkN(per)+'|'+stkN(p),e=st.map[k];
 if(!e){e=st.map[k]={place:pl,product:p,person:pl==='rack'?'':per,expiry:pl==='rack'?ex:'',qty:0,adds:[],plc:''};st.list.push(e)}
 e.qty+=d;
 if(d>0){e.adds.push({d:String(mv.Date||'').slice(0,10),q:d});if(pl==='onway')e.plc=String(mv.Place||'')}
 else{var r=-d;while(r>0&&e.adds.length){if(e.adds[0].q<=r){r-=e.adds[0].q;e.adds.shift()}else{e.adds[0].q-=r;r=0}}}}
function stkApply(st,mv){var q=stkQty(mv.Qty),f=stkN(mv.From),t=stkN(mv.To);if(STKPL[f])stkAdd(st,f,mv,-q);if(STKPL[t])stkAdd(st,t,mv,q)}
function stkBal(moves){var st={map:{},list:[]};(moves||[]).forEach(function(m){stkApply(st,m)});
 return st.list.filter(function(e){return e.qty!==0}).map(function(e){return{place:e.place,person:e.person,product:e.product,expiry:e.expiry,qty:e.qty,since:e.adds.length?e.adds[0].d:'',plc:e.plc}})}
/* Rack per product: total, batches (earliest expiry first, no expiry last), worst flag */
function stkRackList(bal,prods,today){
 var m={},o=[];
 bal.forEach(function(l){if(l.place!=='rack'||l.qty<=0)return;var k=stkN(l.product),e=m[k];
  if(!e){var p=stkFind(prods,l.product);e=m[k]={product:p?p.Name:l.product,group:p&&p.Group?String(p.Group).trim():'Other',total:0,batches:[],flag:''};o.push(e)}
  e.total+=l.qty;e.batches.push({expiry:l.expiry,qty:l.qty,flag:stkFlag(l.expiry,today)})});
 o.forEach(function(e){e.batches.sort(function(a,b){return stkExpCmp(a.expiry,b.expiry)});
  e.flag=e.batches.some(function(b){return b.flag==='red'})?'red':e.batches.some(function(b){return b.flag==='amber'})?'amber':''});
 return o}
/* Shelves by Products.Group, in the order TRME, Supplements, Skin, Other, then any other group. Inside a shelf the Products tab order */
function stkShelves(rack,prods){
 var idx=function(n){var k=stkN(n),i;for(i=0;i<prods.length;i++)if(stkN(prods[i].Name)===k)return i;return 9999},g={},order=[];
 rack.forEach(function(e){var k=e.group;if(!g[k]){g[k]=[];order.push(k)}g[k].push(e)});
 order.sort(function(a,b){var x=STKGROUPS.indexOf(a),y=STKGROUPS.indexOf(b);x=x<0?99:x;y=y<0?99:y;return x-y||(a<b?-1:1)});
 return order.map(function(k){return{group:k,items:g[k].sort(function(a,b){return idx(a.product)-idx(b.product)||(a.product<b.product?-1:1)})}})}
function stkStrip(rack){var s=0,x=0;rack.forEach(function(e){if(e.batches.some(function(b){return b.flag==='amber'}))s++;if(e.batches.some(function(b){return b.flag==='red'}))x++});return{soon:s,expired:x}}
/* FEFO: take qty from the rack, earliest expiry first, split across batches. short = what the rack cannot cover */
function stkFefo(bal,product,qty){
 var k=stkN(product),b=bal.filter(function(l){return l.place==='rack'&&stkN(l.product)===k&&l.qty>0}).sort(function(x,y){return stkExpCmp(x.expiry,y.expiry)}),picks=[],r=qty,i;
 for(i=0;i<b.length&&r>0;i++){var t=Math.min(b[i].qty,r);picks.push({expiry:b[i].expiry,qty:t});r-=t}
 return{picks:picks,short:r}}
function stkRackQty(bal,product){var k=stkN(product),n=0;bal.forEach(function(l){if(l.place==='rack'&&stkN(l.product)===k&&l.qty>0)n+=l.qty});return n}
/* "6 TRME Reset · 1 Liquid Body Bar" */
function stkSummary(lines){var m={},o=[];lines.forEach(function(l){var k=stkN(l.product);if(!m[k]){m[k]={product:l.product,qty:0};o.push(m[k])}m[k].qty+=l.qty});return o.map(function(e){return e.qty+' '+e.product}).join(' · ')}
/* People with something owed, lent or on the way: oldest first. A blank person (onway only) is "For me" */
function stkGroupsBy(bal,place,today){
 var m={},o=[];
 bal.forEach(function(l){if(l.place!==place||l.qty<=0)return;var k=stkN(l.person),g=m[k];if(!g){g=m[k]={person:l.person,key:k,lines:[],since:'',plc:[]};o.push(g)}
  g.lines.push(l);if(l.since&&(!g.since||l.since<g.since))g.since=l.since;if(l.plc&&g.plc.indexOf(l.plc)<0)g.plc.push(l.plc)});
 o.forEach(function(g){g.days=stkDaysSince(g.since,today);g.label=g.person||'For me';g.place=g.plc.join(' · ');g.text=stkSummary(g.lines)});
 return o.sort(function(a,b){var x=a.since||'9999',y=b.since||'9999';return x<y?-1:x>y?1:(a.label.toLowerCase()<b.label.toLowerCase()?-1:1)})}
/* "1 TRME JumpStart; 6 TrimShake*" -> [{qty,name,pick}] */
function stkParseContents(s){return String(s||'').split(/[;\n]/).map(function(p){return p.trim()}).filter(Boolean).map(function(p){var m=p.match(/^(\d+)\s*[x×]?\s+(.+)$/i);if(!m)return null;var nm=m[2].trim(),star=/\*+$/.test(nm);if(star)nm=nm.replace(/\*+$/,'').trim();return{qty:+m[1],name:nm,pick:star}}).filter(Boolean)}
/* Expands a set into lines. A name ending in * picks a flavour from the Swap group of that name, vanilla by default */
function stkExpand(set,prods){
 return stkParseContents(set.Contents).map(function(c){
  if(c.pick){var cand=prods.filter(function(p){return stkActive(p)&&stkN(p.Swap)===stkN(c.name)}),d=cand.filter(function(p){return /vanilla/i.test(p.Name)})[0]||cand[0];
   if(d)return{product:d.Name,qty:c.qty,expiry:'',swap:c.name};return{product:c.name,qty:c.qty,expiry:'',swap:'',missing:true}}
  var p=stkFind(prods,c.name);return{product:p?p.Name:c.name,qty:c.qty,expiry:'',swap:'',missing:!p}})}
/* Rack to out/lent/owed with FEFO. lines [{product,qty}]. Returns {lines:[{product,qty,expiry,from,to}], short:[{product,left}]} */
function stkFromRack(bal,lines,to){
 var out=[],short=[],m={},o=[];
 lines.forEach(function(l){var k=stkN(l.product);if(!m[k]){m[k]={product:l.product,qty:0};o.push(m[k])}m[k].qty+=l.qty});
 o.forEach(function(l){var f=stkFefo(bal,l.product,l.qty);f.picks.forEach(function(p){out.push({product:l.product,qty:p.qty,expiry:p.expiry,from:'rack',to:to})});if(f.short>0)short.push({product:l.product,left:l.qty-f.short})});
 return{lines:out,short:short}}
/* Returned from lent. lines [{product,orig,qty,expiry}]. Same product: lent to rack. Other flavour: lent to out for the original, return to rack for the new one */
function stkReturnLines(lines){
 var out=[];lines.forEach(function(l){
  if(stkN(l.product)===stkN(l.orig||l.product))out.push({product:l.product,qty:l.qty,expiry:l.expiry||'',from:'lent',to:'rack'});
  else{out.push({product:l.orig,qty:l.qty,expiry:'',from:'lent',to:'out'});out.push({product:l.product,qty:l.qty,expiry:l.expiry||'',from:'return',to:'rack'})}});
 return out}
/* Owed list changed: less goes back to the rack (owed to rack), more comes from the rack (rack to owed, FEFO) */
function stkChangeLines(before,after,bal,retExp){
 var b={},a={},keys=[],names={},out=[],add=[];
 before.forEach(function(l){var k=stkN(l.product);b[k]=(b[k]||0)+l.qty;names[k]=l.product;if(keys.indexOf(k)<0)keys.push(k)});
 after.forEach(function(l){var k=stkN(l.product);a[k]=(a[k]||0)+l.qty;if(!names[k])names[k]=l.product;if(keys.indexOf(k)<0)keys.push(k)});
 keys.forEach(function(k){var d=(a[k]||0)-(b[k]||0);if(d<0)out.push({product:names[k],qty:-d,expiry:retExp||'',from:'owed',to:'rack'});else if(d>0)add.push({product:names[k],qty:d})});
 var f=stkFromRack(bal,add,'owed');
 return{lines:out.concat(f.lines),short:f.short,back:out.map(function(l){return{product:l.product,qty:l.qty}}),more:add}}
/* Stock count of one product. cur = [{expiry,qty}] on the rack now, fin = [{expiry,qty}] counted (same month adds up) */
function stkCountLines(product,cur,fin){
 var c={},f={},keys=[];
 cur.forEach(function(x){var k=stkMonth(x.expiry);c[k]=(c[k]||0)+x.qty;if(keys.indexOf(k)<0)keys.push(k)});
 fin.forEach(function(x){var k=stkMonth(x.expiry);f[k]=(f[k]||0)+x.qty;if(keys.indexOf(k)<0)keys.push(k)});
 var out=[];keys.forEach(function(k){var d=(f[k]||0)-(c[k]||0);if(d<0)out.push({product:product,qty:-d,expiry:k,from:'rack',to:'count'});else if(d>0)out.push({product:product,qty:d,expiry:k,from:'count',to:'rack'})});
 return out}
/* What is still owed after handing over: owed lines minus the entered lines */
function stkStill(owed,entered){var e={};entered.forEach(function(l){var k=stkN(l.product);e[k]=(e[k]||0)+l.qty});
 return stkSummary(owed.map(function(l){return{product:l.product,qty:l.qty-(e[stkN(l.product)]||0)}}).filter(function(l){return l.qty>0}))}
/* Last n batches from Moves, newest first. Lines of one batch share the Batch id */
function stkBatches(moves,n){
 var m={},o=[];
 moves.forEach(function(r,i){var id=String(r['Batch']||'').trim()||('row'+i),b=m[id];
  if(!b){b=m[id]={id:r['Batch']||'',date:String(r['Date']||'').slice(0,10),action:stkN(r['Action']),person:String(r['Person']||''),place:String(r['Place']||''),ref:String(r['Ref']||''),photo:String(r['Photo link']||''),notes:String(r['Notes']||''),lines:[],idx:i};o.push(b)}
  b.idx=i;if(!b.photo&&r['Photo link'])b.photo=String(r['Photo link']);b.lines.push(r)});
 o.sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:b.idx-a.idx});
 return o.slice(0,n).map(function(b){b.text=stkBatchText(b);return b})}
function stkBatchText(b){
 var ls=b.lines.filter(function(r){return !(b.action==='return'&&stkN(r['To'])==='out')}).map(function(r){var q=stkQty(r['Qty']);if(b.action==='count')q=stkN(r['To'])==='rack'?q:-q;return{product:String(r['Product']||''),qty:q}});
 if(b.action==='count')return ls.map(function(l){return(l.qty>0?'+':'')+l.qty+' '+l.product}).join(' · ');
 return stkSummary(ls)}
function stkPersons(moves,extra){var seen={},out=[];moves.map(function(r){return r['Person']}).concat(extra||[]).forEach(function(c){c=String(c||'').trim();var k=c.toLowerCase();if(c&&!seen[k]){seen[k]=1;out.push(c)}});return out.sort(function(a,b){return a.toLowerCase()<b.toLowerCase()?-1:1})}
function stkShort(name,swap){var s=String(name||'').replace(/^TRME\s+/i,'');if(swap)s=s.replace(new RegExp('^'+String(swap).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*','i'),'')||s;return s}
/*STK-LOGIC-END*/
var STK={prods:[],moves:[],bal:[],err:'',loaded:false,t:0,ready:false},STKQ='';
function stkRebuild(){STK.bal=stkBal(STK.moves)}
/* the device copy is read and the balances built the first time Stock (or its line in More) is shown, not at start */
function stkReady(){if(STK.ready)return;STK.ready=true;
 try{var _s2=JSON.parse(localStorage.getItem('hq-stock2')||'null');if(_s2&&_s2.products&&_s2.moves&&!STK.loaded){STK.prods=_s2.products;STK.moves=_s2.moves;STK.loaded=true}}catch(e){}
 stkRebuild()}
function stkSave(){try{localStorage.setItem('hq-stock2',JSON.stringify({products:STK.prods,moves:STK.moves}))}catch(e){lsFull()}}
var STKOLD='Apps Script is out of date, so the new stock could not be read. Paste the latest apps-script.gs, then Deploy, Manage deployments, Edit, New version.';
function stkPull(force){if(!CFG.url)return;if(!force&&Date.now()-STK.t<45000)return;STK.t=Date.now();
 return getTab('stockv2').then(function(j){
  if(j&&Array.isArray(j.products)&&Array.isArray(j.moves)){STK.prods=j.products;STK.moves=j.moves;STK.loaded=true;STK.err='';stkRebuild();stkSave()}
  else STK.err=j&&j.error==='token'?'The secret code does not match, so the stock could not be read.':j&&j.error==='server'?'The Sheet could not be read'+(j.message?': '+String(j.message).replace(/^Error:\s*/,'').slice(0,100):'')+'.':STKOLD;
  if(!document.querySelector('.sheet-bg')&&(tab==='stock'||tab==='more'))render(true)}).catch(function(){STK.err='Could not reach your Sheet. '+(STK.loaded?'This is the last stock saved on this device.':'Check your connection and try again.');STK.t=0;if(!document.querySelector('.sheet-bg')&&tab==='stock')render(true)})}
function stkSub(){if(!CFG.url)return 'Connect the Sheet first';stkReady();if(!STK.loaded)return 'Where every item is';var o=stkGroupsBy(STK.bal,'owed',isoOf(TD)).length,l=stkGroupsBy(STK.bal,'lent',isoOf(TD)).length;return o||l?o+' owed · '+l+' lent':'Nothing owed'}
function stkDays(n){return n===0?'today':n===1?'1 day':n+' days'}
function stkHit(a){var q=STKQ.trim().toLowerCase();return !q||a.join(' ').toLowerCase().indexOf(q)>-1}
function stkEnc(s){return encodeURIComponent(s)}
var STKACT={order:'Order',arrived:'Arrived',give:'Given',lend:'Lent',return:'Returned',change:'Changed',count:'Count'};
function stkPeopleRow(g,btns,days){return '<div class="stk-r"><div class="stk-t"><b>'+esc(g.label)+'</b><small>'+esc(g.text)+'</small>'+(g.place?'<small>'+esc(g.place)+'</small>':'')+'</div>'+(g.since?'<span class="stk-d'+(days&&g.days>=14?' old':'')+'">'+stkDays(g.days)+'</span>':'')+'<div class="stk-a">'+btns+'</div></div>'}
function stkBody(){
 var T=isoOf(TD),h='',q=STKQ.trim().toLowerCase(),prods=STK.prods,bal=STK.bal;
 var hitG=function(g){return stkHit([g.person,g.text])};
 var way=stkGroupsBy(bal,'onway',T).filter(hitG),owed=stkGroupsBy(bal,'owed',T).filter(hitG),lent=stkGroupsBy(bal,'lent',T).filter(hitG);
 var rackAll=stkRackList(bal,prods,T),rack=rackAll.filter(function(e){return stkHit([e.product])});
 if(way.length){h+='<div class="gp"><span class="gpb aft">'+ic('plane',16)+'On the way <em>'+way.length+'</em></span></div><div class="list">'+way.map(function(g){return stkPeopleRow(g,'<button class="chip stk-go" data-stk="arr:'+stkEnc(g.person)+'">Arrived</button>',false)}).join('')+'</div>'}
 h+='<div class="gp"><span class="gpb late">'+ic('inbox',16)+'I owe · '+owed.length+(owed.length===1?' person':' people')+'</span></div>';
 h+=owed.length?'<div class="list">'+owed.map(function(g){var e=stkEnc(g.person);return stkPeopleRow(g,'<button class="chip stk-go" data-stk="give:'+e+'">Give</button><button class="chip" data-stk="chg:'+e+'">Change</button><button class="chip" data-stk="gr:'+e+'">+ From my stock</button>',true)}).join('')+'</div>':'<p class="note" style="margin:0 4px 6px">'+(q?'Nothing matches.':'Nobody is waiting for anything.')+'</p>';
 h+='<div class="gp"><span class="gpb eve">'+ic('users',16)+'Lent out · '+lent.length+(lent.length===1?' person':' people')+'</span></div>';
 h+=lent.length?'<div class="list">'+lent.map(function(g){return stkPeopleRow(g,'<button class="chip stk-go" data-stk="ret:'+stkEnc(g.person)+'">Returned</button>',false)}).join('')+'</div>':'<p class="note" style="margin:0 4px 6px">'+(q?'Nothing matches.':'Nothing is lent out.')+'</p>';
 var ow={},lt={};bal.forEach(function(l){if(l.qty<=0)return;var k=stkN(l.product);if(l.place==='owed')ow[k]=(ow[k]||0)+l.qty;if(l.place==='lent')lt[k]=(lt[k]||0)+l.qty});
 var st=stkStrip(rackAll);
 h+='<div class="gp"><span class="gpb morning">'+ic('grid',16)+'Rack <em>'+rack.length+'</em></span></div>';
 if(st.soon||st.expired)h+='<p class="note stk-strip">'+(st.soon?'<i class="stk-dot"></i>'+st.soon+(st.soon===1?' product expires':' products expire')+' within 6 months':'')+(st.soon&&st.expired?' · ':'')+(st.expired?'<i class="stk-dot red"></i>'+st.expired+' expired':'')+'</p>';
 if(!rack.length)h+='<p class="note" style="margin:0 4px 6px">'+(q?'Nothing matches.':'The rack is empty. Use + Arrived when stock comes in.')+'</p>';
 stkShelves(rack,prods).forEach(function(s){h+='<div class="stk-c"><b>'+esc(s.group)+'</b><span class="meta">'+s.items.length+(s.items.length===1?' product':' products')+'</span></div><div class="stk-grid">'+s.items.map(function(e){var p=stkFind(prods,e.product);
  return '<button class="stk-tile" data-stk="tile:'+stkEnc(e.product)+'" aria-label="'+esc(e.product+', '+e.total+' on the rack')+'">'+(e.flag?'<i class="stk-dot'+(e.flag==='red'?' red':'')+'"></i>':'')+'<span>'+esc(stkShort(e.product,''))+'</span><b>'+e.total+'</b>'+(ow[stkN(e.product)]||lt[stkN(e.product)]?'<small class="stk-sub">'+[ow[stkN(e.product)]?ow[stkN(e.product)]+' owed':'',lt[stkN(e.product)]?lt[stkN(e.product)]+' lent':''].filter(Boolean).join(' · ')+'</small>':'')+'</button>'}).join('')+'</div>'});
 var H=stkBatches(STK.moves.filter(function(r){return stkHit([r['Product'],r['Person'],r['Ref'],r['Notes']])}),40);
 h+='<div class="gp"><span class="gpb nod">'+ic('clock',16)+'History <em>'+H.length+'</em></span></div>';
 h+=H.length?'<div class="list">'+H.map(function(b){var ty=b.action==='arrived'?'i':b.action==='order'?'d':'o';
  return '<div class="stk-r"><span class="stk-ty '+ty+'">'+esc(STKACT[b.action]||b.action||'Move')+'</span><div class="stk-t"><b>'+esc(b.person||(b.action==='order'||b.action==='arrived'?'For me':'My rack'))+'</b><small>'+esc(b.text)+'</small><small>'+esc(dLab(b.date)+(b.place?' · '+b.place:'')+(b.ref?' · '+b.ref:'')+(b.id?' · '+b.id:''))+'</small>'+(b.notes?'<small>'+esc(b.notes)+'</small>':'')+'</div>'+(b.photo?'<a class="chip" href="'+esc(b.photo)+'" target="_blank" rel="noopener">Photo</a>':'')+'</div>'}).join('')+'</div>':'<p class="note">No moves yet.</p>';
 return h}
function stockPage(){
 stkReady();
 var top=topBar('Nu Skin stock',capAdd('data-stk="arrived"','Arrived'))+'<div class="hrow"><h1>Stock</h1></div>'+subMeta('Nu Skin stock');
 if(!CFG.url)return top+emptyCard('No stock yet','Connect the Sheet in Sync to see where every item is.',syncBtn());
 var h=top;
 if(STK.err)h+='<div class="flag" style="margin:6px 0">'+esc(STK.err)+'</div>';
 if(!STK.loaded)return h+emptyCard('Loading the stock','If this stays empty, check the message above or your connection.','<button class="btn sm" data-stk="pull">Try again</button>');
 h+='<div class="stk-new"><button class="btn" data-stk="arrived" style="margin:0">+ Arrived</button><button class="chip" data-stk="order">+ Order</button><button class="chip" data-stk="lend">+ Lend</button></div>';
 h+='<div class="search" style="position:static;padding:0 0 10px"><label>'+ic('search',18)+'<input id="sq" type="search" placeholder="Search products or people" autocomplete="off" value="'+esc(STKQ)+'"></label></div><div id="stkbody">'+stkBody()+'</div>';
 return h+'<p class="meta gfoot"><button class="chip" data-stk="pull">Refresh</button> <a class="chip" href="stock/">Open the Stock app</a></p>'}
/* Resizes on the device: longest side 1600px, JPEG 0.8. Resolves {name,mime,base64,kb} */
function stkPhoto(file,name){return new Promise(function(res,rej){
 var u=URL.createObjectURL(file),im=new Image();
 im.onload=function(){var w=im.naturalWidth,h=im.naturalHeight,k=Math.min(1,1600/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
  var d=c.toDataURL('image/jpeg',0.8),b=d.slice(d.indexOf(',')+1);res({name:name,mime:'image/jpeg',base64:b,kb:Math.round(b.length*0.75/1024)})};
 im.onerror=function(){URL.revokeObjectURL(u);rej(new Error('The photo could not be opened'))};im.src=u})}
function stkErr(j){if(!j)return 'No answer from the Sheet. Nothing was saved.';
 if(j.error==='token')return 'The secret code does not match. Nothing was saved.';
 if(j.error==='bad-request')return j.message?String(j.message)+'. Nothing was saved.':STKOLD+' Nothing was saved.';
 if(j.error==='server')return 'The Sheet could not save'+(j.message?': '+String(j.message).replace(/^Error:\s*/,'').slice(0,120):'')+'. Nothing was saved.';
 return 'The Sheet gave an unexpected answer. Nothing was saved.'}
var STKNET='Could not reach the Sheet. It may not have been saved. Check History before you try again.';
var STKUNSURE='Not sure this was saved. Try again sends the same items, nothing is counted twice.';
/* Sends one stockmove, adds the new rows to the local list on success.
   One rid per Save sheet, so the script can tell a repeat from a new move. After a lost reply the form is frozen and Try again
   sends the very same body: an edit made then would be dropped by the script (same rid) while looking saved */
function stkSend(body,s,btn,err,label){
 if(!s._rid)s._rid=Date.now().toString(36)+Math.random().toString(36).slice(2,10);body.rid=s._rid;
 btn.disabled=true;btn.textContent=body.photo?'Saving with photo...':'Saving...';
 postAct(body).then(function(j){
  if(j&&j.ok){stkUnlock(s,btn);s.remove();toast('Saved '+(j.batch||''));haptic(true);
   /* a repeated move may already be in the list from the refresh after the lost reply */
   if(!STK.moves.some(function(r){return j.batch&&r['Batch']===j.batch}))(j.rows||[]).forEach(function(r){STK.moves.push(r)});
   stkRebuild();stkSave();if(tab==='stock')render(true);stkPull(true)}
  /* once a reply was lost, only bad-request proves the first try did not land (the script checks the rid before it) */
  else if(!j||!j.error||(s._lost&&j.error!=='bad-request'))stkLost(body,s,btn,err)
  else{btn=stkUnlock(s,btn);btn.disabled=false;btn.textContent=label||'Save';err(stkErr(j))}
 }).catch(function(){stkLost(body,s,btn,err);stkPull(true)})}
function stkLost(body,s,btn,err){
 err(STKUNSURE);
 if(!s._lost){
  var box=btn.closest('.sheet'),bg=box.parentNode,again=document.createElement('button'),closing=false;
  var off=[].filter.call(box.querySelectorAll('input,select,textarea,button'),function(x){return x!==btn&&!x.disabled&&!x.hasAttribute('data-close')});
  again.type='button';again.className=btn.className;again.setAttribute('style',btn.getAttribute('style')||'');
  again.onclick=function(e){e.stopPropagation();stkSend(body,s,again,err)};
  /* closing reads the Sheet first, so the screen behind shows whether the move landed */
  var guard=function(e){if(e.target!==bg&&!e.target.closest('[data-close]'))return;e.stopImmediatePropagation();if(closing)return;closing=true;toast('Checking the Sheet...');
   var done=function(){if(!bg.parentNode)return;bg.remove();if(tab==='stock')render(true)};setTimeout(done,8000);var p=stkPull(true);if(p)p.then(done,done);else done()};
  bg.addEventListener('click',guard,true);btn.replaceWith(again);
  s._lost={off:off,orig:btn,again:again,bg:bg,guard:guard}}
 s._lost.off.forEach(function(x){x.disabled=true});s._lost.again.disabled=false;s._lost.again.textContent='Try again'}
/* a clear answer: the form and its own Save button come back. Returns the button to use */
function stkUnlock(s,btn){var l=s._lost;if(!l)return btn;s._lost=null;l.off.forEach(function(x){x.disabled=false});l.bg.removeEventListener('click',l.guard,true);l.again.replaceWith(l.orig);return l.orig}
/* ---- Line editor: product lines with steppers, set chips, product picker, flavour chips, optional expiry ---- */
function stkEd(host,o,err){
 var ed={lines:(o.lines||[]).map(function(l){return Object.assign({orig:l.product},l)}),pick:false,q:'',neu:null,ng:'Other'};ed.neu=null;
 function opt(k,d){var v=o[k];return typeof v==='function'?v():v}
 function flav(l){var p=stkFind(STK.prods,l.product),g=p&&String(p.Swap||'').trim();return g?STK.prods.filter(function(x){return stkActive(x)&&stkN(x.Swap)===stkN(g)}):[]}
 function addLine(name,qty){var k=stkN(name),i;for(i=0;i<ed.lines.length;i++)if(stkN(ed.lines[i].product)===k){ed.lines[i].qty+=qty||1;return}
  var p=stkFind(STK.prods,name);ed.lines.push({product:p?p.Name:name,orig:p?p.Name:name,qty:qty||1,expiry:'',swap:p&&p.Swap?p.Swap:''})}
 function results(){var q=stkN(ed.q),r=STK.prods.filter(function(p){return stkActive(p)&&stkN(p.Kind)!=='set'&&(!q||stkN(p.Name).indexOf(q)>-1||stkN(p.Group).indexOf(q)>-1)}).slice(0,24);
  return r.map(function(p){return '<button class="chip" data-pk="'+esc(stkEnc(p.Name))+'">'+esc(p.Name)+'</button>'}).join('')+'<button class="chip stk-go" data-pk="*new">New product</button>'}
 ed.draw=function(){
  var exp=opt('expiry'),h='',sets=o.sets?STK.prods.filter(function(p){return stkActive(p)&&stkN(p.Kind)==='set'}):[];
  if(sets.length)h+='<div class="chips">'+sets.map(function(p,i){return '<button class="chip" data-set="'+i+'">+ '+esc(p.Name)+'</button>'}).join('')+'</div>';
  h+=ed.lines.map(function(l,i){var fl=o.flavour!==false?flav(l):[],hint=o.hint?o.hint(l):'',p=stkFind(STK.prods,l.product);
   return '<div class="stk-ln"><div class="stk-lt"><b>'+esc(l.product)+'</b>'+(l.missing||!p?'<small class="stk-bad">Not in the Products list</small>':hint?'<small>'+esc(hint)+'</small>':'')+
    (fl.length?'<div class="chips">'+fl.map(function(x){return '<button class="chip" aria-pressed="'+(stkN(x.Name)===stkN(l.product))+'" data-fl="'+i+':'+esc(stkEnc(x.Name))+'">'+esc(stkShort(x.Name,x.Swap))+'</button>'}).join('')+'</div>':'')+'</div>'+
    '<div class="stk-st"><button class="chip" data-st="'+i+':-1" aria-label="Less">−</button><b>'+l.qty+'</b><button class="chip" data-st="'+i+':1" aria-label="More">+</button><button class="chip" data-rm="'+i+'" aria-label="Remove">×</button></div>'+
    (exp?'<input type="month" class="stk-mo" data-mo="'+i+'" value="'+esc(stkMonth(l.expiry))+'" aria-label="Expiry month (optional)">':'')+
    '</div>'}).join('');
  if(!ed.lines.length)h+='<p class="note" style="margin:0">No items yet.</p>';
  if(o.picker){h+=ed.pick?'<div class="stk-pk"><input id="pks" type="search" placeholder="Search products" autocomplete="off" value="'+esc(ed.q)+'"><div class="chips" id="pkr" style="flex-wrap:wrap">'+results()+'</div>'+
    (ed.neu!==null?'<div class="lbl">New product</div><input id="pkn" type="text" placeholder="Product name" autocomplete="off" value="'+esc(ed.neu)+'"><div class="chips">'+STKGROUPS.map(function(g){return '<button class="chip" aria-pressed="'+(g===ed.ng)+'" data-ng="'+g+'">'+g+'</button>'}).join('')+'</div><button class="btn sm" data-pk="*add">Add product</button>':'')+'</div>':
    '<button class="chip" data-pkt="1" style="align-self:flex-start">+ Add item</button>'}
  host.innerHTML=h;if(o.onChange)o.onChange(ed)};
 host.addEventListener('click',function(e){var b;
  if((b=e.target.closest('[data-set]'))){var sets=STK.prods.filter(function(p){return stkActive(p)&&stkN(p.Kind)==='set'});stkExpand(sets[+b.dataset.set],STK.prods).forEach(function(l){addLine(l.product,l.qty);if(l.missing)ed.lines[ed.lines.length-1].missing=true;var x=ed.lines.filter(function(y){return stkN(y.product)===stkN(l.product)})[0];if(x&&l.swap)x.swap=l.swap});err('');ed.draw();return}
  if((b=e.target.closest('[data-st]'))){var a=b.dataset.st.split(':'),l=ed.lines[+a[0]],n=l.qty+ +a[1];if(n<1)n=1;if(l.max&&n>l.max){n=l.max;toast('Only '+l.max+' to use here')}l.qty=Math.min(n,999);ed.draw();return}
  if((b=e.target.closest('[data-rm]'))){ed.lines.splice(+b.dataset.rm,1);ed.draw();return}
  if((b=e.target.closest('[data-fl]'))){var f=b.dataset.fl,i=f.indexOf(':');ed.lines[+f.slice(0,i)].product=decodeURIComponent(f.slice(i+1));ed.draw();return}
  if((b=e.target.closest('[data-ng]'))){ed.ng=b.dataset.ng;ed.neu=(host.querySelector('#pkn')||{}).value||'';ed.draw();return}
  if((b=e.target.closest('[data-pkt]'))){ed.pick=true;ed.draw();return}
  if((b=e.target.closest('[data-pk]'))){var v=b.dataset.pk;
   if(v==='*new'){ed.neu=ed.q.trim();ed.draw();var nn=host.querySelector('#pkn');if(nn)nn.focus();return}
   if(v==='*add'){var nm=((host.querySelector('#pkn')||{}).value||'').trim();if(!nm){err('Write the product name');return}if(stkFind(STK.prods,nm)){addLine(nm,1);ed.neu=null;ed.draw();return}
    b.disabled=true;err('');postAct({action:'stockmove',kind:'product',date:isoOf(TD),group:ed.ng,lines:[{product:nm}]}).then(function(j){
     if(j&&j.ok){STK.prods.push({Name:nm,Group:ed.ng,Kind:'item',Contents:'',Swap:'',Active:'yes'});stkSave();addLine(nm,1);ed.neu=null;ed.q='';ed.draw()}else{b.disabled=false;err(stkErr(j).replace(' Nothing was saved.',''))}
    }).catch(function(){b.disabled=false;err(STKNET)});return}
   addLine(decodeURIComponent(v),1);err('');ed.draw();return}});
 host.addEventListener('change',function(e){var m=e.target.closest('[data-mo]');if(m)ed.lines[+m.dataset.mo].expiry=m.value});
 host.addEventListener('input',function(e){if(e.target.id==='pks'){ed.q=e.target.value;var r=host.querySelector('#pkr');if(r)r.innerHTML=results()}});
 ed.draw();return ed}
/* ---- Generic form sheet. o: title, hint, kind, person ('req'|'opt'), personLabel, personLock, personOn(st), ref (label), note ('req'|'opt'), notePh, photo,
   state, top(st), topClick(e,st), extra (html), lines, expiry, sets, picker, flavour, hint(l), foot(ed,st), build(v) -> {lines,place?,person?} or {err} ---- */
function stkSheet(o){
 if(!CFG.url){toast('Connect the Sheet first in Sync');return}
 var st=o.state||{},photo=null,busy=false,names=stkPersons(STK.moves,(typeof people!=='undefined'?people:[]).map(function(p){return p.n}));
 var s=sheet('<h3>'+esc(o.title)+'</h3>'+(o.hint?'<p class="meta" style="margin:0">'+esc(o.hint)+'</p>':'')+'<div id="stop" style="display:grid;gap:8px"></div><div id="sed" class="stk-eds"></div><p class="meta" id="sft" style="margin:0"></p>'+
  '<div id="spw"><div class="lbl" id="spl">'+esc(o.personLabel||'Person')+'</div><input id="sp1" type="text" list="stkpl" placeholder="Name" autocomplete="off"'+(o.personLock?' readonly':'')+' value="'+esc(o.personVal||'')+'"><datalist id="stkpl">'+names.map(function(n){return '<option value="'+esc(n)+'">'}).join('')+'</datalist></div>'+
  '<div class="lbl">Date</div><input id="sd" type="date" value="'+isoOf(TD)+'">'+
  (o.ref?'<div class="lbl">'+esc(o.ref)+'</div><input id="sr" type="text" autocomplete="off" placeholder="Invoice number">':'')+
  (o.extra||'')+
  (o.note?'<div class="lbl">'+(o.note==='req'?'Why':'Notes')+'</div><input id="sn" type="text" autocomplete="off" placeholder="'+esc(o.notePh||'Optional')+'">':'')+
  (o.photo?'<div class="lbl">Photo (optional)</div><input id="sph" type="file" accept="image/*"><p class="meta" id="spm" style="margin:0"></p>':'')+
  '<div class="flag stkerr" style="margin:0" hidden></div><button class="btn" id="ss" style="margin-top:0">Save</button><button class="btn alt" data-close="1" style="margin-top:0">Cancel</button>');
 var $s=function(q){return s.querySelector(q)},err=function(m){var e=$s('.stkerr');e.textContent=m;e.hidden=!m};
 var ed=stkEd($s('#sed'),{lines:o.lines,expiry:function(){return typeof o.expiry==='function'?o.expiry(st):o.expiry},sets:o.sets,picker:o.picker,flavour:o.flavour,hint:o.hint2,onChange:function(e){var f=$s('#sft');if(f)f.textContent=o.foot?o.foot(e,st):''}},err);
 function refresh(){var t=$s('#stop');t.innerHTML=o.top?o.top(st):'';$s('#spw').hidden=o.personOn?!o.personOn(st):!o.person;ed.draw()}
 refresh();
 s.addEventListener('click',function(e){if(o.topClick&&e.target.closest('#stop')&&o.topClick(e,st)){err('');refresh()}});
 if($s('#sph'))$s('#sph').onchange=function(){var f=this.files&&this.files[0];photo=null;if(!f){$s('#spm').textContent='';return}$s('#spm').textContent='Getting the photo ready...';
  stkPhoto(f,'stock.jpg').then(function(p){photo=p;$s('#spm').textContent='Photo ready, '+p.kb+' KB'}).catch(function(x){photo=null;$s('#spm').textContent='';err(String(x&&x.message||x).slice(0,100)+'. You can save without a photo.')})};
 $s('#ss').onclick=function(){if(busy)return;err('');
  var v=function(q){var e=$s(q);return e?e.value.trim():''},d=v('#sd'),pOn=o.personOn?o.personOn(st):!!o.person,person=pOn?v('#sp1'):'';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)){err('Pick a date');return}
  if(!ed.lines.length){err('Add at least one item');return}
  var bad=ed.lines.filter(function(l){return !stkFind(STK.prods,l.product)})[0];if(bad){err(bad.product+' is not in the Products list. Remove it or add it as a new product.');return}
  if(pOn&&o.person==='req'&&!person){err('Write the person\'s name');return}
  if(o.note==='req'&&!v('#sn')){err('Write why, so the change can be traced later');return}
  var r=o.build({date:d,person:person,ref:v('#sr'),note:v('#sn'),lines:ed.lines,st:st,s:s});if(r.err){err(r.err);return}
  var body={action:'stockmove',kind:o.kind,date:d,person:r.person!=null?r.person:person,place:r.place||'',ref:v('#sr'),notes:v('#sn'),lines:r.lines.map(function(l){return{product:l.product,qty:l.qty,expiry:stkMonth(l.expiry),from:l.from,to:l.to,person:l.person!=null?l.person:(r.person!=null?r.person:person)}})};
  if(!CFG.url){err('Connect the Sheet first in Sync. Nothing was saved.');return}
  if(photo){photo.name=d+' '+o.kind+' '+(v('#sr')||person||'stock').replace(/[\\\/:*?"<>|]+/g,'-')+'.jpg';body.photo={name:photo.name,mime:photo.mime,base64:photo.base64}}
  stkSend(body,s,this,err)};
 return s}
function stkOwedOf(bal,place,person){return bal.filter(function(l){return l.place===place&&stkN(l.person)===stkN(person)&&l.qty>0})}
function stkLinesOf(ls){return ls.map(function(l){return{product:l.product,qty:l.qty,max:l.qty,expiry:'',swap:''}})}
function stkShortMsg(sh,what){return 'Only '+sh[0].left+' '+sh[0].product+' '+what+(sh.length>1?' (and '+(sh.length-1)+' more short)':'')}
var STKPLACES=['Jakarta Showcase','WIC Alam Sutera','Delivery: my home','Delivery: client direct'];
function stkOrder(){
 stkSheet({title:'New order',kind:'order',sets:1,picker:1,person:'opt',personLabel:'For (customer name, blank means for me)',ref:'Invoice (optional)',photo:1,note:'opt',state:{place:STKPLACES[0]},
  top:function(st){return '<div class="lbl">Pickup place or delivery</div><div class="chips" style="flex-wrap:wrap">'+STKPLACES.map(function(p){return '<button class="chip" aria-pressed="'+(p===st.place)+'" data-pl="'+esc(p)+'">'+esc(p)+'</button>'}).join('')+'</div>'},
  topClick:function(e,st){var b=e.target.closest('[data-pl]');if(b){st.place=b.dataset.pl;return true}},
  build:function(v){return{place:v.st.place,lines:v.lines.map(function(l){return{product:l.product,qty:l.qty,from:'nuskin',to:'onway'}})}}})}
/* g = an On the way group {person,lines,place}, or nothing for stock that arrives without an order */
function stkArrived(g){
 var direct=!!g&&/client direct/i.test(g.place||''),gp=g?g.person:'';
 stkSheet({title:direct?'Delivered to client':'Arrived',hint:g&&g.place?g.place:'',kind:'arrived',lines:g?stkLinesOf(g.lines):[],sets:!g,picker:!g,flavour:!g,person:'req',personVal:gp,personLock:direct,ref:'Invoice (optional)',photo:1,note:'opt',
  state:{mode:g?(gp?'cust':'me'):'me'},
  expiry:function(st){return !direct&&st.mode==='me'},
  personOn:function(st){return direct||st.mode==='cust'},personLabel:'Customer',
  top:function(st){return direct?'':'<div class="chips"><button class="chip" aria-pressed="'+(st.mode==='cust')+'" data-md="cust">For a customer</button><button class="chip" aria-pressed="'+(st.mode==='me')+'" data-md="me">For me (rack)</button></div>'},
  topClick:function(e,st){var b=e.target.closest('[data-md]');if(b){st.mode=b.dataset.md;return true}},
  build:function(v){var P=v.person,L=v.lines,from=g?'onway':'nuskin';
   if(direct)return{lines:L.map(function(l){return{product:l.product,qty:l.qty,from:'onway',to:'out',person:gp}})};
   if(v.st.mode==='me')return{person:gp,lines:L.map(function(l){return{product:l.product,qty:l.qty,expiry:l.expiry,from:from,to:'rack',person:gp}})};
   if(!g||stkN(P)===stkN(gp))return{lines:L.map(function(l){return{product:l.product,qty:l.qty,from:from,to:'owed',person:P}})};
   var o=[];L.forEach(function(l){o.push({product:l.product,qty:l.qty,from:'onway',to:'rack',person:gp});o.push({product:l.product,qty:l.qty,from:'rack',to:'owed',person:P})});return{lines:o}}})}
function stkGive(person){
 var owed=stkOwedOf(STK.bal,'owed',person);
 stkSheet({title:'Give to '+person,kind:'give',lines:stkLinesOf(owed),flavour:false,person:'req',personVal:person,personLock:1,note:'opt',photo:1,
  foot:function(ed){var t=stkStill(owed,ed.lines);return 'Still owed after this: '+(t||'nothing')},
  build:function(v){return{lines:v.lines.map(function(l){return{product:l.product,qty:l.qty,from:'owed',to:'out'}})}}})}
/* Rack to out, batch picked earliest expiry first. pre = product names to start with */
function stkGiveRack(person,pre){
 stkSheet({title:'Give from rack',kind:'give',lines:(pre||[]).map(function(n){return{product:n,qty:1}}),sets:1,picker:1,person:'req',personVal:person||'',personLabel:'Given to',note:'opt',photo:1,
  hint2:function(l){return stkRackQty(STK.bal,l.product)+' on the rack'},
  build:function(v){var f=stkFromRack(STK.bal,v.lines,'out');if(f.short.length)return{err:stkShortMsg(f.short,'on the rack')};return{lines:f.lines}}})}
function stkChange(person){
 var owed=stkOwedOf(STK.bal,'owed',person);
 stkSheet({title:'Change for '+person,hint:'Edit what is owed. Less goes back to the rack, more comes from the rack.',kind:'change',lines:stkLinesOf(owed).map(function(l){delete l.max;return l}),picker:1,person:'req',personVal:person,personLock:1,note:'req',notePh:'Customer swapped the Liquid Body Bar',
  extra:'<div class="lbl">Expiry of items going back (optional)</div><input id="sx" type="month">',
  hint2:function(l){return stkRackQty(STK.bal,l.product)+' on the rack'},
  foot:function(ed){var c=stkChangeLines(owed,ed.lines,STK.bal,'');return (c.back.length?'Back to rack: '+stkSummary(c.back):'')+(c.back.length&&c.more.length?'. ':'')+(c.more.length?'From rack: '+stkSummary(c.more):'')},
  build:function(v){var x=(v.s.querySelector('#sx')||{}).value||'',c=stkChangeLines(owed,v.lines,STK.bal,x);if(c.short.length)return{err:stkShortMsg(c.short,'on the rack')};if(!c.lines.length)return{err:'Nothing changed'};return{lines:c.lines.map(function(l){return Object.assign(l,{person:person})})}}})}
function stkLend(pre){
 stkSheet({title:'Lend',hint:'A team member uses it first and gives the same product back.',kind:'lend',lines:(pre||[]).map(function(n){return{product:n,qty:1}}),sets:1,picker:1,person:'req',personLabel:'Lent to',note:'opt',
  hint2:function(l){return stkRackQty(STK.bal,l.product)+' on the rack'},
  build:function(v){var f=stkFromRack(STK.bal,v.lines,'lent');if(f.short.length)return{err:stkShortMsg(f.short,'on the rack')};return{lines:f.lines}}})}
function stkReturned(person){
 var lent=stkOwedOf(STK.bal,'lent',person);
 stkSheet({title:'Returned by '+person,hint:'If a TrimShake came back in a different flavour, pick the flavour you got.',kind:'return',lines:stkLinesOf(lent),expiry:1,person:'req',personVal:person,personLock:1,note:'opt',
  build:function(v){return{lines:stkReturnLines(v.lines).map(function(l){return Object.assign(l,{person:person})})}}})}
/* Stock count of one product: each batch with a number, plus extra batches */
function stkFix(product){
 if(!CFG.url){toast('Connect the Sheet first in Sync');return}
 var cur=stkRackList(STK.bal,STK.prods,isoOf(TD)).filter(function(e){return stkN(e.product)===stkN(product)})[0],batches=cur?cur.batches:[],rows=batches.map(function(b){return{expiry:b.expiry,qty:String(b.qty),fixed:true}}),busy=false;
 var s=sheet('<h3>Fix count</h3><p class="meta" style="margin:0">'+esc(product)+'. Type what is really on the shelf for each batch.</p><div id="fx" style="display:grid;gap:8px"></div><button class="chip" data-addb="1" style="align-self:flex-start">+ batch</button><div class="lbl">Notes</div><input id="sn" type="text" autocomplete="off" placeholder="Optional"><div class="flag stkerr" style="margin:0" hidden></div><button class="btn" id="ss" style="margin-top:0">Save count</button><button class="btn alt" data-close="1" style="margin-top:0">Cancel</button>');
 var $s=function(q){return s.querySelector(q)},err=function(m){var e=$s('.stkerr');e.textContent=m;e.hidden=!m};
 function draw(){$s('#fx').innerHTML=rows.map(function(r,i){return '<div class="stk-ln"><div class="stk-lt"><b>'+(r.fixed?esc(stkMonLab(r.expiry)):'New batch')+'</b>'+(r.fixed?'<small>was '+esc(batches[i]?String(batches[i].qty):'')+'</small>':'')+'</div>'+(r.fixed?'':'<input type="month" class="stk-mo" data-fm="'+i+'" value="'+esc(stkMonth(r.expiry))+'" aria-label="Expiry month">')+'<input type="number" inputmode="numeric" min="0" max="999" class="stk-mo" style="width:90px" data-fq="'+i+'" value="'+esc(r.qty)+'" aria-label="Quantity"></div>'}).join('')}
 draw();
 s.addEventListener('click',function(e){if(e.target.closest('[data-addb]')){rows.push({expiry:'',qty:'',fixed:false});draw()}});
 s.addEventListener('input',function(e){var q=e.target.dataset;if(q.fq!=null)rows[+q.fq].qty=e.target.value;if(q.fm!=null)rows[+q.fm].expiry=e.target.value});
 $s('#ss').onclick=function(){if(busy)return;err('');
  var fin=[],i;for(i=0;i<rows.length;i++){var r=rows[i];if(r.qty===''&&!r.fixed)continue;var n=parseInt(r.qty,10);if(isNaN(n)||n<0||n>999){err('Every batch needs a number from 0 to 999');return}fin.push({expiry:r.expiry,qty:n})}
  var lines=stkCountLines(product,batches,fin);if(!lines.length){err('Nothing changed');return}
  var d=isoOf(TD);stkSend({action:'stockmove',kind:'count',date:d,person:'',place:'',ref:'',notes:($s('#sn').value||'').trim(),lines:lines.map(function(l){return{product:l.product,qty:l.qty,expiry:stkMonth(l.expiry),from:l.from,to:l.to,person:''}})},s,this,err,'Save count')}}
/* Tapping a rack tile: batches, who has some of it, and the actions */
function stkTile(product){
 var T=isoOf(TD),e=stkRackList(STK.bal,STK.prods,T).filter(function(x){return stkN(x.product)===stkN(product)})[0],k=stkN(product);
 if(!e){toast('That product is not on the rack any more');return}
 var oth=STK.bal.filter(function(l){return (l.place==='owed'||l.place==='lent')&&stkN(l.product)===k&&l.qty>0});
 var s=sheet('<h3>'+esc(e.product)+'</h3><p class="meta" style="margin:0">'+e.total+' free on the rack</p><div class="list">'+e.batches.map(function(b,i){return '<div class="stk-r"><div class="stk-t"><b>'+b.qty+' · '+esc(stkMonLab(b.expiry))+'</b>'+(i===0&&e.batches.length>1?'<small>Use first</small>':'')+'</div>'+(b.flag?'<i class="stk-dot'+(b.flag==='red'?' red':'')+'"></i><span class="stk-d">'+(b.flag==='red'?'Expired':'Expires soon')+'</span>':'')+'</div>'}).join('')+'</div>'+
  (oth.length?'<div class="lbl">With people</div><div class="list">'+oth.map(function(l){return '<div class="stk-r"><div class="stk-t"><b>'+esc(l.person)+'</b><small>'+(l.place==='owed'?'Owed':'Lent')+' · '+l.qty+'</small></div></div>'}).join('')+'</div>':'')+
  '<div class="stk-a" style="margin:0"><button class="chip stk-go" data-stk="gr:|'+stkEnc(e.product)+'">Give from rack</button><button class="chip" data-stk="lend:'+stkEnc(e.product)+'">Lend</button><button class="chip" data-stk="fix:'+stkEnc(e.product)+'">Fix count</button></div><button class="btn alt" data-close="1" style="margin-top:0">Close</button>')}
function stkAct(v,el){
 var i=v.indexOf(':'),k=i<0?v:v.slice(0,i),a=i<0?'':decodeURIComponent(v.slice(i+1));
 if(k==='pull'){stkPull(true);toast('Refreshing');return}
 if(!CFG.url){toast('Connect the Sheet first in Sync');return}
 if(!STK.loaded){toast('The stock has not loaded yet. See the message at the top.');return}
 var bg=el&&el.closest('.sheet-bg');if(bg)bg.remove();
 if(k==='order')stkOrder();
 else if(k==='arrived')stkArrived();
 else if(k==='lend')stkLend(a?[a]:[]);
 else if(k==='arr'){var g=stkGroupsBy(STK.bal,'onway',isoOf(TD)).filter(function(x){return x.key===stkN(a)})[0];if(!g){toast('That is not on the way any more. Refresh the list.');return}stkArrived(g)}
 else if(k==='give')stkGive(a);
 else if(k==='chg')stkChange(a);
 else if(k==='ret')stkReturned(a);
 else if(k==='gr'){var p=a.split('|');stkGiveRack(p[0],p[1]?[p[1]]:[])}
 else if(k==='tile')stkTile(a);
 else if(k==='fix')stkFix(a)}
