/* Pure logic for the Stock app (no DOM). Uses stkN, stkFind, stkParseContents and friends from the STK-LOGIC part of js/stock.js */
var SAMON=['January','February','March','April','May','June','July','August','September','October','November','December'];
var SADAY=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function saMonth(e){var m=stkMonth(e);return m?SAMON[+m.slice(5)-1]+' '+m.slice(0,4):'no date'}
function saDate(s){var n=stkDayNum(s);if(n==null)return '';var d=new Date(n*864e5);return d.getUTCDate()+' '+STKMON[d.getUTCMonth()]}
function saDayHead(s,today){var n=stkDayNum(s),t=stkDayNum(today);if(n==null)return 'No date';if(n===t)return 'Today';if(n===t-1)return 'Yesterday';
 var d=new Date(n*864e5);return SADAY[d.getUTCDay()]+' '+d.getUTCDate()+' '+SAMON[d.getUTCMonth()]+(s.slice(0,4)!==today.slice(0,4)?' '+s.slice(0,4):'')}
/* shelf names: brand words go, a few long names get the short one used on the shelf */
function saShort(n){return String(n||'').replace(/\s*\(.*\)\s*/g,' ').trim().replace(/^(TRME|ageLOC|Pharmanex|Nutricentials|Scion)\s+/i,'')
 .replace(/Tru Face Peptide Retinol Complex/i,'Tru Face Retinol').replace(/\s+sleeping mask$/i,'').replace(/^LumiSpa Activating Cleanser.*$/i,'LumiSpa Cleanser')
 .replace(/^Brightening Roll On$/i,'Roll On').replace(/A Nu Chapter Opened box/i,'A Nu Chapter box')}
function saItems(n){return n+(n===1?' item':' items')}
function saList(lines){var m={},o=[];lines.forEach(function(l){var k=stkN(l.product);if(!m[k]){m[k]={p:l.product,q:0};o.push(m[k])}m[k].q+=l.qty});return o.map(function(e){return e.q+' '+saShort(e.p)}).join(', ')}
/* how long someone waits, as a colour */
function saColor(days){return days>=45?'aft':days>=21?'noon':days>=14?'free':days>=7?'morn':'dawn'}
/* bands under the hero: the noon step is paled, as in the design */
function saBandColor(days){var c=saColor(days);return c==='noon'?'free':c}
function saSet(prods,re){return prods.filter(function(p){return stkN(p.Kind)==='set'&&stkActive(p)&&re.test(p.Name)})[0]||null}
function saQty(lines){var m={};lines.forEach(function(l){var k=stkN(l.product);m[k]=(m[k]||0)+l.qty});return m}
function saFlavours(prods,swap){return prods.filter(function(p){return stkN(p.Swap)===stkN(swap)}).map(function(p){return stkN(p.Name)})}
/* lines are exactly n of the set, with one flavour: {n,flavour} or null */
function saTimes(lines,set,prods){
 if(!set)return null;var have=saQty(lines),n=0,fl='',used={},ok=true;
 stkParseContents(set.Contents).forEach(function(c){
  var keys=c.pick?saFlavours(prods,c.name).filter(function(k){return have[k]>0}):[stkN((stkFind(prods,c.name)||{Name:c.name}).Name)];
  if(keys.length!==1||!have[keys[0]]){ok=false;return}
  var x=have[keys[0]]/c.qty;used[keys[0]]=1;
  if(x!==Math.floor(x)||(n&&x!==n))ok=false;n=x;
  if(c.pick){var p=stkFind(prods,keys[0]);fl=stkShort(p.Name,p.Swap)}});
 if(!ok||!n||Object.keys(have).some(function(k){return !used[k]&&have[k]>0}))return null;
 return{n:n,flavour:fl}}
function saOwedText(lines,prods){
 var f=saTimes(lines,saSet(prods,/full/i),prods),t;
 if(f){t=f.n===1?'Full TRME set':f.n+' full TRME sets'}
 else{f=saTimes(lines,saSet(prods,/monthly/i),prods);if(!f)return saList(lines);t=f.n+(f.n===1?' month':' months')+' of TRME'}
 return t+(f.flavour?', '+f.flavour:'')}
/* the first month out of what is owed: the Kickstart if it is all there, else one monthly set. null when nothing would be left */
function saFirstMonth(lines,prods){
 var have=saQty(lines),total=0;Object.keys(have).forEach(function(k){total+=have[k]});
 var sets=[saSet(prods,/kickstart/i),saSet(prods,/monthly/i)],i;
 for(i=0;i<sets.length;i++){if(!sets[i])continue;var take={},n=0,ok=true;
  stkParseContents(sets[i].Contents).forEach(function(c){var need=c.qty;
   var keys=c.pick?saFlavours(prods,c.name).sort(function(a,b){return (have[b]||0)-(have[a]||0)}):[stkN((stkFind(prods,c.name)||{Name:c.name}).Name)];
   keys.forEach(function(k){var t=Math.min(need,have[k]||0);if(t){take[k]=(take[k]||0)+t;need-=t;n+=t}});if(need)ok=false});
  if(ok&&total>n)return take}
 return null}
/* the line under the list: what is still to come once these are handed over */
function saLeft(name,left,prods){
 left=left.filter(function(l){return l.qty>0});
 if(!left.length)return 'Nothing left to give '+name+' after this.';
 var m=saTimes(left,saSet(prods,/monthly/i),prods);
 return name+' still has '+(m?m.n+(m.n===1?' month':' months'):saList(left))+' to come.'}
/* which expiry months were set aside for a person, earliest first (moves into owed carry them when they came off the rack) */
function saAside(moves,person,product){
 var a=[];moves.forEach(function(r){if(stkN(r.Person)!==stkN(person)||stkN(r.Product)!==stkN(product))return;var q=stkQty(r.Qty),e=stkMonth(r.Expiry);
  if(stkN(r.To)==='owed')a.push({expiry:e,qty:q});
  if(stkN(r.From)==='owed'){a.sort(function(x,y){return (x.expiry===e?0:1)-(y.expiry===e?0:1)||stkExpCmp(x.expiry,y.expiry)});while(q>0&&a.length){var t=Math.min(q,a[0].qty);a[0].qty-=t;q-=t;if(!a[0].qty)a.shift()}}});
 return a.sort(function(x,y){return stkExpCmp(x.expiry,y.expiry)})}
function saSplit(aside,qty){var out=[],r=qty,i;for(i=0;i<aside.length&&r>0;i++){var t=Math.min(aside[i].qty,r);out.push({expiry:aside[i].expiry,qty:t});r-=t}if(r>0)out.push({expiry:'',qty:r});return out}
/* circle colour of one expiry month */
function saLife(exp,today){var e=stkMonth(exp),cm=String(today).slice(0,7);if(!e)return 'none';return e<cm?'gone':e<=stkAddMonths(cm,6)?'soon':e<=stkAddMonths(cm,12)?'mid':'long'}
function saDots(batches,today){var o=[];['soon','gone','mid','long','none'].forEach(function(k){batches.forEach(function(b){if(saLife(b.expiry,today)===k)for(var i=0;i<b.qty;i++)o.push(k)})});return o}
/* shelves in the order TRME, Supplements, Skin, Other, fullest product first */
function saShelves(rack,prods){return stkShelves(rack,prods).map(function(s){s.total=s.items.reduce(function(n,e){return n+e.total},0);
 s.items=s.items.map(function(e,i){return[e,i]}).sort(function(a,b){return b[0].total-a[0].total||a[1]-b[1]}).map(function(x){return x[0]});return s})}
/* the words next to a folded shelf */
function saShelfNote(items,today){
 var gone=0,soon=null;items.forEach(function(e){e.batches.forEach(function(b){var k=saLife(b.expiry,today);if(k==='gone')gone+=b.qty;if(k==='soon'&&(!soon||b.expiry<soon.expiry))soon={expiry:b.expiry,p:e.product}})});
 return gone?gone+' expired':soon?saShort(soon.p)+' ends '+saMonth(soon.expiry):''}
/* expired first, then the soonest months, one row per month */
function saUseFirst(rack,today,max){
 var m={},o=[];rack.forEach(function(e){e.batches.forEach(function(b){var x=stkMonth(b.expiry);if(!x)return;var g=m[x];if(!g){g=m[x]={expiry:x,life:saLife(x,today),items:[]};o.push(g)}g.items.push({product:e.product,qty:b.qty})})});
 return o.sort(function(a,b){return a.expiry<b.expiry?-1:1}).slice(0,max||3).map(function(g){
  g.label=g.items.length===1&&g.items[0].qty>1?g.items[0].qty+' '+saShort(g.items[0].product):g.items.map(function(i){return saShort(i.product)}).join(', ');
  g.when=(g.life==='gone'?'expired ':'')+saMonth(g.expiry);return g})}
/* one History batch (stkBatches) as a sentence plus the detail under it */
function saStory(b){
 var ls=b.lines.map(function(r){return{product:String(r.Product||''),qty:stkQty(r.Qty),from:stkN(r.From),to:stkN(r.To),person:String(r.Person||''),expiry:stkMonth(r.Expiry)}});
 var main=b.action==='return'?ls.filter(function(l){return l.to!=='out'}):ls,n=main.reduce(function(s,l){return s+l.qty},0),who=b.person,list=saList(main),one=list.indexOf(', ')<0,what=one?list:saItems(n),t,d=one?'':list;
 if(b.action==='give')t='Handed '+what+' to '+who;
 else if(b.action==='arrived'){var to=ls[0]?ls[0].to:'';t=to==='out'?what+' delivered to '+who:to==='owed'?what+' arrived for '+who:what+' arrived'}
 else if(b.action==='order')t='Ordered '+what+(who?' for '+who:'');
 else if(b.action==='lend')t='Lent '+what+' to '+who;
 else if(b.action==='return')t=who+' returned '+what;
 else if(b.action==='change'){t='Changed what '+who+' is waiting for';d=ls.map(function(l){return (l.to==='owed'?'added ':'took back ')+l.qty+' '+saShort(l.product)}).join(', ')}
 else if(b.action==='count'){
  var net={},dated=0;ls.forEach(function(l){var k=saShort(l.product),q=l.to==='rack'?l.qty:-l.qty;net[k]=(net[k]||0)+q;if(l.to==='rack'&&l.expiry)dated+=l.qty});
  var names=Object.keys(net),same=names.every(function(k){return !net[k]});
  if(same&&dated){t='Added an expiry date to '+dated+' '+names.join(', ');d=ls.filter(function(l){return l.to==='rack'&&l.expiry}).map(function(l){return l.qty+' end '+saMonth(l.expiry)}).join(', ')}
  else{t='Counted '+names.join(', ');d=names.map(function(k){return net[k]?(net[k]>0?net[k]+' more':-net[k]+' fewer'):'dates changed'}).join(', ')}}
 else t=(b.action||'Move')+' '+what;
 return{title:t,detail:d}}
/* the one line HQ copies (Copy connection for another app) */
function saConnParse(s){var m=String(s||'').match(/HQ-CONNECT\s+([A-Za-z0-9+\/=]+)/);if(!m)return null;
 try{var o=JSON.parse(decodeURIComponent(atob(m[1])));return o&&o.u&&o.t?{url:String(o.u),token:String(o.t)}:null}catch(e){return null}}
