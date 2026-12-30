/* the pure rules of the Daylight look (js/day-logic.js). Made-up names only. */
var fs=require('fs'),path=require('path'),vm=require('vm');
var box={};vm.createContext(box);
['closer-logic','day-logic'].forEach(function(f){vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),box)});
/* objects from the vm have their own prototypes; compare them as plain data */
function plain(x){return JSON.parse(JSON.stringify(x))}
function ev(s,e,t,a){return {id:t,s:'2026-12-24 '+s,e:'2026-12-24 '+e,t:t,a:a||'',loc:''}}
function at(c){var p=c.split(':');return +p[0]*60+ +p[1]}
var DAY=[ev('08:00','09:00','Standup'),ev('10:00','12:00','TRME - Ana'),ev('12:00','14:00','RESET: Ben'),ev('16:00','18:00','Coffee - Cy'),ev('18:00','22:00','Dinner')];
function plan(c,rows){return box.dyPlan(rows||DAY,at(c))}

t('dyPlan: state, lead and hero through the day',function(){
 [['07:00','meet','In 1 hour','Standup'],['09:40','meet','In 20 minutes','TRME - Ana'],['11:59','meet','Now, until 12:00','TRME - Ana'],
  ['12:30','meet','Now, until 14:00','RESET: Ben'],['14:10','free','Nothing until 16:00',null],['17:30','meet','Now, until 18:00','Coffee - Cy'],
  ['21:30','close','',null],['01:00','close','',null]].forEach(function(c){
  var p=plan(c[0]);eq([p.state,p.lead,p.hero&&p.hero.ev.t],[c[1],c[2],c[3]],c[0])})});
t('dyPlan: of two that run, the one that started last; of two to come, the first',function(){
 var R=[ev('10:00','12:00','Long'),ev('10:30','11:30','Late'),ev('15:00','16:00','Second'),ev('14:30','15:30','First')];
 eq(plan('10:45',R).hero.ev.t,'Late');eq(plan('13:30',R).hero.ev.t,'First')});
t('dyPlan: no events, and all day events left out',function(){
 eq(plan('09:00',[]).lead,'Nothing on the calendar');eq(plan('13:00',[]).lead,'Nothing else today');
 var p=plan('09:00',[ev('00:00','23:59','Holiday','1')]);eq([p.state,p.lead,p.bands.length],['free','Nothing on the calendar',0])});
t('dyPlan: the last thing that ended, and bands without the hero',function(){
 var p=plan('09:40');eq(p.ended[p.ended.length-1].ev.t,'Standup');
 eq(plain(p.bands.map(function(x){return x.free?'free':x.ev.t})),['RESET: Ben','free','Coffee - Cy','Dinner'])});
t('gaps: an hour or more, from where something ends, until 18:00',function(){
 var g=box.dyGaps(box.dyTimed(DAY),at('09:40'));eq(plain(g),[{free:true,a:at('14:00'),b:at('16:00')}]);
 eq(box.dyGaps(box.dyTimed([ev('10:00','11:00','A'),ev('11:30','12:00','B')]),at('09:00')).map(function(x){return x.a}).join(),String(at('12:00')),'30 minutes is not a gap');
 eq([box.dyGapLabel(90),box.dyGapLabel(60),box.dyGapLabel(120),box.dyGapLabel(150)],['90 minutes free','1 hour free','2 hours free','2.5 hours free'])});
t('dyTitle splits kind from name',function(){
 [['TRME - Ana','TRME','Ana'],['trme- Ana & Ben','TRME','Ana & Ben'],['RESET: Ben','RESET','Ben'],['Coffee - Cy','Coffee','Cy'],['Christmas Eve','','Christmas Eve'],['Follow-up call','','Follow-up call']].forEach(function(c){
  eq(plain(box.dyTitle(c[0])),{kind:c[1],name:c[2]},c[0])})});
t('colour of the hour',function(){
 eq([4,7,11,12,15,18,20,21,3].map(box.dyHourKey),['dawn','morn','morn','noon','aft','eve','eve','night','night']);
 eq([9,13,16].map(box.dyFreeKey),['morn','free','free']);
 var p=plan('09:40');eq([p.colour,p.strip],['morn','dawn']);eq(plan('21:30').strip,'eve')});
t('band heights step down and stop at the floor',function(){
 eq([0,1,2,3,7].map(function(i){return box.dyBandSize(i).h}),[62,58,52,48,48]);
 eq([0,1,2,3,7].map(function(i){return box.dyBandSize(i).size}),[26,22,21,19,19]);
 eq(plain(box.dyBandSize(0,true)),{h:88,size:36})});

var TD='2026-12-24';
function ans(row,what,kind){return plain(box.dyAnswerSet(row,what,TD,kind))}
t('Started: TRME and RESET, partners keep their stage',function(){
 var r=ans({stage:'Prospect'},'started','TRME');
 eq([r.set.stage,r.set.trmeStart,r.set.nextDate,r.set.nextAction,r.set.lastContact,r.set.waiting],['TRME Active',TD,'2026-12-31','Day 7 check-in',TD,'']);
 eq(r.touch,{type:'Met',method:'Met in person',result:'Started TRME'});
 eq(ans({stage:'TRME Active',trmeStart:'2026-11-01'},'started','TRME').set.trmeStart,'2026-11-01','kept within 90 days');
 eq(ans({stage:'Prospect'},'started','RESET').set.stage,'Customer');
 ['Partner','Warming Partner'].forEach(function(s){eq(ans({stage:s},'started','TRME').stage,s)})});
t('Thinking about it',function(){
 ['Namelist','Relationship','Not Now'].forEach(function(s){eq(ans({stage:s},'thinking').stage,'Prospect',s)});
 var r=ans({stage:'Customer'},'thinking');eq([r.stage,r.set.nextDate,r.set.nextAction],['Customer','2026-12-27','Ask what they decided'])});
t('Not now: a buyer keeps the stage, others move to Not Now',function(){
 var r=ans({stage:'Prospect'},'notnow');eq([r.set.stage,r.set.noReason,r.set.nextDate,r.set.nextAction],['Not Now','timing','2027-03-24','Try again']);
 var k=ans({stage:'Customer'},'notnow');eq([k.stage,k.set.stage,k.set.nextDate],['Customer',undefined,'2027-03-24'])});
t('Went well, follow up soon, did not happen',function(){
 var w=ans({stage:'Prospect'},'well');eq([w.touch.result,w.set.lastContact,w.set.nextDate>TD],['Met',TD,true]);
 eq(ans({stage:'Prospect'},'soon').set.nextDate,'2026-12-27');
 eq(ans({stage:'Prospect'},'missed'),{set:{},touch:null,stage:'Prospect'})});
t('consults and Add guesses',function(){
 eq(['TRME - Ana','RESET: Ben','cek badan Cy','Lunch'].map(box.dyConsult),['TRME','RESET','TRME','']);
 eq(box.dyKind('coffee with Cy tomorrow',{day:1,at:''},true),'Meeting');
 eq(box.dyKind('Call Cy Monday 3pm',{day:1,at:'15.00'},true),'Task');
 eq(box.dyKind('Ana Lestari',{day:null,at:''},false),'Person');
 eq(box.dyKind('Send the invoice',{day:null,at:''},false),'Task')});

/* ---------- Team ---------- */
function m(n,v,o){return Object.assign({id:n,n:n,v:v,goal:0},o||{})}
function crowd(){
 var L=[];for(var i=0;i<14;i++)L.push(m('Zed'+(10+i),0));
 [200,210,220,1900,1950,2000,2000,2000,3100,9000,14000].forEach(function(v,i){L.push(m('Per'+(10+i),v,{mark:i>2&&i<6}))});
 return L}
function touching(d,r){var n=0;d.forEach(function(a,i){d.slice(i+1).forEach(function(b){if(Math.hypot(a.x-b.x,a.y-b.y)<2*r)n++})});return n}
t('dot plot: one circle each, none overlap, zeros in their own block, same input same picture',function(){
 var L=crowd(),p=box.dyDots(L,342,6.5);
 eq([p.dots.length,touching(p.dots,6.5),p.max],[L.length,0,15000]);
 eq(p.dots.filter(function(d){return d.zero}).every(function(d){return d.x+6.5<=p.Z+1}),true,'zero block');
 eq(p.dots.filter(function(d){return !d.zero}).every(function(d){return d.x-6.5>p.Z&&d.x+6.5<=342}),true,'axis');
 var key=function(x){return JSON.stringify(x.dots.map(function(d){return [d.n,Math.round(d.x),d.y]}).sort())};
 eq(key(box.dyDots(L.slice().reverse(),342,6.5)),key(p))});
function clean(p,L,lh){
 L.forEach(function(a,i){
  L.slice(i+1).forEach(function(b){eq(Math.abs(a.y-b.y)>=lh||Math.abs(a.x-b.x)>=(a.w+b.w)/2,true,a.n+' / '+b.n)});
  p.dots.forEach(function(d){eq(d.y+p.r<=a.y||d.y-p.r>=a.y+lh||Math.abs(d.x-a.x)>=a.w/2+p.r,true,a.n+' on a dot')});
  eq(a.x-a.w/2>=0&&a.x+a.w/2<=p.W,true,a.n+' inside the picture')})}
t('dot labels do not cover each other',function(){
 var p=box.dyDots(crowd(),342,6.5),L=box.dyLabels(p,12,15);
 eq(L.length>=10,true,'a crowded phone plot still names nearly everyone, got '+L.length);clean(p,L,15);
 eq(box.dyNearest(p,p.dots[0].x+3,p.dots[0].y).n,p.dots[0].n);eq(box.dyNearest(p,p.dots[0].x,p.dots[0].y+200),null)});
t('dot labels: everyone is named in a realistic spread, down to the smallest, quickly',function(){
 var names=['Martina Sample','Jonatan Contoh','William Hartono','Suwandi Demo','Dominik Mock','Jevanka Dummy','Damian Test','Nathan Sample','Rafaela Contoh','Michael Demo','William Surya','Yosefin Mock','Lucinda Test'];
 var pts=[14001,13835,5004,4212,3899,3227,3087,2408,1280,1145,500,155,50];
 var L=names.map(function(n,i){return {id:'p'+i,n:n,v:pts[i],mark:pts[i]===2408||pts[i]===1145||pts[i]===500}});
 for(var z=0;z<11;z++)L.push({id:'z'+z,n:'Zero '+z,v:0});
 [[986,11,17],[1090,11,17],[342,6.5,15]].forEach(function(c){
  var p=box.dyDots(L,c[0],c[1]),t0=Date.now(),out=box.dyLabels(p,c[2],c[2]+5);
  clean(p,out,c[2]+5);eq(out.length,13,c[0]+': '+out.map(function(l){return l.n}).join());
  eq(out.filter(function(l){return /^William /.test(l.n)}).length,2);eq(Date.now()-t0<500,true,'slow')})});
t('updated line',function(){eq([0,1,3].map(box.dyUpdated),['Updated today','Updated yesterday','Update, 3 days old'])});
t('habit labels drop the time of day',function(){
 eq(['Morning Supplements','Evening Supplements','Night Prayer','Lunch'].map(box.dyHabLabel),['Supplements','Supplements','Night Prayer','Lunch'])});

/* ---------- Find ---------- */
var IDX=box.dyIndex({people:[
  {id:'1',name:'Rina Café',texts:['met at tennis'],last:'2026-12-01'},
  {id:'2',name:'Bo',nick:'Rina',texts:[],last:'2026-12-20'},
  {id:'3',name:'Cy',texts:['Friend of Rina, plays tennis in Bandung'],last:'2026-12-22'},
  {id:'4',name:'Rina Old',texts:[],last:'2026-11-01'},
  {id:'5',name:'Dee',texts:[],products:[{name:'LifePak Nano',date:'2026-11-12'}],last:''},
  {id:'6',name:'Ed',texts:[],products:[{name:'LifePak',date:'2026-12-02'}],last:''}],
 other:[{kind:'List',text:'December names',members:['3'],go:['list','x']},{kind:'Task',text:'Call Rina',go:['task','y']}]});
function ids(q){return plain(box.dySearch(q,IDX).people.map(function(x){return x.id}))}
t('search: names, then nick, then notes; latest contact first; accents and order ignored',function(){
 eq(ids('rina'),['1','4','2','3']);eq(ids('CAFE rina'),['1']);eq(ids('bandung tennis'),['3']);eq(ids('rina zzz'),[])});
t('search: why it matched, other kinds, purchases newest first',function(){
 var r=box.dySearch('tennis',IDX);eq(r.people[0].why.indexOf('tennis')>-1,true);
 eq(plain(r.other),[{kind:'List',text:'December names',right:'List, 1 matching',go:['list','x']}]);
 eq(plain(box.dySearch('lifepak',IDX).other.map(function(x){return [x.kind,x.id]})),[['Bought','6'],['Bought','5']]);
 eq(box.dySearch('  ',IDX).people.length,0)});
t('state of a person in plain words',function(){
 eq([{days:null},{days:1},{days:21,noReply:true},{stage:'Customer',since:'October'},{stage:'Not Now',days:3}].map(box.dyState),
  ['Not messaged yet','Messaged yesterday','Messaged 3 weeks ago, no reply','Customer since October','Not now'])});
t('dot labels: three people on nearly the same points still all get a name',function(){
 var p=box.dyDots(crowd(),342,6.5);eq(p.dots.filter(function(d){return d.mark}).length,3);eq(box.dyLabels(p,12,15).filter(function(l){return l.mark}).length,3)});
t('dot labels: 13 names on iPad and iPhone widths, first names, two words when shared',function(){
 var names=['Andi Sample','Bella Contoh','Citra Demo','Dimas Mock','Elsa Dummy','Fajar Test','Gita Sample','Hana Contoh','Indra Demo','Joko Mock','William Satu','William Dua','Lina Test'];
 var pts=[3899,2408,2408,1900,1500,1200,900,600,450,300,250,200,3100];
 var L=names.map(function(n,i){return {id:'p'+i,n:n,v:pts[i],mark:i>0&&i<4}});
 for(var z=0;z<11;z++)L.push({id:'z'+z,n:'Zero '+z,v:0});
 [[1090,11,17,22,13],[342,6.5,15,20,11]].forEach(function(c){
  var p=box.dyDots(L,c[0],c[1]),out=box.dyLabels(p,c[2],c[3]);
  clean(p,out,c[3]);eq(out.length>=c[4],true,c[0]+': only '+out.length+' names');
  var n=out.map(function(l){return l.n});eq(n.indexOf('William Satu')>-1&&(c[0]<1000||n.indexOf('William Dua')>-1)&&n.indexOf('William')<0&&n.indexOf('Andi')>-1&&n.indexOf('Zero')<0,true,n.join())})});

t('dyLine12: only 1st to 12th of the month the numbers are of, closest to 3,000 first',function(){
 var P=[{n:'Ana',v:0},{n:'Ben',v:2900},{n:'Cy',v:3000},{n:'Dee',v:1200}];
 var l=plain(box.dyLine12('2027-01-07','2027-01',P));
 eq([l.t,l.under.map(function(p){return p.n})],['3 of 4 still under 3,000, 5 days to the 12th',['Ben','Dee','Ana']]);
 eq(box.dyLine12('2027-01-11','2027-01',P).t,'3 of 4 still under 3,000, 1 day to the 12th');
 eq(box.dyLine12('2027-01-12','2027-01',P).t,'3 of 4 still under 3,000, today is the 12th');
 eq([box.dyLine12('2027-01-13','2027-01',P),box.dyLine12('2027-01-02','2026-12',P),box.dyLine12('2027-01-02','2027-01',[{n:'Cy',v:3000}])],[null,null,null])});
