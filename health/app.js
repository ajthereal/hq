/* Health: screens. The medical rules are HQ's js/health.js, the due logic js/health-plan.js, saving js/sync.js and js/tasks.js. */
tab='health';
var HQA=[];try{HQA=JSON.parse(localStorage.getItem('hq-hasks')||'[]')}catch(e){}
XT.healthasks=['hq-hasks',function(){return HQA},function(r){HQA=r}];
var HATABS=['healthpeople','healthlog','healthvisits','healthnotes','healthvax','healthplan','healthasks'];
var HA={view:'family',pid:'',spec:null,busy:false,scan:null,pending:null,open:{}};
var HAPLUS='<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
var HASHORT=HPM.map(function(m){return m.slice(0,3)});
var HAEYE=/myopia|axial|\beye\b|vision|sphere|cylinder|^PD$/i;

/* ---------- reading ---------- */
/* the same steps as HQ's pullX, for the health tabs only (this replaces HQ's whole pull, which sync.js calls) */
function haPull(n){return getTab(n).then(function(j){if(j.error||!j.rows)return;LOADED[n]=true;if(DIRTY[n]){saveX(n);return}XT[n][2](j.rows);try{localStorage.setItem(XT[n][0],JSON.stringify(j.rows))}catch(e){lsFull()}}).catch(function(){})}
function pullTasks(force){if(!CFG.url||(!force&&Date.now()-PTAT<60000))return;PTAT=Date.now();HA.busy=true;
 batchRead(HATABS).then(function(){var a=HATABS.map(haPull);PREB={};return Promise.all(a)}).then(function(){HA.busy=false;renderBg()})}

/* ---------- words ---------- */
function haToday(){return isoOf(TD)}
function haP(id){return hxPerson(id)}
function haMe(){return hpMe(HP,haToday())}
function haName(p){return p.id===haMe()?'You':hxShort(p)}
function haKid(p){return hpAge(p.dob,haToday())<18}
function haHis(p){return p.id===haMe()?'your':p.sex==='f'?'her':'his'}
function haCap(s){return s.charAt(0).toUpperCase()+s.slice(1)}
function haDate(s){return /^\d{4}-\d\d-\d\d/.test(s)?hpShortDate(s,haToday()):String(s||'')}
function haAge(p){var m=Math.floor(hxMonths(p.dob,haToday())+1e-9),y=Math.floor(m/12),r=m%12,w=function(n,u){return n+' '+u+(n===1?'':'s')};
 return y<2?w(m,'month'):w(y,'year')+(r&&y<19?' '+w(r,'month'):'')}
function haWhat(pl){var k=hpPlanKind(pl);return k?HPKIND[k][0]:String(pl.what)}
function haEvery(pl){var n=+pl.every||0;return !n?'Once':n===1?'Every month':n===12?'Every year':'Every '+n+' months'}
function haPeople(){var me=haMe();return HP.filter(function(p){return /^\d{4}-\d\d-\d\d$/.test(p.dob)}).sort(function(a,b){return (b.id===me)-(a.id===me)||(a.dob<b.dob?-1:1)})}
function haPlans(pid){return HPL.filter(function(p){return p.pid===pid}).sort(function(a,b){return (String(a.off)==='1')-(String(b.off)==='1')||((a.booked||a.next)<(b.booked||b.next)?-1:1)})}
/* the last check for one person, the sentence about it and the one thing to do */
function haLast(p){
 var t=haToday(),kid=haKid(p),rows=HL.filter(function(r){return r.pid===p.id&&r.void!=='1'&&r.date<=t}),
  pick=function(f){return rows.filter(f).map(function(r){return r.date}).sort().pop()||''},
  h=pick(function(r){return r.metric==='height'}),om=pick(function(r){return r.src==='Omron'}),
  any=rows.map(function(r){return r.date}).concat(HV.filter(function(v){return v.pid===p.id&&v.date<=t}).map(function(v){return v.date})).sort().pop()||'',
  days=function(d){return d?hxDays(d,t):null},o;
 if(kid){o={days:days(h||any),text:h?'Height last measured '+hpAgo(days(h)):'Height not recorded yet'};if(!h||days(h)>90){o.act='Measure';o.go='measure'}}
 else{o={days:days(om||any),text:om?'Scanned '+hpAgo(days(om)):any?'No scan yet':'Not recorded yet'};if(!om||days(om)>30){o.act='Scan';o.go='scan'}}
 o.shade=hpShade(o.days);return o}

/* ---------- the plan: first fill and moving forward ---------- */
function haSync(){
 var t=haToday();
 if(HA.pending){var pd=HA.pending,v=HV.filter(function(x){return pd.ids.indexOf(x.id)<0})[0];
  if(v){HA.pending=null;var i=HPL.map(function(p){return p.id}).indexOf(pd.id);
   if(i>-1&&HPL[i].pid===v.pid){HPL=hpMove(HPL,HV,HL,t).plans;if(HPL[i].booked||HPL[i].last<v.date)HPL[i]=hpDone(HPL[i],v.date);saveX('healthplan')}}
  else if(!document.querySelector('.sheet-bg'))HA.pending=null}
 if(!LOADED.healthplan)return;
 if(!HPL.length){if(LOADED.healthpeople&&LOADED.healthlog&&LOADED.healthvisits&&haPeople().length&&!DIRTY.healthplan){HPL=hpFill(haPeople(),HV,HL,t);saveX('healthplan')}return}
 var m=hpMove(HPL,HV,HL,t);if(m.changed){HPL=m.plans;saveX('healthplan')}}
function haDue(){return hpDue(HPL,HV,HL,haToday())}
function haEntry(id){var d=haDue();return d.now.concat(d.soon,d.later).filter(function(e){return e.plan.id===id})[0]}
function haSetPlan(id,change){var i=HPL.map(function(p){return p.id}).indexOf(id);if(i<0){toast('That plan is not there any more');return}HPL[i]=Object.assign({},HPL[i],change);return saveX('healthplan')}

/* ---------- shared pieces ---------- */
function haDo(a,v){return 'data-do="'+a+'"'+(v!=null?' data-v="'+esc(v)+'"':'')}
function haHq(){return '<a class="hq" href="../?go=find">'+ic('left',18)+'HQ</a>'}
function haStrip(title,right,cls){return '<header class="strip '+(cls||'')+'"><div>'+haHq()+'<h1>'+title+'</h1></div><span>'+(right||'')+'</span></header>'}
function haBack(label,view,right){return '<header class="strip back"><div><button class="backb" '+haDo('view',view)+'>'+ic('left',22)+'<h1>'+label+'</h1></button></div>'+(right||'')+'</header>'}
function haChips(list,cur,act){return '<div class="chips who" role="group" aria-label="Who">'+list.map(function(p){return '<button class="chip" aria-pressed="'+(p.id===cur)+'" '+haDo(act,p.id)+'>'+esc(haName(p))+'</button>'}).join('')+'</div>'}
function haBtn(label,cls,a,v){return '<button class="pill '+cls+'" '+haDo(a,v)+'>'+esc(label)+'</button>'}

/* ---------- Family ---------- */
function haHero(e){
 var p=haP(e.plan.pid),t=haToday(),name=haName(p),me=p.id===haMe(),seen=e.plan.last,
  soft=e.state==='ask'?'Did '+(me?'you':name)+' go?':e.state==='booked'?(seen?'Booked. Bring the last report.':'Booked. Not recorded before.'):e.state==='new'?'Not recorded yet. No date booked.':'No date booked yet. Bring the last report.';
 return '<section class="hero c-'+haLast(p).shade+'"><p class="lead">Next for the family</p><h2 class="name">'+esc(name)+'</h2><p class="what">'+esc(haWhat(e.plan)+', '+hpWhen(e,t))+'</p><p class="soft">'+esc(soft)+'</p><div class="row two">'+
  (e.state==='ask'?haBtn('Yes','fill','yes',e.plan.id)+haBtn('No','line','no',e.plan.id)
   :haBtn(e.state==='booked'?'Change date':'Pick a date','fill','pick',e.plan.id)+haBtn(haCap(haHis(p))+' record','line','person',p.id))+'</div></section>'}
function haFamily(){
 var t=haToday(),d=haDue(),next=hpNext(d,t),h=haStrip('Family health',+t.slice(8)+' '+HPM[+t.slice(5,7)-1],'c-dawn');
 h+=next?haHero(next):'<section class="hero c-dawn"><p class="lead">Next for the family</p><h2 class="name">Nothing</h2><p class="what">No checkup is planned</p><p class="soft">Open a record to plan one.</p></section>';
 var rest=haPeople().filter(function(p){return !next||p.id!==next.plan.pid}).map(function(p){return {p:p,l:haLast(p)}});
 rest.sort(function(a,b){return (b.l.days==null?1e9:b.l.days)-(a.l.days==null?1e9:a.l.days)});
 h+=rest.map(function(x,i){var p=x.p,l=x.l,ask=d.now.filter(function(e){return e.state==='ask'&&e.plan.pid===p.id})[0],bk=d.now.concat(d.soon).filter(function(e){return e.state==='booked'&&e.plan.pid===p.id})[0];
  var text=ask?'Did '+(p.id===haMe()?'you':haName(p))+' go? '+haWhat(ask.plan):bk?haWhat(bk.plan)+' '+hpWhen(bk,t):l.text;
  return '<div class="hband c-'+l.shade+' n'+Math.min(i,2)+'"><button class="bmain" '+haDo('person',p.id)+'><b>'+esc(haName(p))+'</b><small>'+esc(text)+'</small></button>'+
   (ask?'<button class="bact" '+haDo('ask',ask.plan.id)+'>Answer</button>':l.act?'<button class="bact" '+haDo(l.go,p.id)+'>'+l.act+'</button>':'')+'</div>'}).join('');
 return h+'<div class="scalew"><button class="scale" '+haDo('scan','')+'>Step on the scale'+ic('right',22)+'</button></div>'}

/* ---------- Growing up: a door frame with marks ---------- */
function haHeights(p){var o={};hxRows(p.id,'height').forEach(function(r){if(r.d<=haToday())o[r.d]=r.v});return Object.keys(o).sort().map(function(d){return {d:d,v:o[d]}})}
function haMon(d){var y=d.slice(0,4)!==haToday().slice(0,4);return HASHORT[+d.slice(5,7)-1]+(y?' '+d.slice(0,4):'')}
function haRuler(tall){
 var kids=haPeople().filter(haKid),list=kids.map(function(p){return {p:p,h:haHeights(p)}}).filter(function(x){return x.h.length});
 if(!list.length)return '<p class="empty gpad">No height recorded yet. Tap Measure today.</p>';
 list.sort(function(a,b){return b.h[b.h.length-1].v-a.h[a.h.length-1].v});
 var vals=[];list.forEach(function(x){x.h.slice(-6).forEach(function(r){vals.push(r.v)})});
 var lo=Math.floor(Math.min.apply(null,vals))-6,hi=Math.ceil(Math.max.apply(null,vals))+3;if(hi-lo<20)lo=hi-20;
 var H=tall?Math.max(360,Math.min(560,innerHeight-300)):Math.max(230,Math.min(470,innerHeight-374-48*(list.length-1))),y=function(v){return H-(v-lo)/(hi-lo)*H};
 var s='<span class="post" style="height:'+(H+40)+'px"></span>',c;
 for(c=Math.ceil(lo);c<=hi;c++){var ten=c%10===0,five=c%5===0;
  s+='<span class="tick'+(ten?' ten':five?' five':'')+'" style="top:'+y(c).toFixed(1)+'px"></span>'+(ten?'<span class="num" style="top:'+(y(c)-21).toFixed(1)+'px">'+c+'</span>':'')}
 list.slice(0,2).forEach(function(x,i){
  var side=i?'r':'l',last=x.h[x.h.length-1],cy=y(last.v),placed=cy;
  s+='<span class="now '+side+'" style="top:'+(cy-1.2).toFixed(1)+'px"></span><span class="cur '+side+'" style="top:'+(cy-69).toFixed(1)+'px"><b>'+esc(haName(x.p))+'</b><strong>'+hxFmt(last.v,1)+' cm</strong></span>';
  x.h.slice(0,-1).reverse().forEach(function(r){var my=y(r.v);if(my>H||my-placed<(placed===cy?14:16))return;placed=my;
   s+='<span class="mark '+side+'" style="top:'+my.toFixed(1)+'px"></span><span class="ml '+side+'" style="top:'+(my-10).toFixed(1)+'px">'+haMon(r.d)+' '+hxFmt(r.v,1)+'</span>'})});
 var label='Height marks. '+list.map(function(x){var l=x.h[x.h.length-1];return haName(x.p)+' '+hxFmt(l.v,1)+' cm on '+haDate(l.d)}).join(', ')+'.';
 return '<div class="ruler" role="img" aria-label="'+esc(label)+'" style="height:'+H+'px">'+s+'</div>'}
function haGrowText(){
 return haPeople().filter(haKid).map(function(p){
  var h=haHeights(p),n=haName(p);if(!h.length)return n+' has no height recorded yet.';
  var l=h[h.length-1],month=function(d){return HPM[+d.slice(5,7)-1]+(d.slice(0,4)!==l.d.slice(0,4)?' '+d.slice(0,4):'')},s;
  if(h.length<2)s=n+' has one height so far, from '+month(l.d)+'.';
  else{var from=h.slice(0,-1).filter(function(r){return hxDays(r.d,l.d)<=366})[0]||h[h.length-2],df=l.v-from.v;
   s=df>=0?n+' grew '+hxFmt(df,1)+' cm since '+month(from.d)+'.':n+' measured '+hxFmt(l.v,1)+' cm, and '+hxFmt(from.v,1)+' cm in '+month(from.d)+'. Measure again to be sure.'}
  var k=hxKid(p,null,l.v,l.d);if(k.hmed!=null)s+=' The WHO middle at '+haHis(p)+' age is '+hxFmt(k.hmed,0)+'.';
  return s}).map(function(s){return '<p>'+esc(s)+'</p>'}).join('')}
function haGrowth(){return haBack('Growing up','family','<button class="ulink" '+haDo('measure','')+'>Measure today</button>')+'<div class="gbox">'+haRuler(wide())+'<div class="gtext">'+haGrowText()+'</div></div>'}

/* ---------- one person ---------- */
function haPlanRow(pl){
 var off=String(pl.off)==='1',e=off?null:haEntry(pl.id),kind=hpPlanKind(pl);
 var when=off?(!+pl.every&&pl.last?'Done '+haDate(pl.last):'Turned off'):e?haCap(hpWhen(e,haToday())):'';
 var sub=[haEvery(pl)+(pl.note===HPUSUAL?', usual interval':''),!kind&&!off?'from the doctor':'',pl.last?'last '+haDate(pl.last):off?'':'not recorded yet'].filter(Boolean).join(', ');
 return '<li class="'+(off?'off':'')+'"><button class="prow2" '+haDo('plan',pl.id)+'><span><b>'+esc(haWhat(pl))+'</b><small>'+esc(sub)+'</small></span><em>'+esc(when)+'</em></button></li>'}
function haPerson(p){
 var a=hxAssess(p),l=haLast(p),kid=haKid(p),plans=haPlans(p.id);
 var h=haBack('Family','family','')+'<section class="top c-'+l.shade+'"><h2 class="name mid">'+esc(haName(p))+'</h2><p>'+esc(haAge(p)+', born '+haDate(p.dob))+'</p><p>'+esc(l.text)+'</p><div class="row">'+
  (kid?haBtn('Growing up','line','view','growth')+haBtn('Measure','line','measure',p.id):haBtn('New scan','line','scan',p.id))+haBtn('For the doctor','fill','doctor',p.id)+'</div></section>';
 h+='<section class="sec"><h2>Plan</h2>'+(plans.length?'<ul>'+plans.map(haPlanRow).join('')+'</ul><p class="small">Usual intervals are a starting point. Your doctor decides.</p>':'<p class="empty">The plan is made once your Sheet has loaded.</p>')+'</section>';
 if(a.F.length)h+='<section class="sec"><h2>Latest numbers</h2><ul>'+a.F.map(function(f){return '<li><span><b>'+esc(f.k)+'</b><small>'+esc([haDate(f.d),f.note].filter(Boolean).join('. '))+'</small></span>'+(f.st&&f.st!=='info'?hxChip(f.st,f.st==='ok'?'OK':f.st==='watch'?'Watch':'Flag'):'')+'<strong>'+esc(f.v)+'</strong></li>'}).join('')+'</ul></section>';
 if(a.FL.length)h+='<section class="sec"><h2>What the numbers say</h2>'+a.FL.map(function(f){return '<div class="hx-flag">'+hxChip(f.st,f.st==='ok'?'OK':f.st==='watch'?'Watch':f.st==='high'?'Flag':'Note')+'<p>'+esc(f.txt)+'</p></div>'}).join('')+'<p class="small">Screening aid only. Decisions belong with the doctor.</p></section>';
 h+='<div class="sec">';
 if(kid){h+=hxPuberty(p);
  var gb=hxGrowth(p,'b'),gh=hxGrowth(p,'h');if(gb||gh)h+=haFold('charts','WHO growth charts',(gb?'<h3>BMI for age</h3>'+gb:'')+(gh?'<h3>Height for age</h3>'+gh+hxVelocity(p):'')+'<p class="small">Lines show -2, -1, median, +1 and +2 SD. The blue line is '+esc(haName(p))+'.</p>')}
 var bm=hxBmiSeries(p.id),tr=bm.length?'<h3>BMI</h3>'+hxSpark(bm,'',1):'';
 ['weight','height','bodyfat','muscle','visceral','bodyage','rm'].forEach(function(k){var r=hxRows(p.id,k);if(r.length)tr+='<h3>'+HM[k][0]+'</h3>'+hxSpark(r,HM[k][1],k==='bodyage'||k==='rm'?0:1)});
 if(tr)h+=haFold('trends','Trends',tr);
 var lg=HL.filter(function(r){return r.pid===p.id}).sort(function(x,y){return x.date<y.date?1:x.date>y.date?-1:0});
 if(lg.length)h+=haFold('history','All entries, '+lg.length,lg.map(function(r){var m=HM[r.metric]||[r.metric,r.unit||''];return '<div class="hx-log'+(r.void==='1'?' void':'')+'"><span><b>'+esc(m[0]+' '+r.value+' '+(r.unit||m[1]))+'</b><small>'+esc([haDate(r.date),r.src].filter(Boolean).join(', '))+'</small></span>'+(r.void==='1'?'<small>marked wrong</small>':'<button class="chip" data-hx="void:'+esc(r.id)+'" aria-label="Mark '+esc(m[0])+' wrong">Wrong?</button>')+'</div>'}).join('')+'<p class="small">Nothing is deleted. A wrong entry is only left out of the numbers.</p>');
 return h+'<div class="row">'+haBtn('Copy summary','line','summary',p.id)+haBtn('Visits','line','visits',p.id)+'</div></div>'}
function haFold(key,title,body){return '<details data-fold="'+key+'"'+(HA.open[key]?' open':'')+'><summary>'+esc(title)+'</summary>'+body+'</details>'}

/* ---------- Visits ---------- */
function haVisitsOf(pid){return HV.filter(function(v){return v.pid===pid}).sort(function(x,y){return x.date<y.date?1:-1})}
function haVisits(p){
 var t=haToday(),vs=haVisitsOf(p.id),dot=function(s){s=String(s).trim();return /[.?]$/.test(s)?s:s+'.'};
 return haStrip('Visits','','c-page')+'<div class="sec">'+haChips(haPeople(),p.id,'visits')+'<div class="row">'+haBtn('For the doctor','fill','doctor',p.id)+haBtn('Add a visit','line','visit',p.id)+'</div>'+
  (vs.length?'<ul class="visits">'+vs.map(function(v){var who=[v.doctor,v.spec].filter(Boolean).join(', ')+(v.place?' at '+v.place:'');
   return '<li><h3>'+esc(haDate(v.date))+'</h3>'+(who?'<p class="small">'+esc(dot(who))+'</p>':'')+(v.reason?'<p>'+esc(dot(v.reason))+'</p>':'')+(v.findings?'<p>'+esc(dot(v.findings))+'</p>':'')+
    (v.fu||v.fudate?'<p>'+esc(dot('Follow-up'+(v.fu?': '+v.fu:'')+(v.fudate?', by '+haDate(v.fudate):'')))+(v.fudone==='1'?' Done.':'')+'</p>':'')+
    (v.fu&&v.fudone!=='1'&&v.fudate&&v.fudate<=t?'<button class="chip" data-hx="fudone:'+esc(v.id)+'">Mark follow-up done</button>':'')+'</li>'}).join('')+'</ul>':'<p class="empty">No visits yet.</p>')+'</div>'}

/* ---------- For the doctor ---------- */
var HAORD=['myopia SE R','myopia SE L','axial length R','axial length L','eye pressure R','eye pressure L','PD','height','weight'];
function haLabel(m){var x=/^(myopia SE|axial length|eye pressure) (R|L)$/.exec(m);if(x)return (x[2]==='R'?'Right':'Left')+' eye'+(x[1]==='axial length'?' length':x[1]==='eye pressure'?' pressure':'');return m==='PD'?'Pupil distance':HM[m]?HM[m][0]:m}
function haVal(m,r){var v=String(r.value);if(/^myopia/.test(m)&&!isNaN(hxNum(v)))return hxNum(v).toFixed(2).replace('-','−');var u=r.unit||(HM[m]?HM[m][1]:'');return v.replace(/^-/,'−')+(u==='%'?'%':u?' '+u:'')}
function haSpecs(pid){var seen={},o=[];haVisitsOf(pid).forEach(function(v){var s=String(v.spec||'').trim(),k=s.toLowerCase();if(!seen[k]){seen[k]=1;o.push(s)}});return o}
/* which specialty the page is about: the one picked, else the next appointment's kind, else the latest visit */
function haSpec(pid){var all=haSpecs(pid);if(HA.spec!=null&&all.indexOf(HA.spec)>-1)return HA.spec;
 var d=haDue(),e=d.now.concat(d.soon,d.later).filter(function(x){return x.plan.pid===pid&&x.kind&&!hpHome(x)&&(x.state==='booked'||x.state==='ask')})[0];
 if(e){var m=all.filter(function(s){return hpKind(s)===e.kind})[0];if(m!=null)return m}
 return all.length?all[0]:null}
function haSince(p,spec){
 var t=haToday(),vs=haVisitsOf(p.id).filter(function(v){return spec!=null&&String(v.spec||'').trim()===spec}),kind=vs.length?hpVisitKind(vs[0]):'',dates=vs.map(function(v){return v.date});
 var rows=HL.filter(function(r){return r.pid===p.id&&r.void!=='1'&&r.date<=t}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:0}),by={};
 rows.forEach(function(r){(by[r.metric]=by[r.metric]||[]).push(r)});
 var keys=Object.keys(by).filter(function(m){return kind==='eyes'?HAEYE.test(m):m==='height'||m==='weight'||by[m].some(function(r){return dates.indexOf(r.date)>-1})});
 var pos=function(m){var i=HAORD.indexOf(m);return i<0?99:i};keys.sort(function(a,b){return pos(a)-pos(b)});
 var title=spec==null?'Latest numbers':kind==='eyes'?'Since the last eye check':kind==='dentist'?'Since the last dentist visit':kind==='checkup'?'Since the last checkup':spec?'Since the last '+spec.toLowerCase()+' visit':'Since the last visit';
 return {title:title,last:vs[0],rows:keys.map(function(m){var a=by[m],n=a[a.length-1],prev=a.filter(function(r){return r.date<n.date}).pop();
  return {label:haLabel(m),now:haVal(m,n),was:prev?'was '+haVal(m,prev):'first record'}})}}
function haTakes(p){return [p.meds,p.allergies?'Allergies: '+p.allergies:'',p.notes||p.note].filter(Boolean).join('. ')}
function haAsks(pid){return HQA.filter(function(q){return q.pid===pid&&String(q.done)!=='1'})}
function haStats(p){var h=hxLast(p.id,'height'),w=hxLast(p.id,'weight');return [haAge(p),h?hxFmt(h.v,1)+' cm':'',w?hxFmt(w.v,1)+' kg':''].filter(Boolean).join(', ')}
function haDoctor(p){
 var spec=haSpec(p.id),s=haSince(p,spec),specs=haSpecs(p.id),takes=haTakes(p),qs=haAsks(p.id);
 var days=s.last?hxDays(s.last.date,haToday()):null;
 var h='<div class="doc c-'+(days==null?'eve':hpShade(days))+'"><header class="strip back"><div><button class="backb" '+haDo('view','visits')+'>'+ic('left',22)+'<h1>For the doctor</h1></button></div><button class="ulink" '+haDo('pdf')+'>Save as PDF</button></header><section class="top"><h2 class="name mid">'+esc(p.id===haMe()?hxShort(p):haName(p))+'</h2><p>'+esc(haStats(p))+'</p></section></div><div class="docbody">';
 if(specs.length>1)h+='<div class="chips specs" role="group" aria-label="Which doctor">'+specs.map(function(x){return '<button class="chip" aria-pressed="'+(x===spec)+'" '+haDo('spec',x)+'>'+esc(x||'Other')+'</button>'}).join('')+'</div>';
 h+='<section><h3>'+esc(s.title)+'</h3>'+(s.rows.length?'<dl>'+s.rows.map(function(r){return '<div><dt>'+esc(r.label)+'</dt><dd>'+esc(r.now)+'</dd><dd>'+esc(r.was)+'</dd></div>'}).join('')+'</dl>'
  :'<p>'+esc(s.last?[haDate(s.last.date),s.last.reason,s.last.findings].filter(Boolean).join('. '):'Nothing recorded yet.')+'</p>')+'</section>';
 if(takes)h+='<section><h3>Takes now</h3><p>'+esc(takes)+'</p></section>';
 h+='<section><h3>You wanted to ask</h3>'+qs.map(function(q){return '<button class="ask" '+haDo('qedit',q.id)+'>'+esc(q.text)+'</button>'}).join('')+'<button class="text noprint" '+haDo('qadd',p.id)+'>Add a question</button></section>';
 return h+'<div class="row noprint"><button class="pill fill tall" '+haDo('note',p.id)+'>Note what the doctor said</button></div><button class="text wide noprint" '+haDo('copydoc',p.id)+'>Copy summary</button></div>'}
function haDocText(p){
 var spec=haSpec(p.id),s=haSince(p,spec),takes=haTakes(p),qs=haAsks(p.id),L=[s.title.toUpperCase()];
 s.rows.forEach(function(r){L.push('- '+r.label+': '+r.now+', '+r.was)});
 if(takes)L.push('','TAKES NOW',takes);
 if(qs.length){L.push('','QUESTIONS');qs.forEach(function(q){L.push('- '+q.text)})}
 return hxSummary(p)+'\n\n'+L.join('\n')}

/* ---------- Vaccines: read only, the Sheet is the master ---------- */
function haVaccines(p){
 var rows=HX.filter(function(r){return r.pid===p.id}),order=[],by={};
 rows.forEach(function(r){if(!by[r.vaccine]){by[r.vaccine]=[];order.push(r.vaccine)}by[r.vaccine].push(r)});
 var flag=function(r){return String(r.check)==='1'},chk=rows.filter(flag).length,given=rows.filter(function(r){return r.date}).length;
 order.sort(function(a,b){return by[b].some(flag)-by[a].some(flag)});
 return haStrip('Vaccines','','c-page')+'<div class="sec">'+haChips(haPeople(),p.id,'vax')+(rows.length?'<p class="count">'+given+' doses recorded'+(chk?', '+chk+' to check against the book':'')+'.</p>'+order.map(function(v){
   return '<div class="vax"><h3>'+esc(v)+'</h3>'+by[v].map(function(r){return '<p>'+(r.dose?'<small>'+esc(r.dose)+'</small> ':'')+esc(r.date?haDate(r.date):r.raw?'not clear':'none recorded')+(flag(r)?' '+hxChip('watch','Check book'):'')+(r.note?' <small>'+esc(r.note)+'</small>':'')+'</p>'}).join('')+'</div>'}).join('')+'<p class="small">Copied from the immunization book. Dates marked Check book were hard to read.</p>':'<p class="empty">No vaccine records yet.</p>')+'</div>'}

/* ---------- New scan and Measure: one number at a time ---------- */
function haSteps(s){var p=haP(s.pid);if(s.mode==='measure')return ['height'];
 if(haKid(p))return ['weight','height'].concat(s.fat?['bodyfat']:[]);
 return (hxLast(p.id,'height')?[]:['height']).concat(['weight','bodyfat','visceral','muscle','rm','bodyage'])}
function haStart(mode,pid){
 var list=haPeople().filter(mode==='measure'?haKid:function(){return true});
 if(!list.length){toast(mode==='measure'?'No child in the list yet':'No family profiles yet');return}
 if(!list.some(function(p){return p.id===pid}))pid=list[0].id;
 HA.scan={mode:mode,pid:pid,i:0,val:{},typed:'',date:haToday(),fat:false,warn:'',ok:''};render();SC.scrollTop=0}
function haScan(){
 var s=HA.scan,p=haP(s.pid),steps=haSteps(s),k=steps[s.i],u=HM[k][1],last=hxLast(p.id,k),next=steps[s.i+1],age=hpAge(p.dob,haToday()),list=haPeople().filter(s.mode==='measure'?haKid:function(){return true});
 var sure=s.ok&&s.ok===k+':'+s.typed;
 return '<div class="scan c-morn"><header class="strip"><div><h1>'+(s.mode==='measure'?'Measure today':'New scan')+'</h1></div><button class="text" '+haDo('cancel')+'>Cancel</button></header><div class="sbody">'+haChips(list,p.id,'swho')+
  '<p class="metric">'+esc(HM[k][0])+'</p><p class="big-n'+(s.typed?'':' ph')+'"><span aria-live="polite">'+esc(s.typed||'0')+'</span><em>'+esc(u)+'</em></p>'+
  '<p class="last">'+(last?'Last time '+hxFmt(last.v,1):'No number from before')+'</p>'+
  (s.warn?'<p class="warn" role="alert">'+esc(s.warn)+'</p>':'')+
  '<button class="pill fill tall" '+haDo('next')+'>'+(sure?'Yes, '+esc(s.typed)+' is right':next?'Next, '+esc(HM[next][0].toLowerCase()):'Save')+'</button>'+
  '<div class="prog" aria-label="Number '+(s.i+1)+' of '+steps.length+'">'+steps.map(function(x,i){return '<span class="'+(i<=s.i?'on':'')+'"></span>'}).join('')+'</div>'+
  '<div class="steps"><button class="text" '+haDo('back')+(s.i?'':' disabled')+'>Back</button><input type="date" aria-label="Date of the scan" id="sdate" value="'+s.date+'" max="'+haToday()+'"><button class="text" '+haDo('skip')+'>Skip</button></div>'+
  (s.mode==='scan'&&age<18?(age>=10?'<button class="text wide" aria-pressed="'+s.fat+'" '+haDo('fat')+'>'+(s.fat?'Leave out body fat':'Add body fat too')+'</button>':'<p class="small">Under age 10 the scale shows only weight and BMI.</p>'):'')+
  '<div class="keys">'+['1','2','3','4','5','6','7','8','9','.','0','del'].map(function(x){return '<button '+haDo('key',x)+(x==='del'?' aria-label="Delete">⌫':x==='.'?' aria-label="Decimal point">.':'>'+x)+'</button>'}).join('')+'</div></div></div>'}
function haKey(k){var s=HA.scan;if(k==='del')s.typed=s.typed.slice(0,-1);else if(k==='.'){if(s.typed.indexOf('.')<0)s.typed=(s.typed||'0')+'.'}else if(s.typed.replace('.','').length<5)s.typed=(s.typed==='0'?'':s.typed)+k;s.warn='';s.ok='';render(true)}
function haStep(d,keep){
 var s=HA.scan,steps=haSteps(s),k=steps[s.i];if(!keep)delete s.val[k];
 s.i+=d;s.warn='';s.ok='';
 if(s.i>=steps.length){haSaveScan();return}
 s.typed=s.val[steps[s.i]]||'';render(true)}
function haNext(){
 var s=HA.scan,k=haSteps(s)[s.i],last=hxLast(s.pid,k),c=hpCheck(k,s.typed,last?+hxFmt(last.v,1):null,HRANGE[k],HM[k][1]);
 if(c&&(c.out||s.ok!==k+':'+s.typed)){s.warn=c.msg;s.ok=c.out?'':k+':'+s.typed;render(true);return}
 s.val[k]=String(parseFloat(s.typed));haStep(1,true)}
function haSaveScan(){
 var s=HA.scan,p=haP(s.pid),keys=haSteps(s).filter(function(k){return s.val[k]!=null}),g='g'+Date.now().toString(36);
 if(!keys.length){HA.scan=null;render();toast('Nothing to save');return}
 if(!s.date||s.date>haToday()){s.i=0;s.typed=s.val[haSteps(s)[0]]||'';s.warn='Pick a date that is not in the future.';render();return}
 keys.forEach(function(k,i){HL.push({id:g+i+Math.random().toString(36).slice(2,5),date:s.date,pid:p.id,src:s.mode==='scan'?'Omron':'Home',metric:k,value:s.val[k],unit:HM[k][1],note:'',grp:g,void:''})});
 var sv=saveX('healthlog');HA.scan=null;haptic(true);render();if(sv!==0)toast('Saved '+keys.length+' number'+(keys.length>1?'s':'')+' for '+hxShort(p))}

/* ---------- sheets ---------- */
function haSheet(title,body,close){var s=sheet('<div class="shead"><h3>'+esc(title)+'</h3><button class="text" data-close="1">'+(close||'Cancel')+'</button></div>'+body);s.querySelector('.sheet').setAttribute('aria-label',title);return s}
function haField(label,id,type,value,extra){return '<label class="hx-f"><span>'+label+'</span><input type="'+type+'" id="'+id+'" value="'+esc(value||'')+'" autocomplete="off"'+(extra||'')+'></label>'}
function haTitle(pl){var p=haP(pl.pid),w=haWhat(pl);return hxShort(p)+', '+(hpPlanKind(pl)?w.toLowerCase():w)}
function haPick(id){
 var pl=HPL.filter(function(x){return x.id===id})[0];if(!pl)return;var t=haToday();
 var s=haSheet('Pick a date',  '<p class="small">'+esc(haTitle(pl))+'</p>'+haField('Date','pd','date',pl.booked,' min="'+t+'"')+haField('Place','pp','text',pl.place)+'<p class="flag" role="alert" hidden></p><button class="pill fill tall">Save date</button>');
 s.querySelector('.pill').onclick=function(){
  var d=s.querySelector('#pd').value,er=s.querySelector('.flag');if(!d||d<t){er.textContent='Pick a date from today on.';er.hidden=false;return}
  var sv=haSetPlan(id,{booked:d,place:s.querySelector('#pp').value.trim(),off:''});s.remove();render(true);haCalendar(id,d,sv)}}
function haCalendar(id,date,sv){
 var pl=HPL.filter(function(x){return x.id===id})[0];if(!pl)return;var what=haWhat(pl),title='Checkup '+hxShort(haP(pl.pid))+', '+(hpPlanKind(pl)?what.toLowerCase():what);
 var s=haSheet('Booked for '+haDate(date),(sv===0?'<p class="small">Saved on this device. It goes to the Sheet when it has loaded.</p>':'')+haField('Time','ct','time','09:00')+'<p class="flag" role="alert" hidden></p><button class="pill fill tall">Put it on my calendar</button>','Done');
 s.querySelector('.pill').onclick=function(){
  var btn=this,tm=s.querySelector('#ct').value,er=s.querySelector('.flag'),fail=function(m){btn.disabled=false;btn.textContent='Put it on my calendar';er.textContent=m;er.hidden=false};
  if(!tm){fail('Pick a time first.');return}
  er.hidden=true;btn.disabled=true;btn.textContent='Adding...';
  postAct({action:'event',title:title,date:date,time:tm,minutes:120}).then(function(j){
   if(j.ok){s.remove();toast('On the calendar, 2 hours');haptic(true)}else fail(j.error==='token'?'Could not add: the secret code does not match.':j.error==='server'&&j.message?'Could not add to the calendar: '+String(j.message).slice(0,120):'Could not add to the calendar. The Apps Script may need the latest version.')})
  .catch(function(){fail('Could not add to the calendar. Check your connection and try again.')})}}
function haPlanSheet(id){
 var pl=HPL.filter(function(x){return x.id===id})[0];if(!pl)return;var off=String(pl.off)==='1',t=haToday();
 var s=haSheet(haWhat(pl),'<p class="small">'+esc(hxShort(haP(pl.pid))+(pl.note?'. '+pl.note:''))+'</p>'+haField('Every how many months (0 for once)','ev','number',pl.every,' min="0" max="60" inputmode="numeric"')+haField('Next date','nx','date',pl.next)+haField('Place','pp','text',pl.place)+
  '<p class="flag" role="alert" hidden></p><button class="pill fill tall" data-p="save">Save</button><div class="row">'+(off?'<button class="pill line" data-p="on">Turn on</button>':'<button class="pill line" data-p="pick">'+(pl.booked?'Change date':'Pick a date')+'</button><button class="pill line" data-p="done">Done today</button><button class="pill line" data-p="off">Turn off</button>')+(pl.booked?'<button class="pill line" data-p="unbook">Clear booked date</button>':'')+'</div>','Close');
 s.addEventListener('click',function(e){var b=e.target.closest('[data-p]');if(!b)return;var a=b.dataset.p,er=s.querySelector('.flag'),sv;
  if(a==='pick'){s.remove();haPick(id);return}
  if(a==='save'){var n=s.querySelector('#ev').value,nx=s.querySelector('#nx').value;
   if(!/^\d+$/.test(n)||+n>60){er.textContent='Months should be a whole number from 0 to 60.';er.hidden=false;return}
   if(!nx){er.textContent='Pick the next date.';er.hidden=false;return}
   sv=haSetPlan(id,{every:n,next:nx,place:s.querySelector('#pp').value.trim(),note:n!==String(pl.every)&&pl.note===HPUSUAL?'':pl.note})}
  else if(a==='done')sv=haSetPlan(id,hpDone(pl,t));
  else sv=haSetPlan(id,a==='unbook'?{booked:''}:{off:a==='off'?'1':''});
  s.remove();render(true);if(sv!==0)toast('Saved')})}
/* a booked date passed and the answer is yes */
function haYes(id){
 var pl=HPL.filter(function(x){return x.id===id})[0];if(!pl)return;var p=haP(pl.pid),k=hpPlanKind(pl);
 if(k==='scan'){haStart('scan',p.id);return}
 if(k==='height'){haStart('measure',p.id);return}
 HA.pending={id:id,ids:HV.map(function(v){return v.id})};
 haVisitForm(p,{vd:pl.booked<=haToday()?pl.booked:'',vsp:{dentist:'Dentist',eyes:'Eye doctor',checkup:'General checkup'}[k]||'',vpl:pl.place,vre:haWhat(pl)})}
/* HQ's own forms (visit, checkup or labs, puberty note), with a way out and anything already known filled in */
function haForm(fn){fn();var all=FR.querySelectorAll('.sheet-bg'),s=all[all.length-1],h=s.querySelector('h3'),row=document.createElement('div');row.className='shead';h.parentNode.insertBefore(row,h);row.appendChild(h);row.insertAdjacentHTML('beforeend','<button class="text" data-close="1">Cancel</button>');return s}
function haVisitForm(p,pre){var s=haForm(function(){hxVisitForm(p)});Object.keys(pre||{}).forEach(function(k){if(pre[k])s.querySelector('#'+k).value=pre[k]});return s}
function haPlus(){
 var s=haSheet('Add',[['A scan','scan'],['A height','measure'],['A doctor visit','visit'],['Checkup or lab numbers','labs']].map(function(x){return '<button class="big" '+haDo(x[1],HA.pid)+'><b>'+x[0]+'</b></button>'}).join(''))}
function haAskWho(title,a){haSheet(title,haPeople().map(function(p){return '<button class="big" '+haDo(a,p.id)+'><b>'+esc(haName(p))+'</b></button>'}).join(''))}
function haQuestion(pid,q){
 var s=haSheet(q?'Question':'Add a question',haField('What you want to ask','qt','text',q&&q.text)+'<button class="pill fill tall" data-q="save">Save</button>'+(q?'<button class="text wide" data-q="done">Remove it</button>':''));
 s.addEventListener('click',function(e){var b=e.target.closest('[data-q]');if(!b)return;var v=s.querySelector('#qt').value.trim(),sv;
  if(b.dataset.q==='done')q.done='1';else{if(!v){toast('Write the question first');return}if(q)q.text=v;else HQA.push({id:'q'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),pid:pid,text:v,done:''})}
  sv=saveX('healthasks');s.remove();render(true);if(sv!==0)toast('Saved')})}
function haSummary(text){
 var s=haSheet('Summary for a doctor','<p class="small">Plain text. Copy it and send it or show it at any clinic.</p><textarea id="hxt" rows="12" readonly aria-label="Summary"></textarea><button class="pill fill tall">Copy</button>','Close'),ta=s.querySelector('#hxt');ta.value=text;
 s.querySelector('.pill').onclick=function(){var no=function(){ta.focus();ta.select();toast('Could not copy. The text is selected, use Copy in the menu')};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(function(){toast('Copied')},no);else no()}}
function haPrint(){
 var seen=false,f=function(){seen=true};addEventListener('beforeprint',f,{once:true});
 try{window.print()}catch(e){}
 setTimeout(function(){removeEventListener('beforeprint',f);if(!seen)toast('This device did not open printing. Use Copy summary instead')},1200)}

/* ---------- shell ---------- */
function haNav(){
 var cur=HA.view==='visits'||HA.view==='doctor'?'visits':HA.view==='vaccines'?'vaccines':'family';
 $('#nav').innerHTML=haHq().replace('class="hq"','class="hq railhq"')+'<div>'+[['family','Family'],['visits','Visits'],['vaccines','Vaccines']].map(function(x){return '<button class="tab"'+(cur===x[0]?' aria-current="page"':'')+' '+haDo('view',x[0])+'>'+x[1]+'</button>'}).join('')+'</div><button class="cam" '+haDo('plus')+' aria-label="Add a scan, height or visit">'+HAPLUS+'</button>'}
function haErr(){var m=syncMsg();return /^Secret code/.test(m)?'<div class="banner" role="alert"><p>'+esc(m)+'</p><button '+haDo('connect')+'>Enter the connection again</button></div>':''}
/* HQ's health forms and the sync call render(true) after a save or a read */
function render(keep){
 if(!CFG.url){haConnect();return}
 var a=$('#app'),two=FR.offsetWidth>=1000,rail=wide();haSync();
 var act=document.activeElement,fk=act&&act.dataset&&act.dataset.do?'[data-do="'+act.dataset.do+'"]'+(act.dataset.v!=null?'[data-v="'+CSS.escape(act.dataset.v)+'"]':''):'';
 var col=a.querySelector('.col'),top=col?col.scrollTop:0,y=SC.scrollTop;
 FR.classList.remove('setup');FR.classList.toggle('rail',rail);FR.classList.toggle('scanning',!!HA.scan);FR.classList.toggle('person',HA.view==='doctor');
 var list=haPeople(),p=haP(HA.pid)||list[0],h;
 if(HA.scan&&!haP(HA.scan.pid))HA.scan=null;
 a.className='';
 if(!list.length){var m=syncMsg();h=haStrip('Family health','','c-dawn')+haErr()+'<section class="sec"><h2>'+(HA.busy?'Loading your family’s records':m?'Could not load the records':'No family profiles yet')+'</h2><p class="empty">'+(HA.busy?'This takes a moment.':m?esc(m):'They live in the Sheet tab healthpeople.')+'</p><button class="pill line sm" '+haDo('pull')+'>Try again</button></section>'}
 else if(HA.scan)h=haScan();
 else if(HA.view==='person'&&haP(HA.pid))h=haPerson(p);
 else if(HA.view==='growth')h=haGrowth();
 else if(HA.view==='visits'){HA.pid=p.id;h=haVisits(p)}
 else if(HA.view==='doctor'&&haP(HA.pid))h=haDoctor(p);
 else if(HA.view==='vaccines'){HA.pid=p.id;h=haVaccines(p)}
 else{HA.view='family';h=haFamily();
  var grow='<section class="side"><h2>Growing up</h2><button class="ulink" '+haDo('measure','')+'>Measure today</button>'+haRuler(true)+'<div class="gtext">'+haGrowText()+'</div></section>';
  if(two){a.className='two';h='<div class="split"><div class="col">'+haErr()+h+'</div><div class="col grow">'+grow+'</div></div>'}
  else h=haErr()+h+(rail?grow:'')}
 if(HA.view!=='family'&&!HA.scan&&list.length)h=haErr()+'<div class="page">'+h+'</div>';
 a.innerHTML=h;
 if(keep){if(a.querySelector('.col'))a.querySelector('.col').scrollTop=top;SC.scrollTop=y}
 if(HA.scan)$('#nav').innerHTML='';else haNav();
 if(keep&&fk){var f=FR.querySelector(fk);if(f&&!f.disabled)f.focus({preventScroll:true})}
 haFit();haTheme()}
/* long names shrink until they fit in two lines */
function haFit(){[].forEach.call(document.querySelectorAll('.name'),function(e){e.style.fontSize='';var s=parseFloat(getComputedStyle(e).fontSize);
 while(s>36&&(e.scrollWidth>e.clientWidth+1||e.offsetHeight>s*2.3)){s-=4;e.style.fontSize=s+'px'}})}
/* the colour under the status bar follows the top of the screen */
function haTheme(){var e=document.querySelector('.scan')||document.querySelector('.strip');if(!e)return;var c=getComputedStyle(e).backgroundColor;$('meta[name=theme-color]').content=c==='rgba(0, 0, 0, 0)'?getComputedStyle(document.body).backgroundColor:c}
function haView(v){HA.view=v;HA.scan=null;render();SC.scrollTop=0}
/* ---- first screen: connect to the same Sheet as HQ ---- */
function haConnect(){
 FR.classList.add('setup');$('#nav').innerHTML='';var a=$('#app');a.className='';
 a.innerHTML=haStrip('Family health','','c-dawn')+'<form class="connect" novalidate><h2>Connect Health</h2><p>Health reads the same Sheet as HQ. Both values are stored only on this device.</p><label for="su">Apps Script address</label><input id="su" type="url" placeholder="https://script.google.com/..." autocomplete="off" autocapitalize="off" value="'+esc(CFG.url)+'"><label for="st">Secret code</label><input id="st" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="'+esc(CFG.token)+'"><p class="flag" role="alert" hidden></p><button class="pill fill tall">Connect</button><p class="hint">In HQ: Find, Settings, Copy connection for another app. Then paste it into either field.</p></form>';
 var f=a.querySelector('form'),u=$('#su'),k=$('#st'),er=a.querySelector('.flag'),btn=f.querySelector('button'),err=function(m){er.textContent=m;er.hidden=!m};
 function fill(text){var c=saConnParse(text);if(!c)return false;u.value=c.url;k.value=c.token;err('');return true}
 [u,k].forEach(function(i){i.addEventListener('paste',function(e){if(fill((e.clipboardData||window.clipboardData).getData('text')))e.preventDefault()});i.addEventListener('input',function(){fill(i.value)})});
 f.onsubmit=function(e){e.preventDefault();var url=u.value.trim(),tok=k.value.trim();err('');
  if(!/^https?:\/\//.test(url)||!tok){err('Enter the address and code first');return}
  btn.disabled=true;btn.textContent='Connecting...';var fail=function(m){btn.disabled=false;btn.textContent='Connect';err(m)};
  fetch(url+'?token='+encodeURIComponent(tok)+'&name=tasks').then(function(r){return r.json()}).then(function(j){
   if(j.error)return fail(j.error==='token'?'Secret code does not match':'The Sheet answered with an error ('+j.error+'). Check the Apps Script deployment.');
   if(!Array.isArray(j.rows))return fail('That address did not answer like HQ\'s Apps Script. Check the address.');
   CFG={url:url,token:tok};try{localStorage.setItem('hq-sync',JSON.stringify(CFG))}catch(x){return fail('This device would not save the connection. Check that private browsing is off.')}
   SERR={};haptic(true);HA.busy=true;render();pullTasks(true)}).catch(function(){fail('Could not reach that address. Check it and your connection.')})};
 haTheme()}
FR.addEventListener('click',function(e){
 var hx=e.target.closest('[data-hx]');
 if(hx){var c=hx.dataset.hx;HSEL=HA.pid||'all';if(c==='pub')haForm(function(){hxAct(c)});else hxAct(c);return}
 var b=e.target.closest('[data-do]');if(!b||b.disabled)return;var a=b.dataset.do,v=b.dataset.v||'',s=HA.scan;
 if(a==='key'){haKey(v);return}
 if(a==='next'){haNext();return}
 if(a==='back'){haStep(-1,true);return}
 if(a==='skip'){haStep(1,false);return}
 if(a==='cancel'){HA.scan=null;render();return}
 if(a==='swho'){haStart(s.mode,v);return}
 if(a==='fat'){s.fat=!s.fat;if(!s.fat)delete s.val.bodyfat;s.i=Math.min(s.i,haSteps(s).length-1);s.typed=s.val[haSteps(s)[s.i]]||'';render(true);return}
 if(a==='connect'){haConnect();return}
 if(a==='pull'){SERR={};HA.busy=true;render();pullTasks(true);return}
 if(a==='view'){if(v==='visits'||v==='vaccines')HA.spec=null;haView(v);return}
 [].forEach.call(document.querySelectorAll('.sheet-bg'),function(x){x.remove()});
 if(a==='plus'){if(!haPeople().length){toast('The records have not loaded yet');return}haPlus();return}
 if(a==='person'){HA.pid=v;HA.open={};haView('person')}
 else if(a==='visits'){HA.pid=v;haView('visits')}
 else if(a==='vax'){HA.pid=v;haView('vaccines')}
 else if(a==='doctor'){HA.pid=v;HA.spec=null;haView('doctor')}
 else if(a==='spec'){HA.spec=v;render(true)}
 else if(a==='scan')haStart('scan',v||haMe());
 else if(a==='measure')haStart('measure',v);
 else if(a==='visit'){if(haP(v))haVisitForm(haP(v));else haAskWho('Whose visit?','visit')}
 else if(a==='labs'){if(haP(v))haForm(function(){hxCheckup(haP(v))});else haAskWho('Whose numbers?','labs')}
 else if(a==='note'){var sp=haSpec(v);haVisitForm(haP(v),{vsp:sp||'',vre:haAsks(v).length?'Questions asked':''})}
 else if(a==='pick')haPick(v);
 else if(a==='plan')haPlanSheet(v);
 else if(a==='yes')haYes(v);
 else if(a==='no'){var sv=haSetPlan(v,{booked:''});render(true);if(sv!==0)toast('Date cleared')}
 else if(a==='ask'){var pl=HPL.filter(function(x){return x.id===v})[0];if(pl){var n=haP(pl.pid);var sh=haSheet('Did '+(n.id===haMe()?'you':haName(n))+' go?','<p class="small">'+esc(haWhat(pl)+', booked for '+haDate(pl.booked))+'</p><button class="pill fill tall" '+haDo('yes',v)+'>Yes</button><button class="pill line tall" '+haDo('no',v)+'>No</button>')}}
 else if(a==='qadd')haQuestion(v);
 else if(a==='qedit'){var q=HQA.filter(function(x){return x.id===v})[0];if(q)haQuestion(q.pid,q)}
 else if(a==='copydoc')haSummary(haDocText(haP(v)));
 else if(a==='summary')haSummary(hxSummary(haP(v)));
 else if(a==='pdf')haPrint()});
FR.addEventListener('change',function(e){if(e.target.id==='sdate'&&HA.scan)HA.scan.date=e.target.value});
FR.addEventListener('toggle',function(e){var k=e.target.dataset&&e.target.dataset.fold;if(k)HA.open[k]=e.target.open},true);
/* a keyboard on the iPad types into the pad too */
document.addEventListener('keydown',function(e){
 var s=document.querySelector('.sheet-bg');if(s){if(e.key==='Escape')s.remove();return}
 if(!HA.scan||(e.target&&e.target.tagName==='INPUT')||e.metaKey||e.ctrlKey)return;
 if(/^[0-9]$/.test(e.key))haKey(e.key);else if(e.key==='.'||e.key===',')haKey('.');else if(e.key==='Backspace')haKey('del');else if(e.key==='Enter'){e.preventDefault();haNext()}else if(e.key==='Escape'){HA.scan=null;render()}});
/* theme as in HQ: the device, or the choice made in HQ */
(function(){var t='auto';try{t=localStorage.getItem('hq-theme')||'auto'}catch(e){}var m=window.matchMedia('(prefers-color-scheme: dark)');
 function set(){document.documentElement.dataset.theme=t==='auto'?(m.matches?'dark':'light'):t;haTheme()}set();if(m.addEventListener)m.addEventListener('change',set)})();
/* redraw when a sheet closes (a read may have arrived behind it) */
new MutationObserver(function(r){if(r.some(function(x){return [].some.call(x.removedNodes,function(n){return n.className&&/sheet-bg/.test(n.className)})})&&!document.querySelector('.sheet-bg')&&CFG.url)render(true)}).observe(FR,{childList:true});
var HAW=0;function haSize(){return FR.offsetWidth>=1000?2:wide()?1:0}
window.addEventListener('resize',function(){if(haSize()!==HAW&&CFG.url&&!document.querySelector('.sheet-bg')){HAW=haSize();render()}});
HAW=haSize();HA.busy=!!CFG.url;render();pullTasks(true);
if(document.fonts)document.fonts.ready.then(haFit);
document.addEventListener('visibilitychange',function(){if(document.hidden)return;
 if(Math.floor((Date.now()+7*36e5)/864e5)!==TD&&!document.querySelector('.sheet-bg')&&!HA.scan){location.reload();return}pullTasks()});
if('serviceWorker' in navigator&&location.protocol.indexOf('http')===0){
 var had=navigator.serviceWorker.controller;
 navigator.serviceWorker.register('../sw.js').catch(function(){});
 if(had)navigator.serviceWorker.addEventListener('controllerchange',function(){var d=document.createElement('button');d.className='toast act';d.textContent='A new version is ready. Reload';d.onclick=function(){location.reload()};FR.appendChild(d)});
 /* a notification tapped while Health is open belongs to HQ */
 navigator.serviceWorker.addEventListener('message',function(e){if(e.data&&e.data.hqgo)location.href='../?go='+encodeURIComponent(e.data.hqgo)})}
