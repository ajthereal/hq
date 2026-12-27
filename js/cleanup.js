/* ---------- People clean-up: doubles, links (Nu Skin accounts, Group tree names), old merges ----------
   Nothing merges or links without a tap. The Sheet side is people.gs (POST action:'people'). Sheet tabs: links, mergelog, notdupes. */
/*CLN-LOGIC-START*/
var CLN_TITLES=['kak','ka','ko','koh','ci','cik','cece','pak','bu','ibu','bpk','mr','mrs','ms','dr'];
var CLN_MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
function clnS(v){return String(v==null?'':v).trim()}
/* same rules as pplNorm_ in people.gs: lower case, "Surname, Given" flipped, no dots, titles off the front */
function clnNorm(v){var s=clnS(v).toLowerCase(),c=s.split(',');if(c.length===2&&c[0].trim()&&c[1].trim())s=c[1]+' '+c[0];
 s=s.replace(/[.,;:()"'`_\-\/]+/g,' ').replace(/\s+/g,' ').trim();var w=s?s.split(' '):[];while(w.length>1&&CLN_TITLES.indexOf(w[0])>-1)w.shift();return w.join(' ')}
function clnSorted(v){var n=clnNorm(v);return n?n.split(' ').sort().join(' '):''}
function clnPhone(v){var d=clnS(v).replace(/\D/g,'');if(d.length===8)return '65'+d;if(d.indexOf('620')===0)return '62'+d.slice(3);if(d.charAt(0)==='0')return '62'+d.slice(1);if(d.charAt(0)==='8')return '62'+d;return d}
function clnLev(a,b){if(a===b)return 0;var m=a.length,n=b.length,p=[],c,i,j;if(!m)return n;if(!n)return m;for(j=0;j<=n;j++)p[j]=j;
 for(i=1;i<=m;i++){c=[i];for(j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a.charAt(i-1)===b.charAt(j-1)?0:1));p=c}return p[n]}
function clnSim(a,b){var L=Math.max(a.length,b.length);return L?1-clnLev(a,b)/L:0}
function clnLive(r){return !!r&&clnS(r.id)!==''&&clnS(r.stage)!=='Merged'}
function clnSplit(v){return clnS(v).split(/[;,]/).map(function(x){return x.trim()}).filter(Boolean)}
function clnKey(a,b){return a<b?a+'|'+b:b+'|'+a}
/* possible doubles among live people. notdupes: rows {a,b}. Strongest first: Same phone, Same name, Similar spelling, Short name.
   A one-word name that fits several longer names comes once, with cands. */
function clnPairs(rows,notdupes){
 var live=(rows||[]).filter(clnLive),no={},seen={},out=[],i,j;
 (notdupes||[]).forEach(function(x){if(x.a&&x.b)no[clnKey(String(x.a),String(x.b))]=1});
 var add=function(a,b,kind,reason,sc,sim){var k=clnKey(a,b);if(a===b||no[k]||seen[k])return;seen[k]=1;out.push({a:a,b:b,kind:kind,reason:reason,score:sc,sim:sim||0})};
 var P=live.map(function(r){var n=clnNorm(r.name);return {id:String(r.id),n:n,w:n?n.split(' '):[],s:clnSorted(r.name),ph:clnPhone(r.phone)}});
 var byPh={},byN={},byFirst={};
 P.forEach(function(p){if(p.ph.length>=9)(byPh[p.ph]=byPh[p.ph]||[]).push(p);if(p.n)(byN[p.n]=byN[p.n]||[]).push(p);if(p.w.length>1)(byFirst[p.w[0]]=byFirst[p.w[0]]||[]).push(p)});
 var grp=function(m,kind,reason,sc){Object.keys(m).forEach(function(k){var g=m[k];for(i=0;i<g.length;i++)for(j=i+1;j<g.length;j++)add(g[i].id,g[j].id,kind,reason,sc)})};
 grp(byPh,'phone','Same phone',4);grp(byN,'name','Same name',3);
 /* similar spelling: 2+ words, sorted words, >= 0.9; length and letter-count checks skip most pairs before the edit distance */
 var S=P.filter(function(p){return p.w.length>1}).map(function(p){var c=new Array(27).fill(0);for(var x=0;x<p.s.length;x++){var q=p.s.charCodeAt(x)-97;c[q>=0&&q<26?q:26]++}return {p:p,c:c,l:p.s.length}}).sort(function(a,b){return a.l-b.l});
 var sims=[];
 for(i=0;i<S.length;i++)for(j=i+1;j<S.length;j++){var A=S[i],B=S[j],k=Math.floor(0.1*B.l);if(B.l-A.l>k)break;if(A.p.s===B.p.s)continue;
  var d=0;for(var z=0;z<27&&d<=2*k;z++)d+=Math.abs(A.c[z]-B.c[z]);if(d>2*k)continue;
  var v=clnSim(A.p.s,B.p.s);if(v>=0.9)sims.push({a:A.p.id,b:B.p.id,v:v})}
 sims.sort(function(x,y){return y.v-x.v}).forEach(function(x){add(x.a,x.b,'similar','Similar spelling',2,x.v)});
 /* short name: "Rina" and "Rina Tan" */
 P.forEach(function(p){if(p.w.length!==1)return;var c=(byFirst[p.w[0]]||[]).filter(function(q){var k=clnKey(p.id,q.id);return !no[k]&&!seen[k]});
  if(c.length===1)add(p.id,c[0].id,'short','Short name',1);
  else if(c.length>1)out.push({a:p.id,b:'',cands:c.map(function(q){return q.id}),kind:'short',reason:'Short name, could be several',score:1,several:true})});
 return out.map(function(x,i){x.i=i;return x}).sort(function(x,y){return y.score-x.score||!!x.several-!!y.several||x.i-y.i})}
/* where a Merged row went (mergedInto, else "merged into <id>" in its notes), following chains to a live row; '' if nowhere */
function clnPointer(r,byId){var m=clnS(r.mergedInto);if(m)return m;var re=/merged into\s+([^\s,;()]+)/ig,x,n=clnS(r.notes);
 while((x=re.exec(n))){var id=x[1].replace(/[.:;,!]+$/,'');if(byId[id])return id}var p=/merged into[^()]*\(([^)\s]+)\)/i.exec(n);return p&&byId[p[1]]?p[1]:''}
function clnTarget(r,byId){var seen={},cur=r,k=0;while(cur&&k++<20){var id=clnS(cur.id);if(seen[id])return '';seen[id]=1;var nx=clnPointer(cur,byId);if(!nx||!byId[nx])return '';cur=byId[nx];if(clnLive(cur))return clnS(cur.id)}return ''}
/* birthday: yyyy-mm-dd, --mm-dd (no year), or old text like "5 March" / "05 Mar" -> {d,m,y} */
function clnBday(v){var x=clnS(v).toLowerCase(),m,mn={jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,aug:8,ags:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12},o=null;
 if((m=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(x)))o={y:+m[1],m:+m[2],d:+m[3]};
 else if((m=/^--(\d{1,2})-(\d{1,2})$/.exec(x)))o={y:0,m:+m[1],d:+m[2]};
 else if((m=/^(\d{1,2})\s*([a-z]{3})[a-z]*\.?(?:\s+(\d{4}))?$/.exec(x))&&mn[m[2]])o={y:m[3]?+m[3]:0,m:mn[m[2]],d:+m[1]};
 if(!o||!(o.m>=1&&o.m<=12&&o.d>=1&&o.d<=31))return null;return o}
/* store: yyyy-mm-dd with a year, --mm-dd without. Returns '' for blank, null when the date does not exist */
function clnBdStore(d,m,y){d=+d||0;m=+m||0;y=+y||0;if(!d&&!m&&!y)return '';if(!d||!m)return null;
 var dim=new Date(Date.UTC(y||2000,m,0)).getUTCDate();if(d>dim||(y&&(y<1900||y>2100)))return null;
 var p=function(n){return ('0'+n).slice(-2)};return (y?y:'-')+'-'+p(m)+'-'+p(d)}
function clnBdText(v){var b=clnBday(v);return b?b.d+' '+CLN_MONTHS[b.m-1]+(b.y?' '+b.y:''):clnS(v)}
/* fields filled on both sides with different values (phones compared by number) */
function clnDiff(a,b,fields){return fields.filter(function(f){var k=f[0],x=clnS(a[k]),y=clnS(b[k]);if(!x||!y)return false;if(k==='phone')return clnPhone(x)!==clnPhone(y);return x.toLowerCase()!==y.toLowerCase()})}
/* names a person goes by */
function clnNames(r){return [r.name].concat(clnSplit(r.aliases)).concat([r.officialName]).map(clnS).filter(Boolean)}
/* search picker: live people whose name, other names or official name hold every word */
function clnHits(rows,q,max){var W=clnNorm(q).split(' ').filter(Boolean);if(!W.length)return [];
 return (rows||[]).filter(clnLive).map(function(r){var all=clnNames(r).map(clnNorm).join(' | '),n=clnNorm(r.name);
  if(!W.every(function(w){return all.indexOf(w)>-1}))return null;return {r:r,rank:n.indexOf(W[0])===0?0:W.every(function(w){return n.indexOf(w)>-1})?1:2}})
  .filter(Boolean).sort(function(a,b){return a.rank-b.rank||(clnS(a.r.name)<clnS(b.r.name)?-1:1)}).slice(0,max||12).map(function(x){return x.r})}
function clnMask(v){var d=clnS(v).replace(/\D/g,'');return d?'•••• '+d.slice(-4):''}
/*CLN-LOGIC-END*/

var CLN={sec:'doubles',tabs:{links:[],mergelog:[],notdupes:[]},loaded:false,loading:false,at:0,err:'',busy:false,later:{},gone:{},more:false,pk:null,pairs:null,
 leave:{}};
try{var _c=JSON.parse(localStorage.getItem('hq-cln')||'null');if(_c&&_c.links)CLN.tabs=_c}catch(e){}
try{CLN.leave=JSON.parse(localStorage.getItem('hq-cln-leave')||'{}')||{}}catch(e){}
var CLN_SETUP="HQ's Apps Script doesn't have the people file yet. Paste it and redeploy, then try again.";
var CLN_FIELDS=[['stage','Stage'],['phone','Phone'],['email','Email'],['market','Market'],['birthday','Birthday'],['address','Address'],['city','City'],['officialName','Official name'],['nuskinId','Nu Skin ID'],['ig','Instagram'],['nick','Nickname'],['sponsor','Sponsor'],['nextDate','Next follow-up'],['nextAction','Next step'],['trmeStart','TRME start'],['source','Source']];
var CLN_SYS={vg:'Nu Skin',tree:'Group tree'};

function clnRaw(id){for(var i=0;i<RAW.length;i++)if(String(RAW[i].id)===id)return RAW[i];return null}
function clnPairList(){var k=[RAW,RAW.length,CLN.tabs.notdupes,CLN.tabs.notdupes.length];
 if(!CLN.pk||!k.every(function(x,i){return x===CLN.pk[i]})){CLN.pairs=clnPairs(RAW,CLN.tabs.notdupes);CLN.pk=k}
 return CLN.pairs.filter(function(p){if(CLN.later[p.a+'|'+(p.b||'*')]||CLN.gone[p.a])return false;if(p.several)return true;return !CLN.gone[p.b]&&clnLive(clnRaw(p.a))&&clnLive(clnRaw(p.b))})}
function clnLinkList(){return CLN.tabs.links.filter(function(l){return l.status==='suggested'})}
function clnCount(){if(!CFG.url||!RAW.length)return 0;try{return clnPairList().length+clnLinkList().length}catch(e){return 0}}
/* history rows that still point at a Merged person */
function clnStale(){var m={};RAW.forEach(function(r){if(r.stage==='Merged'&&r.id)m[String(r.id)]=1});var n=0;
 [LM,TLOG,PUR].forEach(function(a){a.forEach(function(x){if(m[x.pid])n++})});
 (GENALL.length?GENALL:GEN).forEach(function(x){if(x.hq&&m[x.hq])n++});return n}
function clnLost(){var by={};RAW.forEach(function(r){if(r.id)by[String(r.id)]=r});
 return RAW.filter(function(r){return r.stage==='Merged'&&r.id&&!CLN.leave[r.id]&&!CLN.gone[r.id]&&!clnTarget(r,by)})}
function clnHist(id){var c=0,o=0,l=0;TLOG.forEach(function(x){if(x.pid===id)c++});PUR.forEach(function(x){if(x.pid===id)o++});LM.forEach(function(x){if(x.pid===id)l++});return {c:c,o:o,l:l,all:c+o+l}}

/* ---------- Sheet calls ---------- */
function clnSave(){try{localStorage.setItem('hq-cln',JSON.stringify(CLN.tabs))}catch(e){}}
function clnLoad(){if(!CFG.url||CLN.loading)return;CLN.loading=true;
 var get=function(n){return getTab(n).then(function(j){if(j&&j.error==='token')throw new Error('token');return j&&Array.isArray(j.rows)?j.rows:[]})};
 Promise.all([get('links'),get('mergelog'),get('notdupes')]).then(function(a){
  CLN.tabs={links:a[0],mergelog:a[1],notdupes:a[2]};CLN.loaded=true;CLN.at=Date.now();clnSave();
  if(CLN.err===CLN_READ)CLN.err=''},function(e){CLN.err=e&&e.message==='token'?'The secret code does not match, so HQ cannot read the Sheet. Re-enter it in Settings.':CLN_READ})
 .then(function(){CLN.loading=false;CLN.at=Date.now();if(tab==='cleanup'&&!document.querySelector('.sheet-bg'))render(true)})}
var CLN_READ='Could not read the clean-up tabs from the Sheet. Check your connection and open this page again.';
function clnBusy(on){CLN.busy=on;document.querySelectorAll('[data-cln]').forEach(function(b){b.disabled=on})}
/* one people op. Resolves with the answer when ok; otherwise shows a plain message and rejects. */
function clnPost(o,btn){
 if(!CFG.url){clnErr('Connect the Sheet first in Settings.');return Promise.reject(new Error('off'))}
 var lab=btn?btn.textContent:'';clnBusy(true);if(btn)btn.textContent='Working…';
 var done=function(){clnBusy(false);if(btn&&document.contains(btn))btn.textContent=lab};
 return fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(Object.assign({token:CFG.token,action:'people'},o))})
  .then(function(r){return r.text()},function(){throw new Error('Could not reach the Sheet. Check your connection and try again.')})
  .then(function(t){var j=null;try{j=JSON.parse(t)}catch(e){}
   if(j&&j.ok){done();CLN.err='';return j}
   if(!j||!j.error||(j.error==='bad-request'&&!j.message))throw new Error(CLN_SETUP);
   if(j.error==='token')throw new Error('The secret code does not match, so nothing was changed. Re-enter it in Settings.');
   throw new Error(j.error==='server'?'The Sheet had a problem: '+String(j.message||'no details').slice(0,160):String(j.message||CLN_SETUP))})
  .catch(function(e){done();clnErr(e&&e.message||CLN_SETUP);throw e})}
function clnErr(m){CLN.err=m;toast(m);var f=document.getElementById('clnerr');if(f){f.textContent=m;f.hidden=false}}
/* after a change on the Sheet: read people and the history tabs again, and the clean-up tabs */
function clnRefresh(){pullPeople();pullX();pullGen();CLN.loading=false;clnLoad()}

/* ---------- drawing ---------- */
function clnPerson(id){var r=clnRaw(id);if(!r)return '<div class="cln-p"><b>Not in People</b></div>';var h=clnHist(id),lc=dn(r.lastContact);
 return '<div class="cln-p"><b>'+esc(clnS(r.name)||'No name')+'</b>'+(r.officialName&&clnNorm(r.officialName)!==clnNorm(r.name)?'<small>'+esc(r.officialName)+'</small>':'')+
  '<small>'+esc(r.stage||'No stage')+(r.market?' · '+esc(r.market):'')+'</small>'+(r.phone?'<small>'+esc(clnMask(r.phone))+'</small>':'')+
  '<small>'+(lc==null?'Not contacted yet':'Last contact '+esc(agoTxt(TD-lc).toLowerCase()))+'</small>'+
  '<small>'+h.c+(h.c===1?' contact':' contacts')+' · '+h.o+(h.o===1?' order':' orders')+' · '+h.l+(h.l===1?' list':' lists')+'</small></div>'}
function clnBtn(act,label,data,alt){return '<button class="btn sm'+(alt?' alt':'')+'" data-cln="'+act+'"'+(data||'')+(CLN.busy?' disabled':'')+'>'+label+'</button>'}
function clnDoubles(){
 var L=clnPairList(),h='';
 if(!L.length)h+=emptyCard('No doubles found','Nobody shares a phone number or a name, and no names are spelled almost the same.');
 L.slice(0,CLN.more?400:30).forEach(function(p){var ab=' data-a="'+esc(p.a)+'" data-b="'+esc(p.b||'')+'"';
  if(p.several){var c=p.cands.filter(function(id){return clnLive(clnRaw(id))});if(!c.length)return;
   h+='<div class="card cln-card"><div class="cln-why">'+esc(p.reason)+'</div><div class="cln-pair">'+clnPerson(p.a)+'<div class="cln-p cln-cands">'+c.slice(0,8).map(function(id){var r=clnRaw(id);
     return '<button class="chip" data-cln="same" data-a="'+esc(p.a)+'" data-b="'+esc(id)+'"'+(CLN.busy?' disabled':'')+'>'+esc(clnS(r.name))+'</button>'}).join('')+(c.length>8?'<small>and '+(c.length-8)+' more</small>':'')+'</div></div>'+
    '<p class="meta cln-hint">Tap a name if it is the same person.</p><div class="cln-btns">'+clnBtn('diffall','Different from all',ab,1)+clnBtn('later','Later',ab,1)+'</div></div>';return}
  h+='<div class="card cln-card"><div class="cln-why">'+esc(p.reason)+'</div><div class="cln-pair">'+clnPerson(p.a)+clnPerson(p.b)+'</div><div class="cln-btns">'+clnBtn('same','Same person',ab)+clnBtn('diff','Different',ab,1)+clnBtn('later','Later',ab,1)+'</div></div>'});
 if(L.length>30&&!CLN.more)h+='<button class="btn alt" data-cln="more">Show all '+L.length+'</button>';
 var M=CLN.tabs.mergelog.map(function(x,i){x._i=i;return x}).filter(function(x){return !clnS(x.undone)}).sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:b._i-a._i}).slice(0,20);
 if(M.length)h+='<div class="card"><h2>Recent merges</h2>'+M.map(function(x){return '<div class="tline cln-row"><span><small>'+esc(String(x.date).slice(0,10))+(x.by==='repair'?' · fixed old merge':'')+'</small><b>'+esc(x.mergedName||x.mergedId)+' into '+esc(x.keptName||x.keptId)+'</b></span>'+clnBtn('undo','Undo',' data-m="'+esc(x.id)+'"',1)+'</div>'}).join('')+'</div>';
 return h}
function clnLinks(){
 var L=clnLinkList(),h='<div class="cln-top">'+clnBtn('tree','Check Group tree','',1)+'</div>';
 if(!L.length)return h+emptyCard('Nothing to link','When HQ is not sure who a Nu Skin account or a Group tree name belongs to, it shows up here. Tap Check Group tree to look now.');
 L.forEach(function(l){var r=l.personId?clnRaw(l.personId):null,ok=clnLive(r),d=' data-l="'+esc(l.id)+'"';
  h+='<div class="card cln-card"><div class="cln-why">'+esc(CLN_SYS[l.system]||l.system)+'</div><div class="cln-pair"><div class="cln-p"><b>'+esc(l.externalName||l.externalId)+'</b>'+(l.phone?'<small>'+esc(clnMask(l.phone))+'</small>':'')+'</div>'+
   (ok?'<div class="cln-p"><small>'+esc(l.reason||'Maybe')+'</small><b>'+esc(clnS(r.name))+'</b><small>'+esc(r.stage||'')+'</small></div>':'<div class="cln-p"><small>'+esc(l.reason==='Could be several people'?l.reason:'No match yet')+'</small></div>')+'</div>'+
   '<div class="cln-btns">'+(ok?clnBtn('lsame','Same person',d):'')+clnBtn('lother','Someone else',d,ok)+clnBtn('lnew','New person',d,1)+clnBtn('lno','Not mine',d,1)+'</div></div>'});
 return h}
function clnOld(){
 var n=clnStale(),lost=clnLost(),h='<div class="card cln-card">'+(n?'<h2>'+n+(n===1?' history row still points':' history rows still point')+' at merged people</h2><p>Contacts, orders, list places and tree names of people you merged before. Fix them moves each one to the person they were merged into. Every fix can be undone under Doubles, Recent merges.</p><div class="cln-btns">'+clnBtn('repair','Fix them')+'</div>':'<h2>Every history row points at a live person</h2>')+'</div>';
 if(lost.length)h+='<div class="card"><h2>Merged, but into whom?</h2><p>These were marked merged, but HQ cannot tell who they went into.</p>'+lost.map(function(r){var d=' data-id="'+esc(r.id)+'"';
  return '<div class="tline cln-row"><span><b>'+esc(clnS(r.name)||r.id)+'</b>'+(r.notes?'<small>'+esc(clnS(r.notes).slice(0,90))+'</small>':'')+'</span><span class="cln-rb">'+clnBtn('pick','Pick who',d,1)+clnBtn('leave','Leave',d,1)+'</span></div>'}).join('')+'</div>';
 return h}
function cleanupPage(){
 if(CFG.url&&!CLN.loading&&Date.now()-CLN.at>60000)setTimeout(clnLoad,0);
 var np=clnPairList().length,nl=clnLinkList().length,no=clnStale()+clnLost().length;
 var h='<div class="top"><button class="backl" data-tab="people">'+ic('left',18)+'People</button>'+cap()+'</div><div class="hrow"><h1>Clean up</h1></div>';
 h+=segc([['doubles','Doubles',np],['links','Links',nl],['old','Old merges',no||'']],CLN.sec,'data-clnsec','Clean up');
 h+='<div class="flag" id="clnerr"'+(CLN.err?'':' hidden')+'>'+esc(CLN.err)+'</div>';
 if(!CFG.url)return h+emptyCard('Not connected','Connect the Sheet first, then HQ can look for doubles.',syncBtn());
 if(!CLN.loaded&&CLN.loading)h+='<p class="meta">Reading the Sheet…</p>';
 return h+'<div class="cln">'+(CLN.sec==='links'?clnLinks():CLN.sec==='old'?clnOld():clnDoubles())+'</div>'}

/* ---------- sheets ---------- */
function clnPick(title,onPick){
 var b=sheet('<h3>'+esc(title)+'</h3><input id="clnq" type="search" placeholder="Name, other name or Nu Skin name" autocomplete="off"><div id="clnres" class="cln-res"></div><button class="btn alt" data-close="1">Cancel</button>'),inp=b.querySelector('#clnq'),res=b.querySelector('#clnres');
 var show=function(){var L=clnHits(RAW,inp.value,12);res.innerHTML=inp.value.trim()?(L.length?L.map(function(r){return '<button class="lrow cln-hit" data-pid="'+esc(r.id)+'"><b>'+esc(clnS(r.name))+'</b><small>'+esc(r.stage||'')+(r.officialName?' · '+esc(r.officialName):'')+'</small></button>'}).join(''):'<p class="meta">Nobody matches.</p>'):'<p class="meta">Type a name.</p>'};
 show();inp.addEventListener('input',show);setTimeout(function(){try{inp.focus()}catch(e){}},60);
 res.addEventListener('click',function(e){var c=e.target.closest('[data-pid]');if(!c)return;b.remove();onPick(c.dataset.pid)})}
/* which one keeps its id: more history first, then the older entry */
function clnKeepOf(a,b){var x=clnHist(a),y=clnHist(b);if(x.all!==y.all)return x.all>y.all?a:b;var ra=clnRaw(a)||{},rb=clnRaw(b)||{},da=dn(ra.added),db=dn(rb.added);if(da!=null&&db!=null&&da!==db)return da<db?a:b;return a}
function clnMergeSheet(a,b){
 var keep=clnKeepOf(a,b),merge=keep===a?b:a,K=clnRaw(keep),M=clnRaw(merge);if(!K||!M){toast('One of them is not in People any more. Refresh and try again.');return}
 var pick={name:'keep'},diff=clnDiff(K,M,CLN_FIELDS);
 var val=function(k,v){return k==='birthday'?clnBdText(v):k==='nextDate'||k==='trmeStart'?dIso(v)||v:v};
 var ch=function(k,lbl,x,y){return '<div class="lbl">'+lbl+'</div><div class="chips" style="flex-wrap:wrap"><button class="chip" data-mk="'+k+'" data-mv="keep">'+esc(x)+'</button><button class="chip" data-mk="'+k+'" data-mv="merge">'+esc(y)+'</button></div>'};
 var s=sheet('<h3>Merge into one person</h3>'+ch('name','Which name stays?',clnS(K.name)||'No name',clnS(M.name)||'No name')+
  diff.map(function(f){return ch(f[0],f[1],val(f[0],clnS(K[f[0]])),val(f[0],clnS(M[f[0]])))}).join('')+
  '<p class="meta" style="margin:0">Everything else is kept: notes, tags and other names from both, and every contact, order and list place moves to one person. You can undo it.</p><button class="btn" id="clnmg" data-cln="mergego">Merge</button><button class="btn alt" data-close="1">Cancel</button>');
 var sync=function(){s.querySelectorAll('[data-mk]').forEach(function(x){x.setAttribute('aria-pressed',(pick[x.dataset.mk]||'keep')===x.dataset.mv)})};sync();
 s.addEventListener('click',function(e){var c=e.target.closest('[data-mk]');if(c){pick[c.dataset.mk]=c.dataset.mv;sync()}});
 s.querySelector('#clnmg').onclick=function(){if(CLN.busy)return;var btn=this;
  clnPost({op:'merge',keepId:keep,mergeId:merge,pick:pick},btn).then(function(j){s.remove();CLN.gone[merge]=1;haptic(true);clnRefresh();render(true);
   toastU('Merged.',function(){clnUndo(j.mergeLogId,merge)})},function(){})}}
function clnUndo(id,mergedId){clnPost({op:'unmerge',mergeLogId:id}).then(function(j){if(mergedId)delete CLN.gone[mergedId];
  var n=(j.changedSince||[]).length;toast(n?'Merge undone. '+n+(n===1?' field was':' fields were')+' changed since, so '+(n===1?'it stays':'they stay')+' as they are now.':'Merge undone');clnRefresh();render(true)},function(){})}
function clnLinkDo(l,dec,personId,btn){
 return clnPost({op:'link',linkId:l.id,decision:dec,personId:personId||''},btn).then(function(j){
  CLN.tabs.links.forEach(function(x){if(x.id===l.id&&j.link)Object.assign(x,j.link)});clnSave();render(true);
  if(dec==='new')toast((j.created?j.created.name:'New person')+' added to People');
  else{var msg=dec==='notmine'?'Marked as not yours':'Linked to '+(j.name||'them');
   toastU(msg,function(){clnPost({op:'link',linkId:l.id,decision:'undo'}).then(function(k){CLN.tabs.links.forEach(function(x){if(x.id===l.id&&k.link)Object.assign(x,k.link)});clnSave();render(true);toast('Back in Links')},function(){})})}
  if(dec!=='notmine')clnRefresh()},function(){})}

/* ---------- taps ---------- */
document.addEventListener('click',function(e){
 var s=e.target.closest('[data-clnsec]');if(s){CLN.sec=s.dataset.clnsec;CLN.more=false;render(true);return}
 var b=e.target.closest('[data-cln]');if(!b||b.disabled||CLN.busy)return;var d=b.dataset,a=d.a,c=d.b,act=d.cln;
 if(act==='mergego')return;
 if(act==='more'){CLN.more=true;render(true);return}
 if(act==='later'){CLN.later[a+'|'+(c||'*')]=1;render(true);return}
 if(act==='same'){clnMergeSheet(a,c);return}
 if(act==='diff'){clnPost({op:'notdupe',a:a,b:c},b).then(function(){CLN.tabs.notdupes.push({a:a,b:c});clnSave();render(true);toast('Kept as two people')},function(){});return}
 if(act==='diffall'){var p=clnPairList().filter(function(x){return x.several&&x.a===a})[0];if(!p)return;var L=p.cands.slice(),run=function(){var id=L.shift();if(!id){clnSave();render(true);toast('Kept apart from all of them');return}
   clnPost({op:'notdupe',a:a,b:id},b).then(function(){CLN.tabs.notdupes.push({a:a,b:id});run()},function(){clnSave();render(true)})};run();return}
 if(act==='undo'){var m=CLN.tabs.mergelog.filter(function(x){return x.id===d.m})[0];clnUndo(d.m,m&&m.mergedId);return}
 if(act==='tree'){clnPost({op:'suggestTree'},b).then(function(j){toast(j.nodes?j.nodes+' names checked, '+(j.suggested||0)+' new to review'+(j.confirmed?', '+j.confirmed+' linked by phone':''):'Every Group tree name is linked already');CLN.loading=false;clnLoad()},function(){});return}
 var l=d.l&&CLN.tabs.links.filter(function(x){return x.id===d.l})[0];
 if(act==='lsame'&&l){clnLinkDo(l,'same','',b);return}
 if(act==='lnew'&&l){clnLinkDo(l,'new','',b);return}
 if(act==='lno'&&l){clnLinkDo(l,'notmine','',b);return}
 if(act==='lother'&&l){clnPick('Who is '+clnS(l.externalName||l.externalId)+'?',function(pid){clnLinkDo(l,'same',pid)});return}
 if(act==='repair'){clnPost({op:'repair'},b).then(function(j){var mv=0;Object.keys(j.moved||{}).forEach(function(k){mv+=j.moved[k]});
   toast(j.fixed?'Fixed '+j.fixed+(j.fixed===1?' person, ':' people, ')+mv+(mv===1?' row moved':' rows moved')+(j.left&&j.left.length?'. '+j.left.length+' list places were already there and stay as they are':''):'Nothing to fix');clnRefresh();render(true)},function(){});return}
 if(act==='leave'){CLN.leave[d.id]=1;try{localStorage.setItem('hq-cln-leave',JSON.stringify(CLN.leave))}catch(x){}render(true);return}
 if(act==='pick'){var r=clnRaw(d.id);clnPick('Who did '+clnS(r&&r.name||d.id)+' go into?',function(pid){
   clnPost({op:'merge',keepId:pid,mergeId:d.id,pick:{}}).then(function(j){CLN.gone[d.id]=1;haptic(true);clnRefresh();render(true);toastU('Merged.',function(){clnUndo(j.mergeLogId,d.id)})},function(){})});return}
});
/* birthday fields for the Edit contact sheet: day, month, optional year (stored as yyyy-mm-dd, or --mm-dd without a year) */
function edBday(v){var b=clnBday(v)||{d:0,m:0,y:0},o=function(n,cur,lab){return '<option value="'+n+'"'+(n===cur?' selected':'')+'>'+lab+'</option>'},days='',mons='';
 for(var i=1;i<=31;i++)days+=o(i,b.d,i);CLN_MONTHS.forEach(function(m,i){mons+=o(i+1,b.m,m)});
 return '<div class="lbl" style="margin:0">Birthday'+(v&&!clnBday(v)?' (now: '+esc(v)+')':'')+'</div><div class="cln-bd"><select id="ebd" class="cln-sel" aria-label="Birthday day"><option value="">Day</option>'+days+'</select><select id="ebm" class="cln-sel" aria-label="Birthday month"><option value="">Month</option>'+mons+'</select><input id="eby" type="text" inputmode="numeric" maxlength="4" placeholder="Year" aria-label="Birthday year, optional" value="'+(b.y||'')+'"></div>'}
