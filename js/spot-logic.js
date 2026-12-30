/* The people AJ is spotting for a month, pure rules (no page, no Sheet), tested in tests/spot.test.js:
   one entry per person out of the PDF's BRs, the Rising names and the goals tree, and the report to his uplines. */
function spKey(s){return String(s||'').replace(/\s*\(LT\)\s*$/i,'').trim().toUpperCase()}
function spNorm(s){return String(s||'').replace(/\s*\(LT\)\s*/i,' ').replace(/\s+/g,' ').trim().toLowerCase()}
/* one of the two names is the start of the other, by whole words */
function spStarts(a,b){return a.indexOf(b+' ')===0||b.indexOf(a+' ')===0}
/* o: {brs:[{n,key,pan,v}], rising:[{n}], sections (the goals tree), rootKey (AJ)}
   -> [{n,key,br,pan,v (null = no PDF row),rising,label,goal,sec (section index, -1 none),pos (order in it),anc ([entries above in it])}] */
function spotJoin(o){
 var E=[],root=spKey(o.rootKey),rootNames={aj:1};if(root)rootNames[spNorm(root)]=1;
 function add(n,key){var e={n:n,key:key||'',br:false,pan:0,v:null,rising:false,label:'',goal:0,sec:-1,pos:0,anc:[],names:[spNorm(n)],tree:false,occ:[]};E.push(e);return e}
 function alias(e,n){n=spNorm(n);if(n&&e.names.indexOf(n)<0)e.names.push(n)}
 /* same full name, else the only one whose name starts the same way; two that could be meant: nobody */
 function find(n,ok){
  n=spNorm(n);var L=E.filter(function(e){return ok(e)&&e.names.indexOf(n)>-1});
  if(!L.length)L=E.filter(function(e){return ok(e)&&!e.tree&&e.names.some(function(a){return spStarts(a,n)})});
  return L.length===1?L[0]:null}
 function byKey(k){return E.filter(function(e){return e.key===k})[0]}
 o.brs.forEach(function(b){var e=add(b.n,b.key);e.br=true;e.pan=b.pan?1:0;e.v=b.v;alias(e,b.key)});
 var nodes=[],pos=0;
 (o.sections||[]).forEach(function(sc,s){var walk=function(ns,anc){(ns||[]).forEach(function(x){
   var name=String(x.name||'').trim(),k=spKey(x.key),isRoot=(k&&k===root)||rootNames[spNorm(name)],me={x:x,s:s,pos:pos++,anc:anc,e:null};
   if(name&&!isRoot)nodes.push(me);
   walk(x.children,name&&!isRoot?anc.concat(me):anc)})};walk(sc.nodes,[])});
 function take(me,e){me.e=e;e.tree=true;alias(e,me.x.name);e.occ.push(me)}
 /* nodes with a genealogy key first, they are certain */
 nodes.forEach(function(me){var k=spKey(me.x.key);if(k)take(me,byKey(k)||add(String(me.x.name).trim(),k))});
 (o.rising||[]).forEach(function(r){var name=String(r.n||'').trim();if(!name||rootNames[spNorm(name)])return;
  var e=find(name,function(){return true})||add(name);e.rising=true;alias(e,name)});
 nodes.forEach(function(me){if(me.e)return;var name=String(me.x.name).trim(),e=find(name,function(){return true});take(me,e||add(name))});
 /* where each one stands: their own leg first, else the deepest place they are named (the later section on a tie) */
 E.forEach(function(e){
  var own=-1;(o.sections||[]).some(function(sc,s){var k=spKey(sc.legKey);if((k&&k===e.key)||(!k&&e.names.indexOf(spNorm(sc.title))>-1)){own=s;return true}return false});
  var list=own<0?e.occ:e.occ.filter(function(m){return m.s===own});
  var at=list.slice().sort(function(a,b){return a.anc.length-b.anc.length||a.pos-b.pos}).pop();
  if(at){e.sec=at.s;e.pos=at.pos;e.anc=at.anc.map(function(m){return m.e})}else if(own>-1){e.sec=own;e.pos=-1}
  [at].concat(e.occ).forEach(function(m){if(!m)return;if(!e.goal&&m.x.goal>0)e.goal=m.x.goal*1000;if(!e.label&&m.x.label)e.label=String(m.x.label)})});
 /* a name is how a choice is saved, so no two people share one */
 var seen={};E.forEach(function(e){var n=e.n,i=2;while(seen[n])n=e.n+' ('+(i++)+')';seen[n]=1;e.n=n});
 return E}
/* the entry a saved name means, or null */
function spotFind(E,name){
 var x=E.filter(function(e){return e.n===name})[0];if(x)return x;
 var n=spNorm(name),L=E.filter(function(e){return e.names.indexOf(n)>-1});return L.length===1?L[0]:null}
function spotPick(E,names){var out=[];(names||[]).forEach(function(n){var e=spotFind(E,n);if(e&&out.indexOf(e)<0)out.push(e)});return out}
/* highest points first; people without a PDF row after them */
function spotSort(L){return L.slice().sort(function(a,b){return (a.v==null)-(b.v==null)||(b.v||0)-(a.v||0)||(a.n<b.n?-1:1)})}
/* every pickable person, once, in the three groups that Edit names and All names show:
   BRs by points, Rising and Others by name. Empty groups are left out. */
function spotGroups(E){
 var byName=function(a,b){return a.n<b.n?-1:1};
 return [['Brand Representatives',E.filter(function(e){return e.br}).sort(function(a,b){return (b.v||0)-(a.v||0)||byName(a,b)})],
  ['Rising',E.filter(function(e){return !e.br&&e.rising}).sort(byName)],
  ['Others',E.filter(function(e){return !e.br&&!e.rising}).sort(byName)]].filter(function(g){return g[1].length})}
/* the words after a name: in the report (slash) and on the screen */
function spotFig(e,fmt,sep){
 if(e.v!=null)return e.goal?fmt(e.v)+sep+fmt(e.goal):e.pan&&!e.v?'Panelist':fmt(e.v);
 return e.label||(e.rising?'Rising':'')}
/* How the report's lines look, all in this one place (WhatsApp plain text). depth = how many spotted people stand above this one */
var SPLINE={
 leg:function(title,vol,goal){return 'Leg '+title+' '+vol+' / '+goal},
 person:function(depth,name,fig){return new Array(depth+1).join('  ')+name+(fig?' '+fig:'')},
 others:'Others'};
/* o: {date, tov, tovGoal, pace:{pct,need}|null, aj:{v,goal}, sel:[entries], sections, leg(sc)->volume or null, pc (today's pace for 3,000), fmt} */
function spotReport(o){
 var f=o.fmt,L=['Monitoring AJ \u00b7 '+o.date,''],sel=o.sel;
 L.push('TOV '+f(o.tov)+(o.tovGoal?' / '+f(o.tovGoal)+' ('+Math.round(o.tov/o.tovGoal*100)+'%)':''));
 if(o.pace)L.push('Pace '+o.pace.pct+'%, need '+f(o.pace.need)+' per day');
 L.push('','AJ '+f(o.aj.v)+(o.aj.goal?' / '+f(o.aj.goal):''),'');
 function line(e,d){var t=spotFig(e,f,' / ');return SPLINE.person(d,e.n,t==='Panelist'?'0':t)}
 (o.sections||[]).forEach(function(sc,s){
  var mine=sel.filter(function(e){return e.sec===s}).sort(function(a,b){return a.pos-b.pos});
  if(!mine.length)return;
  var vol=sc.legKey&&sc.legGoal?o.leg(sc):null,head=vol!=null;
  if(head)L.push(SPLINE.leg(sc.title,f(vol),f(sc.legGoal*1000)));
  else if(L[L.length-1]!=='')L.push('');
  mine.forEach(function(e){L.push(line(e,e.anc.filter(function(a){return mine.indexOf(a)>-1}).length))})});
 var rest=spotSort(sel.filter(function(e){return e.sec<0}));
 if(rest.length){if(L[L.length-1]!=='')L.push('');L.push(SPLINE.others);rest.forEach(function(e){L.push(line(e,0))})}
 var br=sel.filter(function(e){return e.br&&e.v!=null}),need=spotSort(br.filter(function(e){return !e.pan&&e.v<3000&&e.v<o.pc}));
 if(br.length){if(L[L.length-1]!=='')L.push('');
  L.push('Reached 3,000: '+br.filter(function(e){return e.v>=3000}).length+' of '+br.length);
  if(need.length)L.push('Behind pace, needs a call: '+need.map(function(e){return e.n}).join(', '))}
 while(L[L.length-1]==='')L.pop();
 return L.join('\n')}
