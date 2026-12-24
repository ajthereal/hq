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
  return {id:cxId(p.key),name:p.lead||cxTidy(p.tree||long),keys:JSON.stringify(keys),phone:'',off:'',added:'',under:''}})
  .sort(function(a,b){return a.name<b.name?-1:1})}

/* the classpeople rows as people. off: '' here, '1' does not need to attend, 'into:<id>' is the same person as that row.
   A couple split in two: the second row has pair (the first row's id) and split (that day). Its person gets .of (the first), the first gets .half.
   An empty split only sets two people side by side: nothing is shared between them */
function cxPeople(rows){
 var by={},out={};(rows||[]).forEach(function(r){if(r.id)by[r.id]=r});
 function root(id){var seen=[],r;while((r=by[id])&&String(r.off).indexOf('into:')===0&&by[r.off.slice(5)]){
   if(seen.indexOf(id)>-1)return seen.slice(seen.indexOf(id)).sort()[0];seen.push(id);id=r.off.slice(5)}return id}
 Object.keys(by).forEach(function(id){var k=root(id),r=by[k];
  var p=out[k]||(out[k]={id:k,under:String(r.under||''),name:String(r.name||'').trim()||'No name',off:String(r.off)==='1',added:r.added||'',phone:String(r.phone||''),keys:[],ids:[],parts:[]});
  p.ids.push(id);cxList(by[id].keys).forEach(function(n){n=cxNorm(n);if(n&&p.keys.indexOf(n)<0)p.keys.push(n)});
  if(id!==k){p.parts.push({id:id,name:by[id].name});if(!p.phone)p.phone=String(by[id].phone||'');if(!p.under)p.under=String(by[id].under||'')}});
 Object.keys(out).forEach(function(k){var r=by[k],a=r.pair&&by[r.pair]?root(r.pair):'',p=out[k],q=out[a];
  if(!q||a===k||p.half||q.of||q.half)return;
  p.split=q.split=cxDay(r.split);p.of={id:q.id,name:q.name,ids:q.ids,keys:q.keys};q.half={id:p.id,name:p.name,ids:p.ids,keys:p.keys}});
 return Object.keys(out).map(function(k){return out[k]})}
/* classlog by date|person */
function cxLogs(rows,cls){var o={};(rows||[]).forEach(function(r){if((r['class']||'rcp')===(cls||'rcp'))o[cxDay(r.date)+'|'+r.pid]=r});return o}
/* came: '1' ticked, '0' not there (only for the second half of a pair), '' says nothing */
function cxTicked(p,day,logs,v){return p.ids.some(function(id){var r=logs[day+'|'+id];return !!r&&String(r.came)===v})}
function cxFromRec(p,day,rec){var s=rec[day];return !!s&&p.keys.some(function(k){return s[k]})}
/* old lists that already held the second half on their own are never read for them through the first */
function cxApart(b,split,rec){return Object.keys(rec).some(function(d){return d<=split&&cxFromRec(b,d,rec)})}
/* until the split we only know the pair came: on such a date, with nothing of their own, the second half follows the first */
function cxShared(p,day,rec,logs){
 var a=p.of||p,b=p.of?p:p.half;
 if(!(p.of||p.half)||day>p.split||cxTicked(b,day,logs,'1')||cxTicked(b,day,logs,'0')||cxFromRec(b,day,rec))return false;
 return cxTicked(a,day,logs,'1')||!cxApart(b,p.split,rec)}
function cxCame(p,day,rec,logs){
 if(cxTicked(p,day,logs,'1')||cxFromRec(p,day,rec))return true;
 return !!p.of&&cxShared(p,day,rec,logs)&&(cxTicked(p.of,day,logs,'1')||cxFromRec(p.of,day,rec))}
/* what a tap on the circle writes, as [[row id, came]]. null: an old list holds the tick */
function cxTap(p,all,day,rec,logs){
 if(!cxCame(p,day,rec,logs))return [[p.id,'1']];
 if(cxFromRec(p,day,rec))return null;
 var w=[];
 /* unticking the first half must not take the second half's tick with it */
 if(p.half)all.forEach(function(q){if(q.id===p.half.id&&cxShared(q,day,rec,logs)&&cxCame(q,day,rec,logs))w.push([q.id,'1'])});
 p.ids.forEach(function(i){var r=logs[day+'|'+i];if(r&&String(r.came)==='1')w.push([i,''])});
 if(p.of&&day<=p.split&&(cxTicked(p.of,day,logs,'1')||(!cxApart(p,p.split,rec)&&cxFromRec(p.of,day,rec))))w.push([p.id,'0']);
 return w}

/* a tick today after the split must count for one of them only, unless the couple already came today */
function cxSplitDay(p,today,yesterday,rec,logs){return cxCame(p,today,rec,logs)?today:yesterday}
/* "Ann Bob" becomes Ann (the same row) and Bob (a new row, or the one counted as one again before). Returns what cxUnsplit needs */
function cxSplit(rows,all,id,one,two,day){
 var a=rows.filter(function(r){return r.id===id})[0],p=all.filter(function(q){return q.id===id})[0];
 function free(n){return !all.some(function(q){return q.id!==id&&q.keys.indexOf(n)>-1})}
 function add(row,n){var k=cxList(row.keys);n=cxNorm(n);if(k.indexOf(n)<0&&free(n))k.push(n);return JSON.stringify(k)}
 var b=rows.filter(function(r){return r.id!==id&&p.ids.indexOf(r.id)>-1&&p.ids.indexOf(r.pair)>-1})[0],
  u={id:id,name:a.name,keys:a.keys,old:b?Object.assign({},b):null};
 a.name=one;a.keys=add(a,one);
 if(b)Object.assign(b,{name:two,keys:add(b,two),off:'',pair:id,split:day});
 else{var n=cxId(id+'|pair');while(rows.some(function(r){return r.id===n}))n=cxId(n);
  b={id:n,name:two,keys:add({},two),phone:'',off:'',added:a.added||'',under:'',pair:id,split:day};rows.push(b)}
 u.two=b.id;return u}
function cxUnsplit(rows,u){
 for(var i=rows.length-1;i>=0;i--){var r=rows[i];
  if(r.id===u.id){r.name=u.name;r.keys=u.keys}
  else if(r.id===u.two){if(u.old)Object.assign(r,u.old);else rows.splice(i,1)}}}
/* "Dan (Vera)" is greeted as Dan */
function cxFirst(name){return String(name).replace(/\([^)]*\)?/g,' ').trim().split(/\s+/)[0]||String(name)}
/* the latest time in a classlog field: reminded (before class) or post (asked to the postmeeting) */
function cxStamp(p,day,logs,f){var t='';p.ids.forEach(function(id){var r=logs[day+'|'+id];if(r&&r[f]&&String(r[f])>t)t=String(r[f])});return t}
function cxReminded(p,day,logs){return cxStamp(p,day,logs,'reminded')}
/* the dates that have a record: an old list, or at least one tick */
function cxDates(rec,logs){var o={};Object.keys(rec).forEach(function(d){o[d]=1});Object.keys(logs).forEach(function(k){if(String(logs[k].came)==='1')o[k.split('|')[0]]=1});return Object.keys(o).sort()}

/* what is known before the day: visits out of total, how many records in a row were missed, when they last came */
function cxStats(p,day,dates,rec,logs){
 var s={visits:0,total:0,streak:0,last:''};
 dates.forEach(function(d){if(d>=day)return;s.total++;if(cxCame(p,d,rec,logs)){s.visits++;s.streak=0;s.last=d}else s.streak++});
 s.g=!s.visits?'never':s.streak?'miss':'last';
 var prev=dates.filter(function(d){return d<day}).pop();if(prev&&cxShared(p,prev,rec,logs))s.pair=true;
 return s}
/* came often, now gone: the quiet line is written in full ink */
function cxCare(s){return s.visits>=5&&s.streak>=2}
var CX_MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function cxShort(d){return +d.slice(8,10)+' '+CX_MON[+d.slice(5,7)-1]}
/* the quiet line under a name */
function cxLine(s,added,day){
 var t=cxOwnLine(s,added,day);return s.pair?'As a pair, '+t.charAt(0).toLowerCase()+t.slice(1):t}
function cxOwnLine(s,added,day){
 if(s.g==='last')return 'Came last time';
 if(s.g==='miss')return (s.streak===1?'Missed last time':'Missed the last '+s.streak)+', last came '+cxShort(s.last);
 return added&&(Date.parse(day)-Date.parse(added))/864e5<=14?'New':'Not joined yet'}
/* RCP runs Tuesday to Friday */
function cxClassDay(day){var w=new Date(day+'T00:00:00Z').getUTCDay();return w>=2&&w<=5}
function cxIsEvent(title){return /^\s*rcp\b(?!.*post)/i.test(String(title||''))}
function cxIsPost(title){return /^\s*rcp\b.*post/i.test(String(title||''))}
/* the invite to the postmeeting. start is its calendar time as HH:MM, or '' without an event */
function cxPostText(first,start){var m=/^(\d\d?)[:.](\d\d)/.exec(start||'');
 return 'Makasih uda join RCP, '+first+'! Lanjut ke postmeeting yuk'+(m?', jam '+(+m[1])+(m[2]==='00'?'':'.'+m[2])+' ya':'')}
/* the message, by when it is sent. now is minutes from midnight */
function cxText(first,day,today,now,came){
 if(day>today)return 'Pagi '+first+'! Besok jam 8 RCP ya, sampe ketemu di sana';
 if(day===today&&now<480)return 'Pagi '+first+'! Nanti jam 8 RCP ya, sampe ketemu di sana';
 return came?'':'Hai '+first+', tadi gak keliatan di RCP. Semuanya baik?'}
/* Monitoring's lists: one RCP entry per date, old lists and ticks together. lead: [{n,key}] */
function cxAddTicks(list,people,logs,lead){
 var by={},out=[];
 function entry(d,raw){var e=by[d];if(!e){e=by[d]={d:raw,set:{}};out.push(e)}return e}
 function names(p){return p.keys.concat([cxNorm(p.name)])}
 /* the second half of a pair also marks the first half's keys, so a leader couple is counted once, under the first */
 function mark(e,p){var a=p.of&&p.split?names(p.of):names(p);
  a.concat(names(p)).forEach(function(n){e.set[n]=1});
  (lead||[]).forEach(function(l){if(l.key&&a.indexOf(cxNorm(l.n))>-1)e.set[cxNorm(l.key)]=1})}
 list.forEach(function(x){var e=entry(cxDay(x.d)||x.d,x.d);Object.keys(x.set).forEach(function(k){e.set[k]=1})});
 Object.keys(logs).forEach(function(k){var r=logs[k];if(String(r.came)!=='1')return;var i=k.indexOf('|'),d=k.slice(0,i),id=k.slice(i+1);
  var p=people.filter(function(x){return x.ids.indexOf(id)>-1})[0];if(p)mark(entry(d,d),p)});
 people.forEach(function(p){if(p.of&&p.split)out.forEach(function(e){if(p.keys.some(function(k){return e.set[k]}))mark(e,p)})});
 return out.sort(function(a,b){return a.d<b.d?-1:1})}

/* ---------- who is under who ----------
   d: {people: cxPeople() rows, gens: [[{name,up}] newest team snapshot with hand rows, then older ones], trees: [goals tree sections, newest first],
       rising: [{n,sp}], alias: [[name,key]], owner: [his names]}
   A unit is one person (a couple written as one node is one). Its names come from all of these. A one-word name that nobody carries in full
   joins a unit only when it is a whole word of exactly one. */
function cxTeams(d){
 var up={},at={};
 function find(a){while(up[a]!==a)a=up[a]=up[up[a]];return a}
 function add(n){if(!(n in up))up[n]=n;return n}
 function join(list){list=list.filter(Boolean);list.forEach(add);list.forEach(function(n){up[find(n)]=find(list[0])})}
 function words(n){return n.replace(/\([^)]*\)/g,' ').split(/[^A-Z0-9\u00c0-\u00de]+/).filter(Boolean)}
 var full={},loose=[];
 function mention(names,strong){names=names.map(cxNorm).filter(Boolean);
  var s=names.filter(function(n){return n.indexOf(' ')>-1||strong});
  if(s.length){join(s);names.forEach(function(n){if(s.indexOf(n)<0)loose.push([n,s[0]])})}
  else names.forEach(function(n){loose.push([n,''])})}
 var people=d.people||[],own=(d.owner||[]).map(cxNorm).filter(Boolean),main=(d.trees||[])[0]||[];
 /* a second half takes the place of the first, unless they have their own choice of upline. One split off a couple is left out of all name
    matching. One who always had their own row (no split day) keeps the names nobody else carries, so their downline still finds them */
 var solo=people.filter(function(p){return !p.of}),mate={};
 people.forEach(function(p){if(p.of&&!p.under)mate['p:'+p.id]='p:'+p.of.id});
 var taken={},own2={};
 function namesOf(p){return p.keys.concat([cxNorm(p.name)])}
 solo.forEach(function(p){namesOf(p).forEach(function(n){taken[n]=1})});
 var linked=people.filter(function(p){if(!p.of||p.split)return false;
  var mine=namesOf(p).filter(function(n){return !taken[n]&&namesOf(p.of).indexOf(n)<0});own2[p.id]=mine;return mine.length});
 join(own);
 (d.gens||[]).forEach(function(g){g.forEach(function(x){mention([x.name],1);if(x.up)mention([x.up],1)})});
 (d.alias||[]).forEach(function(a){var n=cxNorm(a[0]),k=cxNorm(a[1]);if(!n||!k)return;add(k);if(n.indexOf(' ')>-1)join([k,n]);else loose.push([n,k])});
 function walk(ns,fn,parent){(ns||[]).forEach(function(n){var me=cxNorm(n.key||n.name);fn(n,me,parent);walk(n.children,fn,me||parent)})}
 main.forEach(function(sc){var k=cxNorm(sc.legKey);if(k){add(k);mention([k,sc.title],0)}
  walk(sc.nodes,function(n){var key=cxNorm(n.key);if(key)add(key);mention([key,n.name,String(n.name||'').replace(/\([^)]*\)/g,' ')],0);
   if(key&&String(n.name||'').trim().indexOf(' ')<0)loose.push([cxNorm(n.name),key])},'')});
 solo.forEach(function(p){mention(namesOf(p),0)});
 linked.forEach(function(p){mention(own2[p.id],0)});
 (d.rising||[]).forEach(function(r){mention([r.n],0);mention([r.sp],0)});
 /* one-word names, after every full name is in */
 var by={};Object.keys(up).forEach(function(n){words(n).forEach(function(w){var o=by[w]||(by[w]={});if(n.indexOf(' ')>-1)o[find(n)]=1})});
 function resolve(n){n=cxNorm(n);if(!n)return '';if(n in up)return find(n);var h=Object.keys(by[n]||{}).map(find);return h.length&&h.every(function(x){return x===h[0]})?h[0]:''}
 loose.sort(function(a,b){return !a[1]-!b[1]}).forEach(function(l){var n=l[0];
  if(l[1]){join([l[1],n]);return}
  if(n in up)return;
  var h={};Object.keys(by[n]||{}).forEach(function(x){h[find(x)]=1});h=Object.keys(h);add(n);if(h.length===1)up[n]=h[0]});

 /* the upline of each unit: newest genealogy, goals tree, rising, then older genealogy */
 var par={},rank={};
 function link(child,parent,r){var c=resolve(child),p=resolve(parent);if(!c||!p||c===p||(rank[c]!=null&&rank[c]<=r))return;par[c]=p;rank[c]=r}
 var gens=d.gens||[];
 (gens[0]||[]).forEach(function(x){link(x.name,x.up,0)});
 main.forEach(function(sc){walk(sc.nodes,function(n,me,parent){link(me,parent||cxNorm(sc.legKey),1)},'')});
 (d.rising||[]).forEach(function(r){link(r.n,r.sp,2)});
 gens.slice(1).forEach(function(g,i){g.forEach(function(x){link(x.name,x.up,3+i)})});

 var ME=own.length?find(own[0]):'',lead={},leaders=[];
 main.forEach(function(sc){var u=resolve(sc.legKey);if(u&&u!==ME&&!lead[u]){lead[u]={name:String(sc.title||'').trim()||cxTidy(sc.legKey),key:cxNorm(sc.legKey)};leaders.push(u)}});
 /* a node is a listed or hidden person, or a unit nobody on the list carries */
 var unitOf={},holder={},byId={};
 people.forEach(function(p){p.ids.forEach(function(i){byId[i]=p})});
 solo.forEach(function(p){
  var names=p.keys.concat([cxNorm(p.name)]),u='';names.some(function(n){if(n.indexOf(' ')>-1&&n in up)u=find(n);return u});
  if(!u)names.some(function(n){u=resolve(n);return u});
  if(u===ME)u='';unitOf[p.id]=u;if(u&&(!holder[u]||(!holder[u].on&&!p.off)))holder[u]={id:p.id,on:!p.off}});
 /* their downline finds them, but a leader's team is never headed by them */
 linked.forEach(function(p){var u='';own2[p.id].some(function(n){u=resolve(n);return u});
  if(u&&u!==ME&&!lead[u]&&!holder[u]){unitOf[p.id]=u;holder[u]={id:p.id,on:!p.off}}});
 function node(u){return !u?'':u===ME?'me':holder[u]?'p:'+holder[u].id:'u:'+u}
 function hand(v){if(!v)return '';if(v==='me')return 'me';if(v.indexOf('key:')===0)return node(resolve(v.slice(4)));return byId[v]?'p:'+byId[v].id:''}
 function parent(n){if(n==='me')return '';
  if(n.charAt(0)==='u')return node(par[n.slice(2)]);
  var p=byId[n.slice(2)],h=hand(p.under),u=unitOf[p.id];
  if(h&&h!==n&&mate[h]!==n)return h;
  if(p.of)return parent('p:'+p.of.id);
  if(!u)return '';
  /* the second name of a leader couple sits under the first */
  if(lead[u]&&holder[u].id!==p.id)return 'p:'+holder[u].id;
  var v=par[u],r=node(v);for(var i=0;r&&mate[r]===n&&i<9;i++){v=par[v];r=node(v)}
  return r}
 var isLead={};leaders.forEach(function(u){isLead[node(u)]=u});
 function chain(n){var out=[],seen={};while(n&&!seen[n]){seen[n]=1;out.push(n);if(n==='me')break;n=parent(n)}return out}
 function teamOf(c){for(var i=0;i<c.length;i++){var x=mate[c[i]]||c[i];if(isLead[x])return x;if(c[i]==='me')return 'me'}return 'none'}
 function label(n){if(!n)return '';if(n==='me')return 'you';if(n.charAt(0)==='p'){var q=byId[n.slice(2)];return q.half?q.name+' '+q.half.name:q.name}
  var u=n.slice(2);if(lead[u])return lead[u].name;var t='';
  main.forEach(function(sc){walk(sc.nodes,function(x,me){if(!t&&x.name&&resolve(me)===u)t=x.name},'')});
  if(!t)gens.some(function(g){g.some(function(x){if(resolve(x.name)===u)t=cxTidy(x.name);return t});return t});
  return t||cxTidy(u)}

 var of={},members={};
 people.forEach(function(p){var n='p:'+p.id,c=chain(n),up1=parent(n),team=teamOf(c);
  of[p.id]={team:team,chain:c,under:!up1?'Not placed yet':up1==='me'?'Direct to you':'Under '+label(up1),up:up1,depth:0};
  if(!p.off)(members[team]=members[team]||[]).push(p)});
 function byName(a,b){return a.name.toUpperCase()<b.name.toUpperCase()?-1:1}
 function order(team){
  var list=(members[team]||[]).slice().sort(byName),inTeam={},kids={},two={},out=[],done={};
  list.forEach(function(p){inTeam['p:'+p.id]=p});
  function beside(p){var m=mate['p:'+p.id];return inTeam[m]?m:''}
  list.forEach(function(p){if(beside(p)){(two[beside(p)]=two[beside(p)]||[]).push(p);return}var c=of[p.id].chain,a='';for(var i=1;i<c.length&&c[i-1]!==team;i++)if(inTeam[c[i]]){a=c[i];break}
   (kids[a]=kids[a]||[]).push(p)});
  if(kids[''])kids[''].sort(function(a,b){return ('p:'+b.id===team)-('p:'+a.id===team)||byName(a,b)});
  function go(p,depth){if(done[p.id])return;var row=[p].concat(two['p:'+p.id]||[]);
   row.forEach(function(q){done[q.id]=1;of[q.id].depth=Math.min(depth,2);out.push(q.id)});
   row.slice().reverse().forEach(function(q){(kids['p:'+q.id]||[]).forEach(function(k){go(k,depth+1)})})}
  (kids['']||[]).forEach(function(p){go(p,0)});list.forEach(function(p){if(!beside(p))go(p,0)});return out}
 var groups=[],seenT={};
 function above(n){var c=chain(n);for(var i=1;i<c.length;i++)if(isLead[c[i]]&&c[i]!==n)return c[i];return ''}
 function team(n){if(seenT[n])return;seenT[n]=1;
  if(members[n]){var a=above(n);groups.push({key:n,name:lead[isLead[n]].name,under:a?'Under '+lead[isLead[a]].name:'',ids:order(n)})}
  leaders.forEach(function(u){var k=node(u);if(above(k)===n)team(k)})}
 leaders.forEach(function(u){var k=node(u);if(!above(k))team(k)});
 leaders.forEach(function(u){team(node(u))});
 if(members.me)groups.push({key:'me',name:'Direct to you',under:'',ids:order('me')});
 if(members.none)groups.push({key:'none',name:'Not placed yet',under:'',ids:order('none')});

 /* who can be chosen as the upline of someone: not themselves, nobody below them */
 function choices(id){var self=id&&byId[id]?'p:'+byId[id].id:'',ok=function(n){return !self||chain(n).every(function(x){return x!==self&&mate[x]!==self})},out=[];
  people.forEach(function(p){if(!p.off&&ok('p:'+p.id))out.push({v:p.id,name:p.name})});
  leaders.forEach(function(u){var n=node(u),h=holder[u];if((!h||!h.on)&&ok(n))out.push({v:'key:'+lead[u].key,name:lead[u].name})});
  return [{v:'me',name:'Direct to you'}].concat(out.sort(byName))}
 return {groups:groups,of:of,choices:choices}}
