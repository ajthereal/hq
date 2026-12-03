
/* LB-CORE-START: EPUB reading without any outside library (zip + OPF + chapter prep) */
function lbTxt(s){return String(s||'').replace(/<[^>]*>/g,'').replace(/&#x([0-9a-f]+);/gi,function(m,h){return String.fromCharCode(parseInt(h,16))}).replace(/&#(\d+);/g,function(m,d){return String.fromCharCode(+d)}).replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/\s+/g,' ').trim()}
function lbAttr(tag,n){var m=String(tag).match(new RegExp('(?:^|[\\s<])'+n+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i'));return m?(m[1]!==undefined?m[1]:m[2]):''}
function lbDirOf(p){return p.indexOf('/')>=0?p.slice(0,p.lastIndexOf('/')+1):''}
function lbJoin(dir,rel){rel=String(rel).split('#')[0].split('?')[0];try{rel=decodeURIComponent(rel)}catch(e){}var p=(rel.charAt(0)==='/'?rel.slice(1):dir+rel).split('/'),o=[];p.forEach(function(s){if(s==='..')o.pop();else if(s!=='.'&&s!=='')o.push(s)});return o.join('/')}
function zipIndex(buf){
 var v=new DataView(buf),u=new Uint8Array(buf),i=buf.byteLength-22,min=Math.max(0,i-65535);
 while(i>=min&&v.getUint32(i,true)!==0x06054b50)i--;
 if(i<min)throw new Error('This file is not a valid EPUB (zip index not found).');
 var cnt=v.getUint16(i+10,true),off=v.getUint32(i+16,true),E={},td=new TextDecoder('utf-8');
 for(var k=0;k<cnt;k++){
  if(v.getUint32(off,true)!==0x02014b50)break;
  var me=v.getUint16(off+10,true),cs=v.getUint32(off+20,true),nl=v.getUint16(off+28,true),el=v.getUint16(off+30,true),cl=v.getUint16(off+32,true),lo=v.getUint32(off+42,true);
  E[td.decode(u.subarray(off+46,off+46+nl))]={m:me,cs:cs,lo:lo};
  off+=46+nl+el+cl}
 return E}
function zipGet(buf,e){
 if(!e)return Promise.reject(new Error('A file is missing inside this book.'));
 var v=new DataView(buf),o=e.lo,s=o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true),d=new Uint8Array(buf,s,e.cs);
 if(e.m===0)return Promise.resolve(d.slice().buffer);
 if(e.m!==8)return Promise.reject(new Error('This book uses a zip compression HQ does not support.'));
 if(typeof DecompressionStream==='undefined')return Promise.reject(new Error('This browser cannot unzip books. Update iOS.'));
 return new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()}
function lbFind(bk,p){return bk.E[p]?bk.E[p]:(bk.L[String(p).toLowerCase()]?bk.E[bk.L[String(p).toLowerCase()]]:null)}
function zipText(bk,p){var e=lbFind(bk,p);if(!e)return Promise.reject(new Error('Missing in book: '+p));return zipGet(bk.buf,e).then(function(ab){return new TextDecoder('utf-8').decode(ab)})}
var LBMIME={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',svg:'image/svg+xml',webp:'image/webp',otf:'font/otf',ttf:'font/ttf',woff:'font/woff',woff2:'font/woff2',css:'text/css'};
function lbUrls(bk,paths){
 var U={};
 return Promise.all(paths.map(function(p){
  if(bk.urls[p]){U[p]=bk.urls[p];return 0}
  var e=lbFind(bk,p);if(!e)return 0;
  return zipGet(bk.buf,e).then(function(ab){var x=(p.split('.').pop()||'').toLowerCase(),u=URL.createObjectURL(new Blob([ab],{type:LBMIME[x]||'application/octet-stream'}));bk.urls[p]=u;U[p]=u}).catch(function(){})})).then(function(){return U})}
function lbToc(bk,src,tx,isNav){
 var out=[],dir=lbDirOf(src.p);
 function add(t,h){if(!h||!t)return;var p=lbJoin(dir,h),a=h.indexOf('#')>=0?h.slice(h.indexOf('#')+1):'',i=bk.idx[p];if(i===undefined)return;out.push({t:t,i:i,a:a})}
 if(isNav){
  var nv=tx.match(/<nav\b[^>]*(?:epub:type|role)\s*=\s*["'][^"']*toc[^"']*["'][\s\S]*?<\/nav>/i),seg=nv?nv[0]:tx;
  (seg.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi)||[]).forEach(function(a){add(lbTxt(a),lbAttr(a,'href'))})}
 else{
  var re=/<navPoint\b[\s\S]*?<text>([\s\S]*?)<\/text>[\s\S]*?<content\b[^>]*src\s*=\s*["']([^"']*)["']/gi,m;
  while((m=re.exec(tx)))add(lbTxt(m[1]),m[2])}
 return out}
function lbParse(buf){
 var E,L={};
 try{E=zipIndex(buf)}catch(e){return Promise.reject(e)}
 Object.keys(E).forEach(function(k){L[k.toLowerCase()]=k});
 var bk={buf:buf,E:E,L:L,urls:{},toc:[]};
 return zipText(bk,'META-INF/container.xml').then(function(c){
  var rf=(c.match(/<rootfile\b[^>]*>/i)||[''])[0],op=lbAttr(rf,'full-path');
  if(!op)throw new Error('This EPUB has no content file.');
  bk.dir=lbDirOf(op);return zipText(bk,op)}).then(function(x){
  var man={};
  (x.match(/<item\b[^>]*>/gi)||[]).forEach(function(t){man[lbAttr(t,'id')]={p:lbJoin(bk.dir,lbAttr(t,'href')),t:lbAttr(t,'media-type'),pr:lbAttr(t,'properties')}});
  var sp=[];
  (x.match(/<itemref\b[^>]*>/gi)||[]).forEach(function(t){var m=man[lbAttr(t,'idref')];if(m)sp.push({p:m.p,t:m.t})});
  if(!sp.length)throw new Error('This EPUB has no readable pages.');
  bk.spine=sp;bk.idx={};sp.forEach(function(s,i){if(bk.idx[s.p]===undefined)bk.idx[s.p]=i});
  var tt=x.match(/<dc:title\b[^>]*>([\s\S]*?)<\/dc:title>/i);bk.title=tt?lbTxt(tt[1]):'';
  var cv=null,navI=null,ncxI=null;
  Object.keys(man).forEach(function(k){var m=man[k];if(!cv&&/cover-image/.test(m.pr))cv=m;if(!navI&&/(^|\s)nav(\s|$)/.test(m.pr))navI=m;if(!ncxI&&m.t==='application/x-dtbncx+xml')ncxI=m});
  if(!cv){var mm=(x.match(/<meta\b[^>]*name\s*=\s*["']cover["'][^>]*>/i)||[''])[0],cid=lbAttr(mm,'content');if(cid&&man[cid])cv=man[cid]}
  if(cv&&/^image\//.test(cv.t))bk.cover=cv.p;
  var src=navI||ncxI;
  if(!src)return bk;
  return zipText(bk,src.p).then(function(tx){bk.toc=lbToc(bk,src,tx,src===navI);return bk}).catch(function(){return bk})})}
function lbPrep(bk,item,xml){
 var path=item.p,dir=lbDirOf(path),P;
 if(/^image\//.test(item.t)){
  var nm=encodeURIComponent(path.split('/').pop());
  P=Promise.resolve('<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Page</title></head><body><img src="'+nm+'" alt=""/></body></html>')}
 else P=zipText(bk,path);
 return P.then(function(src){
  src=src.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<script\b[^>]*\/>/gi,'').replace(/<\/?(iframe|object|embed|frame|frameset|base|form)\b[^>]*>/gi,'').replace(/<[a-z][^>]*>/gi,function(t){return t.replace(/\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/(href|src|xlink:href|action)\s*=\s*(["'])\s*javascript:[^"']*\2/gi,'$1=$2#$2')});
  var css={},res={},isExt=/^(https?:|data:|blob:|mailto:|#)/i;
  (src.match(/<(?:img|image|source|link)\b[^>]*>/gi)||[]).forEach(function(t){
   if(/^<link/i.test(t)){if(!/stylesheet/i.test(t))return;var h=lbAttr(t,'href');if(h&&!isExt.test(h))css[lbJoin(dir,h)]=1}
   else{var s=lbAttr(t,'src')||lbAttr(t,'xlink:href')||lbAttr(t,'href');if(s&&!isExt.test(s))res[lbJoin(dir,s)]=1}});
  src.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi,function(m,q,u){if(!isExt.test(u))res[lbJoin(dir,u)]=1;return m});
  var cp=Object.keys(css);
  return Promise.all(cp.map(function(p){return zipText(bk,p).catch(function(){return ''})})).then(function(tx){
   var cssTxt={};
   cp.forEach(function(p,i){cssTxt[p]=tx[i];tx[i].replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi,function(m,q,u){if(!isExt.test(u))res[lbJoin(lbDirOf(p),u)]=1;return m})});
   return lbUrls(bk,Object.keys(res)).then(function(U){
    function rw(t,d){return t.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi,function(m,q,u){var k=isExt.test(u)?null:U[lbJoin(d,u)];return k?'url('+k+')':m})}
    src=src.replace(/<(?:img|image|source)\b[^>]*>/gi,function(t){return t.replace(/\b(src|xlink:href|href)\s*=\s*(?:"([^"]*)"|'([^']*)')/i,function(m,a,v1,v2){var v=v1!==undefined?v1:v2,k=isExt.test(v)?null:U[lbJoin(dir,v)];return k?a+'="'+k+'"':m})});
    src=src.replace(/<link\b[^>]*>/gi,function(t){
     if(!/stylesheet/i.test(t))return '';
     var h=lbAttr(t,'href'),p=h&&!isExt.test(h)?lbJoin(dir,h):'';
     if(cssTxt[p]===undefined)return '';
     var c=rw(cssTxt[p],lbDirOf(p));
     if(xml)c=c.replace(/&/g,'&amp;').replace(/</g,'&lt;');else c=c.replace(/<\/style/gi,'');
     return '<style>'+c+'</style>'});
    src=src.replace(/(<[^>]*\sstyle\s*=\s*")([^"]*)"/gi,function(m,a,s){return a+rw(s,dir)+'"'});
    return src})})})}
/* LB-CORE-END */

/* ---------- Library (list lives in the Sheet tab "books"; files stay in Drive; opened books are saved on this device) ---------- */
var LB={books:[],prog:{},q:'',shelf:'All',saved:{},cov:{}};
try{LB.books=JSON.parse(localStorage.getItem('hq-books')||'[]');LB.prog=JSON.parse(localStorage.getItem('hq-bookprog')||'{}')}catch(e){}
var LBR=null,LBT=0,LBMV=0;/* LBMV: the reader moved by the person since the book opened; until then the saved position is not stamped as newer */
function lbSave(){try{localStorage.setItem('hq-books',JSON.stringify(LB.books));localStorage.setItem('hq-bookprog',JSON.stringify(LB.prog))}catch(e){}}
function lbBook(id){return LB.books.filter(function(b){return b.id===id})[0]}
function lbSub(){return LB.books.length?LB.books.length+' books, '+Object.keys(LB.saved).length+' saved on this device':'Your eBooks, readable offline'}
/* IndexedDB: opened books are kept here so they never need downloading again */
function lbDB(){return new Promise(function(ok,no){
 if(lbDB.p)return ok(lbDB.p);
 if(!window.indexedDB)return no(new Error('nodb'));
 var r=indexedDB.open('hq-lib',1);
 r.onupgradeneeded=function(){var d=r.result;d.createObjectStore('files');d.createObjectStore('covers')};
 r.onsuccess=function(){var d=r.result;d.onclose=function(){lbDB.p=null};d.onversionchange=function(){d.close();lbDB.p=null};lbDB.p=d;ok(d)};
 r.onerror=function(){no(r.error||new Error('nodb'))}})}
/* iOS can drop the database connection after HQ sat in the background; then reconnect once instead of downloading the book again */
function lbIdb(store,mode,fn,again){return lbDB().then(function(d){return new Promise(function(ok,no){
 var t,q;try{t=d.transaction(store,mode);q=fn(t.objectStore(store))}catch(e){return no(e)}
 t.oncomplete=function(){ok(q&&q.result)};
 t.onerror=t.onabort=function(){no(t.error||new Error('idb'))}})}).catch(function(e){if(again||(e&&e.message==='nodb'))throw e;lbDB.p=null;return lbIdb(store,mode,fn,1)})}
function lbInit(){
 lbIdb('files','readonly',function(s){return s.getAllKeys()}).then(function(k){LB.saved={};(k||[]).forEach(function(x){LB.saved[x]=1});lbRefresh()}).catch(function(){});
 lbIdb('covers','readonly',function(s){return s.getAllKeys()}).then(function(k){
  return lbIdb('covers','readonly',function(s){return s.getAll()}).then(function(v){(k||[]).forEach(function(x,i){LB.cov[x]=v[i]});lbRefresh()})}).catch(function(){});
 /* a note made just before HQ was closed is sent on the next start; progress and notes are sent right away when HQ goes to the background */
 try{if(localStorage.getItem('hq-lbnd'))lbPush(1)}catch(e){}
 document.addEventListener('visibilitychange',function(){if(document.hidden&&(LBQ.prog||LBQ.notes)){clearTimeout(LBT);lbPushAll()}})}
function lbRefresh(){if(tab==='library'&&!LBR&&!document.querySelector('.sheet-bg')&&document.activeElement!==document.getElementById('lbq'))render(true)}
function lbMergeProg(rows){(rows||[]).forEach(function(r){var l=LB.prog[r.id],t=+r.ts||0;if(!l||t>(l.t||0))LB.prog[r.id]={c:+r.ch||0,p:+r.pos||0,pct:+r.pct||0,t:t}})}
function lbMergeNotes(rows){(rows||[]).forEach(function(r){
 if(!r.id||!r.uid)return;
 var L=LB.notes[r.id]=LB.notes[r.id]||[],x=L.filter(function(n){return n.u===r.uid})[0],ts=+r.ts||0;
 var o={u:r.uid,k:r.k,ch:+r.ch||0,a:+r.a||0,b:+r.b||0,c:r.c||'',t:r.t||'',n:r.n||'',ts:ts,d:r.d==='1'?1:0};
 if(!x)L.push(o);else if(ts>x.ts)L[L.indexOf(x)]=o})}
function lbSaveAll(){lbSave();try{localStorage.setItem('hq-booknotes',JSON.stringify(LB.notes))}catch(e){}}
function pullBooks(){
 if(!CFG.url)return;
 /* one request at a time, after HQ's own startup syncs, so the Sheet lock is not crowded */
 setTimeout(function(){
  var got={};
  getTab('books').then(function(j){got.b=j;return getTab('bookprog')}).then(function(j){got.p=j;return getTab('booknotes').catch(function(){return {}})}).then(function(j){
   if(got.b.error||!got.b.rows)return;
   LB.books=got.b.rows.filter(function(r){return r.id&&r.title});
   if(!got.p.error)lbMergeProg(got.p.rows);
   if(!j.error)lbMergeNotes(j.rows);
   lbSaveAll();lbRefresh()}).catch(function(){})},2500)}
/* pushing replaces a whole Sheet tab, so pull and merge first; if the pull fails, push nothing.
   Requests go one after another, only for what changed, with one quiet retry when the Sheet is busy. */
var LBQ={busy:0,again:0,prog:0,notes:0,tries:0};
function lbPushAll(){
 if(!CFG.url||(!LBQ.prog&&!LBQ.notes))return;
 if(LBQ.busy){LBQ.again=1;return}
 LBQ.busy=1;
 var doP=LBQ.prog,doN=LBQ.notes;LBQ.prog=0;LBQ.notes=0;
 function fail(j){
  LBQ.busy=0;LBQ.prog=LBQ.prog||doP;LBQ.notes=LBQ.notes||doN;
  if(LBQ.tries<1){LBQ.tries++;clearTimeout(LBT);LBT=setTimeout(lbPushAll,8000);return}
  LBQ.tries=0;setSync('err');
  if(j&&j.error&&!LBQ.told){LBQ.told=1;toast('Reading progress not saved yet: the Sheet is busy. HQ will try again on your next page turn.')}}
 function step(name,rows,merge){
  return getTab(name).then(function(j){
   if(j.error)throw j;
   merge(j.rows);lbSaveAll();
   var r=rows();if(!r.length)return {ok:1};
   return postTab(name,r)}).then(function(j){if(j&&j.error)throw j;return j})}
 var P=Promise.resolve();
 if(doP)P=P.then(function(){return step('bookprog',function(){return Object.keys(LB.prog).map(function(k){var p=LB.prog[k];return {id:k,ch:p.c,pos:p.p,pct:p.pct,ts:p.t}})},lbMergeProg)});
 if(doN)P=P.then(function(){return step('booknotes',function(){var nr=[];Object.keys(LB.notes).forEach(function(id){LB.notes[id].forEach(function(n){nr.push({id:id,uid:n.u,k:n.k,ch:n.ch,a:n.a,b:n.b,c:n.c,t:n.t,n:n.n,ts:n.ts,d:n.d?'1':'0'})})});return nr},lbMergeNotes)});
 P.then(function(){
  LBQ.busy=0;LBQ.tries=0;LBQ.told=0;setSync('ok');if(doN&&!LBQ.notes)try{localStorage.removeItem('hq-lbnd')}catch(e){}
  if(LBQ.again){LBQ.again=0;lbPushAll()}}).catch(fail)}
function lbPush(notes){LBQ.prog=1;if(notes)LBQ.notes=1;clearTimeout(LBT);LBT=setTimeout(lbPushAll,8000)}
/* Library page */
var LBCOL=['#A9D7EA','#F7D3E8','#D3D6F7','#BDE8D1','#FBD7B8','#EADFB5'];
function lbShelves(){var s={};LB.books.forEach(function(b){if(b.shelf)s[b.shelf]=(s[b.shelf]||0)+1});return Object.keys(s).sort()}
function lbIni(t){var w=String(t).replace(/[^A-Za-z0-9 ]/g,' ').split(/\s+/).filter(function(x){return x&&!/^(the|a|an|of|and)$/i.test(x)});return ((w[0]||'?').charAt(0)+(w[1]?w[1].charAt(0):'')).toUpperCase()}
function lbPct(id){var p=LB.prog[id];return p&&p.pct>0?Math.min(100,p.pct):0}
function lbMatch(b){var q=LB.q.trim().toLowerCase();return !q||(b.title+' '+(b.subtitle||'')+' '+(b.author||'')).toLowerCase().indexOf(q)>=0}
function lbRow(b){
 var cv=LB.cov[b.id],sh=lbShelves().indexOf(b.shelf),pc=lbPct(b.id),sv=LB.saved[b.id],st;
 var th=cv?'<img class="lb-cv" src="'+cv+'" alt="">':'<span class="lb-cv" style="background:'+LBCOL[(sh<0?0:sh)%LBCOL.length]+'"><b>'+esc(lbIni(b.title))+'</b></span>';
 if(b.ext!=='epub'&&b.ext!=='pdf')st='<small class="lb-s">'+esc(String(b.ext).toUpperCase())+', cannot be opened here</small>';
 else if(pc>=97)st='<small class="lb-s on">Finished'+(sv?' · saved on device':'')+'</small>';
 else if(pc>0)st='<small class="lb-s on">'+pc+'% read'+(sv?' · saved on device':'')+'</small>';
 else st='<small class="lb-s'+(sv?' on':'')+'">'+(sv?'Saved on this device':'In Drive, saves when you open it')+'</small>';
 return '<div class="lb-row"><button class="lb-main" data-lb-open="'+esc(b.id)+'">'+th+'<span class="lb-t"><b>'+esc(b.title)+'</b><small>'+esc(b.author||'Author unknown')+'</small>'+st+'</span></button><button class="lb-more" data-lb-opt="'+esc(b.id)+'" aria-label="Book options">'+ic('dots',18)+'</button></div>'}
function lbListHtml(){
 var L=LB.books.filter(lbMatch),h='';
 if(LB.shelf==='Reading')L=L.filter(function(b){var p=lbPct(b.id);return p>0&&p<97}).sort(function(a,b){return (LB.prog[b.id].t||0)-(LB.prog[a.id].t||0)});
 else if(LB.shelf==='On device')L=L.filter(function(b){return LB.saved[b.id]});
 else if(LB.shelf!=='All')L=L.filter(function(b){return b.shelf===LB.shelf});
 if(LB.shelf==='All'&&!LB.q.trim()){
  var cur=L.filter(function(b){var p=lbPct(b.id);return p>0&&p<97}).sort(function(a,b){return (LB.prog[b.id].t||0)-(LB.prog[a.id].t||0)}).slice(0,4);
  if(cur.length)h+='<div class="lbl" style="margin:12px 0 6px">Continue reading</div><div class="lb-list">'+cur.map(lbRow).join('')+'</div><div class="lbl" style="margin:16px 0 6px">All books</div>'}
 if(LB.shelf!=='Reading')L=L.slice().sort(function(a,b){return String(a.title).localeCompare(String(b.title))});
 if(!L.length)return h+'<p class="note">'+(LB.shelf==='Reading'?'Nothing in progress yet. Open a book and it shows up here.':LB.shelf==='On device'?'No books saved on this device yet. Opening a book saves it.':'No books match.')+'</p>';
 return h+'<div class="lb-list">'+L.map(lbRow).join('')+'</div>'}
function lbChips(){
 var saved=Object.keys(LB.saved).length,rd=LB.books.filter(function(b){var p=lbPct(b.id);return p>0&&p<97}).length;
 var c=[['All',LB.books.length],['Reading',rd],['On device',saved]].concat(lbShelves().map(function(s){return [s,LB.books.filter(function(b){return b.shelf===s}).length]}));
 return c.map(function(x){return '<button class="chip" data-lb-shelf="'+esc(x[0])+'" aria-pressed="'+(LB.shelf===x[0])+'">'+esc(x[0])+' <em>'+x[1]+'</em></button>'}).join('')}
function libraryPage(){
 var top=topBar(LB.books.length?LB.books.length+' books':'','<button data-lb-sync="1" aria-label="Sync books">'+ic('refresh',20)+'</button>')+'<div class="hrow"><h1>Library</h1></div>';
 if(!LB.books.length){
  if(!CFG.url)return top+emptyCard('No books yet','Connect the Sheet in Sync. The book list lives there.',syncBtn());
  return top+emptyCard('No books yet','Tap the sync button at the top right. HQ reads your Drive eBooks folder and adds every book it finds.')}
 return top+'<div class="search"><label>'+ic('search',18)+'<input id="lbq" type="search" placeholder="Search title or author" autocomplete="off" value="'+esc(LB.q)+'"></label></div><div class="chips" id="lbchips">'+lbChips()+'</div><div id="lblist">'+lbListHtml()+'</div>'}
function lbDraw(){var l=document.getElementById('lblist'),c=document.getElementById('lbchips');if(l)l.innerHTML=lbListHtml();if(c)c.innerHTML=lbChips()}
/* messages and plain reasons */
function lbMsg(title,text,retry){var s=sheet('<h3>'+esc(title)+'</h3><p class="meta" style="margin:0;font-size:13.5px;line-height:1.5;color:var(--ink)">'+esc(text)+'</p>'+(retry?'<button class="btn" data-lb-retry="'+esc(retry)+'">Try again</button>':'')+'<button class="btn alt" data-close="1">Close</button>');return s}
function lbWhy(e){
 var m=String(e&&e.message||e);
 if(m==='nosync')return 'HQ is not connected to your Google Sheet yet. Connect it first in Sync, because books come through it.';
 if(m==='token')return 'The secret code does not match, so Apps Script refused the download. Check it in Sync.';
 if(m==='old-script')return 'Your Apps Script does not have the book download yet. Paste the new apps-script.gs from the HQ repo and deploy a new version.';
 if(m==='bad-request'||m.indexOf('libSync_')>=0)return 'Your Apps Script does not have Sync books yet. Add the library-sync file from the HQ repo, add the one line to doPost in apps-script.gs, then deploy a new version.';
 if(m==='not-in-folder')return 'That file is not in your eBooks folder, so Apps Script refused it.';
 if(m==='size')return 'The download came back incomplete. Check your connection and try again.';
 if(m.indexOf('server:')===0)return 'Apps Script could not read the file from Drive: '+m.slice(7,100);
 if(e&&e.name==='SyntaxError')return 'Apps Script sent back an answer HQ cannot read. It may need a new deployment.';
 if(e&&e.name==='TypeError')return 'Could not reach Apps Script. Check your internet connection and try again.';
 return m.slice(0,160)}
/* Sync books: Apps Script scans the eBooks folder and adds new books to the Sheet tab "books", then HQ reads the list back */
var LBSY=0;
function lbSyncBtn(on){var b=document.querySelector('[data-lb-sync]');if(b){b.disabled=!on;b.style.opacity=on?'':'.45'}}
function lbSync(){
 if(LBSY)return;
 if(!CFG.url){lbMsg('Sync books',lbWhy(new Error('nosync')));return}
 LBSY=1;lbSyncBtn(0);toast('Looking for new books…');
 var tot={added:0,dupes:0,missing:0,left:0},n=0;
 function once(){return fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token:CFG.token,action:'syncbooks'})}).then(function(r){return r.json()}).then(function(j){
  if(j.error)throw new Error(j.error==='server'?'server:'+(j.message||''):j.error);
  tot.added+=(j.added||[]).length;tot.dupes+=j.dupes||0;tot.missing=j.missing||0;tot.left=j.left||0;n++;
  /* more than 12 new books are read in several rounds */
  if(tot.left>0&&n<8)return once()})}
 once().then(function(){return getTab('books')}).then(function(j){
  if(!j||j.error||!j.rows)throw new Error(j&&j.error?String(j.error):'The book list could not be read back from the Sheet.');
  LB.books=j.rows.filter(function(r){return r.id&&r.title});lbSaveAll();
  LBSY=0;lbSyncBtn(1);lbRefresh();
  var m=tot.added?tot.added+(tot.added===1?' new book added':' new books added'):'Your library is up to date';
  if(tot.dupes)m+=', '+tot.dupes+(tot.dupes===1?' duplicate':' duplicates')+' skipped';
  if(tot.left>0)m+='. More are waiting, tap sync again';
  toast(m);
  if(tot.missing)setTimeout(function(){toast(tot.missing+(tot.missing===1?' book is':' books are')+' no longer in the folder. They stay in your library.')},2600)
 }).catch(function(e){
  LBSY=0;lbSyncBtn(1);
  sheet('<h3>Sync books</h3><p class="meta" style="margin:0;font-size:13.5px;line-height:1.5;color:var(--ink)">'+esc(lbWhy(e))+'</p><button class="btn" data-lb-sync="1">Try again</button><button class="btn alt" data-close="1">Close</button>')})}
/* download once, then keep on the device */
function lbB64(s){var a=atob(s),u=new Uint8Array(a.length);for(var i=0;i<a.length;i++)u[i]=a.charCodeAt(i);return u}
function lbFetch(b){
 if(!CFG.url)return Promise.reject(new Error('nosync'));
 var sh=sheet('<h3>'+esc(b.title)+'</h3><p class="meta" style="margin:0" id="lbpm">Downloading from Drive...</p><div class="lb-bar"><i id="lbpb" style="width:3%"></i></div><p class="meta" style="margin:0">It is saved on this device, so this only happens once.</p><button class="btn alt" data-close="1">Cancel</button>');
 var parts=[],n=1,total=0;
 function setP(i,n){var t=sh.querySelector('#lbpm'),p=sh.querySelector('#lbpb');if(t)t.textContent='Downloading from Drive, part '+i+' of '+n+'…';if(p)p.style.width=Math.max(3,Math.round(i/n*100))+'%'}
 function one(i){if(!sh.isConnected)return Promise.reject(new Error('cancel'));return fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name=_file&id='+encodeURIComponent(b.id)+'&part='+i).then(function(r){return r.json()}).then(function(j){
  if(!sh.isConnected)throw new Error('cancel');if(j.error)throw new Error(j.error==='server'?'server:'+(j.message||''):j.error);
  if(typeof j.data!=='string'||!j.n)throw new Error('old-script');
  n=j.n;total=j.size;parts.push(lbB64(j.data));setP(i+1,n);
  return i+1<n?one(i+1):0})}
 return one(0).then(function(){
  var len=0;parts.forEach(function(p){len+=p.length});
  if(len!==total)throw new Error('size');
  var u=new Uint8Array(len),o=0;parts.forEach(function(p){u.set(p,o);o+=p.length});
  sh.remove();return u.buffer}).catch(function(e){sh.remove();throw e})}
function lbKeep(b,buf){
 try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
 return lbIdb('files','readwrite',function(s){return s.put({buf:buf,ext:b.ext,ts:Date.now()},b.id)}).then(function(){LB.saved[b.id]=1}).catch(function(){toast('Could not save on this device, storage may be full. Opening anyway.')})}
function lbLoad(b){
 if(LB.saved[b.id])return lbIdb('files','readonly',function(s){return s.get(b.id)}).then(function(r){if(r&&r.buf)return r.buf;delete LB.saved[b.id];return lbLoad(b)}).catch(function(){delete LB.saved[b.id];return lbFetch(b).then(function(buf){return lbKeep(b,buf).then(function(){return buf})})});
 return lbFetch(b).then(function(buf){return lbKeep(b,buf).then(function(){return buf})})}
function lbOpen(id){
 var b=lbBook(id);if(!b)return;
 if(b.ext!=='epub'&&b.ext!=='pdf'){lbMsg(b.title,'This is a '+String(b.ext).toUpperCase()+' file, and HQ can only open EPUB and PDF. Add an EPUB copy of this book to the eBooks folder, then tap the sync button in the Library.');return}
 /* get the newest reading position from the Sheet first (2.5 s at most), so a book never opens at an older spot from this device */
 lbLoad(b).then(function(buf){if(b.ext==='pdf'||!CFG.url)return buf;return Promise.race([getTab('bookprog').then(function(j){if(j&&!j.error)lbMergeProg(j.rows)}),new Promise(function(r){setTimeout(r,2500)})]).catch(function(){}).then(function(){return buf})}).then(function(buf){return b.ext==='pdf'?lbPdf(b,buf):lbReader(b,buf)}).catch(function(e){if(e&&e.message==='cancel')return;lbMsg(b.title,lbWhy(e),b.id)})}
function lbPdf(b,buf){
 var u=URL.createObjectURL(new Blob([buf],{type:'application/pdf'}));
 var s=sheet('<h3>'+esc(b.title)+'</h3><p class="meta" style="margin:0">This is a PDF. It opens in Safari\'s own viewer.</p><a class="btn" style="display:grid;place-items:center" href="'+u+'" target="_blank" rel="noopener">Open PDF</a><button class="btn alt" data-close="1">Close</button>');
 s.addEventListener('click',function(e){if(e.target===s||e.target.closest('[data-close]'))setTimeout(function(){URL.revokeObjectURL(u)},60000)});
 render(true);return s}
/* reader: paged like Apple Books (CSS columns, swipe or tap to turn, themes, fonts, scrubber, search, bookmarks, highlights) */
var LBS={theme:'auto',font:'ny',fs:19,ls:1.5,mg:1,just:0};
try{var _s=JSON.parse(localStorage.getItem('hq-lb-set')||'{}');for(var _k in _s)LBS[_k]=_s[_k]}catch(e){}
LB.notes={};try{LB.notes=JSON.parse(localStorage.getItem('hq-booknotes')||'{}')}catch(e){}
function lbSaveSet(){try{localStorage.setItem('hq-lb-set',JSON.stringify(LBS))}catch(e){}}
function lbNSave(){try{localStorage.setItem('hq-booknotes',JSON.stringify(LB.notes));localStorage.setItem('hq-lbnd','1')}catch(e){}lbPush(1)}
function lbNotes(id,k){return (LB.notes[id]||[]).filter(function(n){return !n.d&&(!k||n.k===k)})}
function lbUid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
var LBTH={orig:['Original','#ffffff','#1c1c1e','#2F6FD0'],paper:['Paper','#f3ead6','#3a3226','#8a5a1c'],quiet:['Quiet','#3b3b3e','#d9d9dc','#8ab4ff'],bold:['Bold','#ffffff','#000000','#0a4fb3'],calm:['Calm','#e9dcc0','#4b402e','#8a4b12'],focus:['Focus','#fdf8cf','#1d1d1d','#0a4fb3']};
var LBFONTS=[['ny','New York','ui-serif,"New York","Iowan Old Style",Georgia,serif'],['iowan','Iowan','"Iowan Old Style",Georgia,serif'],['athelas','Athelas','Athelas,Georgia,serif'],['charter','Charter','Charter,"Bitstream Charter",Georgia,serif'],['palatino','Palatino','Palatino,"Palatino Linotype",serif'],['georgia','Georgia','Georgia,serif'],['sf','San Francisco','-apple-system,ui-sans-serif,system-ui,sans-serif'],['seravek','Seravek','Seravek,"Avenir Next",sans-serif']];
var LBHC={y:'#ffd60a',g:'#34c759',b:'#0a84ff',p:'#ff375f',v:'#af52de',u:'#ff3b30'};
function lbIc(n){return {bm:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>',bmf:'<svg width="20" height="20" viewBox="0 0 24 24" fill="#e0443a" stroke="#e0443a" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>'}[n]}
function lbTheme(){
 var t=LBS.theme;
 if(t==='auto'||!LBTH[t]){var cs=getComputedStyle(FR);return {bg:cs.getPropertyValue('--bg').trim()||'#fff',fg:cs.getPropertyValue('--ink').trim()||'#000',lk:cs.getPropertyValue('--chart').trim()||'#2F6FD0',bold:0}}
 var x=LBTH[t];return {bg:x[1],fg:x[2],lk:x[3],bold:(t==='bold'||t==='focus')?1:0}}
function lbLand(){try{return window.matchMedia('(orientation:landscape) and (pointer:coarse) and (max-height:500px)').matches}catch(e){return false}}
function lbTint(){var R=LBR;if(!R)return;var t=lbTheme();R.t=t;var s=R.node.style;s.setProperty('--lb-bg',t.bg);s.setProperty('--lb-fg',t.fg);s.setProperty('--lb-lk',t.lk)}
/* text helpers: offsets count every text node of the chapter body, in order */
function lbTN(){var R=LBR;if(!R.tn){var w=R.doc.createTreeWalker(R.doc.body,4,null),a=[],n;while((n=w.nextNode()))a.push(n);R.tn=a}return R.tn}
function lbRaw(){var R=LBR;if(R.raw==null){R.raw=lbTN().map(function(n){return n.nodeValue}).join('');R.full=R.raw.toLowerCase()}return R.raw}
function lbOffsetOf(doc,node,o){try{var r=doc.createRange();r.setStart(doc.body,0);r.setEnd(node,o);return r.toString().length}catch(e){return null}}
function lbRangeAt(doc,s,e){
 var t=lbTN(),c=0,r=doc.createRange(),st=false;
 for(var i=0;i<t.length;i++){
  var L=t[i].nodeValue.length;
  if(!st&&s<c+L){r.setStart(t[i],s-c);st=true}
  if(st&&e<=c+L){r.setEnd(t[i],Math.max(0,e-c));return r}
  c+=L}
 if(st&&t.length){r.setEndAfter(t[t.length-1]);return r}
 return null}
function lbTitleOf(i){var R=LBR,t='';R.bk.toc.forEach(function(x){if(x.i<=i)t=x.t});return t||R.bk.title||R.bk.b.title}
/* layout */
function lbDims(){
 var f=LBR.fr,W=f.clientWidth,H=f.clientHeight,sp=(W>=900&&W>H*1.15)?2:1,m;
 if(sp===2){var b2=[34,46,60][LBS.mg]||46;m=Math.max(b2,Math.floor((W/2-560)/2))}
 else{var b1=[24,34,50][LBS.mg]||34;m=Math.max(b1,Math.floor((W-660)/2))}
 return {W:W,H:H,m:m,sp:sp,cw:Math.floor((W-2*m*sp)/sp)}}
function lbCssDyn(){
 var R=LBR,d=R.d,t=R.t,F=LBFONTS.filter(function(x){return x[0]===LBS.font})[0]||LBFONTS[0],cw=d.cw,ih=d.H-12;
 return 'html{margin:0!important;padding:0!important;width:'+d.W+'px!important;height:'+d.H+'px!important;overflow:hidden!important;background:'+t.bg+'!important;-webkit-text-size-adjust:none;touch-action:none;font-size:'+LBS.fs+'px}'+
 'body{margin:0!important;box-sizing:border-box!important;width:'+d.W+'px!important;height:'+d.H+'px!important;min-height:0!important;padding:0 '+d.m+'px!important;-webkit-column-width:'+cw+'px;column-width:'+cw+'px;-webkit-column-gap:'+(2*d.m)+'px;column-gap:'+(2*d.m)+'px;column-fill:auto;overflow:visible!important;position:relative;font-family:'+F[2]+'!important;font-size:'+LBS.fs+'px!important;line-height:'+LBS.ls+'!important;color:'+t.fg+'!important;background:transparent!important;-webkit-user-select:text;user-select:text;overflow-wrap:break-word;'+(t.bold?'font-weight:600;':'')+(LBS.just?'text-align:justify;-webkit-hyphens:auto;hyphens:auto;':'')+'will-change:transform}'+
 'body *{color:inherit!important;background-color:transparent!important;font-family:inherit!important;max-width:100%!important;box-sizing:border-box;float:none!important;break-before:auto!important;break-after:auto!important;page-break-before:auto!important;page-break-after:auto!important}'+
 'body a,body a *{color:'+t.lk+'!important;text-decoration:none}'+
 'h1,h2,h3,h4,h5,h6{line-height:1.25;break-after:avoid!important;-webkit-column-break-after:avoid}p{margin:.7em 0;orphans:2;widows:2}'+
 'img,svg,video,image{max-width:100%!important;max-height:'+ih+'px!important;object-fit:contain;break-inside:avoid}'+
 'table{display:block;overflow:hidden}pre{white-space:pre-wrap}body pre,body code,body kbd,body samp,body tt{font-family:ui-monospace,Menlo,monospace!important}blockquote{margin-left:1.2em;margin-right:.6em}'+
 '::selection{background:rgba(255,190,0,.38)}'+
 '::highlight(hly){background-color:rgba(255,214,10,.5)}::highlight(hlg){background-color:rgba(52,199,89,.42)}::highlight(hlb){background-color:rgba(10,132,255,.36)}::highlight(hlp){background-color:rgba(255,55,95,.36)}::highlight(hlv){background-color:rgba(175,82,222,.36)}::highlight(hlu){text-decoration:underline;text-decoration-color:#ff3b30;text-decoration-thickness:2px}::highlight(hlf){background-color:rgba(255,149,0,.55)}::highlight(hlspk){background-color:rgba(255,200,60,.4)}'}
function lbCount(){
 var R=LBR,doc=R.doc,w=Math.max(doc.documentElement.scrollWidth,doc.body.scrollWidth),r=0;
 try{var rg=doc.createRange();rg.selectNodeContents(doc.body);var bb=rg.getBoundingClientRect();r=bb.right+(bb.left<0?0:0)}catch(e){}
 R.pages=Math.max(1,Math.ceil((Math.max(w,r)-1)/R.d.W))}
function lbApply(){
 var R=LBR;if(!R||!R.doc||!R.ok)return;
 if(lbLand())return;
 var st=R.doc.getElementById('lbdyn');if(!st)return;
 var d=lbDims();if(d.W<50||d.H<50)return;
 var first=!R.shown,keep=R.off;
 R.d=d;lbTint();R.node.classList.toggle('spread',d.sp===2);
 R.body.style.transition='none';R.body.style.transform='none';
 st.textContent=lbCssDyn();
 lbCount();
 var pg=R.page,p=first?R.pend:null;
 if(first)R.pend=null;
 if(p){var q=lbPendPage(p);if(q!=null)pg=q}
 else if(keep!=null){var q2=lbPageOfOff(keep);if(q2!=null)pg=q2}
 R.shown=true;
 lbSetPage(pg,true,!first);lbHl();
 if(p)lbFindMark(p);
 R.fr.style.opacity=1;lsLoaded()}
function lbRelayout(){var R=LBR;if(!R||!R.ok||R.drag)return;lbApply()}
var LBRT=0;
function lbRelayoutSoon(){clearTimeout(LBRT);LBRT=setTimeout(lbRelayout,150)}
function lbResize(){clearTimeout(LBRT);LBRT=setTimeout(lbRelayout,220)}
function lbPageOfRect(rc){var R=LBR;return Math.max(0,Math.min(R.pages-1,Math.floor((rc.left+2)/R.d.W)))}
function lbPageOfOff(off){var R=LBR,r=lbRangeAt(R.doc,off,off+1);if(!r)return null;var rc=r.getBoundingClientRect();return lbPageOfRect(rc)}
function lbFindIdx(q,n){lbRaw();var s=LBR.full,from=0,idx=-1;q=q.toLowerCase();for(var k=0;k<=n;k++){idx=s.indexOf(q,from);if(idx<0)return -1;from=idx+q.length}return idx}
function lbPendPage(p){
 var R=LBR;
 if(p.end)return R.pages-1;
 if(p.frac!=null){var L=lbRaw().length;return lbPageOfOff(Math.max(0,Math.min(L-1,Math.round(p.frac*L))))}
 if(p.find){var ix=lbFindIdx(p.find.q,p.find.n);if(ix<0)return null;p.idx=ix;return lbPageOfOff(ix)}
 if(p.off!=null)return lbPageOfOff(p.off);
 if(p.anchor){var el=R.doc.getElementById(p.anchor)||(R.doc.getElementsByName&&R.doc.getElementsByName(p.anchor)[0]);return el?lbPageOfRect(el.getBoundingClientRect()):null}
 return Math.max(0,Math.min(R.pages-1,Math.floor((p.pos||0)*R.pages+1e-6)))}
function lbWithoutTransform(fn){var R=LBR,b=R.body,tr=b.style.transform,tn=b.style.transition;b.style.transition='none';b.style.transform='none';var v;try{v=fn()}finally{b.style.transform=tr;b.style.transition=tn}return v}
function lbJump(i,p){
 var R=LBR;if(!R)return;LBMV=1;
 if(i!==R.i||!R.ok){lbShow(i,p);return}
 var pg=lbWithoutTransform(function(){return lbPendPage(p)});
 lbSetPage(pg==null?R.page:pg,false);lbFindMark(p)}
function lbSetPage(p,instant,nocap){
 var R=LBR;p=Math.max(0,Math.min(R.pages-1,p));if(LSN.on&&!LSN.own&&!instant&&p!==R.page)lsTouch(0);R.page=p;
 var bs=R.body.style,prev=bs.transform,to='translate3d('+(-p*R.d.W)+'px,0,0)';
 bs.transition='none';bs.transform=to;
 lbMark();
 if(!nocap)lbCapture();
 lbRec();lbUi();
 if(!instant&&prev&&prev!==to&&prev!=='none'){
  bs.transform=prev;void R.body.offsetWidth;
  bs.transition='transform .32s cubic-bezier(.22,.8,.3,1)';bs.transform=to}}
function lbCapture(){
 var R=LBR;if(!R||!R.ok)return;
 var doc=R.doc,m=R.d.m,ys=[8,26,48],xs=[m+6,R.d.W/2];
 for(var a=0;a<ys.length;a++)for(var b=0;b<xs.length;b++){
  var rg=doc.caretRangeFromPoint?doc.caretRangeFromPoint(xs[b],ys[a]):null;
  if(rg&&rg.startContainer&&doc.body.contains(rg.startContainer)){var o=lbOffsetOf(doc,rg.startContainer,rg.startOffset);if(o!=null){R.off=o;return}}}}
function lbNext(){var R=LBR;if(!R||!R.ok)return;LBMV=1;if(R.page<R.pages-1)lbSetPage(R.page+1,false);else if(R.i<R.bk.spine.length-1)lbShow(R.i+1,{pos:0});else lbSetPage(R.page,false)}
function lbPrev(){var R=LBR;if(!R||!R.ok)return;LBMV=1;if(R.page>0)lbSetPage(R.page-1,false);else if(R.i>0)lbShow(R.i-1,{end:1});else lbSetPage(R.page,false)}
/* progress + header and footer */
function lbRec(){
 var R=LBR;if(!R||!R.ok||!LBMV)return;
 var f=R.pages>1?R.page/(R.pages-1):0,pct=Math.round((R.cum[R.i]+f*R.sz[R.i])/R.tot*100);
 R.pct=pct;
 var rl=lbRaw().length;LB.prog[R.bk.b.id]={c:R.i,p:+((R.off!=null&&rl?R.off/rl:R.page/R.pages)).toFixed(5),pct:pct,t:Date.now()};
 lbSave();lbPush()}
function lbUi(){
 var R=LBR;if(!R)return;
 var h=document.getElementById('lbh'),f=document.getElementById('lbf'),p=document.getElementById('lbp'),left=R.pages-1-R.page;
 if(h)h.textContent=lbTitleOf(R.i);
 if(f)f.textContent=left>0?(left===1?'1 page left in chapter':left+' pages left in chapter'):(R.i<R.bk.spine.length-1?'Last page of chapter':'End of book');
 if(p)p.textContent=(R.pct||0)+'%';
 syncMark();
 if(!R.scrub){
  var sr=document.getElementById('lbsr'),sl=document.getElementById('lbsl');
  if(sr)sr.value=Math.round((R.cum[R.i]+(R.pages>1?R.page/(R.pages-1):0)*R.sz[R.i])/R.tot*1000);
  if(sl)sl.textContent=lbTitleOf(R.i)+' · '+(R.pct||0)+'%'}
 lbBmIcon()}
/* bookmarks */
function lbBmHere(){var R=LBR;if(!R.ok)return [];var L=lbNotes(R.bk.b.id,'bm').filter(function(n){return n.ch===R.i});if(!L.length)return [];return lbWithoutTransform(function(){return L.filter(function(n){return lbPageOfOff(n.a)===R.page})})}
function lbBmIcon(){var e=document.getElementById('lbbm');if(e)e.innerHTML=lbIc(lbBmHere().length?'bmf':'bm')}
function lbSnippet(){var R=LBR,s=lbRaw(),o=R.off||0;return s.slice(o,o+90).replace(/\s+/g,' ').trim()||lbTitleOf(R.i)}
function lbBmToggle(){
 var R=LBR,id=R.bk.b.id,h=lbBmHere();LB.notes[id]=LB.notes[id]||[];
 if(h.length){h.forEach(function(n){n.d=1;n.ts=Date.now()});toast('Bookmark removed')}
 else{LB.notes[id].push({u:lbUid(),k:'bm',ch:R.i,a:R.off||0,b:0,c:'',t:lbSnippet(),n:'',ts:Date.now(),d:0});toast('Bookmarked')}
 lbNSave();lbBmIcon()}
/* highlights (CSS Custom Highlight API, iOS 17.2+) */
function lbHlApi(){var R=LBR,w=R&&R.fr.contentWindow;return (w&&w.CSS&&w.CSS.highlights&&w.Highlight)?w:null}
function lbHl(){
 var R=LBR;if(!R||!R.doc)return;
 var w=lbHlApi(),L=lbNotes(R.bk.b.id,'hl');
 if(!w){if(L.length&&!lbHl.w){lbHl.w=1;toast('Highlights need iOS 17.2 or newer to show on the page')}return}
 var by={};
 L.forEach(function(n){if(n.ch!==R.i)return;var r=lbRangeAt(R.doc,n.a,n.b);if(r)(by[n.c]=by[n.c]||[]).push(r)});
 ['y','g','b','p','v','u'].forEach(function(c){w.CSS.highlights.delete('hl'+c);if(by[c]){var h=new w.Highlight();by[c].forEach(function(r){h.add(r)});w.CSS.highlights.set('hl'+c,h)}})}
function lbMark(){var w=lbHlApi();if(w)w.CSS.highlights.delete('hlf')}
function lbFindMark(p){
 var R=LBR,w=lbHlApi();if(!w||!p)return;
 var s=null,e=null;
 if(p.find&&p.idx!=null){s=p.idx;e=p.idx+p.find.q.length}else if(p.off!=null&&p.len){s=p.off;e=p.off+p.len}
 if(s==null)return;
 var r=lbRangeAt(R.doc,s,e);if(!r)return;
 var h=new w.Highlight();h.add(r);w.CSS.highlights.set('hlf',h)}
function lbHlAt(x,y){
 var R=LBR,L=lbNotes(R.bk.b.id,'hl'),i,k,rs;
 for(i=0;i<L.length;i++){
  if(L[i].ch!==R.i)continue;
  var r=lbRangeAt(R.doc,L[i].a,L[i].b);if(!r)continue;
  rs=r.getClientRects();
  for(k=0;k<rs.length;k++)if(x>=rs[k].left-1&&x<=rs[k].right+1&&y>=rs[k].top-1&&y<=rs[k].bottom+1)return L[i]}
 return null}
function lbAddHl(c,note){
 var R=LBR,s=R.doc.getSelection();if(!s||s.isCollapsed||!s.rangeCount){toast('Select some text first');return}
 var rg=s.getRangeAt(0),a=lbOffsetOf(R.doc,rg.startContainer,rg.startOffset),b=lbOffsetOf(R.doc,rg.endContainer,rg.endOffset);
 if(a==null||b==null||a===b){toast('Select the text again, then pick a color');return}
 if(a>b){var x=a;a=b;b=x}
 var id=R.bk.b.id;LB.notes[id]=LB.notes[id]||[];
 LB.notes[id].push({u:lbUid(),k:'hl',ch:R.i,a:a,b:b,c:c,t:String(s).trim().slice(0,300),n:note||'',ts:Date.now(),d:0});
 s.removeAllRanges();
 var e=document.getElementById('lbsel');if(e)e.classList.remove('on');
 lbNSave();lbHl()}
function lbNoteByU(u){var id=LBR.bk.b.id;return (LB.notes[id]||[]).filter(function(n){return n.u===u})[0]}
function lbHlSheet(n){
 lbSheetHl=n.u;
 sheet('<h3>Highlight</h3><p class="meta lb-quote" style="margin:0;font-size:14px;line-height:1.5;color:var(--ink)">'+esc(n.t)+'</p>'+
 '<div class="chips" style="margin:2px 0">'+['y','g','b','p','v','u'].map(function(c){return '<button class="chip" data-lb-hlc="'+c+'" aria-pressed="'+(n.c===c)+'" style="border-left:14px solid '+LBHC[c]+'">'+({y:'Yellow',g:'Green',b:'Blue',p:'Pink',v:'Purple',u:'Underline'}[c])+'</button>'}).join('')+'</div>'+
 '<textarea id="lbnt" rows="3" placeholder="Add a note" style="width:100%;border-radius:12px;border:1px solid var(--line);background:var(--card2);padding:10px;font:inherit;color:var(--ink)">'+esc(n.n||'')+'</textarea>'+
 '<button class="btn" data-lb-hlsave="'+esc(n.u)+'">Save note</button><button class="btn alt" data-lb-hlcopy="'+esc(n.u)+'">Copy text</button><button class="btn alt" data-lb-hlrm="'+esc(n.u)+'">Remove highlight</button><button class="btn alt" data-close="1">Close</button>')}
var lbSheetHl='';
/* gestures + links */
function lbWire(doc){
 var R=LBR,g=null;
 doc.addEventListener('dragstart',function(e){e.preventDefault()});
 doc.addEventListener('selectionchange',function(){
  var s0=doc.getSelection();if(s0&&!s0.isCollapsed&&g){if(g.drag){R.drag=0;lbSetPage(R.page,false)}g=null}
  clearTimeout(R.sct);
  R.sct=setTimeout(function(){
   var s=R.doc&&R.doc.getSelection(),on=!!(s&&!s.isCollapsed&&String(s).trim()),e=document.getElementById('lbsel');
   if(e)e.classList.toggle('on',on);
   if(on)R.node.classList.add('hide')},120)});
 doc.addEventListener('mousedown',function(){var s=doc.getSelection();R.hadSel=!!(s&&!s.isCollapsed&&String(s).trim())},{passive:true});
 doc.addEventListener('touchstart',function(e){
  if(!e.touches||e.touches.length!==1){g=null;return}
  var t=e.touches[0],s=doc.getSelection();
  R.hadSel=!!(s&&!s.isCollapsed&&String(s).trim());
  g={x:t.clientX,y:t.clientY,t:Date.now(),dx:0,drag:0,s:[[t.clientX,Date.now()]]}},{passive:true});
 doc.addEventListener('touchmove',function(e){
  if(!g||R.hadSel||!e.touches||!e.touches[0])return;
  var t=e.touches[0],dx=t.clientX-g.x,dy=t.clientY-g.y;
  if(!g.drag){if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.2){g.drag=1;R.drag=1;R.body.style.transition='none'}else return}
  if(e.cancelable)e.preventDefault();
  var now=Date.now();g.s.push([t.clientX,now]);if(g.s.length>8)g.s.shift();
  g.dx=dx;
  var edge=(R.page===0&&R.i===0&&dx>0)||(R.page===R.pages-1&&R.i===R.bk.spine.length-1&&dx<0);
  R.body.style.transform='translate3d('+(-R.page*R.d.W+dx*(edge?.3:1))+'px,0,0)'},{passive:false});
 function end(e,cancel){
  if(!g)return;
  var G=g;g=null;
  if(!G.drag)return;
  R.drag=0;R.dragT=Date.now();
  var W=R.d.W;
  if(cancel){lbSetPage(R.page,false);return}
  var sm=G.s,la=sm[sm.length-1],fi=sm[0],now=Date.now(),v=0;
  for(var q=0;q<sm.length;q++){if(la[1]-sm[q][1]<=80){fi=sm[q];break}}
  if(now-la[1]<=60&&la[1]>fi[1])v=(la[0]-fi[0])/(la[1]-fi[1]);
  if(G.dx<-W*.18||(v<-.5&&G.dx<-24))lbNext();
  else if(G.dx>W*.18||(v>.5&&G.dx>24))lbPrev();
  else lbSetPage(R.page,false)}
 doc.addEventListener('touchend',function(e){
  R.lastTouch=Date.now();
  var G=g,t=e.changedTouches&&e.changedTouches[0];
  if(G&&!G.drag&&t&&Math.hypot(t.clientX-G.x,t.clientY-G.y)<12&&Date.now()-G.t<600&&(e.touches&&e.touches.length===0)){
   g=null;tap(t.clientX,t.clientY,doc.elementFromPoint(t.clientX,t.clientY));return}
  end(e,0)},{passive:true});
 doc.addEventListener('touchcancel',function(e){end(e,1)},{passive:true});
 function tap(x,y,target){
  if(R.panel){lbPanelClose();return}
  if(R.hadSel){R.hadSel=0;return}
  var a=target&&target.closest?target.closest('a'):null;
  if(a){lbLink(a);return}
  var hl=lbHlAt(x,y);if(hl){lbHlSheet(hl);return}
  var f=x/R.d.W;
  if(f<.3){R.node.classList.add('hide');lbPrev()}
  else if(f>.7){R.node.classList.add('hide');lbNext()}
  else R.node.classList.toggle('hide')}
 doc.addEventListener('click',function(e){
  e.preventDefault();
  if(Date.now()-(R.lastTouch||0)<900)return;
  if(Date.now()-(R.dragT||0)<400)return;
  tap(e.clientX,e.clientY,e.target)});
 doc.addEventListener('keydown',lbKey)}
function lbKey(e){
 var R=LBR;if(!R||document.querySelector('.sheet-bg'))return;
 var t=e.target&&e.target.tagName;if(t==='INPUT'||t==='TEXTAREA')return;
 if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '){e.preventDefault();lbNext()}
 else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();lbPrev()}}
function lbLink(a){
 LBMV=1;var R=LBR,h=a.getAttribute('href')||'';
 if(h.charAt(0)==='#'){lbGoAnchor(h.slice(1));return}
 if(/^[a-z][a-z0-9+.-]*:/i.test(h))return;
 var cur=R.bk.spine[R.i].p,idx=R.bk.idx[lbJoin(lbDirOf(cur),h)];
 if(idx===undefined)return;
 var hs=h.indexOf('#'),an='';
 if(hs>=0){try{an=decodeURIComponent(h.slice(hs+1))}catch(e){an=h.slice(hs+1)}}
 if(idx===R.i&&an){lbGoAnchor(an);return}
 lbShow(idx,an?{anchor:an}:{pos:0})}
function lbGoAnchor(id){var R=LBR;try{id=decodeURIComponent(id)}catch(e){}lbJump(R.i,{anchor:id})}
/* open, show, close */
function lbReader(b,buf){
 LBMV=0;
 return lbParse(buf).then(function(bk){
  bk.b=b;
  var n=document.createElement('div');n.className='lb-read hide';n.id='lbr';
  n.innerHTML='<div class="lb-head"><span id="lbh"></span></div><iframe class="lb-frame" sandbox="allow-same-origin allow-scripts" title="Book"></iframe><div class="lb-spine"></div><div class="lb-foot"><span id="lbf"></span><span id="lboff"></span><span id="lbp"></span></div>'+
  '<div class="lb-top"><button class="lb-ib" data-lb-close="1" aria-label="Back to library">'+ic('left',18)+'<span style="margin-left:2px">Library</span></button><span class="lb-grow"></span>'+
  '<button class="lb-ib" data-ls="listen" id="lbls-btn" aria-label="Listen" aria-pressed="false">'+ic('headphones',20)+'</button><button class="lb-ib" data-lb-search="1" aria-label="Search in book">'+ic('search',20)+'</button><button class="lb-ib" data-lb-aa="1" aria-label="Themes and settings"><b style="font-family:ui-serif,Georgia,serif">Aa</b></button><button class="lb-ib" data-lb-toc="1" aria-label="Contents">'+ic('list',20)+'</button><button class="lb-ib" data-lb-bm="1" id="lbbm" aria-label="Bookmark">'+lbIc('bm')+'</button></div>'+
  '<div class="lb-bot"><div class="lb-sl-l" id="lbsl"></div><input class="lb-sl" id="lbsr" type="range" min="0" max="1000" value="0" aria-label="Position in book"></div>'+
  '<div class="lb-ls" id="lbls"><button class="lb-ib" data-ls="back" aria-label="Previous sentence"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5.5v13a.8.8 0 0 1-1.25.66L9.5 12.66a.8.8 0 0 1 0-1.32l9.25-6.5A.8.8 0 0 1 20 5.5z"/></svg></button><button class="lb-ib lb-pp" data-ls="play" aria-label="Pause"></button><button class="lb-ib" data-ls="fwd" aria-label="Next sentence"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5.5v13a.8.8 0 0 0 1.25.66l9.25-6.5a.8.8 0 0 0 0-1.32L5.25 4.84A.8.8 0 0 0 4 5.5z"/></svg></button><span class="lb-grow"></span><button class="lb-ch" data-ls="spd" id="lsspd" aria-label="Reading speed">1x</button><button class="lb-ib" data-ls="stop" aria-label="Stop listening"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'+
  '<div class="lb-sel" id="lbsel">'+['y','g','b','p','v'].map(function(c){return '<button class="lb-dot" data-lb-hl="'+c+'" style="background:'+LBHC[c]+'" aria-label="Highlight"></button>'}).join('')+'<button class="lb-dot u" data-lb-hl="u" aria-label="Underline">U</button><button class="nt" data-lb-hlnote="1">Note</button></div>'+
  '<div class="lb-rot">Turn your phone upright to read.</div>';
  var sz=bk.spine.map(function(s){var e=lbFind(bk,s.p);return Math.max(1,e?e.cs:1)}),cum=[0];
  sz.forEach(function(x,i){cum.push(cum[i]+x)});
  FR.appendChild(n);
  LBR={bk:bk,node:n,fr:n.querySelector('iframe'),i:0,page:0,pages:1,d:null,doc:null,body:null,pend:null,tk:0,url:'',xml:true,off:null,sz:sz,cum:cum,tot:cum[cum.length-1],tn:null,raw:null,full:null,txt:{},sk:0,shown:false,ok:false,drag:0,dragT:0,hadSel:0,panel:0,scrub:0};
  LBR.fr.addEventListener('load',lbLoaded);
  lbTint();
  window.addEventListener('resize',lbResize);document.addEventListener('keydown',lbKey);
  var pr=LB.prog[b.id]||{};
  lbShow(Math.min(pr.c||0,bk.spine.length-1),{frac:pr.p||0});
  lbCover(bk,b.id)}).catch(function(e){throw new Error('This book could not be opened: '+lbWhy(e))})}
function lbShow(i,pend){
 var R=LBR;if(!R||!R.bk.spine[i])return;
 if(LSN.on&&!LSN.own)lsTouch(1);
 R.i=i;R.pend=pend||{pos:0};R.ok=false;R.doc=null;R.tn=null;R.raw=null;R.full=null;R.shown=false;R.off=null;R.page=0;R.pages=1;R.tk++;
 R.drag=0;
 lbPage(true).catch(function(e){lbMsg(R.bk.b.title,'This page could not be shown: '+lbWhy(e))})}
function lbInject(html){
 var st='<meta http-equiv="Content-Security-Policy" content="default-src blob: data:; script-src \'none\'; object-src \'none\'; style-src blob: data: \'unsafe-inline\'"/><style id="lbdyn"></style>';
 if(/<\/head>/i.test(html))return html.replace(/<\/head>/i,function(){return st+'</head>'});
 if(/<html\b[^>]*>/i.test(html))return html.replace(/<html\b[^>]*>/i,function(m){return m+'<head><meta charset="utf-8"/>'+st+'</head>'});
 return '<html xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8"/>'+st+'</head><body>'+html+'</body></html>'}
function lbPage(xml){
 var R=LBR,tk=R.tk;
 return lbPrep(R.bk,R.bk.spine[R.i],xml).then(function(html){
  if(!LBR||LBR!==R||tk!==R.tk)return;
  var u=URL.createObjectURL(new Blob([lbInject(html)],{type:xml?'application/xhtml+xml;charset=utf-8':'text/html;charset=utf-8'})),old=R.url;
  R.url=u;R.xml=xml;R.loadTk=tk;R.fr.src=u;
  if(old)setTimeout(function(){URL.revokeObjectURL(old)},4000)})}
function lbLoaded(){
 var R=LBR;if(!R||!R.url||R.loadTk!==R.tk)return;
 var doc;try{doc=R.fr.contentDocument}catch(e){return}
 if(!doc||!doc.documentElement)return;
 if(R.xml&&(doc.getElementsByTagName('parsererror').length||doc.documentElement.nodeName==='parsererror')){R.xml=false;lbPage(false).catch(function(){});return}
 R.doc=doc;R.body=doc.body;R.tn=null;R.raw=null;R.full=null;
 if(!doc.getElementById('lbdyn')){var s=doc.createElement('style');s.id='lbdyn';(doc.head||doc.documentElement).appendChild(s)}
 R.ok=true;lbWire(doc);
 lbApply();
 [400,1400].forEach(function(ms){setTimeout(function(){if(LBR&&LBR.doc===doc)lbRelayout()},ms)});
 Array.prototype.forEach.call(doc.images||[],function(im){if(!im.complete)im.addEventListener('load',lbRelayoutSoon)})}
function lbCover(bk,id){
 if(LB.cov[id]||!bk.cover)return;
 var e=lbFind(bk,bk.cover);if(!e)return;
 zipGet(bk.buf,e).then(function(ab){return createImageBitmap(new Blob([ab]))}).then(function(im){
  var w=88,h=Math.min(150,Math.round(88*im.height/im.width)),c=document.createElement('canvas');
  c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);
  var u=c.toDataURL('image/jpeg',0.72);LB.cov[id]=u;
  return lbIdb('covers','readwrite',function(s){return s.put(u,id)})}).catch(function(){})}
function lbCloseR(){
 var R=LBR;if(!R)return;
 lsStop(1);
 lbRec();clearTimeout(LBT);
 window.removeEventListener('resize',lbResize);document.removeEventListener('keydown',lbKey);
 clearTimeout(LBT);LBQ.prog=1;lbPushAll();
 try{URL.revokeObjectURL(R.url);Object.keys(R.bk.urls).forEach(function(k){URL.revokeObjectURL(R.bk.urls[k])})}catch(e){}
 clearTimeout(LBRT);clearTimeout(R.sct);R.sk++;
 var sh=document.querySelectorAll('.sheet-bg');Array.prototype.forEach.call(sh,function(x){x.remove()});
 R.node.remove();LBR=null;
 if(tab==='library')render(true)}
/* scrubber */
function lbScrub(v,go){
 if(go)LBMV=1;var R=LBR,x=v/1000*R.tot,k=0;
 while(k<R.sz.length-1&&R.cum[k+1]<=x)k++;
 var f=Math.max(0,Math.min(1,(x-R.cum[k])/R.sz[k]));
 if(!go){var sl=document.getElementById('lbsl');if(sl)sl.textContent=lbTitleOf(k)+' · '+Math.round(v/10)+'%';return}
 R.scrub=0;lbJump(k,{pos:f})}
/* Aa panel */
function lbPanelHtml(){
 var sw=['auto'].concat(Object.keys(LBTH)).map(function(k){
  var bg,fg,nm;if(k==='auto'){var cs=getComputedStyle(FR);bg=cs.getPropertyValue('--bg').trim()||'#fff';fg=cs.getPropertyValue('--ink').trim()||'#000';nm='Auto'}else{bg=LBTH[k][1];fg=LBTH[k][2];nm=LBTH[k][0]}
  return '<button class="lb-sw" data-lb-theme="'+k+'" aria-pressed="'+(LBS.theme===k)+'" aria-label="'+nm+' theme" style="background:'+bg+';color:'+fg+'">Aa</button>'}).join('');
 var fonts=LBFONTS.map(function(f){return '<button class="lb-ch" data-lb-font="'+f[0]+'" aria-pressed="'+(LBS.font===f[0])+'" style="font-family:'+f[2].replace(/"/g,"'")+'">'+f[1]+'</button>'}).join('');
 function opt(k,vals,labels){return vals.map(function(v,i){return '<button class="lb-ch" data-lb-'+k+'="'+v+'" aria-pressed="'+(LBS[k]===v)+'">'+labels[i]+'</button>'}).join('')}
 return '<div class="lb-prow"><span style="font-size:13px">A</span><input id="lbfs" class="lb-sl" type="range" min="12" max="36" step="1" value="'+LBS.fs+'" aria-label="Text size"><span style="font-size:24px">A</span></div>'+
 '<div class="lb-sws">'+sw+'</div><div class="lb-chs">'+fonts+'</div>'+
 '<div class="lb-chs"><span class="lb-cl">Line spacing</span>'+opt('ls',[1.35,1.5,1.7],['Tight','Normal','Loose'])+'</div>'+
 '<div class="lb-chs"><span class="lb-cl">Margins</span>'+opt('mg',[0,1,2],['Narrow','Normal','Wide'])+'</div>'+
 '<div class="lb-chs"><span class="lb-cl">Justify</span>'+opt('just',[0,1],['Off','On'])+'</div>'}
function lbPanel(){
 var R=LBR;if(!R)return;
 if(R.panel){lbPanelClose();return}
 var d=document.createElement('div');d.className='lb-panel';d.id='lbpanel';d.innerHTML=lbPanelHtml();
 R.node.appendChild(d);R.panel=1;R.node.classList.add('hide')}
function lbPanelClose(){var R=LBR,p=document.getElementById('lbpanel');if(p)p.remove();if(R)R.panel=0}
function lbSet(k,v){
 if(LBS[k]===v)return;LBS[k]=v;lbSaveSet();lbTint();lbApply();
 var p=document.getElementById('lbpanel');if(p)p.innerHTML=lbPanelHtml()}
/* sheets: contents / bookmarks / notes, search */
function lbTocSheet(tab){
 var R=LBR;if(!R)return;
 sheet('<h3>'+esc(R.bk.b.title)+'</h3><div class="chips" style="margin-bottom:6px">'+[['c','Contents'],['b','Bookmarks'],['n','Notes']].map(function(x){return '<button class="chip" data-lb-tab="'+x[0]+'" aria-pressed="'+(x[0]===(tab||'c'))+'">'+x[1]+'</button>'}).join('')+'</div><div class="lb-toc" id="lbtoc"></div><button class="btn alt" data-close="1">Close</button>');
 lbTocFill(tab||'c')}
function lbTocFill(tab){
 var R=LBR,box=document.getElementById('lbtoc');if(!R||!box)return;
 var id=R.bk.b.id,h='';
 if(tab==='c'){
  var L=R.bk.toc.length?R.bk.toc:R.bk.spine.map(function(s,i){return {t:'Section '+(i+1),i:i,a:''}});
  h=L.map(function(x){return '<button data-lb-ch="'+x.i+'" data-lb-a="'+esc(x.a)+'"'+(x.i===R.i?' class="cur"':'')+'>'+esc(x.t)+'</button>'}).join('')}
 else if(tab==='b'){
  var B=lbNotes(id,'bm').sort(function(a,b){return a.ch-b.ch||a.a-b.a});
  h=B.length?B.map(function(n){return '<button data-lb-bmgo="'+esc(n.u)+'"><span>'+esc(n.t)+'</span><small>'+esc(lbTitleOf(n.ch))+'</small></button>'}).join(''):'<p class="meta" style="margin:8px 0">No bookmarks yet. Tap the bookmark icon on any page.</p>'}
 else{
  var H=lbNotes(id,'hl').sort(function(a,b){return a.ch-b.ch||a.a-b.a});
  h=H.length?H.map(function(n){return '<button class="lb-q" data-lb-hlgo="'+esc(n.u)+'" style="border-left:4px solid '+(LBHC[n.c]||'#ccc')+'"><span>'+esc(n.t)+'</span>'+(n.n?'<em style="display:block;font-size:13px;margin-top:3px;color:var(--mute)">'+esc(n.n)+'</em>':'')+'<small>'+esc(lbTitleOf(n.ch))+'</small></button>'}).join(''):'<p class="meta" style="margin:8px 0">No highlights yet. Select text on a page, then pick a color.</p>'}
 box.innerHTML=h}
function lbSearchSheet(){
 sheet('<h3>Search in book</h3><div class="search"><label><input id="lbsq" type="search" placeholder="Search" autocomplete="off"></label></div><div class="lb-toc" id="lbres"><p class="meta" style="margin:8px 0">Type at least 2 letters.</p></div><button class="btn alt" data-close="1">Close</button>');
 var i=document.getElementById('lbsq');if(i)setTimeout(function(){i.focus()},150)}
function lbText(i){
 var R=LBR;if(R.txt[i]!=null)return Promise.resolve(R.txt[i]);
 var it=R.bk.spine[i];if(/^image\//.test(it.t)){R.txt[i]='';return Promise.resolve('')}
 return zipText(R.bk,it.p).then(function(s){
  s=s.replace(/<script\b[\s\S]*?<\/script>/gi,'');
  var d;try{d=new DOMParser().parseFromString(s,'text/html')}catch(e){return ''}
  var t=d.body?d.body.textContent:'';R.txt[i]=t;return t}).catch(function(){R.txt[i]='';return ''})}
function lbSearch(q){
 var R=LBR;if(!R)return;
 var box=document.getElementById('lbres');if(!box)return;
 q=q.trim();
 if(q.length<2){box.innerHTML='<p class="meta" style="margin:8px 0">Type at least 2 letters.</p>';return}
 var tk=++R.sk,ql=q.toLowerCase(),res=[],n=R.bk.spine.length,i=0;
 box.innerHTML='<p class="meta" style="margin:8px 0">Searching...</p>';
 (function step(){
  if(!LBR||tk!==R.sk||!document.getElementById('lbres'))return;
  if(i>=n||res.length>=80){
   R.hits=res;
   box.innerHTML=res.length?res.map(function(r,k){return '<button data-lb-hit="'+k+'"><span>'+r.s+'</span><small>'+esc(r.ch)+'</small></button>'}).join(''):'<p class="meta" style="margin:8px 0">Nothing found.</p>';
   if(res.length>=80)box.insertAdjacentHTML('beforeend','<p class="meta" style="margin:8px 0">Showing the first 80 results. Try a longer search.</p>');
   return}
  lbText(i).then(function(t){
   var l=t.toLowerCase(),from=0,k=0,at;
   while(res.length<80&&(at=l.indexOf(ql,from))>=0){
    var a=t.slice(Math.max(0,at-35),at).replace(/\s+/g,' '),m=t.slice(at,at+q.length),e=t.slice(at+q.length,at+q.length+45).replace(/\s+/g,' ');
    res.push({i:i,n:k,q:q,ch:lbTitleOf(i),s:esc(a)+'<b>'+esc(m)+'</b>'+esc(e)});k++;from=at+q.length}
   i++;step()})})()}
/* book options (library) */
function lbOptions(id){
 var b=lbBook(id);if(!b)return;
 var sv=LB.saved[id],pc=lbPct(id);
 sheet('<h3>'+esc(b.title)+'</h3><p class="meta" style="margin:0">'+(b.subtitle?esc(b.subtitle)+'<br>':'')+esc(b.author||'Author unknown')+' · '+esc(b.shelf||'')+'</p>'+
  (b.ext==='epub'||b.ext==='pdf'?(sv?'<button class="btn alt" data-lb-rm="'+esc(id)+'">Remove from this device</button>':'<button class="btn alt" data-lb-save="'+esc(id)+'">Save on this device</button>'):'')+
  (pc?'<button class="btn alt" data-lb-reset="'+esc(id)+'">Reset reading progress</button>':'')+
  '<a class="btn alt" style="display:grid;place-items:center" href="https://drive.google.com/file/d/'+encodeURIComponent(id)+'/view" target="_blank" rel="noopener">Open in Drive</a><button class="btn" data-close="1">Close</button>')}
/* ---------- Listen (read aloud with iPhone's own voice) ---------- */
var LSN={on:0,pl:0,gen:0,ch:[],k:0,own:0,wait:0,zero:0,wl:null,wlWarn:0,t:0,rt:0,lastRec:0};
var LST={s:1};try{var _t=JSON.parse(localStorage.getItem('hq-lb-tts')||'{}');if(_t.s)LST.s=_t.s}catch(e){}
var LSSP=[0.75,1,1.25,1.5,2];
function lsSave(){try{localStorage.setItem('hq-lb-tts',JSON.stringify(LST))}catch(e){}}
function lsOk(){return !!(window.speechSynthesis&&window.SpeechSynthesisUtterance)}
function lsLang(){var R=LBR;return R&&R.bk.b.lang==='id'?'id':'en'}
/* sentence chunks with start and end offsets in the chapter text */
function lsChunks(t,from,brk){
 brk=brk||[];var bi=0,out=[],n=t.length,st=from,j=from,AB=/\b(Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|vs|etc|No)$/;
 function emit(s,e){
  while(s<e&&/\s/.test(t.charAt(s)))s++;
  while(e>s&&/\s/.test(t.charAt(e-1)))e--;
  while(e-s>220){
   var w=t.slice(s,s+220),c=Math.max(w.lastIndexOf(', '),w.lastIndexOf('; '),w.lastIndexOf(': '),w.lastIndexOf(' - ')),k=c>=100?c+1:w.lastIndexOf(' ');
   if(k<60)k=220;
   out.push([s,s+k]);s+=k;while(s<e&&/\s/.test(t.charAt(s)))s++}
  if(e>s&&/[\p{L}\p{N}]/u.test(t.slice(s,e)))out.push([s,e])}
 for(;j<n;j++){
  while(bi<brk.length&&brk[bi]<=j){var b=brk[bi++];if(b>st&&b>from){emit(st,b);st=b}}
  var ch=t.charAt(j);
  if(ch==='\n'){emit(st,j);st=j+1;continue}
  if(ch==='.'||ch==='!'||ch==='?'||ch==='…'){
   var q=j+1;while(q<n&&/[.!?…"'”’)\]]/.test(t.charAt(q)))q++;
   var nx=t.charAt(q);
   if(q>=n||/\s/.test(nx)||/[A-Z"“‘(]/.test(nx)){
    if(ch==='.'&&AB.test(t.slice(Math.max(0,j-4),j)))continue;
    emit(st,q);st=q;j=q-1}}}
 if(st<n)emit(st,n);
 return out}
function lsClear(){var R=LBR,w=R&&R.doc?lbHlApi():null;try{if(w)w.CSS.highlights.delete('hlspk')}catch(e){}}
function lsMark(c){
 var R=LBR;if(!R||!R.ok)return;
 LBMV=1;R.off=c[0];
 var pg=lbWithoutTransform(function(){return lbPageOfOff(c[0])});
 if(pg!=null&&pg!==R.page){LSN.own=1;try{lbSetPage(pg,false,1)}finally{LSN.own=0}}
 else if(Date.now()-LSN.lastRec>4000){LSN.lastRec=Date.now();lbRec()}
 var w=lbHlApi();
 if(w){try{var r=lbRangeAt(R.doc,c[0],c[1]);if(r){var h=new w.Highlight();h.add(r);w.CSS.highlights.set('hlspk',h)}}catch(e){}}}
function lsSpeak(){
 var R=LBR;if(!R||!LSN.on||!LSN.pl)return;
 var c=LSN.ch[LSN.k];if(!c){lsChEnd();return}
 var sy=speechSynthesis,g=++LSN.gen;
 try{if(sy.speaking||sy.pending)sy.cancel()}catch(e){}
 lsMark(c);
 var u=new SpeechSynthesisUtterance(lbRaw().slice(c[0],c[1]).replace(/\s+/g,' '));
 u.lang=lsLang()==='id'?'id-ID':'en-US';
 u.rate=LST.s;
 LSN.u=u;
 u.onstart=function(){if(LSN.on&&LSN.pl&&LSA&&LSA.paused){try{var p=LSA.play();if(p&&p.catch)p.catch(function(){})}catch(e){}}};
 u.onend=function(){if(g!==LSN.gen)return;LSN.k++;lsSpeak()};
 u.onerror=function(e){
  if(g!==LSN.gen)return;
  var er=e&&e.error;if(er==='interrupted'||er==='canceled')return;
  lsStop();toast('Reading stopped: '+(er||'unknown error'))};
 try{sy.speak(u)}catch(e){lsStop();toast('Reading stopped: '+(e&&e.message||'could not speak'))}
 lsMS()}
function lsBreaks(){
 var BL=/^(P|DIV|H[1-6]|LI|BLOCKQUOTE|TD|TH|TR|SECTION|ARTICLE|ASIDE|HEADER|FOOTER|NAV|PRE|DT|DD|FIGCAPTION|FIGURE|TABLE|UL|OL|DL|BODY)$/,tn=lbTN(),o=0,pb=null,br=[];
 for(var i=0;i<tn.length;i++){
  var nd=tn[i],e=nd.parentNode,x=nd;
  while(e&&!(e.tagName&&BL.test(String(e.tagName).toUpperCase())))e=e.parentNode;
  var afterBr=0;
  while(x){var ps=x.previousSibling;while(ps&&ps.nodeType===3&&!/\S/.test(ps.nodeValue))ps=ps.previousSibling;
   if(ps){afterBr=ps.tagName&&String(ps.tagName).toUpperCase()==='BR';break}
   x=x.parentNode;if(!x||x===e)break}
  if(i>0&&(e!==pb||afterBr))br.push(o);
  pb=e;o+=nd.nodeValue.length}
 return br}
function lsBegin(from){
 var R=LBR;if(!R||!R.ok||!LSN.on)return;
 var off=from!=null?from:(R.off||0);
 LSN.ch=lsChunks(lbRaw(),off,lsBreaks());LSN.k=0;
 if(!LSN.ch.length){lsChEnd();return}
 lsSpeak()}
function lsChEnd(){
 var R=LBR;if(!R||!LSN.on)return;
 LSN.gen++;lsClear();
 if(R.i>=R.bk.spine.length-1){lsStop();toast('End of book');return}
 LSN.wait=1;LSN.zero=1;LSN.own=1;try{lbShow(R.i+1,{pos:0})}finally{LSN.own=0}}
function lsLoaded(){
 if(!LSN.on||!LSN.wait)return;
 LSN.wait=0;var z=LSN.zero;LSN.zero=0;
 if(LSN.pl)lsBegin(z?0:null)}
/* the person turned a page or jumped while listening: read on from there */
function lsTouch(chapter){
 LSN.gen++;try{speechSynthesis.cancel()}catch(e){}
 clearTimeout(LSN.rt);lsClear();
 if(chapter){LSN.wait=1;LSN.zero=0;return}
 LSN.rt=setTimeout(function(){if(LSN.on&&LSN.pl&&LBR&&LBR.ok)lsBegin(null)},350)}
function lsWake(on){
 if(!on){var l=LSN.wl;LSN.wl=null;try{if(l)l.release()}catch(e){}return}
 if(LSN.wl)return;
 function warn(){if(!LSN.wlWarn){LSN.wlWarn=1;toast('Keep HQ open with the screen on. iPhone pauses reading when the screen locks.')}}
 if(!navigator.wakeLock){warn();return}
 try{navigator.wakeLock.request('screen').then(function(l){LSN.wl=l;l.addEventListener('release',function(){if(LSN.wl===l)LSN.wl=null})},warn)}catch(e){warn()}}
/* keep reading audible with the iPhone silent switch on: ask for a "playback" audio session
   and hold it with a near-silent looping clip (iOS only plays speech through it once a media element is playing).
   The clip must be compressed (AAC/MP3): iOS mutes uncompressed WAV in silent mode (WebKit bug 262781). */
var LSA=null;
function lsSilentSrc(){
 var a=document.createElement('audio');
 return (a.canPlayType&&a.canPlayType('audio/mp4; codecs="mp4a.40.2"'))?'assets/audio/keepalive.m4a':'assets/audio/keepalive.mp3'}
function lsAudio(on){
 /* pausing keeps the playback session; only lsStop hands it back ('auto') */
 if(!on){if(LSA){LSA._stop=1;try{LSA.pause()}catch(e){}}return null}
 try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
 try{
  if(!LSA){LSA=new Audio();LSA.loop=true;LSA.setAttribute('playsinline','');LSA.playsInline=true;LSA.preload='auto';LSA.src=lsSilentSrc();
   /* iOS pauses the clip when speech starts: restart it unless we paused it on purpose */
   LSA.addEventListener('pause',function(){if(LSA._stop||!LSN.on||!LSN.pl)return;setTimeout(function(){if(LSA._stop||!LSN.on||!LSN.pl)return;try{var q=LSA.play();if(q&&q.catch)q.catch(function(){})}catch(e){}},0)})}
  LSA._stop=0;
  var p=LSA.play();
  if(p&&p.catch)p.catch(function(){if(!LSN.saWarn){LSN.saWarn=1;toast('Silent mode may mute reading. Tap Play again if you hear nothing.')}});
  return p||null
 }catch(e){return null}}
/* call synchronously inside the tap, before any speak: playback session + clip playing */
function lsUnlock(){
 try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
 lsAudio(1)}
function lsMS(){
 if(!('mediaSession' in navigator)||!LBR)return;
 var ms=navigator.mediaSession;
 try{ms.metadata=new MediaMetadata({title:lbTitleOf(LBR.i),artist:LBR.bk.b.title,album:'HQ Library'});ms.playbackState=LSN.pl?'playing':'paused'}catch(e){}
 function on(a,f){try{ms.setActionHandler(a,f)}catch(e){}}
 on('play',function(){lsUnlock();lsPlay(1)});on('pause',function(){lsPlay(0)});
 on('previoustrack',function(){lsGo(-1)});on('nexttrack',function(){lsGo(1)})}
function lsMSOff(){
 if(!('mediaSession' in navigator))return;
 try{navigator.mediaSession.metadata=null;navigator.mediaSession.playbackState='none'}catch(e){}
 try{if(typeof rcMSInit==='function')rcMSInit();else{['play','pause','previoustrack','nexttrack'].forEach(function(a){navigator.mediaSession.setActionHandler(a,null)})}}catch(e){}}
function lsUi(){
 var b=document.getElementById('lbls'),p=b&&b.querySelector('[data-ls=play]'),s=document.getElementById('lsspd'),l=document.getElementById('lbls-btn');
 if(p){p.innerHTML=LSN.pl?'<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>':'<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l12-7.2a1 1 0 0 0 0-1.72l-12-7.2A1 1 0 0 0 7 4.8z"/></svg>';p.setAttribute('aria-label',LSN.pl?'Pause':'Play')}
 if(s)s.textContent=LST.s+'x';
 if(l)l.setAttribute('aria-pressed',String(!!LSN.on))}
function lsStart(){
 var R=LBR;if(!R||!R.ok)return;
 if(!lsOk()){sheet('<h3>Listen</h3><p class="meta" style="margin:0">This browser can\'t read aloud. Update iOS and try again.</p><button class="btn" data-close>OK</button>');return}
 if(LSN.on){lsStop();return}
 LSN.on=1;LSN.pl=1;LSN.wait=0;LSN.zero=0;LSN.lastRec=0;
 R.node.classList.add('lsn');lbRelayout();
 lsAudio(1);lsWake(1);lsUi();
 /* first real chunk is spoken synchronously inside the tap */
 lsBegin(R.off||0)}
function lsStop(noui){
 clearTimeout(LSN.rt);
 var was=LSN.on;LSN.on=0;LSN.pl=0;LSN.wait=0;LSN.gen++;
 try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}
 lsClear();lsWake(0);lsAudio(0);try{if(navigator.audioSession)navigator.audioSession.type='auto'}catch(e){}if(was)lsMSOff();
 var R=LBR;
 if(R&&R.node){var had=R.node.classList.contains('lsn');R.node.classList.remove('lsn');if(had&&!noui)lbRelayout()}
 if(!noui)lsUi()}
function lsPlay(on){
 if(!LSN.on)return;
 if(on===LSN.pl)return;
 LSN.pl=on;
 if(on){lsAudio(1);lsWake(1);lsSpeak()}
 else{LSN.gen++;try{speechSynthesis.cancel()}catch(e){}lsAudio(0);lsWake(0);lsMS()}
 lsUi()}
function lsGo(d){
 if(!LSN.on||LSN.wait)return;
 LSN.k=Math.max(0,LSN.k+d);LSN.pl=1;lsAudio(1);lsWake(1);lsUi();
 if(LSN.k>=LSN.ch.length)lsChEnd();else lsSpeak()}
function lsSpeed(){
 var i=LSSP.indexOf(LST.s);LST.s=LSSP[(i+1)%LSSP.length];lsSave();lsUi();
 if(LSN.on&&LSN.pl&&!LSN.wait)lsSpeak()}
document.addEventListener('click',function(e){
 var b=e.target.closest('[data-ls]');if(!b)return;
 var d=b.dataset;
 var a=d.ls;
 if(a==='listen'||a==='back'||a==='fwd'||a==='spd'||(a==='play'&&!LSN.pl))lsUnlock();
 if(a==='listen')lsStart();
 else if(a==='play')lsPlay(LSN.pl?0:1);
 else if(a==='back')lsGo(-1);
 else if(a==='fwd')lsGo(1);
 else if(a==='spd')lsSpeed();
 else if(a==='stop')lsStop()});
document.addEventListener('visibilitychange',function(){
 if(document.hidden||!LSN.on||!LSN.pl||!LBR)return;
 lsWake(1);
 if(LSN.wait)return;
 var sy=window.speechSynthesis;
 if(sy&&(!sy.speaking||sy.paused)){try{sy.cancel()}catch(e){}LSN.gen++;lsSpeak();toast('Picked up where it stopped')}});
/* clicks */
var LBSEL='[data-lb-open],[data-lb-opt],[data-lb-shelf],[data-lb-close],[data-lb-toc],[data-lb-aa],[data-lb-search],[data-lb-bm],[data-lb-tab],[data-lb-ch],[data-lb-bmgo],[data-lb-hlgo],[data-lb-hit],[data-lb-hl],[data-lb-hlnote],[data-lb-hlc],[data-lb-hlsave],[data-lb-hlrm],[data-lb-hlcopy],[data-lb-theme],[data-lb-font],[data-lb-ls],[data-lb-mg],[data-lb-just],[data-lb-rm],[data-lb-save],[data-lb-reset],[data-lb-retry],[data-lb-sync]';
function lbCloseSheet(el){var sb=el.closest('.sheet-bg');if(sb)sb.remove()}
document.addEventListener('click',function(e){
 var el=e.target.closest(LBSEL);
 if(!el)return;
 var d=el.dataset;
 if(d.lbOpen){lbOpen(d.lbOpen);return}
 if(d.lbOpt){lbOptions(d.lbOpt);return}
 if(d.lbShelf){LB.shelf=d.lbShelf;lbDraw();return}
 if(d.lbRetry){lbCloseSheet(el);lbOpen(d.lbRetry);return}
 if(d.lbSync){lbCloseSheet(el);lbSync();return}
 if(d.lbClose){lbCloseR();return}
 if(d.lbToc){lbPanelClose();lbTocSheet('c');return}
 if(d.lbAa){lbPanel();return}
 if(d.lbSearch){lbPanelClose();lbSearchSheet();return}
 if(d.lbBm){lbBmToggle();return}
 if(d.lbTab){var ch=el.parentNode.querySelectorAll('.chip');Array.prototype.forEach.call(ch,function(c){c.setAttribute('aria-pressed',String(c===el))});lbTocFill(d.lbTab);return}
 if(d.lbCh!==undefined){lbCloseSheet(el);if(LBR)lbJump(+d.lbCh,d.lbA?{anchor:d.lbA}:{pos:0});if(LBR)LBR.node.classList.add('hide');return}
 if(d.lbBmgo){var n=lbNoteByU(d.lbBmgo);lbCloseSheet(el);if(n&&LBR){lbJump(n.ch,{off:n.a});LBR.node.classList.add('hide')}return}
 if(d.lbHlgo){var n2=lbNoteByU(d.lbHlgo);lbCloseSheet(el);if(n2&&LBR){lbJump(n2.ch,{off:n2.a,len:n2.b-n2.a});LBR.node.classList.add('hide')}return}
 if(d.lbHit!==undefined){var h=LBR&&LBR.hits&&LBR.hits[+d.lbHit];lbCloseSheet(el);if(h){lbJump(h.i,{find:{q:h.q,n:h.n}});LBR.node.classList.add('hide')}return}
 if(d.lbHl){lbAddHl(d.lbHl,'');return}
 if(d.lbHlnote){
  var s=LBR&&LBR.doc.getSelection();if(!s||s.isCollapsed)return;
  var t=String(s).trim().slice(0,300),sv=null;
  try{var rg=s.getRangeAt(0);sv=[lbOffsetOf(LBR.doc,rg.startContainer,rg.startOffset),lbOffsetOf(LBR.doc,rg.endContainer,rg.endOffset)]}catch(x){}
  if(!sv||sv[0]==null||sv[0]===sv[1]){toast('Select the text again');return}
  var a=Math.min(sv[0],sv[1]),b=Math.max(sv[0],sv[1]),id=LBR.bk.b.id;LB.notes[id]=LB.notes[id]||[];
  var o={u:lbUid(),k:'hl',ch:LBR.i,a:a,b:b,c:'y',t:t,n:'',ts:Date.now(),d:0};LB.notes[id].push(o);
  s.removeAllRanges();var se=document.getElementById('lbsel');if(se)se.classList.remove('on');
  lbNSave();lbHl();lbHlSheet(o);return}
 if(d.lbHlc){var n3=lbNoteByU(lbSheetHl);if(n3){n3.c=d.lbHlc;n3.ts=Date.now();lbNSave();lbHl();var ps=el.parentNode.querySelectorAll('.chip');Array.prototype.forEach.call(ps,function(c){c.setAttribute('aria-pressed',String(c===el))})}return}
 if(d.lbHlsave){var n4=lbNoteByU(d.lbHlsave),ta=document.getElementById('lbnt');if(n4&&ta){n4.n=ta.value.trim().slice(0,1000);n4.ts=Date.now();lbNSave()}lbCloseSheet(el);toast('Saved');return}
 if(d.lbHlrm){var n5=lbNoteByU(d.lbHlrm);if(n5){n5.d=1;n5.ts=Date.now();lbNSave();lbHl()}lbCloseSheet(el);return}
 if(d.lbHlcopy){var n6=lbNoteByU(d.lbHlcopy);try{navigator.clipboard.writeText(n6.t).then(function(){toast('Copied')},function(){toast('Could not copy')})}catch(x){toast('Could not copy')}return}
 if(d.lbTheme){lbSet('theme',d.lbTheme);return}
 if(d.lbFont){lbSet('font',d.lbFont);return}
 if(d.lbLs){lbSet('ls',+d.lbLs);return}
 if(d.lbMg){lbSet('mg',+d.lbMg);return}
 if(d.lbJust!==undefined){lbSet('just',+d.lbJust);return}
 if(d.lbRm){
  var sb3=el.closest('.sheet-bg');
  lbIdb('files','readwrite',function(s){return s.delete(d.lbRm)}).then(function(){delete LB.saved[d.lbRm];if(sb3)sb3.remove();render(true);toast('Removed from this device. It stays in Drive.')}).catch(function(){toast('Could not remove it from this device')});return}
 if(d.lbSave){
  var b2=lbBook(d.lbSave);if(!b2)return;lbCloseSheet(el);
  lbFetch(b2).then(function(buf){return lbKeep(b2,buf)}).then(function(){render(true);toast('Saved on this device')}).catch(function(err){lbMsg(b2.title,lbWhy(err),b2.id)});return}
 if(d.lbReset){LB.prog[d.lbReset]={c:0,p:0,pct:0,t:Date.now()};lbSave();lbPush();lbCloseSheet(el);render(true);toast('Progress reset');return}
});
var LBQT=0,LBFT=0;
document.addEventListener('input',function(e){
 var t=e.target;if(!t)return;
 if(t.id==='lbq'){LB.q=t.value;lbDraw();return}
 if(t.id==='lbsq'){clearTimeout(LBQT);LBQT=setTimeout(function(){lbSearch(t.value)},350);return}
 if(t.id==='lbfs'){LBS.fs=+t.value;lbSaveSet();cancelAnimationFrame(LBFT);LBFT=requestAnimationFrame(function(){lbApply()});return}
 if(t.id==='lbsr'&&LBR){LBR.scrub=1;lbScrub(+t.value,false)}});
document.addEventListener('change',function(e){if(e.target&&e.target.id==='lbsr'&&LBR)lbScrub(+e.target.value,true)});
/* letting go of the slider where it started fires no change event, so the slider would stop following page turns */
document.addEventListener('touchend',function(e){if(e.target&&e.target.id==='lbsr'&&LBR)setTimeout(function(){if(LBR&&LBR.scrub){LBR.scrub=0;lbUi()}},300)},{passive:true});
