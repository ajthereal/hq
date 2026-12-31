/* The year page (js/day-year.js), pure rules: what each month needs, who is committed, the week's circles, free time for reels, the debt estimate. Tested. */
/* twelve month targets that grow by the same percent from last December and add up to the goal */
function yrTargets(base,goal){
 if(!(base>0)||!(goal>0))return [];
 var sum=function(g){var s=0,k=1;for(var i=0;i<12;i++){k*=g;s+=base*k}return s},lo=.5,hi=3;
 for(var i=0;i<60;i++){var mid=(lo+hi)/2;if(sum(mid)<goal)lo=mid;else hi=mid}
 var out=[],v=base;for(i=0;i<12;i++){v*=lo;out.push(Math.round(v))}
 return out}
/* org volume per month of the year, newest row wins. rows = teamdata, toNum reads a Sheet number */
function yrMonths(rows,year,toNum){
 var o=[];for(var i=0;i<12;i++)o.push(null);
 rows.forEach(function(r){var p=String(r.period||'').slice(0,7);if(r.type==='tov'&&r.scope==='org'&&p.slice(0,4)===String(year))o[+p.slice(5,7)-1]=toNum(r.value)});
 return o}
/* one month against its target. day = day of the month, 0 when the month is over */
function yrPace(v,target,day,dim){
 var due=day?target*day/dim:target,early=day>0&&day<4;
 return {done:target?Math.min(100,v/target*100):0,pace:target&&!early?Math.max(0,Math.min(100,due/target*100)-Math.min(100,v/target*100)):0,
  gap:Math.round(due-v),near:day&&!early?Math.round(v/day*dim/100)*100:null,early:early}}
/* hist = own volume in the month before last-but-one ... [m-3, m-2, m-1, this month]. Committed = min or more three months in a row,
   the last three finished ones or the last two and this one. Near = the last two finished months, so this month decides */
function yrCommit(hist,min){
 var h=hist.map(function(v){return v!=null&&v>=min});
 if(h[1]&&h[2]&&(h[0]||h[3]))return 'in';
 return h[1]&&h[2]?'near':''}
/* how many committed people by the end of each quarter */
function yrSteps(goal){return [.3,.53,.77,1].map(function(x){return Math.round(goal*x)})}
function yrStep(goal,month){var q=Math.floor((month-1)/3);return {n:yrSteps(goal)[q],end:q*3+3}}
/* the seven days from Monday: full = talked to someone and reported it. touched and told are {iso:1} */
function yrWeek(days,touched,told){return days.map(function(d){return !!(touched[d]&&told[d])})}
/* a different one than last time; r is a number from 0 up to 1 */
function yrPick(ids,last,r){var a=ids.filter(function(x){return x!==last});if(!a.length)a=ids;return a.length?a[Math.min(a.length-1,Math.floor(r*a.length))]:''}
/* one free stretch per day, minutes from midnight. days = [{d,busy:[[a,b]]}], best n that are not next to each other */
function yrSlots(days,len,n){
 var A=10*60,Z=18*60,all=[];
 days.forEach(function(x){
  var t=A,best=null,b=x.busy.slice().sort(function(p,q){return p[0]-q[0]}).concat([[Z,Z]]);
  b.forEach(function(e){var end=Math.min(e[0],Z);if(end-t>=len&&(!best||end-t>best.b-best.a))best={d:x.d,a:t,b:end};t=Math.max(t,e[1])});
  if(best){best.next=best.b<Z?best.b:0;all.push(best)}});
 all.sort(function(p,q){return (q.b-q.a)-(p.b-p.a)||p.d-q.d});
 var out=[];all.forEach(function(s){if(out.length<n&&!out.some(function(o){return Math.abs(o.d-s.d)<2}))out.push(s)});
 if(out.length<n)all.forEach(function(s){if(out.length<n&&out.indexOf(s)<0)out.push(s)});
 return out.map(function(s){var a=s.a+(s.a>A?30:0);if(a+len>s.b)a=s.a;return {d:s.d,a:a,b:a+len,next:s.next}}).sort(function(p,q){return p.d-q.d})}
/* paid so far, and when it ends at the average of the months paid. pays = {'2027-01':n} */
function yrDebt(total,pays){
 var ks=Object.keys(pays||{}).filter(function(k){return pays[k]>0}).sort(),paid=ks.reduce(function(s,k){return s+pays[k]},0),end='';
 if(ks.length&&total>paid){var f=ks[0],l=ks[ks.length-1],idx=function(k){return +k.slice(0,4)*12+ +k.slice(5,7)-1},avg=paid/(idx(l)-idx(f)+1),m=idx(l)+Math.ceil((total-paid)/avg);
  end=Math.floor(m/12)+'-'+('0'+(m%12+1)).slice(-2)}
 return {paid:paid,left:Math.max(0,total-paid),end:end}}
/* "early 2028" from 2028-02 */
function yrWhen(ym){if(!ym)return '';var m=+ym.slice(5,7);return (m<5?'early ':m<9?'the middle of ':'late ')+ym.slice(0,4)}
/* books finished in a year: {'2027-01':{main:{t,done},light:{t,done}}} */
function yrBooksDone(B,year){var n=0;Object.keys(B||{}).forEach(function(m){if(m.slice(0,4)===String(year))Object.keys(B[m]).forEach(function(k){if(B[m][k]&&B[m][k].done)n++})});return n}
/* a plain message to send. o = {n, vol, target, month, behind, com, comGoal, stepN, stepMonth, dream, leads, lines, note, who} */
function yrMessage(o,num){
 var L=['My week: I did the work on '+o.n+' of 7 days.',
  o.month+' volume: '+num(o.vol)+' of '+num(o.target)+(o.behind>0?', '+num(o.behind)+' behind pace.':'.'),
  'Committed BRs: '+o.com+' of '+o.comGoal+'. Next is '+o.stepN+' by the end of '+o.stepMonth+'.'];
 if(o.who==='wife'){if(o.dream)L.push('The dream this week: '+o.dream+'.')}
 else if(o.lines)L.push(o.leads+' of '+o.lines+' lines '+(o.leads===1?'has':'have')+' a leader.');
 if(o.note)L.push('',o.note);
 return L.join('\n')}
