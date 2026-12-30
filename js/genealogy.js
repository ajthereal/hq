
/* ---------- shell ---------- */
var NAV=[['today','tasks','Today'],['work','users','People'],['team','chart','Monitoring'],['chat','chat','Chat'],['more','dots','More']];
var SIDE=[['Every day',[['today','tasks','Today'],['work','users','People'],['team','chart','Monitoring'],['chat','chat','Chat'],['stock','inbox','Stock']]],['Personal',[['recordings','headphones','Recordings'],['trips','plane','Trips'],['health','heart','Health']]]];
/* ---------- genealogy: read-only view of the Genealogy page (Sheet tab treenodes, newest snapshot). Laid out like Nu Skin's Group and Team reports ---------- */
var GENALL=[],GEN=[],GTAB='team',GOPEN={},GQ='',GVOL=false,GPAST=null;
try{GEN=JSON.parse(localStorage.getItem('hq-gen')||'[]')}catch(e){}
function pullGen(){if(!CFG.url)return;getTab('treenodes').then(function(j){if(j.error||!j.rows||!j.rows.length)return;var rows=j.rows.filter(function(r){return r.snap&&r.id});if(!rows.length)return;GENALL=rows;var lastBy={};rows.forEach(function(r){lastBy[r.tree]=r.snap});GEN=rows.filter(function(r){return r.snap===lastBy[r.tree]});try{localStorage.setItem('hq-gen',JSON.stringify(GEN))}catch(e){}if(!document.querySelector('.sheet-bg')&&(tab==='class'||tab==='team'&&teamTab==='Genealogy'&&!GQ))renderBg()}).catch(function(){})}
/* GEN is the newest snapshot. When a month is picked, use each tree's last snapshot up to the end of that month (snap ids are s+yyyymmddhhmm). */
function genBase(){
 if(!MONPICK||!GENALL.length)return GEN;
 var end='s'+MONPICK.replace('-','')+'32',best={};
 GENALL.forEach(function(r){if(!/^s\d{8}/.test(r.snap)||r.snap>end)return;if(!best[r.tree]||r.snap>best[r.tree])best[r.tree]=r.snap});
 return GENALL.filter(function(r){return best[r.tree]===r.snap})}
function genX(){
 var GEN=typeof gfNodes==='function'?gfNodes(genBase()):genBase();
 try{
  var rows=TDATA.filter(function(r){return r.type==='gnode'&&String(r.scope||'').trim()&&String(r.value||'').trim()});
  if(!rows.length)return GEN;
  var tn={};GEN.forEach(function(n){if(n.tree==='team'&&!tn[genNorm(n.name)])tn[genNorm(n.name)]=n});
  var ex=[],byKey={};
  rows.forEach(function(r){var nm=String(r.scope).trim(),k=genNorm(nm);if(byKey[k])return;
   var j=jparse(r.note,{})||{};if(typeof j!=='object')j={};
   var pk=genNorm(j.pdf);if(tn[k]||(pk&&tn[pk])){if(!tn[k])tn[k]=tn[pk];return}
   byKey[k]={id:'x:'+k,name:nm,sp:genNorm(r.value),parent:'',tree:'team',status:String(j.status||'Brand Affiliate'),hq:'',past:'0',gsv:'',ltsv:'',flex:'',bblk:'',hand:1};ex.push(byKey[k])});
  ex.forEach(function(n){
   var seen={},p=tn[n.sp]?tn[n.sp].id:'',q=n.sp;
   if(!p&&byKey[q]&&q!==genNorm(n.name)){var cur=byKey[q],ok=true;seen[genNorm(n.name)]=1;
    while(cur){var ck=genNorm(cur.name);if(seen[ck]){ok=false;break}seen[ck]=1;if(tn[cur.sp])break;cur=byKey[cur.sp]}
    if(ok)p=byKey[q].id}
   if(p)n.parent=p;else n.miss=1});
  return GEN.concat(ex)}
 catch(e){return GEN}}
/* past people are hidden by default once there is a Group file */
function gpOn(){return GPAST===null?typeof gfOn==='function'&&gfOn():GPAST}
/* parent -> children of the shown tree, past people last. gList builds it once per draw (GXC); a single lookup outside a draw builds its own */
var GXC=null;
function gKidMap(all){var m={};(all||genX()).forEach(function(n){if(n.tree!==GTAB)return;(m[n.parent]=m[n.parent]||[]).push(n)});
 Object.keys(m).forEach(function(p){var k=m[p];m[p]=k.filter(function(n){return String(n.past)!=='1'}).concat(k.filter(function(n){return String(n.past)==='1'}))});return m}
function gKids(id){var m=GXC||gKidMap();return (m[id]||[]).slice()}
function gN(v){var x=parseFloat(String(v==null?'':v).replace(/\s/g,'').replace(',','.'));return isNaN(x)?0:x}
function gFmt(v){return gN(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}
function gVol(n){return gN(n.gsv)>0||gN(n.psv)>0||gKids(n.id).some(gVol)}
function gShow(n){
 if(gpOn()&&GTAB==='group'&&String(n.past)==='1'&&!gKids(n.id).some(gShow))return false;
 if(GVOL&&(GTAB==='team'||!dyOn())&&!gVol(n))return false;
 if(!GQ)return true;if(String(n.name).toLowerCase().indexOf(GQ)>=0)return true;return gKids(n.id).some(gShow)}
function gPerson(n){return n.hq?byPid(n.hq):null}
function gMon(v){var m=/(\d{4})-(\d{2})/.exec(String(v||''));return m?MON[+m[2]-1]+' '+m[1]:''}
function gTitle(t){return t==='BR'?'Brand Representative':t==='Root'?'':(t||'')}
function gOpen(n){return GQ?true:(GOPEN[n.id]===undefined?true:GOPEN[n.id])}
var GI=0;
function handStatus(n){try{var k=genNorm(n.name),R=risRows();for(var m in R)if(R[m].some(function(x){return genNorm(x.n)===k}))return 'Rising BA'}catch(e){}return n.status}
function gRow(n,depth){
 var k=gKids(n.id).filter(gShow),open=gOpen(n),p=gPerson(n),past=String(n.past)==='1',lt=/\(LT\)/i.test(n.name),nm=String(n.name).replace(/\s*\(LT\)\s*/i,'').trim();
 var tg=k.length?'<button class="gtg" data-gtog="'+esc(n.id)+'" aria-label="'+(open?'Collapse ':'Expand ')+esc(nm)+'" aria-expanded="'+open+'">'+(open?'−':'+')+'</button>':'<span class="gtg0"></span>';
 var wa=p&&(p.phone||p.ig)?'<button class="gwa" data-gwa="'+esc(n.id)+'" aria-label="Message '+esc(nm)+'">'+ic('chat',15)+'</button>':'';
 var cells=GTAB==='team'
  ?(n.hand?'<td>'+esc(gTitle(handStatus(n)))+' <span class="gpast">by hand</span>'+(n.miss?' <span class="gpast">sponsor not found</span>':'')+'</td><td class="n">–</td><td class="n">–</td><td class="n">–</td><td class="n">–</td>'
  :'<td>'+esc(gTitle(n.status))+'</td><td class="n">'+gN(n.bblk)+'</td><td class="n">'+gFmt(n.gsv)+'</td><td class="n">'+(depth?gFmt(n.ltsv):'–')+'</td><td class="n">'+(n.flex===''||n.flex==null?'–':gN(n.flex))+'</td>')
  :'<td>'+esc(n.status==='Root'?'':(n.status||''))+(past?' <span class="gpast">past</span>':'')+'</td><td class="n">'+gFmt(n.psv)+'</td><td class="n">'+gFmt(n.gsv)+'</td><td class="n">'+esc(gMon(n.last)||'–')+'</td>';
 var r='<tr class="'+(GI++%2?'odd':'')+(past?' past':'')+'"><td class="lv">'+(lt?'<span class="glt">LT</span>':'')+depth+'</td><th scope="row" class="gname"><div style="--d:'+Math.min(depth,8)+'">'+tg+'<button class="gnm" data-gtog="'+esc(n.id)+'" data-gname="1">'+esc(nm)+'</button>'+wa+'</div></th>'+cells+'</tr>';
 return r+(open?k.map(function(c){return gRow(c,depth+1)}).join(''):'')}
function gList(){
 var all=genX();GXC=gKidMap(all);try{return gListIn(all)}finally{GXC=null}}
function gListIn(all){
 GI=0;var r=all.filter(function(n){return n.tree===GTAB&&!n.parent}).filter(gShow);
 if(!r.length)return '<p class="meta" style="padding:14px 4px">'+(GQ?'No one matches "'+esc(GQ)+'".':GVOL?'No one has volume yet this period.':'Nothing in this tree yet.')+'</p>';
 var hd=GTAB==='team'?'<th>Title</th><th class="n">BBLK</th><th class="n">GSV</th><th class="n">LTSV</th><th class="n">Flex Bloc</th>':'<th>Status</th><th class="n">PSV</th><th class="n">GSV</th><th class="n">Last order</th>';
 return '<div class="gtw"><table class="gtab"><thead><tr><th class="lv">Level</th><th class="gname">Name</th>'+hd+'</tr></thead><tbody>'+r.map(function(n){return gRow(n,0)}).join('')+'</tbody></table></div>'}
function gStamp(){var g0=genBase().filter(function(n){return n.tree===GTAB})[0],s=g0&&g0.snap,m=/s(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(s||'');return m?(+m[3])+' '+MON[+m[2]-1]+' '+m[1]+' '+m[4]+':'+m[5]:''}
function gAll(open){if(dyOn()){dyGenFold(open);return}genX().forEach(function(n){if(n.tree===GTAB)GOPEN[n.id]=open});render(true)}
function genealogyPage(){
 if(!CFG.url)return emptyCard('No genealogy yet','Connect the Sheet in Sync, then upload the Genealogy PDF.',syncBtn());
 if(!genBase().length&&!(typeof gfOn==='function'&&gfOn()))return emptyCard(MONPICK&&GEN.length?'No genealogy for '+pLab(MONPICK):'No genealogy yet','Upload the Genealogy PDF. The tree shows up here after you save.',genUpBtn(1));
 var bar='<div class="gbar">'+segc([['group','Group'],['team','Team']],GTAB,'data-gt','Tree')
  +'<button class="gck" data-gvol="1" aria-pressed="'+GVOL+'"><span class="bx">'+(GVOL?'✓':'')+'</span>Has volume</button>'
  +(GTAB==='group'?'<button class="gck" data-gpast="1" aria-pressed="'+gpOn()+'"><span class="bx">'+(gpOn()?'✓':'')+'</span>Hide past</button>':'')
  +'<span style="flex:1"></span><button class="gck" data-gall="1">Expand all</button><button class="gck" data-gall="0">Collapse all</button>'+genUpBtn()+'</div>';
 return bar+'<div class="search" style="position:static;padding:0 0 10px"><label><input id="gq" type="text" placeholder="Search name" value="'+esc(GQ)+'"></label></div><div id="glist">'+gList()+'</div><p class="meta gfoot">Last updated '+esc(gStamp())+' · Upload a new Genealogy PDF in Monitoring to refresh</p>'}
