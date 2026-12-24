/* Checkup plan: pure due logic shared by HQ and the Health app (tests/healthapp.test.js). Dates are yyyy-mm-dd text.
   Sheet tab healthplan: id, pid, what, every (months), last, next, booked, place, note, off.
   The id carries the kind (hp-<pid>-<kind>, or hp-<pid>-fu-<visit> for a one-off), so two devices that fill at once merge. */
var HPKIND={checkup:['Yearly checkup',12],dentist:['Dentist',6],eyes:['Eye check',12],height:['Height',3],scan:['Home scan',1]};
var HPUSUAL='Usual interval, change it to what your doctor says';
var HPM=['January','February','March','April','May','June','July','August','September','October','November','December'];
function hpUtc(s){var a=String(s).split('-');return Date.UTC(+a[0],+a[1]-1,+a[2])}
function hpIso(t){return new Date(t).toISOString().slice(0,10)}
function hpDays(a,b){return Math.round((hpUtc(b)-hpUtc(a))/864e5)}
function hpAddDays(s,n){return hpIso(hpUtc(s)+n*864e5)}
/* a month later than 31 January is the last day of February, not early March */
function hpAddMonths(s,n){var a=String(s).split('-'),y=+a[0],m=+a[1]-1+n,d=+a[2],end=new Date(Date.UTC(y,m+1,0)).getUTCDate();return hpIso(Date.UTC(y,m,Math.min(d,end)))}
function hpAge(dob,on){var a=String(dob).split('-'),b=String(on).split('-'),y=b[0]-a[0];return (+b[1]<+a[1]||(+b[1]===+a[1]&&+b[2]<+a[2]))?y-1:y}
function hpKind(text){text=String(text||'');
 if(/ophthalm|optic|optom|\beyes?\b|refract|\bmata\b|vision|glasses/i.test(text))return 'eyes';
 if(/dent|orthodon|\bgigi\b|tooth|teeth/i.test(text))return 'dentist';
 if(/p(a)?ediatric|general|internist|internal med|family (doctor|medicine)|\bgp\b|check.?up|medical check|dokter anak|\bumum\b/i.test(text))return 'checkup';
 return ''}
function hpVisitKind(v){return String(v.spec||'').trim()?hpKind(v.spec):hpKind(v.reason)}
/* the kind a follow-up belongs to: the doctor's own field first; an unknown specialist only counts for eyes or teeth */
function hpFuKind(v){var k=hpVisitKind(v);if(k)return k;var f=hpKind(v.fu);return !String(v.spec||'').trim()||f==='eyes'||f==='dentist'?f:''}
function hpPlanKind(p){var m=/-(checkup|dentist|eyes|scan|height)$/.exec(String(p.id));return m&&String(p.id).indexOf('-fu-')<0?m[1]:''}
function hpRows(logs,pid){return logs.filter(function(r){return r.pid===pid&&String(r.void)!=='1'})}
/* the latest date something of this kind was recorded */
function hpRecord(pid,kind,visits,logs,today){
 var d=visits.filter(function(v){return v.pid===pid&&hpVisitKind(v)===kind}).map(function(v){return v.date});
 hpRows(logs,pid).forEach(function(r){var m=String(r.metric);
  if(kind==='eyes'&&/myopia|axial|\beye\b|vision|sphere|cylinder/i.test(m))d.push(r.date);
  if(kind==='checkup'&&(r.src==='Lab'||(r.src==='Clinic'&&/^(bpsys|bpdia|glucose|hba1c|tc|ldl|hdl|tg|vitd)$/.test(m))))d.push(r.date);
  if(kind==='scan'&&r.src==='Omron')d.push(r.date);
  if(kind==='height'&&m==='height')d.push(r.date)});
 d=d.filter(function(x){return /^\d{4}-\d\d-\d\d$/.test(x)&&(!today||x<=today)}).sort();return d.length?d[d.length-1]:''}
function hpGlasses(p,visits,logs){return String(p.glasses||'')==='1'
 ||hpRows(logs,p.id).some(function(r){return /myopia|sphere|cylinder|glasses/i.test(r.metric)})
 ||visits.some(function(v){return v.pid===p.id&&/glasses|spectacle|kacamata|myopi|astigmat|optician/i.test([v.spec,v.reason,v.findings,v.fu].join(' '))})}
function hpOpenFu(v){return !!v.fudate&&String(v.fudone)!=='1'}
/* a one-off is named by the doctor's words when they are short; the full words stay in the note */
function hpShortFu(v){var f=String(v.fu||'');return f&&f.length<=32?f:v.spec?v.spec+' follow-up':'Follow-up'}
function hpFuPlan(v,kind){return {id:kind?'hp-'+v.pid+'-'+kind:'hp-'+v.pid+'-fu-'+v.id,pid:v.pid,what:kind?HPKIND[kind][0]:hpShortFu(v),
 every:kind?HPKIND[kind][1]:0,last:v.date,next:v.fudate,booked:'',place:v.place||'',note:'Follow-up from the doctor'+(v.fu?': '+v.fu:''),off:''}}
/* First run only: open follow-ups, then the usual plans. Anything with no record is spread out, one a week,
   checkups first and children first, so nothing starts as late. */
function hpFill(people,visits,logs,today){
 var out=[],have={},fresh=[];
 var ppl=people.slice().sort(function(a,b){return (hpAge(a.dob,today)>=18)-(hpAge(b.dob,today)>=18)});
 visits.filter(hpOpenFu).sort(function(a,b){return a.fudate<b.fudate?-1:a.fudate>b.fudate?1:0}).forEach(function(v){
  if(!people.some(function(p){return p.id===v.pid}))return;
  var k=hpFuKind(v);
  if(k&&visits.some(function(w){return w.pid===v.pid&&w.date>v.date&&hpVisitKind(w)===k}))return;
  var pl=hpFuPlan(v,k);if(have[pl.id])pl=hpFuPlan(v,'');
  have[pl.id]=1;out.push(pl)});
 ['checkup','dentist','eyes','height','scan'].forEach(function(k){ppl.forEach(function(p){
  var kid=hpAge(p.dob,today)<18,id='hp-'+p.id+'-'+k;
  if(have[id]||(k==='height'&&!kid)||(k==='scan'&&kid)||(k==='eyes'&&!kid&&!hpGlasses(p,visits,logs)))return;
  var last=hpRecord(p.id,k,visits,logs,today),pl={id:id,pid:p.id,what:HPKIND[k][0],every:HPKIND[k][1],last:last,next:last?hpAddMonths(last,HPKIND[k][1]):'',booked:'',place:'',note:HPUSUAL,off:''};
  if(!last)fresh.push(pl);out.push(pl)})});
 fresh.forEach(function(p,i){p.next=hpAddDays(today,7*(i+1))});
 return out}
/* a plan marked done on a date */
function hpDone(p,date){var o=Object.assign({},p),every=+p.every||0;o.last=date;o.booked='';
 if(every)o.next=hpAddMonths(date,every);else o.off='1';
 if(every&&/^Follow-up/.test(o.note))o.note=HPUSUAL;
 return o}
/* a saved visit, scan or height moves its plan forward; a new follow-up date from the doctor wins over the interval */
function hpMove(plans,visits,logs,today){
 var changed=false;
 var out=plans.map(function(p){
  if(String(p.off)==='1')return p;
  var k=hpPlanKind(p),o=p;
  if(k){
   var rec=hpRecord(p.pid,k,visits,logs,today);
   if(rec&&rec>String(p.last||'')){
    o=hpDone(p,rec);
    if(p.booked&&p.booked>hpAddDays(rec,14))o.booked=p.booked;
    var f=visits.filter(function(v){return v.pid===p.pid&&v.date===rec&&hpVisitKind(v)===k&&hpOpenFu(v)&&v.fudate>rec})[0];
    if(f){o.next=f.fudate;o.note=hpFuPlan(f,k).note;o.off=''}}
   else{/* the follow-up was marked done on the visit itself */
    var src=/^Follow-up/.test(p.note)&&visits.filter(function(v){return v.pid===p.pid&&v.fudate===p.next&&String(v.fudone)==='1'&&hpFuKind(v)===k})[0];
    if(src&&p.next<=today)o=hpDone(p,p.next)}}
  else{
   var vid=String(p.id).split('-fu-')[1],s=visits.filter(function(v){return v.id===vid})[0];
   if(s){var later=visits.filter(function(v){return v.pid===p.pid&&v.id!==s.id&&v.date>s.date&&v.date<=today&&String(v.spec||'').toLowerCase()===String(s.spec||'').toLowerCase()})[0];
    if(later){o=hpDone(p,later.date);if(hpOpenFu(later)){o.off='';o.next=later.fudate}}
    else if(String(s.fudone)==='1')o=hpDone(p,s.fudate<=today?s.fudate:today)}}
  if(o!==p)changed=true;
  return o});
 /* follow-ups written down after the first fill that no plan covers yet */
 if(plans.length)visits.filter(hpOpenFu).forEach(function(v){
  if(v.fudate<today||hpFuKind(v))return;
  if(out.some(function(p){return p.id==='hp-'+v.pid+'-fu-'+v.id}))return;
  if(visits.some(function(w){return w.pid===v.pid&&w.date>v.date&&String(w.spec||'').toLowerCase()===String(v.spec||'').toLowerCase()}))return;
  out.push(hpFuPlan(v,''));changed=true});
 return {plans:out,changed:changed}}
/* {now, soon, later}: each entry {plan, kind, date, state} where state is ask (booked date passed), booked, new (nothing recorded) or due */
function hpDue(plans,visits,logs,today){
 var r={now:[],soon:[],later:[]},end=hpAddDays(today,30);
 hpMove(plans,visits,logs,today).plans.forEach(function(p){
  if(String(p.off)==='1')return;
  var date=p.booked||p.next;if(!date)return;
  var state=p.booked?(p.booked<today?'ask':'booked'):p.last?'due':'new';
  r[date<=today?'now':date<=end?'soon':'later'].push({plan:p,kind:hpPlanKind(p),date:date,state:state})});
 Object.keys(r).forEach(function(k){r[k].sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:a.plan.id<b.plan.id?-1:1})});
 return r}
/* appointments are anything that is not measured at home */
function hpHome(e){return e.kind==='scan'||e.kind==='height'}
function hpRank(e,today){
 if(e.state==='ask')return 0;
 if(e.state==='booked')return hpDays(today,e.date)<=7?1:9;
 if(hpHome(e))return e.date<=today?5:9;
 if(hpDays(today,e.date)>30)return 9;
 return e.state==='new'?4:e.date<=today?2:3}
/* the one line HQ shows in To do, or null */
function hpHq(due,today){
 var a=due.now.concat(due.soon,due.later).filter(function(e){return hpRank(e,today)<9});
 a.sort(function(x,y){return hpRank(x,today)-hpRank(y,today)||(x.date<y.date?-1:x.date>y.date?1:0)});
 return a[0]||null}
/* the appointment shown large: the most pressing one, home measurements only when there is nothing else */
function hpNext(due,today){
 var a=due.now.concat(due.soon,due.later),b=a.filter(function(e){return !hpHome(e)});if(b.length)a=b;
 var r=function(e){return e.state==='ask'?0:e.state==='booked'&&hpDays(today,e.date)<=30?1:2};
 a.sort(function(x,y){return r(x)-r(y)||(x.date<y.date?-1:x.date>y.date?1:0)});
 return a[0]||null}
function hpShortDate(s,today){var a=s.split('-');return +a[2]+' '+HPM[+a[1]-1]+(a[0]!==today.slice(0,4)?' '+a[0]:'')}
function hpMonth(s,today){var a=s.split('-');return HPM[+a[1]-1]+(Math.abs(hpDays(today,s))>240?' '+a[0]:'')}
/* "around June", "due this month", "on 5 January". Nothing is called late without a record. */
function hpWhen(e,today){
 if(e.state==='booked')return e.date===today?'today':e.date===hpAddDays(today,1)?'tomorrow':'on '+hpShortDate(e.date,today);
 if(e.state==='ask')return 'booked for '+hpShortDate(e.date,today);
 if(e.date.slice(0,7)===today.slice(0,7))return e.state==='new'?'this month':'due this month';
 if(e.date<today)return e.state==='new'?'not recorded yet':'due since '+hpMonth(e.date,today);
 return 'around '+hpMonth(e.date,today)}
/* colour by days since the last check */
function hpShade(days){return days==null?'free':days<=21?'morn':days<=60?'noon':days<=120?'aft':days<=365?'eve':'night'}
function hpAgo(d){if(d<=0)return 'today';if(d===1)return 'yesterday';if(d<7)return d+' days ago';if(d<14)return 'last week';if(d<60)return Math.floor(d/7)+' weeks ago';if(d<730)return Math.floor(d/30.4)+' months ago';return Math.floor(d/365)+' years ago'}
/* A number on the scan pad. out: outside the accepted range, do not save. odd: far from last time, ask once. */
var HPFAR={weight:function(l){return Math.max(3,l*0.08)},bodyfat:function(){return 6},muscle:function(){return 5},visceral:function(){return 4},rm:function(l){return l*0.15},bodyage:function(){return 8}};
function hpCheck(metric,raw,last,range,unit){
 var v=parseFloat(raw);if(isNaN(v))return {out:true,msg:'Type the number, or tap Skip.'};
 if(range&&(v<range[0]||v>range[1]))return {out:true,msg:'It should be between '+range[0]+' and '+range[1]+' '+unit+'. Check the number.'};
 if(last==null)return null;
 var far=metric==='height'?(v<last-1.5||v>last+12):HPFAR[metric]?Math.abs(v-last)>HPFAR[metric](last):false;
 return far?{out:false,msg:'Last time was '+last+'. Is '+v+' right?'}:null}
/* who "You" is: a row marked me, else the only adult man in the list */
function hpMe(people,today){var m=people.filter(function(p){return String(p.me)==='1'})[0];if(m)return m.id;
 var a=people.filter(function(p){return p.sex==='m'&&hpAge(p.dob,today)>=18});return a.length===1?a[0].id:''}
/* the Sheet tab goes through the same pull and save as the other health tabs */
var HPL=[];
if(typeof XT!=='undefined'){try{HPL=JSON.parse(localStorage.getItem('hq-hplan')||'[]')}catch(e){}XT.healthplan=['hq-hplan',function(){return HPL},function(r){HPL=r}]}
