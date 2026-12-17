/* crm.gs pure logic (people diff, funnel summary, widget moves) and the small helpers in js/crm.js. Made-up names only. */
var fs=require('fs'),vm=require('vm'),path=require('path');
var src=fs.readFileSync(path.join(__dirname,'..','crm.gs'),'utf8');
var ctx={console:console,Date:Date,JSON:JSON,Math:Math,Object:Object,Array:Array,String:String};
vm.createContext(ctx);vm.runInContext(src,ctx);
var G=function(n){return vm.runInContext(n,ctx)};
var clone=function(x){return JSON.parse(JSON.stringify(x))};

/* ---- dates ---- */
t('crmAddMonths_: same day 3 months later',function(){eq(G('crmAddMonths_')('2026-12-17',3),'2027-03-17')});
t('crmAddMonths_: 30 Nov clamps to the last day of February',function(){eq(G('crmAddMonths_')('2026-11-30',3),'2027-02-28')});
t('crmAddMonths_: 31 Aug clamps to 30 Nov',function(){eq(G('crmAddMonths_')('2026-08-31',3),'2026-11-30')});
t('crmAddMonths_: leap year February',function(){eq(G('crmAddMonths_')('2027-11-30',3),'2028-02-29')});
t('crmDate_ reads yyyy-mm-dd and Sheet date text',function(){var f=G('crmDate_');eq(f('2026-1-5'),'2026-01-05');eq(f('Tue Oct 13 2026 00:00:00 GMT+0700'),'2026-10-13');eq(f(''),'')});
t('crmPhone_ matches the server phone rule',function(){var f=G('crmPhone_');eq(f('0812-3456-789'),'628123456789');eq(f('9123 4567'),'6591234567');eq(f(''),'')});

/* ---- move-up options ---- */
t('move-up options and defaults',function(){var f=G('crmUp_');
 eq(f('Namelist'),['Relationship']);eq(f('Closing'),['TRME Active','Customer','Warming Partner']);eq(f('Partner'),[]);eq(f('Not Now'),['Relationship']);eq(f('nonsense'),[])});
t('crmApply_ move: default is the first option, sets lastContact and nextDate by cadence',function(){
 var r=G('crmApply_')({id:'a1',name:'Rina Test',stage:'Closing',nextDate:'2026-12-10'},{action:'move'},'2026-12-17');
 eq(r.set,{stage:'TRME Active',lastContact:'2026-12-17',noReason:'',nextDate:'2026-12-31'});eq(r.line.from,'Closing');eq(r.line.to,'TRME Active');eq(r.line.via,'widget')});
t('crmApply_ move keeps a future nextDate',function(){
 var r=G('crmApply_')({id:'a1',name:'X',stage:'Namelist',nextDate:'2027-01-05'},{action:'move'},'2026-12-17');eq(r.set.nextDate,undefined);eq(r.set.stage,'Relationship')});
t('crmApply_ move to a chosen option',function(){eq(G('crmApply_')({id:'a',name:'X',stage:'Closing'},{action:'move',toStage:'Customer'},'2026-12-17').set.stage,'Customer')});
t('crmApply_ move errors: not allowed, no next, changed',function(){var f=G('crmApply_');
 eq(f({id:'a',name:'X',stage:'Namelist'},{action:'move',toStage:'Partner'},'2026-12-17').error,'bad-stage');
 eq(f({id:'a',name:'X',stage:'Namelist'},{action:'move',toStage:'Boss'},'2026-12-17').error,'bad-stage');
 eq(f({id:'a',name:'X',stage:'Partner'},{action:'move'},'2026-12-17').error,'no-next');
 var c=f({id:'a',name:'X',stage:'Prospect'},{action:'move',from:'Namelist'},'2026-12-17');eq(c.error,'changed');eq(c.stage,'Prospect')});
t('crmApply_ no: Not Now, reason, 3 months, Try again, not waiting',function(){
 var r=G('crmApply_')({id:'a',name:'X',stage:'Prospect',waiting:'1'},{action:'no',reason:'Money',via:'hq'},'2026-11-30');
 eq(r.set,{stage:'Not Now',noReason:'money',nextDate:'2027-02-28',nextAction:'Try again',waiting:''});eq(r.line.reason,'money');eq(r.line.via,'hq')});
t('crmApply_ no: bad reason',function(){eq(G('crmApply_')({id:'a',name:'X',stage:'Prospect'},{action:'no',reason:'busy'},'2026-12-17').error,'bad-reason')});

/* ---- people diff ---- */
t('crmPeopleDiff_: added kept, copied from the Sheet, stamped for new people',function(){
 var old=[{id:'a',name:'Ana Test',stage:'Namelist',added:'2026-12-01'},{id:'b',name:'Budi Test',stage:'Namelist',added:''}];
 var nw=[{id:'a',name:'Ana Test',stage:'Namelist'},{id:'b',name:'Budi Test',stage:'Namelist',added:'2026-12-05'},{id:'c',name:'Citra Test',stage:'Namelist'},{id:'d',name:'Dewi Test',stage:'Namelist',added:'2026-11-02'}];
 var L=G('crmPeopleDiff_')(old,nw,'2026-12-17');
 eq(L,[]);eq(nw.map(function(r){return r.added}),['2026-12-01','2026-12-05','2026-12-17','2026-11-02'])});
t('crmPeopleDiff_: a Sheet row with no id is matched by name',function(){
 var nw=[{id:'budi-test-3',name:' budi test ',stage:'Relationship'}];
 var L=G('crmPeopleDiff_')([{id:'',name:'Budi Test',stage:'Namelist',added:''}],nw,'2026-12-17');
 eq(nw[0].added,'');eq(L.length,1);eq(L[0].from,'Namelist');eq(L[0].to,'Relationship');eq(L[0].personId,'budi-test-3')});
t('crmPeopleDiff_: a new person sharing a name with someone else is new, not a stage change',function(){
 var nw=[{id:'b',name:'Budi Test',stage:'Prospect'},{id:'b2',name:'Budi Test',stage:'Namelist'}];
 var L=G('crmPeopleDiff_')([{id:'b',name:'Budi Test',stage:'Prospect',added:''}],nw,'2026-12-17');
 eq(L.length,0);eq(nw[1].added,'2026-12-17')});
t('crmPeopleDiff_: stage change logged, reason only for Not Now',function(){
 var old=[{id:'a',name:'Ana',stage:'Prospect',noReason:''},{id:'b',name:'Budi',stage:'Namelist',noReason:''}];
 var nw=[{id:'a',name:'Ana',stage:'Not Now',noReason:'timing'},{id:'b',name:'Budi',stage:'Relationship',noReason:'money'}];
 var L=clone(G('crmPeopleDiff_')(old,nw,'2026-12-17'));
 eq(L,[{date:'2026-12-17',personId:'a',name:'Ana',from:'Prospect',to:'Not Now',reason:'timing',via:'hq'},{date:'2026-12-17',personId:'b',name:'Budi',from:'Namelist',to:'Relationship',reason:'',via:'hq'}]);
 eq(nw[1].noReason,'','stale reason cleared')});
t('crmPeopleDiff_: leaving Not Now clears noReason',function(){
 var nw=[{id:'a',name:'Ana',stage:'Relationship',noReason:'money'}];
 G('crmPeopleDiff_')([{id:'a',name:'Ana',stage:'Not Now',noReason:'money'}],nw,'2026-12-17');eq(nw[0].noReason,'')});
t('crmPeopleDiff_: a row sent without noReason keeps the Sheet value',function(){
 var nw=[{id:'a',name:'Ana',stage:'Not Now'}];
 var L=G('crmPeopleDiff_')([{id:'a',name:'Ana',stage:'Not Now',noReason:'money'}],nw,'2026-12-17');eq(nw[0].noReason,'money');eq(L.length,0)});
t('crmPeopleDiff_: new rows are not logged',function(){eq(G('crmPeopleDiff_')([],[{id:'n',name:'New Person',stage:'Prospect'}],'2026-12-17').length,0)});

/* ---- summary ---- today is Thursday 2026-12-17, week starts Monday 2026-12-14 */
var TODAY='2026-12-17';
var P=[
 {id:'p1',name:'Ana Test',stage:'Namelist',added:'2026-12-17',lastContact:''},
 {id:'p2',name:'Budi Test',stage:'Namelist',added:'2026-12-15',lastContact:''},
 {id:'p3',name:'Citra Test',stage:'Namelist',added:'2026-12-03',lastContact:'2026-12-04',nextDate:'2026-12-18'},
 {id:'p4',name:'Dodi Test',stage:'Relationship',added:'2026-11-20',lastContact:'2026-12-01',nextDate:'2026-12-16'},
 {id:'p5',name:'Eka Test',stage:'Prospect',added:'',lastContact:'2026-11-01',nextDate:''},
 {id:'p6',name:'Fajar Test',stage:'Closing',added:'2026-10-01',lastContact:'2026-12-10',nextDate:'2026-12-10',waiting:'1'},
 {id:'p7',name:'Gita Test',stage:'Customer',added:'2026-09-01'},
 {id:'p8',name:'Hana Test',stage:'Not Now',added:'2026-12-14',noReason:'money'},
 {id:'p9',name:'Indra Test',stage:'Relationship',added:'2026-12-01',lastContact:'2026-10-01',nextDate:'',nextAction:'On hold till January'},
 {id:'p10',name:'Joko Test',stage:'Prospect',added:'',lastContact:'',nextDate:'2026-12-01',phone:'0812 3456 789',ig:'@joko.test'},
 {id:'p11',name:'',stage:'Namelist',added:'2026-12-17',lastContact:''},
 {id:'p12',name:'Kiki Test',stage:'Namelist',added:'',lastContact:''},
 {id:'p13',name:'Lina Test',stage:'Relationship',added:'2026-12-01',lastContact:'2026-12-01',nextDate:'2026-12-20'}];
var LOG=[
 {date:'2026-12-17',personId:'p4',from:'Namelist',to:'Relationship'},        // forward today
 {date:'2026-12-15',personId:'p5',from:'Relationship',to:'Prospect'},        // forward this week
 {date:'2026-12-16',personId:'p13',from:'Relationship',to:'Prospect'},       // moved up ...
 {date:'2026-12-16',personId:'p13',from:'Prospect',to:'Relationship'},       // ... and undone: not counted
 {date:'2026-12-14',personId:'p8',from:'Prospect',to:'Not Now',reason:'money'},
 {date:'2026-12-02',personId:'p7',from:'Closing',to:'Customer'},             // forward this month, not this week
 {date:'2026-11-28',personId:'p6',from:'Prospect',to:'Closing'},             // last month
 {date:'2026-12-10',personId:'p9',from:'Prospect',to:'Not Now'},             // said no but back to Relationship now: not counted
 {date:'2026-12-12',personId:'p9',from:'Not Now',to:'Relationship'}];
var S=clone(G('crmSummary_')(P,LOG,TODAY));
t('summary: today, month and days left',function(){eq(S.ok,true);eq(S.today,TODAY);eq(S.month,'2026-12');eq(S.daysLeft,14)});
t('summary: new names today/week/month',function(){eq(S.newNames,{today:2,week:4,month:7})});
t('summary: groups and stages',function(){eq(S.groups,{new:5,talking:3,presented:3,closed:1});eq(S.stages['Namelist'],5);eq(S.stages['Not Now'],1)});
t('summary: untouched Namelist names',function(){eq(S.untouched,4)});
t('summary: net forward moves, undone move not counted',function(){eq(S.moves,{today:1,week:2,month:3})});
t('summary: said no counts only people still in Not Now',function(){eq(S.saidNo,{today:0,week:1,month:1})});
t('summary: queue order, skips waiting, on hold, no name',function(){
 eq(S.queue.map(function(p){return p.id}),['p10','p4','p1','p2','p12']);
 eq(S.queue.map(function(p){return p.why}),['Follow-up due','Follow-up due','New name, not contacted yet','New name, not contacted yet','New name, not contacted yet']);
 eq(S.next.id,'p10')});
t('summary: person shape',function(){var p=S.next;
 eq(p,{id:'p10',name:'Joko Test',stage:'Prospect',group:'presented',phone:'628123456789',ig:'joko.test',wa:'https://wa.me/628123456789',igUrl:'https://instagram.com/joko.test',why:'Follow-up due',up:['Closing']})});
t('summary: no next step comes after new names, oldest contact first',function(){
 var s=G('crmSummary_')([{id:'x1',name:'X One',stage:'Prospect',lastContact:'2026-12-01'},{id:'x2',name:'X Two',stage:'Relationship',lastContact:'2026-10-01'},{id:'x3',name:'X Three',stage:'Namelist',lastContact:''}],[],TODAY);
 eq(s.queue.map(function(p){return p.id+':'+p.why}),['x3:New name, not contacted yet','x2:No next step yet','x1:No next step yet'])});
t('summary: empty sheet',function(){var s=clone(G('crmSummary_')([],[],'2027-02-28'));eq(s.next,null);eq(s.queue,[]);eq(s.daysLeft,0);eq(s.groups,{new:0,talking:0,presented:0,closed:0})});
t('summary: week starts Monday (Sunday today)',function(){eq(G('crmSummary_')([{id:'a',name:'A',stage:'Namelist',added:'2026-12-14'},{id:'b',name:'B',stage:'Namelist',added:'2026-12-13'}],[],'2026-12-20').newNames.week,1)});

/* ---- client helpers in js/crm.js (between CRM-LOGIC-START and CRM-LOGIC-END) ---- */
var csrc=fs.readFileSync(path.join(__dirname,'..','js','crm.js'),'utf8'),a=csrc.indexOf('/*CRM-LOGIC-START*/'),b=csrc.indexOf('/*CRM-LOGIC-END*/');
if(a<0||b<0)throw new Error('CRM-LOGIC markers missing in js/crm.js');
var cx={};vm.createContext(cx);vm.runInContext(csrc.slice(a,b),cx);
t('client: same move-up map and reasons as crm.gs',function(){eq(clone(cx.CRM_UPC),clone(G('CRM_UP')));eq(clone(cx.CRM_WHY),clone(G('CRM_REASONS')))});
t('client: 3 months later, clamped',function(){eq(cx.crmPlus3('2026-11-30'),'2027-02-28');eq(cx.crmPlus3('2026-12-17'),'2027-03-17')});
