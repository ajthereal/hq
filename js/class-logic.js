/* RCP class attendance: pure rules, no page and no Sheet, tested in tests/class.test.js. Names are compared in upper case. */
function cxNorm(s){return String(s==null?'':s).replace(/\(\s*LT\s*\)/gi,' ').replace(/\s+/g,' ').trim().toUpperCase()}
function cxTidy(s){s=String(s||'').replace(/\(\s*LT\s*\)/gi,' ').replace(/\s+/g,' ').trim();
 return s===s.toUpperCase()||s===s.toLowerCase()?s.toLowerCase().replace(/(^|[\s\-.(])([a-z\u00c0-\u00ff])/g,function(m,a,c){return a+c.toUpperCase()}):s}
/* the same person gets the same id on the iPhone and the iPad, so two first fills merge into one list */
function cxId(s){var h=2166136261,h2=5381,i,c;for(i=0;i<s.length;i++){c=s.charCodeAt(i);h=Math.imul(h^c,16777619);h2=Math.imul(h2,33)^c}return 'c'+(h>>>0).toString(36)+(h2>>>0).toString(36)}
function cxDay(v){v=String(v||'');var m=/^(\d{4}-\d\d-\d\d)/.exec(v);if(m)return m[1];var d=new Date(v);return !v||isNaN(d)?'':new Date(d.getTime()+7*36e5).toISOString().slice(0,10)}
function cxList(v){try{var a=typeof v==='string'?JSON.parse(v||'[]'):v;return Array.isArray(a)?a:[]}catch(e){return []}}
/* old records in teamdata: {date:{NAME:1}} */
function cxRec(rows){var o={};(rows||[]).forEach(function(r){if(r.type!=='mtg'||r.scope!=='rcp')return;var d=cxDay(r.period);if(!d)return;
 cxList(r.note).forEach(function(n){n=cxNorm(n);if(n)(o[d]=o[d]||{})[n]=1})});return o}

/* first fill. d: {brs:[{n,key,pan}], lead:[{n,key}], tree:{KEY:name}, rec:cxRec(), skip:[names that are the owner]}
   Two names join only when certain: the same leader key, tree key or exact name, or a one-word name that is a whole word of exactly one person. */
function cxFill(d){
 var skip={},ids={},alias={};(d.skip||[]).forEach(function(n){skip[cxNorm(n)]=1});
 function ident(key){return ids[key]||(ids[key]={key:key,names:{},lead:'',tree:'',br:0,dates:{},use:0})}
 function add(p,n){n=cxNorm(n);if(!n||skip[n])return;p.names[n]=1;(alias[n]=alias[n]||{})[p.key]=1}
 (d.brs||[]).forEach(function(b){var k=cxNorm(b.key||b.n);if(!k||skip[k])return;var p=ident(k);p.br=1;add(p,k)});
 (d.lead||[]).forEach(function(l){var k=cxNorm(l.key||l.n);if(!k||skip[k]||skip[cxNorm(l.n)])return;var p=ident(k);p.lead=l.n;add(p,k);add(p,l.n)});
 Object.keys(d.tree||{}).forEach(function(k){var K=cxNorm(k);if(!K||skip[K])return;var p=ident(K);p.tree=d.tree[k];add(p,K);add(p,d.tree[k])});
 var rec={};Object.keys(d.rec||{}).forEach(function(day){Object.keys(d.rec[day]).forEach(function(n){if(!skip[n])(rec[n]=rec[n]||{})[day]=1})});
 var names=Object.keys(rec).sort(),later=[],of={};
 function join(p,n){of[n]=p;add(p,n);p.use=1;Object.keys(rec[n]).forEach(function(day){p.dates[day]=1})}
 names.forEach(function(n){var hit=Object.keys(alias[n]||{});
  if(hit.length===1)join(ids[hit[0]],n);else if(hit.length>1||n.indexOf(' ')>-1)join(ident(hit.length?'REC:'+n:n),n);else later.push(n)});
 later.forEach(function(n){
  var hit=Object.keys(ids).filter(function(k){return Object.keys(ids[k].names).some(function(x){return x.split(' ').indexOf(n)>-1})});
  join(hit.length===1?ids[hit[0]]:ident(n),n)});
 var list=Object.keys(ids).map(function(k){return ids[k]}).filter(function(p){return p.br||Object.keys(p.dates).length>=2});
 var owners={};list.forEach(function(p){Object.keys(p.names).forEach(function(n){owners[n]=(owners[n]||0)+1})});
 return list.map(function(p){
  var keys=Object.keys(p.names).filter(function(n){return owners[n]===1||of[n]===p}).sort();
  var long=Object.keys(p.names).sort(function(a,b){return b.length-a.length||(a<b?-1:1)})[0]||p.key;
  return {id:cxId(p.key),name:p.lead||cxTidy(p.tree||long),keys:JSON.stringify(keys),phone:'',off:'',added:''}})
  .sort(function(a,b){return a.name<b.name?-1:1})}

/* the classpeople rows as people. off: '' here, '1' does not need to attend, 'into:<id>' is the same person as that row */
function cxPeople(rows){
 var by={},out={};(rows||[]).forEach(function(r){if(r.id)by[r.id]=r});
 function root(id){var seen=[],r;while((r=by[id])&&String(r.off).indexOf('into:')===0&&by[r.off.slice(5)]){
   if(seen.indexOf(id)>-1)return seen.slice(seen.indexOf(id)).sort()[0];seen.push(id);id=r.off.slice(5)}return id}
 Object.keys(by).forEach(function(id){var k=root(id),r=by[k];
  var p=out[k]||(out[k]={id:k,name:String(r.name||'').trim()||'No name',off:String(r.off)==='1',added:r.added||'',phone:String(r.phone||''),keys:[],ids:[],parts:[]});
  p.ids.push(id);cxList(by[id].keys).forEach(function(n){n=cxNorm(n);if(n&&p.keys.indexOf(n)<0)p.keys.push(n)});
  if(id!==k){p.parts.push({id:id,name:by[id].name});if(!p.phone)p.phone=String(by[id].phone||'')}});
 return Object.keys(out).map(function(k){return out[k]})}
/* classlog by date|person */
function cxLogs(rows,cls){var o={};(rows||[]).forEach(function(r){if((r['class']||'rcp')===(cls||'rcp'))o[cxDay(r.date)+'|'+r.pid]=r});return o}
function cxCame(p,day,rec,logs){
 if(p.ids.some(function(id){var r=logs[day+'|'+id];return r&&String(r.came)==='1'}))return true;
 var s=rec[day];return !!s&&p.keys.some(function(k){return s[k]})}
function cxFromRec(p,day,rec){var s=rec[day];return !!s&&p.keys.some(function(k){return s[k]})}
function cxReminded(p,day,logs){var t='';p.ids.forEach(function(id){var r=logs[day+'|'+id];if(r&&r.reminded&&String(r.reminded)>t)t=String(r.reminded)});return t}
/* the dates that have a record: an old list, or at least one tick */
function cxDates(rec,logs){var o={};Object.keys(rec).forEach(function(d){o[d]=1});Object.keys(logs).forEach(function(k){if(String(logs[k].came)==='1')o[k.split('|')[0]]=1});return Object.keys(o).sort()}

/* what is known before the day: visits out of total, how many records in a row were missed, when they last came */
function cxStats(p,day,dates,rec,logs){
 var s={visits:0,total:0,streak:0,last:''};
 dates.forEach(function(d){if(d>=day)return;s.total++;if(cxCame(p,d,rec,logs)){s.visits++;s.streak=0;s.last=d}else s.streak++});
 s.g=!s.visits?'never':s.streak?'miss':'last';return s}
/* missed first (most past visits, then the longest absence), then never joined, then came last time */
function cxOrder(list){var G={miss:0,never:1,last:2};
 return list.slice().sort(function(a,b){var x=a.s,y=b.s;
  return G[x.g]-G[y.g]||(x.g==='miss'?y.visits-x.visits||y.streak-x.streak:0)||(a.p.name<b.p.name?-1:1)}).map(function(o){return {id:o.p.id,g:o.s.g}})}
var CX_MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function cxShort(d){return +d.slice(8,10)+' '+CX_MON[+d.slice(5,7)-1]}
/* the quiet line under a name */
function cxLine(s,added,day){
 if(s.g==='last')return 'Came last time';
 if(s.g==='miss')return (s.streak===1?'Missed last time':'Missed the last '+s.streak)+', last came '+cxShort(s.last);
 return added&&(Date.parse(day)-Date.parse(added))/864e5<=14?'New':'Not joined yet'}
/* RCP runs Tuesday to Friday */
function cxClassDay(day){var w=new Date(day+'T00:00:00Z').getUTCDay();return w>=2&&w<=5}
function cxIsEvent(title){return /^\s*rcp\b(?!.*post)/i.test(String(title||''))}
/* the message, by when it is sent. now is minutes from midnight */
function cxText(first,day,today,now,came){
 if(day>today)return 'Pagi '+first+'! Besok jam 8 RCP ya, sampe ketemu di sana';
 if(day===today&&now<480)return 'Pagi '+first+'! Nanti jam 8 RCP ya, sampe ketemu di sana';
 return came?'':'Hai '+first+', tadi gak keliatan di RCP. Semuanya baik?'}
/* Monitoring's lists: one RCP entry per date, old lists and ticks together. lead: [{n,key}] */
function cxAddTicks(list,people,logs,lead){
 var by={},out=[];
 function entry(d,raw){var e=by[d];if(!e){e=by[d]={d:raw,set:{}};out.push(e)}return e}
 list.forEach(function(x){var e=entry(cxDay(x.d)||x.d,x.d);Object.keys(x.set).forEach(function(k){e.set[k]=1})});
 Object.keys(logs).forEach(function(k){var r=logs[k];if(String(r.came)!=='1')return;var i=k.indexOf('|'),d=k.slice(0,i),id=k.slice(i+1);
  var p=people.filter(function(x){return x.ids.indexOf(id)>-1})[0];if(!p)return;
  var e=entry(d,d),names=p.keys.concat([cxNorm(p.name)]);
  names.forEach(function(n){e.set[n]=1});
  (lead||[]).forEach(function(l){if(l.key&&names.indexOf(cxNorm(l.n))>-1)e.set[cxNorm(l.key)]=1})});
 return out.sort(function(a,b){return a.d<b.d?-1:1})}
