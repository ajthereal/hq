/* Set goals: a page under Team (Daylight look). One person at a time: the last three months, the goal, a note. Rules in goals-logic.js. */
try{TG=JSON.parse(localStorage.getItem('hq-tgoals')||'[]')}catch(e){}
XT.teamgoals=['hq-tgoals',function(){return TG},function(r){TG=r}];
/* two devices can change different things about one person: merged field by field (sync.js) */
MG.teamgoals={fields:true};
/* id = the person shown; one = on a phone, their page is open; y = where the list was */
var GL={mo:'',id:'',one:false,y:0};

function glMonth(){return goalMonth(isoOf(TD))}
function glName(mo){return RMN[+mo.slice(5,7)-1]}
/* months with a spotted list, on this device or in the Sheet */
function glMonths(){var s={};Object.keys(FOC.m).forEach(function(m){s[m]=1});TDATA.forEach(function(r){if(r.type==='focus')s[String(r.period||'').slice(0,7)]=1});return Object.keys(s)}
function glId(e){return e.key||spNorm(e.n)}
function glData(){
 var P=null;try{P=pvData()}catch(e){pvWarn(e)}
 var mo=glMonth(),prev=goalShift(mo,-1),D={P:P,mo:mo,prev:prev,running:prev===isoOf(TD).slice(0,7),list:[],stubs:[],own:false};
 if(!P)return D;
 var nm=goalNames(monSel,glMonths(),mo),G=goalEntries(spotData(P,mo).E,nm.names);
 D.own=nm.own;D.stubs=G.stubs;
 D.list=G.list.map(function(e){var h=[3,2,1].map(function(n){return pvHist(TDATA,e.key,goalShift(mo,-n),nf)}),r=tgFind(TG,mo,e.key,e.names);
  return {e:e,id:glId(e),n:e.n,hist:h,last:h[2],now:e.key?P.m[e.key]:null,goal:r?+r.goal||0:0,team:r?+r.team||0:0,note:r?r.note:''}})
  .sort(function(a,b){return (a.last?0:1)-(b.last?0:1)||(a.last&&b.last?b.last.v-a.last.v:0)||(a.n<b.n?-1:1)});
 return D}
function glPerson(D){return D.list.filter(function(p){return p.id===GL.id})[0]||null}

function glTotals(D){
 var set=D.list.filter(function(p){return p.goal}),had=D.list.filter(function(p){return p.last});
 return {total:set.reduce(function(a,p){return a+p.goal},0),set:set.length,sum:had.reduce(function(a,p){return a+p.last.v},0),had:had.length}}
function glSummary(D){
 var t=glTotals(D),N=D.list.length;
 return '<p class="gl-sum"><b>'+num(t.total)+'</b> from '+t.set+' of '+N+(N===1?' person.':' people.')+(t.had?' The same '+N+(D.running?' have made ':' made ')+num(t.sum)+' in '+glName(D.prev)+(D.running?' so far':'')+'.':'')+'</p>'}

function glBar(label,v,max,px,goal){
 return '<div class="gl-bar'+(goal?' goal':'')+(goal&&v||!goal&&v!=null?'':' none')+'"><span class="v">'+(v==null?'No data':goal&&!v?'Not set':num(v))+'</span><i style="height:'+Math.max(3,Math.round((v||0)/max*px))+'px"></i><span class="m">'+label+'</span></div>'}

function glDetail(D,p){
 var pad=wide(),i=D.list.indexOf(p),nx=D.list[(i+1)%D.list.length],last=glName(D.prev)+(D.running?' so far':'');
 var max=Math.max.apply(null,[3000,p.goal].concat(p.hist.map(function(h){return h?h.v:0}))),px=pad?110:100;
 var short=function(mo){return pad?glName(mo):glName(mo).slice(0,3)};
 var bars=p.hist.map(function(h,k){var mo=goalShift(D.mo,k-3);return glBar(short(mo)+(k===2&&D.running?' so far':''),h?h.v:null,max,px)}).join('')+glBar(short(D.mo)+' goal',p.goal,max,px,true);
 var d=p.last?p.goal-Math.round(p.last.v):0;
 var diff=!p.goal?(pad?'No goal yet. Tap a number or use plus and minus.':'No goal yet'):!p.last?'':d>0?num(d)+' more than '+last:d<0?num(-d)+' less than '+last:'Same as '+last;
 var btn=function(g,label,text,cls){return '<button class="'+cls+'" data-dy="glstep" data-g="'+g+'" aria-label="'+label+'">'+text+'</button>'};
 var h='<h2 class="gl-name">'+esc(p.n)+'</h2><div class="gl-bars">'+bars+'</div>'+
  '<div class="gl-goal"><div><div class="gl-big'+(p.goal?'':' unset')+'" aria-live="polite" aria-label="'+glName(D.mo)+' goal '+(p.goal?num(p.goal):'not set')+'">'+num(p.goal)+'</div>'+(pad?'<div class="gl-diff">'+diff+'</div>':'')+'</div>'+
  '<div class="gl-pm">'+btn('minus','500 less','&#8722;','gl-round')+btn('plus','500 more','+','gl-round')+'</div></div>'+(pad?'':'<div class="gl-diff">'+diff+'</div>')+
  '<div class="gl-quick">'+[3000,5000,10000].map(function(v){return '<button data-dy="glquick" data-g="q'+v+'" data-v="'+v+'" aria-pressed="'+(p.goal===v)+'">'+num(v)+'</button>'}).join('')+'</div>';
 /* a team goal only for someone whose team volume is above their own (or who already has one) */
 if(p.team||(p.now&&p.now.l-p.now.g>0.5)){
  var tv=p.last?p.last.team:p.now?p.now.l:0;
  h+='<div class="gl-team"><span>Whole team <small>'+(p.last?short(D.prev)+(D.running?' so far':''):short(D.P.p))+' '+num(tv)+'</small></span><span class="gl-pm">'+btn('tminus','Team goal 1,000 less','&#8722;','gl-round sm')+
   '<span class="gl-tg'+(p.team?' set':'')+'" aria-live="polite">'+(p.team?num(p.team):'Not set')+'</span>'+btn('tplus','Team goal 1,000 more','+','gl-round sm')+'</span></div>'}
 return h+'<div class="gl-why"><label for="glnote">What needs to happen. Only you see this.</label><input id="glnote" maxlength="200" autocomplete="off" enterkeyhint="done" placeholder="Write one line" value="'+esc(p.note)+'"></div>'+
  '<button class="gl-next" data-dy="glnext" data-g="next">Next, '+esc(nx.n)+'</button>'}

function goalsPage(){
 var D=glData(),pad=wide(),mo=D.mo,title=glName(mo)+' goals';
 if(GL.mo!==mo){GL.mo=mo;GL.id='';GL.one=false}
 var back='<button class="dy-find-back" data-dytab="team">'+dySvg('left',20,2)+'Team</button>';
 var edit='<button class="dy-edit" data-dy="glnames" data-g="names">Edit names</button>';
 var h1='<h1>'+title+'</h1>',local=CFG.url?'':'<p class="dy-line">Goals are kept on this device only. Connect the Sheet in Sync to save them.</p>';
 var wrap=function(x){return '<div class="dy-goals">'+x+'</div>'};
 if(!D.P)return wrap('<div class="gl-top">'+back+'</div>'+h1+emptyCard('No team numbers yet',CFG.url?'Upload the Genealogy PDF and this page fills in.':'Connect the Sheet in Sync, then upload the Genealogy PDF.',CFG.url?genUpBtn(1):syncBtn()));
 if(!D.list.length){GL.id='';GL.one=false;
  return wrap('<div class="gl-top">'+back+'</div>'+h1+'<p class="dy-line">Nobody is picked yet. Pick the people you set '+glName(mo)+' goals with.</p><button class="dy-b main dy-pickb" data-dy="glnames" data-g="names">Pick names</button>'+local)}
 var p=glPerson(D);
 if(!p){GL.one=false;p=D.list[0];GL.id=p.id}
 var row=function(x){return '<li><button data-dy="glpick" data-g="p:'+esc(x.id)+'" data-v="'+esc(x.id)+'"'+(pad&&x.id===p.id?' aria-current="true"':'')+'><span>'+esc(x.n)+'</span><span class="'+(x.goal?'set':'')+'">'+(x.goal?num(x.goal):'Not set')+'</span></button></li>'};
 var list='<ul class="gl-list" aria-label="People">'+D.list.map(row).join('')+'</ul>';
 var top='<div class="gl-top">'+back+edit+'</div>';
 if(pad)return wrap(top+'<div class="gl-head">'+h1+glSummary(D)+'</div>'+local+'<div class="gl-cols">'+list+'<section class="gl-one" aria-label="'+esc(p.n)+'">'+glDetail(D,p)+'</section></div>');
 if(!GL.one)return wrap(top+h1+glSummary(D)+local+list);
 return wrap('<div class="gl-phone"><div class="gl-top"><button class="gl-all" data-dy="glback" data-g="all">All '+D.list.length+' people</button><span class="gl-sofar">'+num(glTotals(D).total)+' so far</span></div>'+glDetail(D,p)+local+'</div>')}

/* draw again without losing the place: the focused control, the caret and the scroll stay */
function glDraw(){
 var a=document.activeElement,app=$('#app'),g=a&&app.contains(a)?a.id==='glnote'?'#glnote':a.dataset.g?'[data-g="'+CSS.escape(a.dataset.g)+'"]':'':'',pos=g==='#glnote'?a.selectionStart:0,y=SC.scrollTop;
 render(true);SC.scrollTop=y;
 var b=g&&app.querySelector(g);if(b){b.focus({preventScroll:true});if(g==='#glnote')try{b.setSelectionRange(pos,pos)}catch(e){}}}

/* the month gets its own list with the first change, never from just looking. Not before the Sheet was read: it may hold one already */
function glSeed(D){
 if(D.own||!D.list.length)return true;
 if(CFG.url&&!TLOADED)return false;
 focSet(D.mo,D.list.map(function(p){return p.n}));return true}
function glChange(D,p,patch){
 if(!tgSet(TG,D.mo,p.e,patch,new Date().toISOString()))return false;
 glSeed(D);saveX('teamgoals');return true}

DYACT.goals=function(){tab='team';teamTab='Goals';GL.mo='';GL.y=0;SC.scrollTop=0;render()};
DYACT.glpick=function(el){
 var phone=!wide();if(phone)GL.y=SC.scrollTop;
 GL.id=el.dataset.v;GL.one=true;if(phone){SC.scrollTop=0;render()}else glDraw()};
DYACT.glback=function(){GL.one=false;render();SC.scrollTop=GL.y};
DYACT.glnext=function(){
 var D=glData(),p=glPerson(D);if(!p)return;
 GL.id=D.list[(D.list.indexOf(p)+1)%D.list.length].id;
 if(!wide())SC.scrollTop=0;glDraw()};
DYACT.glstep=function(el){
 var D=glData(),p=glPerson(D),g=el.dataset.g;if(!p)return;
 var s=function(v){return v?String(v):''},dir=/plus/.test(g)?1:-1;
 var patch=g.charAt(0)==='t'?{team:s(teamStep(p.team,dir,p.last?p.last.team:p.now?p.now.l:0))}:{goal:s(goalStep(p.goal,dir))};
 if(glChange(D,p,patch))glDraw()};
DYACT.glquick=function(el){var D=glData(),p=glPerson(D);if(p&&glChange(D,p,{goal:el.dataset.v}))glDraw()};
/* the picker writes the month's list, so the list shown now goes in first */
DYACT.glnames=function(){
 var D=glData();
 if(!D.own&&CFG.url&&!TLOADED){toast('The Sheet has not loaded yet. Try Edit names again in a moment');return}
 glSeed(D);focPick(D.mo,D.stubs)};
document.addEventListener('input',function(e){
 if(e.target.id!=='glnote')return;
 var D=glData(),p=glPerson(D);if(p)glChange(D,p,{note:e.target.value.slice(0,200)})});
