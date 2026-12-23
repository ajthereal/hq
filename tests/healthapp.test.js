/* Health plan logic. All people and numbers here are invented. */
var fs=require('fs'),vm=require('vm'),path=require('path');
var read=function(f){return fs.readFileSync(path.join(__dirname,'..',f),'utf8')};
var ctx={console:console};vm.createContext(ctx);vm.runInContext(read('js/health-plan.js'),ctx);
var T='2026-03-10',plain=function(x){return JSON.parse(JSON.stringify(x))};
var P=[{id:'ana',dob:'1990-05-01',sex:'f'},{id:'bo',dob:'1988-02-02',sex:'m'},{id:'cil',dob:'2018-07-07',sex:'f'},{id:'dan',dob:'2021-01-15',sex:'m'}];
var V=[{id:'v1',pid:'cil',date:'2026-01-05',spec:'Ophthalmologist',fu:'Recheck',fudate:'2026-07-05',fudone:''},{id:'v2',pid:'bo',date:'2026-02-01',spec:'Skin doctor',fu:'Look again',fudate:'2026-04-01',fudone:''}];
var L=[{pid:'ana',date:'2026-02-20',metric:'weight',src:'Omron',void:''},{pid:'cil',date:'2025-11-01',metric:'height',src:'Home',void:''},{pid:'dan',date:'2026-03-01',metric:'height',src:'Home',void:'1'}];
var fill=function(){return plain(ctx.hpFill(P,V,L,T))},get=function(a,id){return a.filter(function(p){return p.id===id})[0]};

t('months are added without spilling into the next one',function(){eq([ctx.hpAddMonths('2026-01-31',1),ctx.hpAddMonths('2026-11-15',3),ctx.hpAge('2018-07-07','2026-07-06'),ctx.hpAge('2018-07-07','2026-07-07')],['2026-02-28','2027-02-15',7,8])});
t('first fill: who gets which plan',function(){
 var ids=fill().map(function(p){return p.id}).sort();
 eq(ids,['hp-ana-checkup','hp-ana-dentist','hp-ana-scan','hp-bo-checkup','hp-bo-dentist','hp-bo-fu-v2','hp-bo-scan','hp-cil-checkup','hp-cil-dentist','hp-cil-eyes','hp-cil-height','hp-dan-checkup','hp-dan-dentist','hp-dan-eyes','hp-dan-height'])});
t('a follow-up wins over the general plan of its kind',function(){
 var e=get(fill(),'hp-cil-eyes');eq([e.next,e.last,+e.every],['2026-07-05','2026-01-05',12]);eq(e.note.indexOf('Follow-up'),0);
 var o=get(fill(),'hp-bo-fu-v2');eq([o.what,o.every,o.next],['Look again',0,'2026-04-01'])});
t('records set the next date; the rest is spread one a week, children and checkups first',function(){
 var a=fill();eq([get(a,'hp-ana-scan').next,get(a,'hp-cil-height').next],['2026-03-20','2026-02-01']);
 var fresh=a.filter(function(p){return !p.last}).sort(function(x,y){return x.next<y.next?-1:1});
 eq(fresh.slice(0,4).map(function(p){return p.id.split('-')[2]}),['checkup','checkup','checkup','checkup']);
 eq(fresh.slice(0,2).map(function(p){return p.pid}).sort(),['cil','dan']);
 eq([fresh[0].next,fresh[1].next],['2026-03-17','2026-03-24']);
 eq(a.filter(function(p){return !p.last&&p.next<=T}).length,0,'nothing without a record starts as due')});
t('due: now, within 30 days, later',function(){
 var d=ctx.hpDue(fill(),V,L,T),n=function(a){return a.map(function(e){return e.plan.id})};
 eq(n(d.now),['hp-cil-height']);eq(n(d.soon).indexOf('hp-ana-scan')>-1,true);eq(n(d.later).indexOf('hp-cil-eyes')>-1,true);
 eq(d.soon.concat(d.later).filter(function(e){return e.plan.last===''})[0].state,'new');
 eq(ctx.hpWhen({state:'new',date:'2026-01-05'},T),'not recorded yet')});
t('a saved visit, scan or height moves the plan forward',function(){
 var a=fill(),v=V.concat({id:'v3',pid:'cil',date:'2026-03-09',spec:'Dentist'}),l=L.concat({pid:'cil',date:'2026-03-09',metric:'height',src:'Home',void:''},{pid:'bo',date:'2026-03-10',metric:'weight',src:'Omron',void:''});
 var m=ctx.hpMove(a,v,l,T),b=plain(m.plans);eq(m.changed,true);
 eq([get(b,'hp-cil-dentist').next,get(b,'hp-cil-height').next,get(b,'hp-bo-scan').next],['2026-09-09','2026-06-09','2026-04-10']);
 eq(ctx.hpMove(b,v,l,T).changed,false,'moving twice changes nothing')});
t('a new follow-up date from the doctor wins, a one-off turns off when done',function(){
 var a=fill(),v=V.concat({id:'v4',pid:'cil',date:'2026-03-09',spec:'Ophthalmologist',fu:'Again',fudate:'2026-05-09',fudone:''});
 eq(get(plain(ctx.hpMove(a,v,L,T).plans),'hp-cil-eyes').next,'2026-05-09');
 var done=V.map(function(x){return x.id==='v2'?Object.assign({},x,{fudone:'1'}):x});
 eq(get(plain(ctx.hpMove(a,done,L,T).plans),'hp-bo-fu-v2').off,'1');
 var more=V.concat({id:'v5',pid:'ana',date:'2026-03-10',spec:'Surgeon',fu:'Stitches',fudate:'2026-03-20',fudone:''});
 eq(get(plain(ctx.hpMove(a,more,L,T).plans),'hp-ana-fu-v5').next,'2026-03-20')});
t('booked flow: booked, then asked once the date has passed, cleared by the visit',function(){
 var a=fill().map(function(p){return p.id==='hp-cil-dentist'?Object.assign(p,{booked:'2026-03-12'}):p});
 var at=function(today,v){var d=ctx.hpDue(a,v||V,L,today);return d.now.concat(d.soon,d.later).filter(function(e){return e.plan.id==='hp-cil-dentist'})[0]};
 eq([at(T).state,ctx.hpWhen(at(T),T)],['booked','on 12 March']);eq(at('2026-03-12').state,'booked');eq(at('2026-03-13').state,'ask');
 var after=at('2026-03-13',V.concat({id:'v6',pid:'cil',date:'2026-03-12',spec:'Dentist'}));eq([after.state,after.date,after.plan.booked],['due','2026-09-12',''])});
t('done on a date, and turned off plans are left out',function(){
 var p=get(fill(),'hp-cil-checkup');eq(plain(ctx.hpDone(p,'2026-03-10')).next,'2027-03-10');
 var d=ctx.hpDue([Object.assign({},p,{off:'1'})],[],[],T);eq(d.now.length+d.soon.length+d.later.length,0)});
t('one line for HQ',function(){
 var e=function(kind,state,date){return {kind:kind,state:state,date:date,plan:{id:kind+state+date}}},one=function(a){var x=ctx.hpHq({now:a,soon:[],later:[]},T);return x&&x.plan.id};
 eq(one([e('scan','due','2026-03-12')]),null,'a home scan shows on the day');
 eq(one([e('scan','due','2026-03-10')]),'scandue2026-03-10');
 eq(one([e('dentist','booked','2026-03-20')]),null,'a booked date shows 7 days before');
 eq(one([e('dentist','new','2026-04-30')]),null);
 eq(one([e('scan','due','2026-03-10'),e('dentist','due','2026-03-30'),e('eyes','ask','2026-03-09')]),'eyesask2026-03-09')});
t('scan numbers: outside the range is stopped, far from last time is asked',function(){
 var r=[5,250];eq(ctx.hpCheck('weight','',60,r,'kg').out,true);eq(ctx.hpCheck('weight','700',60,r,'kg').out,true);
 eq(ctx.hpCheck('weight','75',57,r,'kg').msg,'Last time was 57. Is 75 right?');eq(ctx.hpCheck('weight','58',57,r,'kg'),null);
 eq(ctx.hpCheck('height','110',120,[50,230],'cm').out,false);eq(ctx.hpCheck('height','124',120,[50,230],'cm'),null);eq(ctx.hpCheck('weight','58',null,r,'kg'),null)});
t('colour and words for time since the last check',function(){
 eq([null,7,42,100,150,400].map(ctx.hpShade),['free','morn','noon','aft','eve','night']);eq([ctx.hpAgo(7),ctx.hpAgo(42),ctx.hpAgo(152)],['last week','6 weeks ago','5 months ago'])});
t('who is You',function(){eq([ctx.hpMe(P,T),ctx.hpMe(P.concat({id:'e',dob:'1960-01-01',sex:'m'}),T),ctx.hpMe([{id:'x',dob:'1990-01-01',me:'1'}],T)],['bo','','x'])});
t('health/host.js postAct matches HQ',function(){var s=read('js/ui.js'),i=s.indexOf('function postAct');eq(read('health/host.js').indexOf(s.slice(i,s.indexOf('\n',i)))>-1,true)});
