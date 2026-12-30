/* Daylight Team: org volume, three calls, then the people spotted this month or all names, one circle per person. Every number comes from Monitoring's own functions. */
var DYT={view:'',plot:null,dot:'',mo:'',rep:''};

/* the same people and goals Monitoring shows */
function dyTeamPeople(P){
 var T=monT(P),I=monInfo(P);
 return monBR(P).map(function(m){var x=monPerson(P,I,T,m);return {n:m.n,key:m.key,v:x.v,goal:x.goal,pan:m.pan,root:m.root}})}
/* the person Monitoring's Chat button would open: the first with a number whose name holds this one */
function dyTeamContact(name){
 var q=String(name).toLowerCase();
 return people.filter(function(x){return !isMerged(x)&&String(x.n||'').toLowerCase().indexOf(q)>=0&&x.phone&&x.phone.length>=9})[0]}
/* system and team lines that are not about one person's volume */
function dyTeamLines(){
 var out=[];if(!CFG.url)return out;
 var bn=badNums();if(bn)out.push({t:bn+' number'+(bn>1?'s':'')+' in the teamdata tab could not be read. Totals may be low.'});
 try{monNudges().forEach(function(n){if(n.k==='org')out.push({t:n.t+'. '+n.d})});
  var c=convOpen();if(c&&c.un.length&&c.left<=60)out.push({t:c.un.length+' not paid for convention, '+c.left+(c.left===1?' day left':' days left'),go:'Rhythm'})}
 catch(e){pvWarn(e);out.push({t:'Some team numbers could not be read'})}
 return out}

/* placing names takes a moment when people stand close, so the last few answers are kept */
var DYLAB={};
function dyNamesFor(plot,fs,lh){
 var k=JSON.stringify([plot.W,fs,plot.dots.map(function(p){return [p.n,p.v,p.mark]})]);
 if(!DYLAB[k]){if(Object.keys(DYLAB).length>7)DYLAB={};DYLAB[k]=dyLabels(plot,fs,lh)}
 return DYLAB[k]}
function dyPlot(list,calls,W){
 var pad=wide(),r=pad?11:6.5,marked={};calls.forEach(function(c){marked[c.n]=1});
 var plot=dyDots(list.filter(function(p){return !(p.pan&&!p.v)}).map(function(p){return {id:p.key,n:p.n,v:p.v,mark:!!marked[p.n]}}),W,r);
 var fs=pad?17:15,labels=dyNamesFor(plot,fs,fs+5),h=Math.max(pad?128:98,plot.height+6,labels.reduce(function(m,l){return Math.max(m,l.y+fs+8)},0)),H=h+30;
 DYT.plot=plot;DYT.base=h;
 var Y=function(y){return h-y},f=function(n){return Math.round(n*10)/10},X=plot.X;
 var past=plot.dots.filter(function(p){return p.v>=3000}).length,zero=plot.dots.filter(function(p){return p.zero}).length,mid=plot.dots.length-past-zero;
 var s='<svg id="dyplot" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+plot.dots.length+' people by points this month. '+past+' at 3,000 or more, '+mid+' on the way, '+zero+' at zero.">';
 [3000,10000].forEach(function(v){s+='<line class="grid" x1="'+f(X(v))+'" x2="'+f(X(v))+'" y1="'+f(Y(4*r+14))+'" y2="'+h+'"/>'});
 s+='<line class="axis" x1="0" x2="'+plot.Z+'" y1="'+(h+.5)+'" y2="'+(h+.5)+'"/><line class="axis" x1="'+(plot.Z+6)+'" x2="'+W+'" y1="'+(h+.5)+'" y2="'+(h+.5)+'"/>';
 labels.forEach(function(l){s+='<line class="lead'+(l.mark?'':' g')+'" x1="'+f(l.dot)+'" y1="'+f(Y(l.from)-1)+'" x2="'+f(l.ax)+'" y2="'+f(Y(l.y))+'"/>'});
 plot.dots.forEach(function(p){s+='<circle class="'+(p.zero?'zero':p.mark?'mark':'dot')+'" cx="'+f(p.x)+'" cy="'+f(Y(p.y)-1)+'" r="'+(p.zero?r-.8:r)+'"/>'});
 labels.forEach(function(l){s+='<text class="name" x="'+f(l.x)+'" y="'+f(Y(l.y+4))+'" text-anchor="middle" style="font-size:'+fs+'px">'+esc(l.n)+'</text>'});
 var ty=h+22;
 s+='<text x="'+plot.Z/2+'" y="'+ty+'" text-anchor="middle">0</text><text x="'+f(X(3000))+'" y="'+ty+'" text-anchor="middle">3,000</text><text x="'+f(Math.min(W,X(10000)))+'" y="'+ty+'" text-anchor="'+(plot.max>10000?'middle':'end')+'">10,000</text>';
 return s+'</svg>'}

/* the people under the calls: the ones spotted this month (what the report holds) or everyone */
function dyTeamNames(P,list,calls,W){
 var mo=P.p,MN=RMN[+mo.slice(5,7)-1],sel=spotSort(spotData(P,mo).sel),view=DYT.view||(sel.length?'spot':'all');
 DYT.mo=mo;
 var row=function(n,right){return '<li><button data-dy="person" data-v="'+esc(n)+'"><span>'+esc(n)+'</span><span>'+esc(right)+'</span></button></li>'};
 var h='<section><h2 class="dy-sr">People</h2>'+segc([['spot','Spotted in '+MN],['all','All names']],view,'data-dy="tview" data-v','People shown');
 var shown=list,rows;
 if(view==='spot'){
  if(!sel.length)return h+'<p class="dy-line">Pick the people you are focusing on in '+MN+'. Your report uses only them.</p><button class="dy-b main dy-pickb" data-dy="names">Pick names</button></section>';
  var keys={};sel.forEach(function(e){if(e.v!=null)keys[e.key]=1});
  shown=list.filter(function(p){return keys[p.key]});
  rows=sel.map(function(e){return row(e.n,spotFig(e,num,' of '))}).join('');
  h+='<div class="dy-spoth"><span>'+sel.length+(sel.length===1?' person':' people')+'</span><button class="dy-seeall" data-dy="names">Edit names</button></div>';
 }else rows=list.slice().sort(function(a,b){return b.v-a.v||(a.n<b.n?-1:1)}).map(function(p){return row(p.n,p.pan&&!p.v?'Panelist':num(p.v))}).join('');
 if(shown.length)h+=dyPlot(shown,calls,W)+'<p class="dy-dotline" id="dydot" aria-live="polite">'+esc(DYT.dot)+'</p>';
 return h+'<ul class="dy-all">'+rows+'</ul></section>'}

function dyTeamPage(){
 var P=null,M=null;try{P=pvData();M=teamModel()}catch(e){pvWarn(e)}
 var mo=P?P.p:M?M.cur:isoOf(TD).slice(0,7),age=P&&dn(P.hi)!=null?TD-dn(P.hi):null;
 var h='<div class="dy-team"><header class="dy-th"><h1>Team, '+RMN[+mo.slice(5,7)-1]+'</h1>'+(age!=null?'<button class="dy-upd'+(age>=2?' stale':'')+'" data-genup="1">'+dyUpdated(age)+'</button>':CFG.url?'<button class="dy-upd stale" data-genup="1">Upload the PDF</button>':'')+'</header>'+tErr()+clsTeamRow();
 var W=Math.max(272,$('#app').clientWidth-(wide()?($('#app').clientWidth<900?48:80):48));
 var links=['Genealogy','Rising','Rhythm'].map(function(t){return '<button data-tt="'+t+'">'+t+'</button>'}).join('')+'<button data-mpick="1">Past months</button>'+(P&&M?'<button data-dy="report">Copy report</button>':'');
 var lines=dyTeamLines().map(function(l){return l.go?'<button class="dy-line" data-tt="'+l.go+'">'+esc(l.t)+'</button>':'<p class="dy-line">'+esc(l.t)+'</p>'}).join('');
 if(!P){
  h+=emptyCard('No team numbers yet',CFG.url?'Upload the Genealogy PDF and this page fills in.':'Connect the Sheet in Sync, then upload the Genealogy PDF.',CFG.url?genUpBtn(1):syncBtn());
  return h+lines+'<nav class="dy-links" aria-label="More team pages">'+links+'</nav></div>'}
 if(M){
  var o=M.rows[0],goal=goalOrg(P),near=Math.round(o.pj/1000)*1000,proj=M.live&&!o.early;
  var text=(goal?'of '+num(goal)+(wide()?' points.':'.'):'points this month.')+(goal&&o.c>=goal?' Goal reached.':proj?(wide()?'<br>':' ')+'At this pace '+RMN[+M.cur.slice(5,7)-1]+' ends near '+num(near)+'.':'');
  var now=goal?Math.min(100,o.c/goal*100):0,pale=goal&&proj?Math.max(0,Math.min(100-now,(o.pj-o.c)/goal*100)):0;
  h+='<section class="dy-big"><h2>'+num(o.c)+'</h2><p>'+text+'</p></section>'+(goal?'<div class="dy-bar big" role="img" aria-label="'+Math.round(now)+' percent of the goal now'+(proj?', about '+Math.round(now+pale)+' percent at this pace':'')+'">'+(now?'<i style="width:'+now+'%"></i>':'')+(pale?'<b style="width:'+pale+'%"></b>':'')+'</div>':'');
 }else h+='<p class="dy-line">Org volume needs two months of files. The people are below.</p>';
 var list=dyTeamPeople(P),calls=dyCalls(list);
 h+='<section><h2 class="dy-th2">Three calls that can still land</h2>'+(calls.length?'<ul class="dy-calls">'+calls.map(function(c){var p=dyTeamContact(c.n);
   return '<li><span><b>'+esc(c.n)+'</b><small>'+num(c.short)+' short of '+num(c.step)+'</small></span><button class="dy-round" aria-label="Message '+esc(c.n)+'" '+(p?'data-wa="'+esc(c.n)+'"':'data-dy="findq" data-v="'+esc(c.n)+'"')+'>'+dySvg('chat',23)+'</button></li>'}).join('')+'</ul>'
  :'<p class="dy-line">Everyone is at zero or past their goal.</p>')+'</section>';
 h+=dyTeamNames(P,list,calls,W);
 return h+lines+'<nav class="dy-links" aria-label="More team pages">'+links+'</nav></div>'}

document.addEventListener('click',function(e){
 var s=e.target.closest&&e.target.closest('#dyplot');if(!s||!DYT.plot)return;
 var b=s.getBoundingClientRect(),k=DYT.plot.W/b.width,p=dyNearest(DYT.plot,(e.clientX-b.left)*k,DYT.base-(e.clientY-b.top)*k);
 DYT.dot=p?p.n+', '+num(p.v)+(p.v===1?' point':' points'):'';var el=$('#dydot');if(el)el.textContent=DYT.dot});
DYACT.tview=function(el){DYT.view=el.dataset.v;DYT.dot='';render(true)};
DYACT.names=function(){focPick(DYT.mo)};
/* Copy report: the exact text first; what is shown is what gets copied */
DYACT.report=function(){
 var t=reportText(),P=pvData();
 if(!t){toast(PICKFIRST);focPick(P.p);return}
 if(t===NOTEAM){toast('No team volume yet, so there is no report');return}
 DYT.rep=t;DYT.mo=P.p;
 var b=sheet('<h3>Report to your uplines</h3><pre class="dy-rep">'+esc(t)+'</pre><button class="dy-b main" data-dy="repwa">Copy and open WhatsApp</button><button class="dy-b" data-dy="repcopy">Copy</button><button class="dy-b" data-dy="repnames">Edit names</button><button class="dy-b" data-close="1">Close</button>');
 b.classList.add('dy-sh','dy-rs')};
DYACT.repwa=function(){repSend(DYT.rep)};
DYACT.repcopy=function(){copy(DYT.rep,'Report copied')};
DYACT.repnames=function(el){el.closest('.sheet-bg').remove();focPick(DYT.mo)};
/* a name opens the person's page when the list has them, otherwise their row in Monitoring */
DYACT.person=function(el){
 var q=el.dataset.v.toLowerCase(),p=people.filter(function(x){return !isMerged(x)&&String(x.n).toLowerCase()===q})[0]||people.filter(function(x){return !isMerged(x)&&String(x.n).toLowerCase().indexOf(q)===0})[0];
 if(p){sheet(pdetail(p)+'<button class="btn alt" data-close="1">Close</button>');return}
 teamTab='Team';SC.scrollTop=0;render()};
