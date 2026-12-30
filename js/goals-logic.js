/* Set goals, pure rules (no page, no Sheet), tested in tests/goals.test.js.
   TG = rows of the teamgoals tab, one per person per month: {id,period,name,key,goal,team,note,at}, all strings,
   goal and team in full points ('' = not set). The note is for the goals page only: nothing here copies it anywhere. */
var TG=[];
/* from the 25th on, the goals being set are next month's */
function goalMonth(today){var y=+today.slice(0,4),m=+today.slice(5,7);if(+today.slice(8,10)>=25){m++;if(m>12){m=1;y++}}return y+'-'+('0'+m).slice(-2)}
function goalShift(mo,n){var t=(+mo.slice(0,4))*12+(+mo.slice(5,7))-1+n;return Math.floor(t/12)+'-'+('0'+(t%12+1)).slice(-2)}
function tgId(mo,key,name){return mo+'|'+(key||spNorm(name))}
/* the row for one person: by genealogy key first, then by name (a row or a person without a key) */
function tgFind(rows,mo,key,names){
 var M=rows.filter(function(r){return r.period===mo}),N=(names||[]).map(spNorm);
 var L=key?M.filter(function(r){return r.key===key}):[];
 if(!L.length)L=M.filter(function(r){return (!key||!r.key)&&N.indexOf(spNorm(r.name))>-1});
 return L.sort(function(a,b){return String(a.at)<String(b.at)?1:-1})[0]||null}
/* a month with at least one goal or team goal takes all its goals from here; any other month keeps the tree's */
function tgHas(rows,mo){return rows.some(function(r){return r.period===mo&&(+r.goal>0||+r.team>0)})}
/* change one person's row, made on the first real change. Returns the row, or null when there is nothing to change */
function tgSet(rows,mo,e,patch,at){
 var r=tgFind(rows,mo,e.key,e.names||[e.n]);
 if(!r){if(!Object.keys(patch).some(function(k){return patch[k]!==''}))return null;
  r={id:tgId(mo,e.key,e.n),period:mo,name:e.n,key:e.key||'',goal:'',team:'',note:'',at:''};rows.push(r)}
 else if(!Object.keys(patch).some(function(k){return r[k]!==patch[k]}))return null;
 Object.keys(patch).forEach(function(k){r[k]=patch[k]});r.at=at;return r}
/* spotted entries (spot-logic.js) */
function tgGoals(E,rows,mo){if(!tgHas(rows,mo))return E;
 E.forEach(function(e){var r=tgFind(rows,mo,e.key,e.names);e.goal=r?+r.goal||0:0});return E}
/* the goals tree's legs, with the team goal of each leg's own person */
function tgSections(sections,rows,mo){if(!tgHas(rows,mo))return sections;
 return sections.map(function(sc){var r=sc.legKey?tgFind(rows,mo,spKey(sc.legKey),[sc.title]):null;
  return Object.assign({},sc,{legGoal:r?(+r.team||0)/1000:0})})}
/* goal and leg goal per key (monInfo). people = [[key,name]]. AJ's own entry (rootKey) is left as it is */
function tgInfo(I,rows,mo,people,rootKey){if(!tgHas(rows,mo))return I;
 Object.keys(I).forEach(function(k){if(k!==rootKey){I[k].goal=0;I[k].tg=0}});
 people.forEach(function(p){if(p[0]===rootKey)return;var r=tgFind(rows,mo,p[0],[p[1]]);if(!r)return;
  var x=I[p[0]]=I[p[0]]||{};x.goal=+r.goal||0;x.tg=+r.team||0});
 return I}
/* who is listed: that month's spotted list, else the nearest earlier month's. sel(mo) -> names or null */
function goalNames(sel,months,mo){
 var own=sel(mo);if(own)return {names:own,own:true};
 var L=months.filter(function(m){return m<mo}).sort().reverse();
 for(var i=0;i<L.length;i++){var n=sel(L[i]);if(n&&n.length)return {names:n,own:false}}
 return {names:[],own:false}}
/* saved names to entries; a name nobody answers to stays, under that name */
function goalEntries(E,names){var out=[],stubs=[];
 names.forEach(function(n){var e=spotFind(E,n);
  if(!e){e=stubs.filter(function(s){return s.n===n})[0];if(!e){e={n:n,key:'',names:[spNorm(n)],br:false,rising:false,v:null,pan:0,label:'',goal:0,sec:-1,pos:0,anc:[],stub:true};stubs.push(e)}}
  if(out.indexOf(e)<0)out.push(e)});
 return {list:out,stubs:stubs}}
/* a new month has no rising rows yet: the newest earlier month's stand in */
function goalRising(R,mo,later){if(R[mo]||!later)return R[mo]||[];
 var k=Object.keys(R).filter(function(m){return m<mo}).sort().pop();return k?R[k]:[]}
/* one person's points and team volume in a month, from the newest pv row of that key; null = no data (not zero) */
function pvHist(rows,key,mo,toNum){
 var best=null,bd='';if(!key)return null;
 rows.forEach(function(r){if(r.type!=='pv'||String(r.period||'').slice(0,7)!==mo||spKey(r.scope)!==key)return;
  var a=(r.note||'').match(/asof:(\d{4}-\d{2}-\d{2})/),d=a?a[1]:'';if(best&&d<bd)return;
  var l=(r.note||'').match(/ltsv:([\d.,]+)/),v=toNum(r.value);best={v:v,team:l?toNum(l[1]):v};bd=d});
 return best}
function goalStep(cur,dir){return Math.max(0,cur+dir*500)}
/* the first plus on a team goal starts from last month's team volume, rounded up to a thousand */
function teamStep(cur,dir,last){if(!cur)return dir>0?Math.ceil((last||1)/1000)*1000:0;return Math.max(0,cur+dir*1000)}
