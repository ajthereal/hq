/* Daylight look: the pure rules (no page, no Sheet), tested in tests/day.test.js. Needs CL (js/closer-logic.js).
   Times are minutes from midnight, Jakarta. */
var DY_HOURS=['dawn','morn','noon','aft','eve','night'];
var DY_CONSULT=/\b(consult\w*|konsul\w*|cek badan|scan)\b/i;

/* one colour per hour */
function dyHourKey(h){return h>=4&&h<7?'dawn':h>=7&&h<12?'morn':h>=12&&h<15?'noon':h>=15&&h<18?'aft':h>=18&&h<21?'eve':'night'}
/* a free stretch in the noon or afternoon is paler than a meeting at that hour */
function dyFreeKey(h){var k=dyHourKey(h);return k==='noon'||k==='aft'?'free':k}
/* the date strip takes the colour of the step before the hero */
function dyPrevKey(k){var i=DY_HOURS.indexOf(k==='free'?'noon':k);return DY_HOURS[(i+5)%6]}
function dyClock(m){m=((m%1440)+1440)%1440;return ('0'+Math.floor(m/60)).slice(-2)+':'+('0'+(m%60)).slice(-2)}

/* calendar rows ("yyyy-mm-dd hh:mm") of one day as {ev,a,b}; all day events are not part of the day's line */
function dyTimed(rows){
 return (rows||[]).filter(function(x){return String(x.a)!=='1'&&/^\d{4}-\d\d-\d\d \d\d:\d\d/.test(String(x.s))}).map(function(x){
  var s=String(x.s),e=String(x.e||''),a=+s.slice(11,13)*60+ +s.slice(14,16),b=a+60;
  if(e.length>=16)b=e.slice(0,10)>s.slice(0,10)?1440:+e.slice(11,13)*60+ +e.slice(14,16);
  return {ev:x,a:a,b:Math.max(b,a+1)}}).sort(function(x,y){return x.a-y.a||x.b-y.b})}

function dyWait(m){
 if(m<60)return 'In '+m+(m===1?' minute':' minutes');
 var r=m-60;return 'In 1 hour'+(r?' '+r+(r===1?' minute':' minutes'):'')}
function dyGapLabel(m){
 if(m<120&&m%60)return m+' minutes free';
 var h=Math.floor(m/30)/2;return h+(h===1?' hour':' hours')+' free'}
/* free stretches of an hour or more from now to 18:00 that start when something ends */
function dyGaps(T,now){
 var out=[],end=18*60;
 T.forEach(function(x){
  var from=x.b;if(from<now||from>=end)return;
  if(T.some(function(y){return y.a<=from&&y.b>from}))return;
  var to=end;T.forEach(function(y){if(y.a>=from&&y.a<to)to=y.a});
  if(to-from>=60&&!out.some(function(g){return g.a===from}))out.push({free:true,a:from,b:to})});
 return out}

/* which Today screen: {state:'meet'|'free'|'close', hero, lead, colour, strip, ended, bands} */
function dyPlan(events,nowMin){
 var T=dyTimed(events),now=nowMin,close=now>=21*60||now<4*60;
 var ended=T.filter(function(x){return x.b<=now}).sort(function(x,y){return x.b-y.b||x.a-y.a});
 var run=T.filter(function(x){return x.a<=now&&x.b>now}),soon=T.filter(function(x){return x.a>now&&x.a-now<=90});
 var hero=null,lead='',state,colour;
 if(close){state='close';colour='night'}
 else if(run.length||soon.length){
  state='meet';hero=run.length?run[run.length-1]:soon[0];
  lead=run.length?'Now, until '+dyClock(hero.b):dyWait(hero.a-now);
  colour=dyHourKey(Math.floor(hero.a/60))}
 else{
  state='free';colour=dyFreeKey(Math.floor(now/60));
  var next=T.filter(function(x){return x.a>now})[0];
  lead=next?'Nothing until '+dyClock(next.a):!T.length&&now<12*60?'Nothing on the calendar':'Nothing else today'}
 var bands=T.filter(function(x){return x.b>now&&x!==hero}).map(function(x){return {free:false,ev:x.ev,a:x.a,b:x.b}});
 bands=bands.concat(dyGaps(T,now)).sort(function(x,y){return x.a-y.a||(x.free?1:0)-(y.free?1:0)});
 bands.forEach(function(x){x.colour=x.free?dyFreeKey(Math.floor(x.a/60)):dyHourKey(Math.floor(x.a/60))});
 return {state:state,hero:hero,lead:lead,colour:colour,strip:state==='close'?'eve':dyPrevKey(colour),ended:ended,bands:bands}}

/* band height and title size step down with distance */
function dyBandSize(i,pad){
 var P=pad?[[88,36],[80,30],[76,27],[72,23]]:[[62,26],[58,22],[52,21],[48,19]],x=P[Math.min(i,3)];
 return {h:x[0],size:x[1]}}

/* "TRME - Name", "RESET: Name", "Coffee - Name" become kind and name; anything else is the name */
function dyTitle(t){
 var s=String(t||'').trim(),m=/^(trme|reset|coffee)\s*[-:\u2013\u2014]\s*(.+)$/i.exec(s)||/^([A-Za-z]+(?: [A-Za-z]+)?)(?:\s*:|\s+[-\u2013\u2014])\s+(.+)$/.exec(s);
 if(!m)return {kind:'',name:s};
 var k=m[1];if(/^(trme|reset)$/i.test(k))k=k.toUpperCase();
 return {kind:k,name:m[2].trim()}}
function dyLink(loc,title){var m=/(https?:\/\/[^\s,<>"]+|(?:[\w-]+\.)?zoom\.us\/[^\s,<>"]+|meet\.google\.com\/[^\s,<>"]+)/i.exec(String(loc||'')+' '+String(title||''));
 return m?(/^http/i.test(m[1])?m[1]:'https://'+m[1]):''}
/* the place to show and to get directions to; a link or "online" is not a place */
function dyPlace(loc){var s=String(loc||'').trim();if(!s||/^(https?:|www\.)|zoom|meet\.google|^online$/i.test(s))return '';return s.split(/,|\n/)[0].trim()}
/* the line under the hero's name */
function dySub(title,a,b,loc){
 var k=dyTitle(title).kind,when=dyClock(a)+' to '+dyClock(b),place=dyPlace(loc);
 return (k?(k==='TRME'||k==='RESET'?k+' consult':k)+', ':'')+when+(place?', '+place:'')}

/* "Morning Supplements" reads "Supplements": the part of day is already clear from when it shows */
function dyHabLabel(n){var s=String(n||'').replace(/\b(morning|noon|afternoon|evening)\b/gi,'').replace(/\s+/g,' ').trim()||String(n||'');return s.charAt(0).toUpperCase()+s.slice(1)}

/* ---------- how did it go ---------- */
/* '' = an ordinary meeting, else the product a "Started" means */
function dyConsult(title){
 var k=dyTitle(title).kind.toUpperCase();
 if(k==='RESET')return 'RESET';if(k==='TRME')return 'TRME';
 if(!DY_CONSULT.test(String(title||'')))return '';
 return /\breset\b/i.test(title)?'RESET':'TRME'}
/* [what, short label, long label] */
function dyAnswers(title){
 var k=dyConsult(title);
 return k?[['started','Started','Started '+k],['thinking','Thinking','Thinking about it'],['notnow','Not now','Not now']]
  :[['well','Went well','Went well'],['soon','Follow up soon','Follow up soon'],['missed','Did not happen','Did not happen']]}
/* what an answer changes on a people row: {set, touch, stage}. Nothing is written here. */
function dyAnswerSet(raw,what,today,kind){
 var st=String(raw.stage||''),set={},result='',stage=st;
 if(what==='missed')return {set:{},touch:null,stage:st};
 if(what==='started'){
  var reset=kind==='RESET';
  if(st!=='Partner'&&st!=='Warming Partner')stage=reset?'Customer':'TRME Active';
  if(!reset){var t0=CL.pd(raw.trmeStart),age=t0?CL.dnum(today)-CL.dnum(t0):-1;set.trmeStart=age>=0&&age<=90?raw.trmeStart:today}
  set.nextDate=CL.addD(today,7);set.nextAction='Day 7 check-in';result='Started '+(reset?'RESET':'TRME')}
 else if(what==='thinking'){
  if(['Namelist','Relationship','Not Now'].indexOf(st)>-1)stage='Prospect';
  set.nextDate=CL.addD(today,3);set.nextAction='Ask what they decided';result='Thinking about it'}
 else if(what==='notnow'){
  if(!CL.keepsStage(raw)){stage='Not Now';set.noReason='timing'}
  set.nextDate=CL.addM(today,3);set.nextAction='Try again';result='Not now'}
 else if(what==='well'){set.nextDate=CL.addD(today,CL.CAD[st]||14);result='Met'}
 else if(what==='soon'){set.nextDate=CL.addD(today,3);result='Follow up soon'}
 else return null;
 if(stage!==st){set.stage=stage;if(st==='Not Now')set.noReason=''}
 set.lastContact=today;set.waiting='';
 return {set:set,touch:{type:'Met',method:'Met in person',result:result},stage:stage}}

/* ---------- Add ---------- */
/* Task, Meeting or Person, guessed from the words. known = a name of someone in the list is in it */
function dyKind(text,q,known){
 var s=String(text||'').trim();
 if(/\b(meet|meeting|ketemu|zoom|coffee|ngopi|trme)\b/i.test(s))return 'Meeting';
 if(q&&q.at&&known&&!/^(call|telp|telepon|send|kirim|text|chat|wa|remind|follow up)\b/i.test(s))return 'Meeting';
 var w=s.split(/\s+/);
 if((!q||(!q.at&&q.day===null))&&w.length>=2&&w.length<=3&&w.every(function(x){return /^[A-Z][A-Za-z'.]*$/.test(x)})&&!/^(Call|Send|Buy|Pay|Ask|Email|Book|Check|Follow|Text|Make|Fix|Plan|Read|Write|Prepare|Order|Get|Give)$/.test(w[0]))return 'Person';
 return 'Task'}

/* ---------- Team ---------- */
/* the closest people to their next step: 3,000 first, then their own goal if it is higher.
   list: [{n,v,goal,pan,root}]. Panelists, AJ and people at zero are never in it. */
function dyCalls(list){
 return list.filter(function(p){return !p.pan&&!p.root&&p.n!=='AJ'&&p.v>0}).map(function(p){
  var step=p.v<3000?3000:Math.max(p.goal||0,3000);
  return {n:p.n,step:step,short:Math.round(step-p.v)}}).filter(function(c){return c.short>0})
  .sort(function(a,b){return a.short-b.short||(a.n<b.n?-1:1)}).slice(0,3)}

/* one circle per person. list: [{id,n,v,mark}], W px wide, r radius. Heights count up from the axis.
   People at zero stand in a block with its own short axis; the rest sit at their points and stack when they would touch. */
function dyDots(list,W,r){
 var d=2*r,st=d+2,zero=list.filter(function(p){return !(p.v>0)}),rest=list.filter(function(p){return p.v>0});
 var cols=Math.max(3,Math.ceil(zero.length/5));cols=Math.min(cols,Math.max(3,Math.floor(W*.34/st)));
 var Z=cols*st,L=Z+r+10,R=r+2,top=rest.reduce(function(m,p){return Math.max(m,p.v)},10000),max=top>10000?Math.ceil(top/5000)*5000:10000;
 /* 0 to 3,000 gets nearly half the width: that is where most people stand, and they need room for their names */
 var X=function(v){v=Math.min(v,max);return L+(W-L-R)*(v<=3000?v/3000*.45:.45+(v-3000)/(max-3000)*.55)};
 var byName=function(a,b){return a.n<b.n?-1:a.n>b.n?1:String(a.id)<String(b.id)?-1:1};
 var dots=zero.slice().sort(byName).map(function(p,i){return {id:p.id,n:p.n,v:p.v||0,zero:true,x:1+r+(i%cols)*st,y:r+Math.floor(i/cols)*st,mark:false}});
 var placed=[];
 /* the marked ones go first so they stay on the axis */
 rest.slice().sort(function(a,b){return !!b.mark-!!a.mark||a.v-b.v||byName(a,b)}).forEach(function(p){
  var x=X(p.v),l=0;
  while(placed.some(function(q){return q.l===l&&Math.abs(q.x-x)<d+1}))l++;
  placed.push({x:x,l:l});dots.push({id:p.id,n:p.n,v:p.v,zero:false,x:x,y:r+l*st,mark:!!p.mark})});
 var height=dots.reduce(function(m,p){return Math.max(m,p.y+r)},0);
 return {dots:dots,W:W,r:r,Z:Z,L:L,max:max,X:X,height:height}}
/* a name for every dot with points: the marked ones placed first, then by points. First name only, two words when two share it.
   Names never touch another name or a dot; up to 7 rows above the dots, and one that cannot fit is left out (it is in the list below).
   fs = font size, lh = row height. Returns [{n,x,y,w,dot,ax,from,mark}]: x centre and y bottom of the text, and the lead line from (dot,from) to (ax,y) */
function dyLabels(plot,fs,lh){
 var out=[],r=plot.r,base=4*r+10,who=plot.dots.filter(function(p){return !p.zero}).sort(function(a,b){return !!b.mark-!!a.mark||b.v-a.v||(a.n<b.n?-1:1)});
 var words=function(p){return String(p.n).replace(/\s*\(.*\)\s*$/,'').split(/\s+/)},count={};
 who.forEach(function(p){var f=words(p)[0].toLowerCase();count[f]=(count[f]||0)+1});
 /* does the line a to b come within d of the point */
 function near(a,b,p,d){var vx=b.x-a.x,vy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*vx+(p.y-a.y)*vy)/(vx*vx+vy*vy||1)));return Math.pow(a.x+t*vx-p.x,2)+Math.pow(a.y+t*vy-p.y,2)<d*d}
 function through(a,b,q){for(var k=0;k<=40;k++){var x=a.x+(b.x-a.x)*k/40,y=a.y+(b.y-a.y)*k/40;if(x>q.x-q.w/2-2&&x<q.x+q.w/2+2&&y>q.y+1&&y<q.y+lh-1)return true}return false}
 function side(a,b,c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)}
 function cross(a,b,c,d){return side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0}
 /* one go in the given order; each name takes the free spot nearest its dot, low rows first */
 function run(order,loose){
  var out=[],slope=loose?5:2.6;
  order.forEach(function(p){
   var W=words(p),n=W[0]+(count[W[0].toLowerCase()]>1&&W[1]?' '+W[1]:''),w=n.length*fs*.6+2,best=null,cost=1e9;
   var off=[0,w/2-5,5-w/2];for(var k=1;k<=(loose?22:14);k++)off.push(w/2-5+k*13,5-w/2-k*13);
   for(var row=0;row<7&&row*30<cost;row++)for(var i=0;i<off.length;i++){
    var cx=Math.max(w/2,Math.min(plot.W-w/2,p.x+off[i])),y=base+row*lh,ax=Math.max(cx-w/2+4,Math.min(cx+w/2-4,p.x));
    /* rather not sit right over another dot: its own name needs that room */
    var c=row*30+Math.abs(cx-p.x)*.4+4*plot.dots.filter(function(q){return q!==p&&!q.zero&&Math.abs(q.x-cx)<w/2}).length,a={x:p.x,y:p.y+r},b={x:ax,y:y},box={x:cx,y:y,w:w};
    if(c>=cost||Math.abs(ax-p.x)>Math.min(loose?84:56,(y-a.y)*slope))continue;
    if(out.some(function(q){return (Math.abs(q.x-cx)<(q.w+w)/2+6&&Math.abs(q.y-y)<lh)||through(a,b,q)||through({x:q.dot,y:q.from},{x:q.ax,y:q.y},box)}))continue;
    if(plot.dots.some(function(q){return q.y+r>y&&q.y-r<y+lh&&Math.abs(q.x-cx)<w/2+r+1}))continue;
    if(!loose&&(plot.dots.some(function(q){return q!==p&&near(a,b,q,r+1)})||out.some(function(q){return cross(a,b,{x:q.dot,y:q.from},{x:q.ax,y:q.y})})))continue;
    best={n:n,x:cx,y:y,w:w,dot:p.x,ax:ax,from:a.y,mark:!!p.mark};cost=c}
   if(best)out.push(best)});
  return out}
 /* marked then by points. The orange ones and the one with the most points are always placed first. If someone is left out, try other orders (left to right, right to left, then fixed shuffles) and keep the fullest.
    The first round keeps lines off other dots and lines, which people standing close together do not always allow */
 var marked=who.filter(function(p){return p.mark}),rest=who.filter(function(p){return !p.mark});
 marked=marked.concat(rest.slice(0,1));
 var byX=rest.slice(1).sort(function(a,b){return a.x-b.x||a.y-b.y}),seed=7;
 var orders=[who,marked.concat(byX),marked.concat(byX.slice().reverse())],best=[];
 for(var k=0;k<30;k++){var a=byX.slice();for(var m=a.length-1;m>0;m--){seed=(seed*16807)%2147483647;var n=seed%(m+1),t=a[m];a[m]=a[n];a[n]=t}orders.push(marked.concat(a))}
 for(var loose=0;loose<2;loose++)for(var o=0;o<orders.length&&best.length<who.length;o++){var got=run(orders[o],loose);if(got.length>best.length)best=got}
 return best}
/* the dot nearest a tap, within 22px (44px across) */
function dyNearest(plot,x,y){
 var best=null,bd=22*22;
 plot.dots.forEach(function(p){var q=(p.x-x)*(p.x-x)+(p.y-y)*(p.y-y);if(q<=bd){best=p;bd=q}});
 return best}
/* "Updated today", "Updated yesterday", "Update, 3 days old" */
function dyUpdated(age){return age<=0?'Updated today':age===1?'Updated yesterday':'Update, '+age+' days old'}

/* ---------- Find ---------- */
function dyNorm(s){return String(s==null?'':s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function dyWords(q){return dyNorm(q).split(/[^a-z0-9&]+/).filter(Boolean)}
/* data: {people:[{id,name,nick,texts:[],products:[{name,date}],last:'yyyy-mm-dd'}], other:[{kind,text,right,more,members:[ids],go}]} */
function dyIndex(data){
 return {people:(data.people||[]).map(function(p){
   var texts=(p.texts||[]).filter(Boolean).map(String),nt=texts.map(dyNorm),prods=(p.products||[]).map(function(x){return {n:dyNorm(x.name),name:x.name,date:x.date}});
   var name=dyNorm(p.name),nick=dyNorm(p.nick);
   return {id:p.id,name:name,nick:nick,texts:texts,nt:nt,prods:prods,last:p.last||'',all:name+'\n'+nick+'\n'+nt.join('\n'),plus:prods.map(function(x){return x.n}).join('\n')}}),
  other:(data.other||[]).map(function(o){return Object.assign({},o,{all:dyNorm(o.text+'\n'+(o.more||''))})})}}
/* a stretch of the text around the word */
function dySnip(text,at){
 var s=String(text).replace(/\s+/g,' ').trim();if(s.length<=90)return s;
 var a=Math.max(0,at-30);if(a){var sp=s.indexOf(' ',a);if(sp>-1&&sp<at)a=sp+1}
 var out=s.slice(a,a+90);if(a+90<s.length)out=out.replace(/\s+\S*$/,'')+'…';
 return (a?'…':'')+out}
/* people: name matches first, then nick, then the rest; within that the latest contact first.
   Someone found only by what they bought goes to the purchase rows, newest first. */
function dySearch(q,idx){
 var W=dyWords(q),res={people:[],other:[]};if(!W.length)return res;
 var bought=[],ids={};
 for(var i=0;i<idx.people.length;i++){
  var p=idx.people[i],ok=true,inText=true,k;
  for(k=0;k<W.length;k++){if(p.all.indexOf(W[k])<0){inText=false;if(p.plus.indexOf(W[k])<0){ok=false;break}}}
  if(!ok)continue;
  ids[p.id]=1;
  if(!inText){
   var x=p.prods.filter(function(y){return W.some(function(w){return y.n.indexOf(w)>-1})}).sort(function(a,b){return a.date<b.date?1:-1})[0];
   if(x){bought.push({id:p.id,date:x.date,product:x.name});continue}}
  var nameHas=W.filter(function(w){return p.name.indexOf(w)>-1}).length,nn=p.name+' '+p.nick;
  var rank=nameHas===W.length?0:W.every(function(w){return nn.indexOf(w)>-1})?1:W.some(function(w){return nn.indexOf(w)>-1})?2:3;
  var why='',top=0,at=0,best=0;
  for(k=0;k<p.nt.length;k++){
   var n=0,f=-1;for(var j=0;j<W.length;j++){var pos=p.nt[k].indexOf(W[j]);if(pos>-1){n++;if(f<0)f=pos}}
   if(n>top){top=n;best=k;at=f}}
  if(top)why=dySnip(p.texts[best],at);
  else{
   var pr=p.prods.filter(function(y){return W.some(function(w){return y.n.indexOf(w)>-1&&p.name.indexOf(w)<0})})[0];
   why=pr?{product:pr.name,date:pr.date}:p.texts[0]?dySnip(p.texts[0],0):''}
  res.people.push({id:p.id,rank:rank,last:p.last,why:why,name:p.name})}
 res.people.sort(function(a,b){return a.rank-b.rank||(a.last<b.last?1:a.last>b.last?-1:0)||(a.name<b.name?-1:1)});
 bought.sort(function(a,b){return a.date<b.date?1:-1});
 idx.other.forEach(function(o){
  var hit=W.every(function(w){return o.all.indexOf(w)>-1});
  if(o.members){
   var n=o.members.filter(function(id){return ids[id]}).length;
   if(hit||n)res.other.push({kind:o.kind,text:o.text,right:n&&!hit?o.kind+', '+n+' matching':o.kind,go:o.go})}
  else if(hit)res.other.push({kind:o.kind,text:o.text,right:o.kind,go:o.go})});
 bought.forEach(function(b){res.other.push({kind:'Bought',id:b.id,date:b.date,product:b.product})});
 return res}
/* the state of a person in plain words. o: {stage,days (since last message, null = never),since:'October',noReply} */
function dyState(o){
 if(o.stage==='Customer'||o.stage==='TRME Active')return 'Customer'+(o.since?' since '+o.since:'');
 if(o.stage==='Not Now')return 'Not now';
 if(o.stage==='Partner')return 'Partner';
 var d=o.days;if(d==null||d>=9999)return 'Not messaged yet';
 var ago=d<=0?'today':d===1?'yesterday':d<14?d+' days ago':d<60?Math.floor(d/7)+' weeks ago':d<730?Math.floor(d/30.4)+' months ago':Math.floor(d/365)+' years ago';
 return 'Messaged '+ago+(o.noReply?', no reply':'')}
