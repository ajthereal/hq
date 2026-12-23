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
