/* Daylight Team: org volume, then the people spotted this month or all names, one circle per person. Every number comes from Monitoring's own functions. */
var DYT={view:'',flip:false,plot:null,sel:'',selMo:'',mo:'',rep:''};

/* the same people and goals Monitoring shows */
function dyTeamPeople(P){
 var T=monT(P),I=monInfo(P);
 return monBR(P).map(function(m){var x=monPerson(P,I,T,m);return {n:m.n,key:m.key,v:x.v,goal:x.goal,pan:m.pan,root:m.root}})}
/* system and team lines that are not about one person's volume */
function dyTeamLines(){
 var out=[];if(!CFG.url)return out;
 var bn=badNums();if(bn)out.push({t:bn+' number'+(bn>1?'s':'')+' in the teamdata tab could not be read. Totals may be low.'});
 try{monNudges().forEach(function(n){if(n.k==='org')out.push({t:n.t+'. '+n.d})});
  var c=convOpen();if(c&&c.un.length&&c.left<=60)out.push({t:c.un.length+' not paid for convention, '+c.left+(c.left===1?' day left':' days left'),dy:'conv'})}
 catch(e){pvWarn(e);out.push({t:'Some team numbers could not be read'})}
 return out}

/* placing names takes a moment when people stand close, so the last few answers are kept */
var DYLAB={};
function dyNamesFor(plot,fs,lh){
 var k=JSON.stringify([plot.W,fs,plot.dots.map(function(p){return [p.n,p.v]})]);
 if(!DYLAB[k]){if(Object.keys(DYLAB).length>7)DYLAB={};DYLAB[k]=dyLabels(plot,fs,lh)}
 return DYLAB[k]}
function dyPlot(list,W){
 var pad=wide(),r=pad?11:6.5;
 var plot=dyDots(list.filter(function(p){return !(p.pan&&!p.v)}).map(function(p){return {id:p.key,n:p.n,v:p.v}}),W,r);
 var fs=pad?17:15,labels=dyNamesFor(plot,fs,fs+5),
 /* as tall as what is in it: the highest name, the highest circle, the goal lines */
 h=Math.ceil(labels.reduce(function(m,l){return Math.max(m,l.y+4+fs*.8)},Math.max(4*r+14,plot.height+2))),H=h+30;
 DYT.plot=plot;DYT.base=h;
 var Y=function(y){return h-y},f=function(n){return Math.round(n*10)/10},X=plot.X;
 var past=plot.dots.filter(function(p){return p.v>=3000}).length,zero=plot.dots.filter(function(p){return p.zero}).length,mid=plot.dots.length-past-zero;
 var s='<svg id="dyplot" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+plot.dots.length+' people by points this month. '+past+' at 3,000 or more, '+mid+' on the way, '+zero+' at zero.">';
 [3000,10000].forEach(function(v){s+='<line class="grid" x1="'+f(X(v))+'" x2="'+f(X(v))+'" y1="'+f(Y(4*r+14))+'" y2="'+h+'"/>'});
 s+='<line class="axis" x1="0" x2="'+plot.Z+'" y1="'+(h+.5)+'" y2="'+(h+.5)+'"/><line class="axis" x1="'+(plot.Z+6)+'" x2="'+W+'" y1="'+(h+.5)+'" y2="'+(h+.5)+'"/>';
 var on=function(p){return p&&p.id===DYT.sel?' on':''},key=function(p){return p?' data-k="'+esc(p.id)+'"':''};
 /* a label knows its dot only by where it starts */
 labels.forEach(function(l){var p=plot.dots.filter(function(d){return !d.zero&&d.x===l.dot&&d.y+r===l.from})[0];s+='<line class="lead'+on(p)+'"'+key(p)+' x1="'+f(l.dot)+'" y1="'+f(Y(l.from)-1)+'" x2="'+f(l.ax)+'" y2="'+f(Y(l.y))+'"/>'});
 plot.dots.forEach(function(p){s+='<circle class="'+(p.zero?'zero':'dot')+on(p)+'"'+key(p)+' cx="'+f(p.x)+'" cy="'+f(Y(p.y)-1)+'" r="'+(p.zero?r-.8:r)+'"/>'});
 labels.forEach(function(l){s+='<text class="name" x="'+f(l.x)+'" y="'+f(Y(l.y+4))+'" text-anchor="middle" style="font-size:'+fs+'px">'+esc(l.n)+'</text>'});
 var ty=h+22;
 s+='<text x="'+plot.Z/2+'" y="'+ty+'" text-anchor="middle">0</text><text x="'+f(X(3000))+'" y="'+ty+'" text-anchor="middle">3,000</text><text x="'+f(Math.min(W,X(10000)))+'" y="'+ty+'" text-anchor="'+(plot.max>10000?'middle':'end')+'">10,000</text>';
 return s+'</svg>'}

/* the line above the picture: the chosen circle, or how to choose one */
function dyDotText(){
 var p=DYT.plot&&DYT.plot.dots.filter(function(d){return d.id===DYT.sel})[0];
 return p?'<b>'+esc(p.n)+'</b> <span>'+num(p.v)+(p.v===1?' point':' points')+'</span>':'<small>Tap a circle to see who it is</small>'}

/* Spotted / All names: plain words like the side menu, each with its count (only the chosen one's on a phone) */
function dyViews(tabs,view){
 return '<div class="dy-view'+(DYT.flip?' flip':'')+'" role="tablist" aria-label="People shown">'+tabs.map(function(x){var on=x[0]===view;
  return '<button role="tab" data-dy="tview" data-v="'+x[0]+'" aria-selected="'+on+'" aria-pressed="'+on+'">'+x[1]+(x[2]?' <small>'+x[2]+'</small>':'')+'</button>'}).join('')+'</div>'}

/* the ones spotted this month (what the report holds) or everyone */
function dyTeamNames(P,list,W,past){
 var mo=P.p,MN=RMN[+mo.slice(5,7)-1],S=spotData(P,mo),sel=spotSort(S.sel),view=DYT.view||(sel.length?'spot':'all');
 DYT.mo=mo;if(DYT.selMo!==mo){DYT.selMo=mo;DYT.sel=''}
 var row=function(n,right){return '<li><button data-dy="person" data-v="'+esc(n)+'"><span>'+esc(n)+'</span><span>'+esc(right)+'</span></button></li>'};
 var h='<section><h2 class="dy-sr">People</h2><div class="dy-viewrow">'+dyViews([['spot','Spotted in '+MN,sel.length],['all','All names',S.E.length]],view)+(past?'':'<span class="dy-acts"><button class="dy-edit" data-dy="goals">Set '+RMN[+goalMonth(isoOf(TD)).slice(5,7)-1]+' goals</button>'+(view==='spot'&&sel.length?'<button class="dy-edit" data-dy="names">Edit names</button>':'')+'</span>')+'</div>';
 var shown=list,body;
 if(view==='spot'){
  if(!sel.length&&past)return h+'<p class="dy-line">Nobody was spotted in '+MN+'.</p></section>';
  if(!sel.length)return h+'<p class="dy-line">Pick the people you are focusing on in '+MN+'. Your report uses only them.</p><button class="dy-b main dy-pickb" data-dy="names">Pick names</button></section>';
  var keys={};sel.forEach(function(e){if(e.v!=null)keys[e.key]=1});
  shown=list.filter(function(p){return keys[p.key]});
  body='<ul class="dy-all">'+sel.map(function(e){return row(e.n,spotFig(e,num,' of '))}).join('')+'</ul>';
 /* everyone who can be picked; the picture above still has only the people with a PDF row */
 }else body=spotGroups(S.E).map(function(g){
  return '<h3 class="dy-grp">'+g[0]+' <small>'+g[1].length+'</small></h3><ul class="dy-all">'+g[1].map(function(e){
   return row(e.n,e.br?(e.pan&&!e.v?'Panelist':num(e.v)):g[0]==='Rising'?e.label:spotFig(e,num,' of '))}).join('')+'</ul>'}).join('');
 /* the picture is drawn first: the line reads the chosen circle from it */
 if(shown.length){var pic=dyPlot(shown,W);h+='<p class="dy-dotline" id="dydot" aria-live="polite">'+dyDotText()+'</p>'+pic}
 return h+body+'</section>'}

/* 1st to 12th: who is spotted and still under 3,000; every BR when nobody is spotted. Panelists are left out */
function dyUnder(P){
 var sel=spotData(P,P.p).sel,list=sel.length?sel.filter(function(e){return e.br&&!e.pan&&e.v!=null}):monBR(P).filter(function(m){return !m.pan});
 return dyLine12(isoOf(TD),P.p,list.map(function(e){return {n:e.n,v:e.v}}))}
/* "October", with the year when it is not this one */
function dyMonthName(mo){return RMN[+mo.slice(5,7)-1]+(mo.slice(0,4)===isoOf(TD).slice(0,4)?'':' '+mo.slice(0,4))}

/* the live month, or the one picked under Past months (MONPICK) */
function dyTeamPage(){
 var past=MONPICK,P=null,M=null,now=null;try{P=pvData(past);M=teamModel();now=past?pvData():P}catch(e){pvWarn(e)}
 /* an org total from an earlier month is not this month's */
 if(past&&M&&M.cur!==past)M=null;
 var mo=past||(P?P.p:M?M.cur:isoOf(TD).slice(0,7)),age=P&&dn(P.hi)!=null?TD-dn(P.hi):0;
 var right=past?'<button class="dy-upd" data-dy="monback">Back to '+dyMonthName(now?now.p:isoOf(TD).slice(0,7))+'</button>':P&&dn(P.hi)!=null?'<button class="dy-upd'+(age>=2?' stale':'')+'" data-genup="1">'+dyUpdated(age)+'</button>':CFG.url?'<button class="dy-upd stale" data-genup="1">Upload the PDF</button>':'';
 var h='<div class="dy-team"><header class="dy-th"><h1>Team, '+dyMonthName(mo)+'</h1>'+right+'</header>'+tErr()+(past?'':clsTeamRow());
 var W=Math.max(272,$('#app').clientWidth-(wide()?($('#app').clientWidth<900?48:80):48));
 var links='<button data-tt="Genealogy">Genealogy</button><button data-mpick="1">Past months</button>'+(!past&&P&&M?'<button data-dy="report">Copy report</button>':'');
 var lines=past?'':dyTeamLines().map(function(l){return l.dy?'<button class="dy-line" data-dy="'+l.dy+'">'+esc(l.t)+'</button>':'<p class="dy-line">'+esc(l.t)+'</p>'}).join('');
 var foot=lines+'<nav class="dy-links" aria-label="More team pages">'+links+'</nav></div>';
 if(M){
  var o=M.rows[0],goal=P?goalOrg(P):0,near=Math.round(o.pj/1000)*1000,proj=M.live&&!o.early;
  var text=(goal?'of '+num(goal)+(wide()?' points.':'.'):past?'points that month.':'points this month.')+(goal&&o.c>=goal?' Goal reached.':proj?(wide()?'<br>':' ')+'At this pace '+RMN[+M.cur.slice(5,7)-1]+' ends near '+num(near)+'.':'');
  var at=goal?Math.min(100,o.c/goal*100):0,pale=goal&&proj?Math.max(0,Math.min(100-at,(o.pj-o.c)/goal*100)):0;
  h+='<section class="dy-big"><h2>'+num(o.c)+'</h2><p>'+text+'</p></section>'+(goal?'<div class="dy-bar big" role="img" aria-label="'+Math.round(at)+' percent of the goal'+(past?'':' now')+(proj?', about '+Math.round(at+pale)+' percent at this pace':'')+'">'+(at?'<i style="width:'+at+'%"></i>':'')+(pale?'<b style="width:'+pale+'%"></b>':'')+'</div>':'');
 }else if(P)h+='<p class="dy-line">Org volume needs two months of files. The people are below.</p>';
 if(!P){
  h+=past?'<p class="dy-line">No team numbers for '+dyMonthName(mo)+' in HQ.</p>':emptyCard('No team numbers yet',CFG.url?'Upload the Genealogy PDF and this page fills in.':'Connect the Sheet in Sync, then upload the Genealogy PDF.',CFG.url?genUpBtn(1):syncBtn());
  return h+foot}
 var u=past?null:dyUnder(P);
 if(u)h+='<button class="dy-line" data-dy="under">'+esc(u.t)+'</button>';
 return h+dyTeamNames(P,dyTeamPeople(P),W,past)+foot}

DYACT.monback=function(){MONPICK='';SC.scrollTop=0;DY.html='';render()};
/* a short list of names on a sheet; a name opens the person's page */
function dyNameSheet(title,note,rows){
 var b=sheet('<h3>'+esc(title)+'</h3>'+(note?'<p class="soft">'+esc(note)+'</p>':'')+'<ul class="dy-all">'+rows.map(function(r){return '<li><button data-dy="person" data-v="'+esc(r[0])+'"><span>'+esc(r[0])+'</span><span>'+esc(r[1])+'</span></button></li>'}).join('')+'</ul><button class="dy-b main" data-close="1">Close</button>');
 b.classList.add('dy-sh','dy-nlist')}
DYACT.under=function(){var u=dyUnder(pvData());if(u)dyNameSheet('Under 3,000','',u.under.map(function(p){return [p.n,num(p.v)]}))};
DYACT.conv=function(){var c=convOpen();if(c)dyNameSheet('Not paid for convention',c.left+(c.left===1?' day left':' days left'),c.un.map(function(p){return [p.n,p.g?'Group '+p.g:'']}))};

document.addEventListener('click',function(e){
 var s=e.target.closest&&e.target.closest('#dyplot');if(!s||!DYT.plot)return;
 var b=s.getBoundingClientRect(),k=DYT.plot.W/b.width,p=dyNearest(DYT.plot,(e.clientX-b.left)*k,DYT.base-(e.clientY-b.top)*k);
 /* one circle at a time; the same one again, or empty space, clears it. Classes only, the picture is not drawn again */
 DYT.sel=p&&p.id!==DYT.sel?p.id:'';
 [].forEach.call(s.querySelectorAll('[data-k]'),function(n){n.classList.toggle('on',n.dataset.k===DYT.sel)});
 var el=$('#dydot');if(el)el.innerHTML=dyDotText()});
/* the page is drawn again, so the colour change is played on the new words and keyboard focus is put back */
DYACT.tview=function(el){
 var v=el.dataset.v,focused=document.activeElement===el;
 DYT.flip=el.getAttribute('aria-selected')!=='true';DYT.view=v;DYT.sel='';render(true);DYT.flip=false;
 var b=focused&&document.querySelector('.dy-view [data-v="'+v+'"]');if(b)b.focus({preventScroll:true})};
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
/* a name opens the person's page: the same name, or the first whose name starts with these words */
DYACT.person=function(el){
 var q=el.dataset.v.toLowerCase(),p=people.filter(function(x){return !isMerged(x)&&String(x.n).toLowerCase()===q})[0]||people.filter(function(x){return !isMerged(x)&&String(x.n).toLowerCase().indexOf(q+' ')===0})[0];
 if(p){sheet(pdetail(p)+'<button class="btn alt" data-close="1">Close</button>');return}
 toast(el.dataset.v+' is not in People yet')};
