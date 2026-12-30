/* The Nu Skin Group PDF, pure rules (no page, no Sheet), tested in tests/group.test.js.
   Tab groupfile: one row per person each time something about them changes, so all history stays.
   {id: asof|key, asof, key, up, ord, lvl, name, title, last, birth, join, market, phone, email, gone, pid}; key '_file' marks each upload.
   pid: '' not decided, '-' left out, else the id of the person in HQ. */
var GF_COLS=[['lvl',50.66],['name',68.78],['title',217.67],['last',307],['birth',336.78],['join',366.56],['market',396.33],['phone',426.11],['email',485.67]];
var GF_MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
var GF_MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var GF_FIELDS=['up','ord','lvl','name','title','last','birth','join','market','phone','email'];
var GF_HEAD=['id','asof','key','up','ord','lvl','name','title','last','birth','join','market','phone','email','gone','pid'];
function gfText(pages){return pages.map(function(items){
 return items.slice().sort(function(a,b){return b.y-a.y||a.x-b.x}).reduce(function(L,i){var s=String(i.s).trim();if(!s)return L;var l=L[L.length-1];if(l&&Math.abs(l.y-i.y)<=3)l.t+=' '+s;else L.push({y:i.y,t:s});return L},[]).map(function(l){return l.t.replace(/\s+/g,' ')}).join('\n')}).join('\n')}
/* the word on the "Genealogy type" line: Team, Group, or '' when the PDF has no such line */
function gfType(pages){var m=/Genealogy type\s+([A-Za-z]+)/i.exec(gfText(pages));return m?m[1].charAt(0).toUpperCase()+m[1].slice(1).toLowerCase():''}
function gfPeriod(pages){var m=/Commission Period\s+([A-Za-z]+)\s+(\d{4})/i.exec(gfText(pages));if(!m)return '';var i=GF_MONTHS.indexOf(m[1].toLowerCase());return i<0?'':m[2]+'-'+('0'+(i+1)).slice(-2)}
function gfColOf(x){var c=-1;GF_COLS.forEach(function(d,i){if(d[1]<=x+2)c=i});return c}
function gfPad(n){return ('0'+n).slice(-2)}
function gfDim(y,m){return new Date(Date.UTC(y,m,0)).getUTCDate()}
/* M/D/YYYY to yyyy-mm-dd; null when it is not a date */
function gfDate(s){var m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);if(!m)return null;var mo=+m[1],d=+m[2],y=+m[3];
 return mo>=1&&mo<=12&&d>=1&&d<=gfDim(y,mo)&&y>1900&&y<2100?y+'-'+gfPad(mo)+'-'+gfPad(d):null}
/* "December 3" or "June16" to --12-03; null when it is not a day of the year */
function gfBirth(s){var m=/^([A-Za-z]+)\s*(\d{1,2})$/.exec(s);if(!m)return null;var i=GF_MONTHS.indexOf(m[1].toLowerCase()),d=+m[2];
 return i<0||d<1||d>gfDim(2000,i+1)?null:'--'+gfPad(i+1)+'-'+gfPad(d)}
function gfPhone(s){var d=String(s||'').replace(/\D/g,'');if(d.indexOf('620')===0)return '62'+d.slice(3);if(d.charAt(0)==='0')return '62'+d.slice(1);return d}

/* pages: each an array of {s,x,y,w} from pdf.js. Returns {type,period,rows,errors} */
function gfParse(pages){
 var errors=[],raw=[],cur=null;
 var bad=function(t){errors.push('This line could not be read: "'+String(t).replace(/\s+/g,' ').slice(0,80)+'"')};
 pages.forEach(function(items,pi){
  var its=items.filter(function(i){return String(i.s)!==''});
  var head=its.filter(function(i){return String(i.s).trim()==='Level'})[0];
  var feet=its.filter(function(i){return /^Page \d+/.test(String(i.s).trim())}).map(function(i){return i.y});
  its=its.filter(function(i){return !(head&&i.y>head.y-18)&&!feet.some(function(y){return Math.abs(y-i.y)<2})});
  its.sort(function(a,b){return b.y-a.y||a.x-b.x});
  var lines=[];its.forEach(function(i){var l=lines[lines.length-1];if(!l||Math.abs(l.y-i.y)>3){l={y:i.y,it:[]};lines.push(l)}l.it.push(i)});
  var lastY=null;
  lines.forEach(function(L){
   L.it.sort(function(a,b){return a.x-b.x});
   var text=L.it.map(function(i){return i.s}).join('').trim();if(!text)return;
   var lv=L.it.filter(function(i){return gfColOf(i.x)===0&&String(i.s).trim()});
   if(lv.length){
    if(!/^\d{1,2}$/.test(String(lv[0].s).trim())){bad(text);return}
    cur={lvl:+String(lv[0].s).trim(),cells:{},text:text};raw.push(cur)}
   /* the lines of one person sit close together; a line further down with no level number is not theirs */
   else if(!cur||(lastY!=null&&lastY-L.y>10)){bad(text);return}
   lastY=L.y;
   var part={},put=function(c,s){part[c]=(part[c]||'')+s};
   L.it.forEach(function(i){
    var s=String(i.s),c=gfColOf(i.x);
    if(c<0){if(s.trim())bad(text);return}
    if(c===0)return;
    /* a short birthday and the date next to it arrive as one piece */
    var two=c===4&&/^\s*([A-Za-z]+(?:\s*\d{1,2})?)\s+(\d{1,2}\/\d{1,2}\/[\d ()]*)$/.exec(s);
    if(two){put(4,two[1]);put(5,two[2]);return}
    if(s.trim()&&i.w!=null&&c<GF_COLS.length-1&&i.x+i.w>GF_COLS[c+1][1]+1)bad(text);
    put(c,s)});
   Object.keys(part).forEach(function(c){var s=part[c].trim();if(s){var n=GF_COLS[c][0];(cur.cells[n]=cur.cells[n]||[]).push(s)}})})});
 var rows=raw.map(function(r){
  var g=function(n){return (r.cells[n]||[]).join(n==='name'?' ':'').replace(/\s+/g,' ').trim()};
  var o={lvl:r.lvl,name:g('name'),title:g('title'),last:'',birth:'',join:'',market:g('market'),phone:gfPhone(g('phone')),email:g('email').replace(/\s/g,'').toLowerCase()};
  var who=o.name?'"'+o.name+'"':'a line at level '+r.lvl;
  var no=function(what,v){errors.push('The '+what+' of '+who+' could not be read: "'+v+'"')};
  if(!o.name)errors.push('A line at level '+r.lvl+' has no name: "'+r.text.slice(0,80)+'"');
  var v=g('last');if(v){var d=gfDate(v);if(d)o.last=d;else no('last order date',v)}
  v=g('birth');if(v){var b=gfBirth(v);if(b)o.birth=b;else no('birth date',v)}
  v=g('join');if(v){var j=gfDate(v.replace(/\s*\(\d*\)?$/,''));if(j)o.join=j;else no('anniversary date',v)}
  return o});
 rows.forEach(function(r,k){
  if(k>0&&r.lvl>rows[k-1].lvl+1)errors.push('"'+r.name+'" jumps from level '+rows[k-1].lvl+' to '+r.lvl)});
 if(!rows.length)errors.push('No people were found in the PDF');
 else{if(rows[0].lvl!==0)errors.push('The first line is not level 0');
  if(rows.filter(function(r){return r.lvl===0}).length!==1)errors.push('There should be exactly one level 0 line')}
 var type=gfType(pages),period=gfPeriod(pages);
 if(type!=='Group')errors.push('This is not a Group genealogy');
 if(!period)errors.push('The commission period was not found in the PDF');
 return {type:type,period:period,rows:rows,errors:errors}}

/* a name for comparing: word order, commas, dots, case and academic titles do not count */
function gfNorm(s){var w=String(s||'').toLowerCase().replace(/\(lt\)/g,' ').replace(/\bs\.\s?(h|kg)\b/g,'s$1').replace(/\bm\.\s?h\b/g,'mh').replace(/[^a-z0-9\u00c0-\u024f]+/g,' ').trim().split(' ').filter(Boolean);
 var k=w.filter(function(t){return ['sh','mh','skg','ir','dr'].indexOf(t)<0});return (k.length?k:w).sort().join(' ')}
function gfKeys(rows){var seen={};return rows.map(function(r){var k=gfNorm(r.name)+'|'+r.join,n=(seen[k]||0)+1;seen[k]=n;return n>1?k+'#'+n:k})}
/* the newest row of each person, from uploads before the given date when one is given */
function gfCur(all,before){var m={};all.forEach(function(r){if(r.key==='_file'||!r.key||(before&&r.asof>=before))return;if(!m[r.key]||r.asof>m[r.key].asof)m[r.key]=r});return m}
function gfNewest(all,before){return all.reduce(function(m,r){return r.asof>m&&!(before&&r.asof>=before)?r.asof:m},'')}
function gfSorted(cur){return Object.keys(cur).map(function(k){return cur[k]}).sort(function(a,b){return (+a.ord)-(+b.ord)})}

/* what one upload does to the tab. Rows of the same date are replaced, older rows are never touched except for the decision (pid).
   Returns {rows (the whole tab after), added, left, newer, same} */
function gfPlan(all,file,asof){
 var prior=gfCur(all,asof),now=gfCur(all),keys=gfKeys(file),stack=[],seen={},out=[],last=0,added=[],left=[],newer=[];
 file.forEach(function(p,i){
  var key=keys[i],old=prior[key],was=now[key];seen[key]=1;
  stack.length=p.lvl;var up=p.lvl>0?stack[p.lvl-1]||'':'';stack[p.lvl]=key;
  /* a person keeps their place number while the order holds, so one new name does not rewrite everyone below */
  var ord;if(old&&old.gone!=='1'&&+old.ord>last)ord=+old.ord;
  else{var next=0;for(var j=i+1;j<keys.length&&!next;j++){var x=prior[keys[j]];if(x&&x.gone!=='1'&&+x.ord>last)next=+x.ord}
   ord=next?(next-last>1?Math.floor((last+next)/2):last+1):last+1000}
  last=ord;
  var row={id:asof+'|'+key,asof:asof,key:key,up:up,ord:String(ord),lvl:String(p.lvl),name:p.name,title:p.title,last:p.last,birth:p.birth,join:p.join,market:p.market,phone:p.phone,email:p.email,gone:'',pid:was?was.pid||'':''};
  if(!old||old.gone==='1'||GF_FIELDS.some(function(f){return String(old[f]||'')!==row[f]}))out.push(row);
  if(!was||was.gone==='1')added.push(row);else if(p.last&&p.last>String(was.last||''))newer.push(row)});
 Object.keys(prior).forEach(function(k){var o=prior[k];if(seen[k]||o.gone==='1')return;
  var row={};GF_HEAD.forEach(function(f){row[f]=String(o[f]||'')});row.id=asof+'|'+k;row.asof=asof;row.gone='1';row.pid=(now[k]||o).pid||'';out.push(row)});
 Object.keys(now).forEach(function(k){if(!seen[k]&&now[k].gone!=='1')left.push(now[k])});
 var mark={};GF_HEAD.forEach(function(f){mark[f]=''});mark.id=asof+'|_file';mark.asof=asof;mark.key='_file';
 var rows=all.filter(function(r){return r.asof!==asof}).map(function(r){var c={};Object.keys(r).forEach(function(f){c[f]=r[f]});return c}).concat(out,[mark]);
 /* a decision stays with the person, whichever row is now their newest */
 var end=gfCur(rows);Object.keys(end).forEach(function(k){if(now[k]&&now[k].pid)end[k].pid=now[k].pid});
 var canon=function(L){return L.map(function(r){return GF_HEAD.map(function(f){return String(r[f]||'')}).join('\u0001')}).sort().join('\u0002')};
 return {rows:rows,added:added,left:left,newer:newer,same:canon(rows)===canon(all)}}

/* ---------- linking to the people in HQ ---------- */
/* the live person an id stands for, following merges; '' when there is none */
function gfLive(id,byId){var seen={};while(id&&byId[id]&&!seen[id]){seen[id]=1;if(byId[id].stage!=='Merged')return id;id=clnPointer(byId[id],byId)}return ''}
function gfById(hq){var m={};hq.forEach(function(r){if(r.id)m[r.id]=r});return m}
/* which phones and emails really belong to one person in the file */
function gfOwn(people){
 var root=people.filter(function(p){return String(p.lvl)==='0'})[0]||{},ph={},em={};
 var base=function(e){var a=String(e||'').split('@');return a[0].split('+')[0]+'@'+(a[1]||'')};
 people.forEach(function(p){if(p.phone)ph[p.phone]=(ph[p.phone]||0)+1;if(p.email)em[p.email]=(em[p.email]||0)+1});
 return {phone:function(p){return p.phone&&ph[p.phone]===1&&p.phone!==root.phone?p.phone:''},
  /* an address with +something is one person signing others up, never their own */
  email:function(p){var e=p.email;return e&&em[e]===1&&e.split('@')[0].indexOf('+')<0&&!(root.email&&base(e)===base(root.email))?e:''}}}
function gfHqNames(r){return [r.name,r.officialName].concat(String(r.aliases||'').split(/[;,]/)).map(function(x){return String(x||'').trim()}).filter(Boolean)}
/* people: the current rows of the file (level 0 included), hq: the people tab.
   Returns {auto:{key:id}, unclear:[{key,sug:[ids]}]} for everyone without a decision */
function gfMatch(people,hq){
 var byId=gfById(hq),own=gfOwn(people),count={},taken={},auto={},unclear=[],idx=[];
 var sub=people.filter(function(p){return String(p.lvl)!=='0'});
 sub.forEach(function(p){var n=gfNorm(p.name);count[n]=(count[n]||0)+1;if(p.pid&&p.pid!=='-')taken[gfLive(p.pid,byId)]=1});
 hq.forEach(function(r){var live=r.id&&gfLive(r.id,byId);if(live)idx.push({id:live,names:gfHqNames(r).map(gfNorm),phone:gfPhone(r.phone)})});
 sub.forEach(function(p){
  if(p.pid)return;
  var n=gfNorm(p.name),same={};idx.forEach(function(h){if(h.names.indexOf(n)>-1)same[h.id]=1});
  var ids=Object.keys(same);
  if(ids.length===1&&count[n]===1&&!taken[ids[0]]){auto[p.key]=ids[0];taken[ids[0]]=1;return}
  var words=n.split(' ').filter(function(w,i,a){return w.length>2&&a.indexOf(w)===i}),ph=own.phone(p),score={};
  idx.forEach(function(h){var s=same[h.id]?100:0;if(ph&&h.phone===ph)s+=90;
   var best=0;h.names.forEach(function(x){var t=x.split(' ');best=Math.max(best,words.filter(function(w){return t.indexOf(w)>-1}).length)});
   s+=best*10;if(s)score[h.id]=Math.max(score[h.id]||0,s)});
  unclear.push({key:p.key,sug:Object.keys(score).sort(function(a,b){return score[b]-score[a]||(a<b?-1:1)}).slice(0,4)})});
 return {auto:auto,unclear:unclear}}
/* fills only: an empty birthday, a newer last order. Changes the HQ row, returns what it did ({} when nothing) */
function gfFill(row,p){var did={};
 if(p.birth&&!String(row.birthday||'').trim()){did.birthday=row.birthday||'';row.birthday=p.birth}
 var cur=String(row.lastOrder||'').trim();
 if(p.last&&(!cur||(dIso(cur)&&p.last>dIso(cur)))){did.lastOrder=row.lastOrder||'';row.lastOrder=p.last}
 return did}

/* ---------- Needs you ---------- */
function gfDays(a,b){return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5)}
function gfShort(iso){return +iso.slice(8,10)+' '+GF_MON[+iso.slice(5,7)-1]}
/* days from today to the birthday nearest to now that is inside -3..14, else null. 29 Feb falls on 28 Feb in a short year */
function gfBdayIn(birth,today){var m=/(\d\d)-(\d\d)$/.exec(birth||'');if(!m)return null;var y=+today.slice(0,4);
 for(var i=-1;i<2;i++){var d=gfDays(today,(y+i)+'-'+m[1]+'-'+gfPad(Math.min(+m[2],gfDim(y+i,+m[1]))));if(d>=-3&&d<=14)return d}
 return null}
/* list: [{key,pid,birth,join,last,hqLast,bought,contacted,stage}]. One line per person, birthdays first, then check-ins, then no order yet */
function gfNeeds(list,today){
 var bd=[],chk=[],none=[],done={},year=(+today.slice(0,4)-1)+today.slice(4);
 var id=function(p){return p.pid||p.key},add=function(to,p,text,sort){done[id(p)]=1;to.push({key:p.key,text:text,sort:sort})};
 var quiet=function(p){return p.stage==='Not Now'||(p.contacted&&gfDays(p.contacted,today)<=14)};
 var order=function(p){return [p.last,p.hqLast,p.bought].filter(Boolean).sort().pop()||''};
 list.forEach(function(p){if(p.pid==='-'||done[id(p)])return;var d=gfBdayIn(p.birth,today);if(d===null)return;
  var m=/(\d\d)-(\d\d)$/.exec(p.birth),lab=+m[2]+' '+GF_MON[+m[1]-1];
  add(bd,p,d===0?'Birthday today':d<0?'Birthday was '+lab:'Birthday '+lab,d)});
 list.forEach(function(p){if(p.pid==='-'||done[id(p)]||quiet(p))return;var o=order(p);if(!o)return;var age=gfDays(o,today);
  if(age>=30&&age<=75)add(chk,p,'Check in, ordered '+gfShort(o),age)});
 list.forEach(function(p){if(p.pid==='-'||done[id(p)]||quiet(p)||order(p)||!p.join||p.join<year||p.join>today)return;
  add(none,p,'No order yet, joined '+gfShort(p.join),gfDays(p.join,today))});
 var s=function(a){return a.sort(function(x,y){return x.sort-y.sort})};
 return s(bd).concat(s(chk),s(none))}
