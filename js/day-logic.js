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
