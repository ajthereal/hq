/* Stock: screens. The rules, the forms and saving are HQ's own (js/stock.js), restyled here. */
tab='stock';
var SA={view:'waiting',open:{},q:'',rq:''};
/* the forms from js/stock.js join item lists with a middle dot: commas here */
var SASUM=stkSummary;stkSummary=function(l){return SASUM(l).replace(/ · /g,', ')};
var SACAM='<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.500h3.2l1.6-2.500h6.4l1.6 2.500H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.500a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.500" r="3.400"/></svg>';
function saToday(){return isoOf(TD)}
function saWidth(){return FR.offsetWidth}
function saDo(a,v){return 'data-do="'+a+'"'+(v!=null?' data-v="'+esc(encodeURIComponent(v))+'"':'')}
function saHq(){return '<a class="hq" href="../?go=find">'+ic('left',18)+'HQ</a>'}
function saHead(title,right,cls){return '<header class="strip '+(cls||'')+'"><div>'+saHq()+'<h1>'+title+'</h1></div><span>'+right+'</span></header>'}
function saRack(){return stkRackList(STK.bal,STK.prods,saToday())}
function saTotal(rack){return rack.reduce(function(n,e){return n+e.total},0)}
/* people with paid items still here or on the way, longest first */
function saWaiting(){
 var T=saToday(),way=stkGroupsBy(STK.bal,'onway',T);
 return stkGroupsBy(STK.bal,'owed',T).map(function(g){var w=way.filter(function(x){return x.key===g.key})[0];
  g.coming=w?w.lines.reduce(function(n,l){return n+l.qty},0):0;
  if(w&&w.since&&w.since<g.since){g.since=w.since;g.days=stkDaysSince(w.since,T)}
  g.total=g.lines.reduce(function(n,l){return n+l.qty},0);return g}).sort(function(a,b){return b.days-a.days||b.total-a.total||(a.label<b.label?-1:1)})}
/* a Message button only when the name is exactly one person in HQ */
function saPhone(name){var m=people.filter(function(p){return stkN(p.n)===stkN(name)});return m.length===1&&m[0].phone.length>=9?m[0].phone:''}
function saWaitingHtml(){
 var T=saToday(),rack=saRack(),w=saWaiting(),h=saHead('Stock',saTotal(rack)+' on the rack','c-dawn');
 if(w.length){var g=w[0],ph=saPhone(g.person),first=g.label.split(/\s+/)[0];
  h+='<section class="hero c-'+saColor(g.days)+'"><p class="lead">'+(g.days?'Waiting '+stkDays(g.days):'Waiting since today')+'</p><h2 class="name"><button '+saDo('person',g.person)+'>'+esc(g.label)+'</button></h2><p class="what">'+esc(saOwedText(g.lines,STK.prods))+'</p>'+
   '<p class="soft">Paid. '+(g.coming?saItems(g.coming)+(g.coming===1?' is':' are')+' still on the way.':g.total===1?'1 item is set aside.':'All '+g.total+' items are set aside.')+'</p>'+
   '<div class="row"><button class="pill fill" '+saDo('give',g.person)+'>Hand over</button>'+(ph?'<a class="pill line" href="https://wa.me/'+ph+'" target="_blank" rel="noopener">Message '+esc(first)+'</a>':'')+'</div><button class="text wide quiet" '+saDo('change',g.person)+'>Change items</button></section>';
  h+=w.slice(1).map(function(g){return '<button class="band c-'+saBandColor(g.days)+'" '+saDo('person',g.person)+'><span><b>'+esc(g.label)+'</b><small>'+esc(saOwedText(g.lines,STK.prods))+'</small></span><em>'+stkDays(g.days)+'</em></button>'}).join('')}
 else{var gone=0,soon=0;rack.forEach(function(e){e.batches.forEach(function(b){var k=saLife(b.expiry,T);if(k==='gone')gone+=b.qty;if(k==='soon')soon+=b.qty})});
  h+='<section class="hero c-dawn"><p class="lead">Nobody is waiting</p><h2 class="name nw">'+saItems(saTotal(rack))+'</h2><p class="what">on the rack</p><p class="soft">'+
   (gone||soon?[gone?gone+' expired':'',soon?soon+(soon===1?' ends':' end')+' within 6 months':''].filter(Boolean).join(', ')+'.':'Nothing ends within 6 months.')+'</p><div class="row"><button class="pill fill" '+saDo('view','rack')+'>Look at the rack</button></div></section>'}
 var lent=stkGroupsBy(STK.bal,'lent',T),way=stkGroupsBy(STK.bal,'onway',T);
 var act=function(title,sub,label,a,v){return '<li><span><b>'+title+'</b><small>'+sub+'</small></span><button class="pill line sm" '+saDo(a,v)+'>'+label+'</button></li>'};
 if(lent.length)h+='<section class="sec"><h2>Lent out</h2><ul>'+lent.map(function(g){return act('With '+esc(g.label)+(g.since?' since '+saDate(g.since):''),esc(saList(g.lines)),'Returned','ret',g.person)}).join('')+'</ul></section>';
 if(way.length)h+='<section class="sec"><h2>Arriving</h2><ul>'+way.map(function(g){return act(esc(g.person||'For me'),esc(saList(g.lines)+(g.place?', '+g.place.replace(/ · /g,', '):'')+(g.since?', since '+saDate(g.since):'')),'Arrived','arr',g.person)}).join('')+'</ul></section>';
 var use=saUseFirst(rack,T,3);
 if(use.length)h+='<section class="sec use"><h2>Use these first</h2><ul>'+use.map(function(u){return '<li><button '+saDo(u.items.length===1?'prod':'view',u.items.length===1?u.items[0].product:'rack')+'><i class="dot '+u.life+'"></i><b>'+esc(u.label)+'</b><small>'+u.when+'</small></button></li>'}).join('')+'</ul></section>';
 return h+saRefresh()}
function saRefresh(){return '<p class="refresh"><button class="text" '+saDo('pull')+'>Refresh</button></p>'}
function saLegend(){return '<div class="legend"><span>Ends within</span>'+[['soon','6 months'],['mid','a year'],['long','later'],['none','no date']].map(function(x){return '<span><i class="dot '+x[0]+'"></i>'+x[1]+'</span>'}).join('')+'</div>'}
function saRow(e){return '<li><button class="prow" '+saDo('prod',e.product)+' aria-label="'+esc(saShort(e.product)+', '+e.total+' on the rack')+'"><span class="pn">'+esc(saShort(e.product))+'</span><span class="dots" aria-hidden="true">'+saDots(e.batches,saToday()).map(function(k){return '<i class="dot '+k+'"></i>'}).join('')+'</span><b>'+e.total+'</b></button></li>'}
/* wide: every shelf open, Skin and Other share a column. Phone: TRME open, the others fold open in place */
function saShelvesHtml(wideRack){
 var sh=saShelves(saRack(),STK.prods);
 if(!sh.length)return '<p class="empty">The rack is empty. Use the camera button when stock comes in.</p>';
 var ul=function(items){return '<ul class="rows">'+items.map(saRow).join('')+'</ul>'};
 if(wideRack){var cols=[],rest=[],h='';sh.forEach(function(s){if(s.group==='TRME')h+='<section class="shelf"><h3>TRME</h3>'+ul(s.items)+'</section>';else if(s.group==='Supplements')cols.push({t:s.group,i:s.items});else rest.push(s)});
  if(rest.length)cols.push({t:rest.length>1?rest.map(function(s,i){return i?s.group.toLowerCase():s.group}).join(' and '):rest[0].group,i:[].concat.apply([],rest.map(function(s){return s.items}))});
  return h+'<div class="cols">'+cols.map(function(c){return '<section class="shelf"><h3>'+esc(c.t)+'</h3>'+ul(c.i)+'</section>'}).join('')+'</div>'}
 var first=sh.filter(function(s){return s.group==='TRME'})[0];
 return '<div class="pad">'+(first?ul(first.items):'')+'<ul class="folds">'+sh.filter(function(s){return s!==first}).map(function(s){var o=!!SA.open[s.group];
  return '<li><button class="fold" aria-expanded="'+o+'" '+saDo('fold',s.group)+'><span>'+esc(s.group)+'</span><small>'+esc(saShelfNote(s.items,saToday()))+'</small><b>'+s.total+'</b></button>'+(o?ul(s.items):'')+'</li>'}).join('')+'</ul></div>'}
/* Rack tab on iPad: TRME left, the other shelves right, each count next to its circles */
function saRackCols(){var sh=saShelves(saRack(),STK.prods);if(!sh.length)return saShelvesHtml(false);
 var col=function(list){return '<div>'+list.map(function(s){return '<section class="shelf"><h3>'+esc(s.group)+'</h3><ul class="rows">'+s.items.map(saRow).join('')+'</ul></section>'}).join('')+'</div>'};
 return '<div class="cols">'+col(sh.filter(function(s){return s.group==='TRME'}))+col(sh.filter(function(s){return s.group!=='TRME'}))+'</div>'}
/* search on the Rack tab: products on the shelf, and people with something owed, lent or on the way */
function saRackBody(wideRack){
 var q=SA.rq.trim().toLowerCase();if(!q)return wideRack?saRackCols():saShelvesHtml(false);
 var hit=function(t){return t.toLowerCase().indexOf(q)>-1},h='';
 var prods=saRack().filter(function(e){return hit(e.product+' '+saShort(e.product))});
 if(prods.length)h+='<div class="pad"><ul class="rows">'+prods.map(saRow).join('')+'</ul></div>';
 [['owed','Waiting for','person'],['lent','Lent to','ret'],['onway','Arriving for','arr']].forEach(function(k){
  var g=stkGroupsBy(STK.bal,k[0],saToday()).filter(function(x){return hit(x.label+' '+x.lines.map(function(l){return l.product}).join(' '))});
  if(g.length)h+='<section class="sec"><h2>'+k[1]+'</h2><ul>'+g.map(function(x){return '<li><button class="found" '+saDo(k[2],x.person)+'><b>'+esc(x.label)+'</b><small>'+esc(saList(x.lines))+'</small></button></li>'}).join('')+'</ul></section>'});
 return h||'<p class="empty">Nothing matches.</p>'}
function saHistoryList(){
 var q=SA.q.trim().toLowerCase(),T=saToday(),day=null,h='';
 var all=stkBatches(STK.moves,STK.moves.length).filter(function(b){if(!q)return true;var s=saStory(b);
  return [s.title,s.detail,b.ref,b.notes,b.place].concat(b.lines.map(function(r){return r.Product+' '+r.Person})).join(' ').toLowerCase().indexOf(q)>-1});
 all.slice(0,q?200:80).forEach(function(b){
  if(b.date!==day){if(day!==null)h+='</ul>';day=b.date;h+='<h2>'+saDayHead(b.date,T)+'</h2><ul>'}
  var s=saStory(b),id=(b.photo.match(/\/d\/([\w-]+)|[?&]id=([\w-]+)/)||[]),pid=id[1]||id[2];
  h+='<li><span><b>'+esc(s.title)+'</b>'+[s.detail,b.place,b.ref,b.notes,b.id].filter(Boolean).map(function(x){return '<small>'+esc(x)+'</small>'}).join('')+'</span>'+
   (/^https?:/.test(b.photo)?'<a class="photo" href="'+esc(b.photo)+'" target="_blank" rel="noopener" aria-label="Open the photo">'+(pid?'<img alt="" loading="lazy" src="https://drive.google.com/thumbnail?id='+pid+'&sz=w160" onerror="this.parentNode.textContent=\'Photo\'">':'Photo')+'</a>':'')+'</li>'});
 return h?h+'</ul>':'<p class="empty">'+(q?'Nothing matches.':'Nothing has moved yet.')+'</p>'}
function saNav(){
 $('#nav').innerHTML=saHq().replace('class="hq"','class="hq railhq"')+'<div>'+[['waiting','Waiting'],['rack','Rack'],['history','History']].map(function(x){var on=SA.view===x[0];return '<button class="tab"'+(on?' aria-current="page"':'')+' '+saDo('view',x[0])+'>'+x[1]+'</button>'}).join('')+'</div><button class="cam" '+saDo('cam')+' aria-label="Photograph what came in or went out">'+SACAM+'</button>'}
function saErr(){if(!STK.err)return '';return '<div class="banner" role="alert"><p>'+esc(STK.err)+'</p><button '+saDo(/secret code/.test(STK.err)?'connect':'pull')+'>'+(/secret code/.test(STK.err)?'Enter the connection again':'Try again')+'</button></div>'}
/* js/stock.js calls render(true) after a read or a save */
function render(){
 var a=$('#app'),w=saWidth(),rail=w>=700,two=w>=1000,v=SA.view,h;
 FR.classList.toggle('rail',rail);
 if(!CFG.url){saConnect();return}
 FR.classList.remove('setup');saNav();
 if(!STK.loaded)h=saHead('Stock','','c-dawn')+saErr()+'<section class="sec"><h2>Loading the stock</h2><p class="empty">If this stays, check your connection and try again.</p><button class="pill line sm" '+saDo('pull')+'>Try again</button></section>';
 else if(v==='waiting'){h=saWaitingHtml();
  if(two)h='<div class="split"><div class="col">'+saErr()+h+'</div><div class="col rack"><div class="rackhead"><h2>Rack</h2>'+saLegend()+'</div>'+saShelvesHtml(true)+'</div></div>';
  else h=saErr()+h+(rail?'<div class="rack below"><div class="rackhead"><h2>Rack</h2>'+saLegend()+'</div>'+saShelvesHtml(true)+'</div>':'')}
 else if(v==='rack')h=saErr()+saHead('Rack','One circle, one item')+'<div class="rack '+(rail?'full':'phone')+'">'+saLegend()+'<div class="find"><input id="sar" type="search" aria-label="Search the rack" placeholder="Search products or people" autocomplete="off" value="'+esc(SA.rq)+'"></div><div id="sarb">'+saRackBody(rail)+'</div></div>';
 else h=saErr()+saHead('History','')+'<div class="hist"><input id="saq" type="search" aria-label="Search history" placeholder="Search a name or product" autocomplete="off" value="'+esc(SA.q)+'"><div id="sah">'+saHistoryList()+'</div>'+saRefresh()+'</div>';
 var act=document.activeElement,keep=act&&/^sa[qr]$/.test(act.id)?act.id:'';
 var col=a.querySelector('.col'),top=col?col.scrollTop:0;
 a.className=two&&v==='waiting'?'two':'';a.innerHTML=h;
 if(col&&a.querySelector('.col'))a.querySelector('.col').scrollTop=top;
 if(keep&&$('#'+keep))$('#'+keep).focus();
 saFit();saTheme()}
/* long names shrink until they fit in two lines */
function saFit(){[].forEach.call(document.querySelectorAll('.name'),function(e){e.style.fontSize='';e.style.overflowWrap='normal';var s=parseFloat(getComputedStyle(e).fontSize);
 /* the text itself is measured: a button does not report a word that sticks out of it */
 var r=document.createRange();r.selectNodeContents(e.firstElementChild||e);
 while(s>24&&(r.getBoundingClientRect().width>e.clientWidth+1||e.offsetHeight>s*2.3)){s-=4;e.style.fontSize=s+'px'}
 e.style.overflowWrap=''})}
/* the colour under the status bar follows the top of the screen */
function saTheme(){var e=document.querySelector('.full-bg .give')||document.querySelector('.strip');if(e)$('meta[name=theme-color]').content=getComputedStyle(e).backgroundColor}
/* ---- sheets ---- */
function saSheet(title,body,cls){var s=sheet('<div class="shead"><h3>'+title+'</h3><button class="text" data-close="1">Cancel</button></div>'+body);s.classList.add('mine');if(cls)s.classList.add(cls);return s}
function saClose(){[].forEach.call(document.querySelectorAll('.sheet-bg'),function(x){x.remove()});render()}
function saPick(title,items){return saSheet(title,items.map(function(x){return '<button class="big" '+saDo(x[1],x[2])+'><b>'+esc(x[0])+'</b>'+(x[3]?'<small>'+esc(x[3])+'</small>':'')+'</button>'}).join(''))}
function saCamera(){saPick('What happened?',[['Something arrived','in',null],['I am handing something over','out',null],['I am lending something','lend',null],['I ordered something','order',null]])}
function saArrive(){var w=stkGroupsBy(STK.bal,'onway',saToday());if(!w.length){stkArrived();return}
 saPick('What arrived?',w.map(function(g){return[g.person||'For me','arr',g.person,saList(g.lines)]}).concat([['Something else','new',null]]))}
function saHandWho(){var w=saWaiting();if(!w.length){stkGiveRack('',[]);return}
 saPick('Who is it for?',w.map(function(g){return[g.label,'give',g.person,saOwedText(g.lines,STK.prods)]}).concat([['Someone else','rackgive',null]]))}
/* one waiting person: everything the old page offered next to a name */
function saPerson(name){var ph=saPhone(name);
 var s=saSheet(esc(name),'<button class="big" '+saDo('give',name)+'><b>Hand over</b></button>'+(ph?'<a class="big" href="https://wa.me/'+ph+'" target="_blank" rel="noopener"><b>Message '+esc(name.split(/\s+/)[0])+'</b></a>':'')+
  '<button class="big" '+saDo('change',name)+'><b>Change items</b><small>Swap or edit what is owed</small></button><button class="big" '+saDo('rackgive',name)+'><b>Add from my rack</b><small>Hand over extra from your own stock</small></button>')}
/* Hand over: what is owed, one month or all of it */
function saGive(person){
 var owed=stkOwedOf(STK.bal,'owed',person);if(!owed.length){toast('Nothing is owed to '+person+' any more');render();return}
 var full=saSet(STK.prods,/full/i),order=full?stkExpand(full,STK.prods).map(function(l){return stkN(l.product).replace(/(trimshake).*/,'$1')}):[];
 var pos=function(l){var i=order.indexOf(stkN(l.product).replace(/(trimshake).*/,'$1'));return i<0?99:i};
 owed.sort(function(a,b){return pos(a)-pos(b)});
 var month=saFirstMonth(owed,STK.prods),mode=month?'month':'all',q=[],photo=null,days=(saWaiting().filter(function(g){return g.key===stkN(person)})[0]||{days:0}).days;
 function preset(){q=owed.map(function(l){return mode==='month'?month[stkN(l.product)]||0:l.qty})}
 preset();
 var s=sheet('<div class="give c-'+saColor(days)+'"><div class="shead"><h3>Hand over</h3><button class="text" data-close="1">Cancel</button></div><h2 class="name">'+esc(person)+'</h2>'+
  (month?'<div class="row seg" role="group" aria-label="How much"><button class="pill line" data-m="month">First month</button><button class="pill line" data-m="all">All of it</button></div>':'')+
  '<ul class="lines"></ul><p class="after" role="status"></p><p class="flag stkerr" role="alert" hidden></p><input type="file" accept="image/*" capture="environment" class="file" tabindex="-1" aria-hidden="true">'+
  '<button class="pill fill tall" data-photo="1">Take a photo and save</button><button class="text wide" data-plain="1">Save without a photo</button></div>');
 s.classList.add('full-bg');
 var $s=function(x){return s.querySelector(x)},err=function(m){var e=$s('.stkerr');e.textContent=m;e.hidden=!m};
 function draw(){
  $s('.lines').innerHTML=owed.map(function(l,i){var ex=saSplit(saAside(STK.moves,person,l.product),q[i]).filter(function(x){return x.expiry}).map(function(x){return stkMonLab(x.expiry)}).join(', '),n=saShort(l.product);
   return '<li class="'+(q[i]?'':'off')+'"><b>'+q[i]+'</b><span>'+esc(n)+(ex?'<small>ends '+ex+'</small>':'')+'</span><button data-st="'+i+':-1" aria-label="Less '+esc(n)+'"'+(q[i]<1?' disabled':'')+'>−</button><button data-st="'+i+':1" aria-label="More '+esc(n)+'"'+(q[i]>=l.qty?' disabled':'')+'>+</button></li>'}).join('');
  $s('.after').textContent=saLeft(person,owed.map(function(l,i){return{product:l.product,qty:l.qty-q[i]}}),STK.prods);
  [].forEach.call(s.querySelectorAll('[data-m]'),function(b){b.setAttribute('aria-pressed',b.dataset.m===mode)})}
 function save(btn,label){
  err('');var lines=[];owed.forEach(function(l,i){if(q[i])saSplit(saAside(STK.moves,person,l.product),q[i]).forEach(function(x){lines.push({product:l.product,qty:x.qty,expiry:x.expiry,from:'owed',to:'out',person:person})})});
  if(!lines.length){err('Add at least one item');return}
  var body={action:'stockmove',kind:'give',date:saToday(),person:person,place:'',ref:'',notes:'',lines:lines};
  if(photo&&btn.dataset.photo)body.photo={name:saToday()+' give '+person.replace(/[\\\/:*?"<>|]+/g,'-')+'.jpg',mime:photo.mime,base64:photo.base64};
  [].forEach.call(s.querySelectorAll('[data-photo],[data-plain]'),function(b){if(b!==btn)b.disabled=true});
  /* stkSend keeps one request id per screen, so a second tap after a lost answer is not saved twice */
  stkSend(body,s,btn,function(m){err(m);[].forEach.call(s.querySelectorAll('[data-photo],[data-plain]'),function(b){b.disabled=false})},label)}
 s.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.m){mode=b.dataset.m;preset();draw()}
  else if(b.dataset.st){var a=b.dataset.st.split(':'),i=+a[0];q[i]=Math.max(0,Math.min(owed[i].qty,q[i]+ +a[1]));draw()}
  else if(b.dataset.plain)save(b,'Save without a photo');
  else if(b.dataset.photo){if(photo)save(b,'Save with this photo');else $s('.file').click()}});
 $s('.file').onchange=function(){var f=this.files&&this.files[0];if(!f)return;var btn=$s('[data-photo]');err('');btn.textContent='Getting the photo ready...';
  stkPhoto(f,'stock.jpg').then(function(p){photo=p;btn.textContent='Save with this photo';save(btn,'Save with this photo')}).catch(function(x){btn.textContent='Take a photo and save';err(String(x&&x.message||x).slice(0,100)+'. You can save without a photo.')});this.value=''};
 draw();saFit();saTheme()}
/* One product: its batches, a quick expiry date for undated items, and who has some of it */
function saProduct(product){
 var s=saSheet(esc(saShort(product)),'<div class="pbody"></div>'),box=s.querySelector('.pbody'),n=null,month='',send={};
 s.querySelector('[data-close]').textContent='Close';
 function entry(){return saRack().filter(function(x){return stkN(x.product)===stkN(product)})[0]}
 function draw(){
  var e=entry(),T=saToday(),batches=e?e.batches:[],none=batches.reduce(function(a,b){return a+(b.expiry?0:b.qty)},0);
  if(n==null||n>none)n=none;
  var oth=STK.bal.filter(function(l){return(l.place==='owed'||l.place==='lent')&&stkN(l.product)===stkN(product)&&l.qty>0});
  box.innerHTML='<p class="count">'+(e?e.total:0)+' on the rack</p><ul class="batches">'+batches.map(function(b){var k=saLife(b.expiry,T);return '<li><i class="dot '+k+'"></i><b>'+b.qty+'</b><span>'+(!b.expiry?(b.qty===1?'has no date':'have no date'):(k==='gone'?'expired ':(b.qty===1?'ends ':'end '))+saMonth(b.expiry))+'</span></li>'}).join('')+'</ul>'+
   (none?'<div class="add"><h4>Add an expiry date</h4><div class="addrow"><input type="month" aria-label="Expiry month" value="'+month+'"><div class="step"><button data-n="-1" aria-label="Fewer items">−</button><b aria-live="polite">'+n+'</b><button data-n="1" aria-label="More items">+</button></div></div><p class="flag stkerr" role="alert" hidden></p><button class="pill fill" data-date="1">Save date</button></div>':'')+
   (oth.length?'<h4>With people</h4><ul class="batches">'+oth.map(function(l){return '<li><b>'+l.qty+'</b><span>'+(l.place==='owed'?'owed to ':'lent to ')+esc(l.person)+'</span></li>'}).join('')+'</ul>':'')+
   '<div class="row">'+(e?'<button class="pill line" '+saDo('givep',product)+'>Give</button>':'')+'<button class="pill line" '+saDo('count',product)+'>Count again</button>'+(e?'<button class="pill line" '+saDo('lend',product)+'>Lend</button>':'')+'</div>'}
 box.addEventListener('input',function(ev){if(ev.target.type==='month')month=ev.target.value});
 box.addEventListener('click',function(ev){var b=ev.target.closest('button');if(!b)return;var e=entry();
  if(b.dataset.n){var none=e.batches.reduce(function(a,x){return a+(x.expiry?0:x.qty)},0);n=Math.max(1,Math.min(none,n+ +b.dataset.n));b.parentNode.querySelector('b').textContent=n;return}
  if(!b.dataset.date)return;
  var err=function(m){var x=box.querySelector('.stkerr');x.textContent=m;x.hidden=!m};err('');
  if(!/^\d{4}-\d{2}$/.test(month)){err('Pick the month first');return}
  /* a date is saved as a stock count: these items leave "no date" and come back under the month */
  var fin=e.batches.map(function(x){return{expiry:x.expiry,qty:x.expiry?x.qty:x.qty-n}});fin.push({expiry:month,qty:n});
  var lines=stkCountLines(product,e.batches,fin).map(function(l){return{product:l.product,qty:l.qty,expiry:l.expiry,from:l.from,to:l.to,person:''}});
  /* stkSend closes before it adds the new rows, so redraw right after */
  send.remove=function(){send={};n=null;month='';setTimeout(draw,0)};
  stkSend({action:'stockmove',kind:'count',date:saToday(),person:'',place:'',ref:'',notes:'Added expiry date',lines:lines},send,b,err,'Save date')});
 draw()}
function saCount(p){stkFix(p);var all=document.querySelectorAll('.sheet-bg h3');if(all.length)all[all.length-1].textContent='Count again'}
/* ---- first screen: connect to the same Sheet as HQ ---- */
function saConnect(){
 FR.classList.add('setup');$('#nav').innerHTML='';var a=$('#app');a.className='';
 a.innerHTML=saHead('Stock','','c-dawn')+'<form class="connect" novalidate><h2>Connect Stock</h2><p>Stock reads the same Sheet as HQ. Both values are stored only on this device.</p><label for="su">Apps Script address</label><input id="su" type="url" placeholder="https://script.google.com/..." autocomplete="off" autocapitalize="off" value="'+esc(CFG.url)+'"><label for="st">Secret code</label><input id="st" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="'+esc(CFG.token)+'"><p class="flag" role="alert" hidden></p><button class="pill fill tall">Connect</button><p class="hint">In HQ: Find, Settings, Copy connection for another app. Then paste it into either field.</p></form>';
 var f=a.querySelector('form'),u=$('#su'),k=$('#st'),er=a.querySelector('.flag'),btn=f.querySelector('button'),err=function(m){er.textContent=m;er.hidden=!m};
 function fill(text){var c=saConnParse(text);if(!c)return false;u.value=c.url;k.value=c.token;err('');return true}
 [u,k].forEach(function(i){i.addEventListener('paste',function(e){if(fill((e.clipboardData||window.clipboardData).getData('text')))e.preventDefault()});i.addEventListener('input',function(){fill(i.value)})});
 f.onsubmit=function(e){e.preventDefault();var url=u.value.trim(),tok=k.value.trim();err('');
  if(!/^https?:\/\//.test(url)||!tok){err('Enter the address and code first');return}
  btn.disabled=true;btn.textContent='Connecting...';var fail=function(m){btn.disabled=false;btn.textContent='Connect';err(m)};
  fetch(url+'?token='+encodeURIComponent(tok)+'&name=tasks').then(function(r){return r.json()}).then(function(j){
   if(j.error)return fail(j.error==='token'?'Secret code does not match':'The Sheet answered with an error ('+j.error+'). Check the Apps Script deployment.');
   if(!Array.isArray(j.rows))return fail('That address did not answer like HQ\'s Apps Script. Check the address.');
   CFG={url:url,token:tok};try{localStorage.setItem('hq-sync',JSON.stringify(CFG))}catch(x){return fail('This device would not save the connection. Check that private browsing is off.')}
   STK.err='';haptic(true);render();stkPull(true)}).catch(function(){fail('Could not reach that address. Check it and your connection.')})};
 saTheme()}
FR.addEventListener('click',function(e){
 var b=e.target.closest('[data-do]');if(!b)return;var a=b.dataset.do,v=b.dataset.v!=null?decodeURIComponent(b.dataset.v):null;
 if(a==='view'){SA.view=v;render();SC.scrollTop=0;return}
 if(a==='fold'){SA.open[v]=!SA.open[v];var y=SC.scrollTop;render();SC.scrollTop=y;var x=document.querySelector('[data-do=fold][data-v="'+b.dataset.v+'"]');if(x)x.focus({preventScroll:true});return}
 if(a==='pull'){STK.err='';stkPull(true);toast('Refreshing');return}
 if(a==='connect'){saConnect();return}
 if(!STK.loaded){toast('The stock has not loaded yet');return}
 [].forEach.call(document.querySelectorAll('.sheet-bg'),function(x){x.remove()});
 if(a==='cam')saCamera();else if(a==='in')saArrive();else if(a==='new')stkArrived();else if(a==='out')saHandWho();else if(a==='rackgive')stkGiveRack(v||'',[]);else if(a==='givep')stkGiveRack('',[v]);else if(a==='order')stkOrder();else if(a==='change')stkChange(v);else if(a==='person')saPerson(v);
 else if(a==='lend')stkLend(v?[v]:[]);else if(a==='give')saGive(v);else if(a==='ret')stkReturned(v);else if(a==='prod')saProduct(v);else if(a==='count')saCount(v);
 else if(a==='arr'){var g=stkGroupsBy(STK.bal,'onway',saToday()).filter(function(x){return x.key===stkN(v)})[0];if(g)stkArrived(g);else toast('That is not on the way any more')}});
FR.addEventListener('input',function(e){if(e.target.id==='saq'){SA.q=e.target.value;$('#sah').innerHTML=saHistoryList()}
 if(e.target.id==='sar'){SA.rq=e.target.value;$('#sarb').innerHTML=saRackBody(saWidth()>=700)}});
/* theme as in HQ: the device, or the choice made in HQ */
(function(){var t='auto';try{t=localStorage.getItem('hq-theme')||'auto'}catch(e){}var m=window.matchMedia('(prefers-color-scheme: dark)');
 function set(){document.documentElement.dataset.theme=t==='auto'?(m.matches?'dark':'light'):t;saTheme()}set();if(m.addEventListener)m.addEventListener('change',set)})();
/* redraw when a sheet closes (a read may have arrived behind it) */
new MutationObserver(function(r){if(r.some(function(x){return[].some.call(x.removedNodes,function(n){return n.className&&/sheet-bg/.test(n.className)})})&&!document.querySelector('.sheet-bg')&&CFG.url)render()}).observe(FR,{childList:true});
var SAW=0;window.addEventListener('resize',function(){var w=(saWidth()>=1000?2:saWidth()>=700?1:0);if(w!==SAW&&CFG.url&&!document.querySelector('.sheet-bg')){SAW=w;render()}});
SAW=(saWidth()>=1000?2:saWidth()>=700?1:0);
stkReady();render();stkPull(true);
if(document.fonts)document.fonts.ready.then(saFit);
document.addEventListener('visibilitychange',function(){if(document.hidden)return;
 if(Math.floor((Date.now()+7*36e5)/864e5)!==TD&&!document.querySelector('.sheet-bg')){location.reload();return}stkPull()});
window.addEventListener('online',function(){stkPull(true)});
if('serviceWorker' in navigator&&location.protocol.indexOf('http')===0){
 var had=navigator.serviceWorker.controller;
 navigator.serviceWorker.register('../sw.js').catch(function(){});
 if(had)navigator.serviceWorker.addEventListener('controllerchange',function(){var d=document.createElement('button');d.className='toast act';d.textContent='A new version is ready. Reload';d.onclick=function(){location.reload()};FR.appendChild(d)});
 /* a notification tapped while Stock is open belongs to HQ */
 navigator.serviceWorker.addEventListener('message',function(e){if(e.data&&e.data.hqgo)location.href='../?go='+encodeURIComponent(e.data.hqgo)})}
