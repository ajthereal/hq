/* js/goals-logic.js: Set goals. Made-up names only. */
var fs=require('fs'),path=require('path'),vm=require('vm');
var box={};vm.createContext(box);
['spot-logic','goals-logic'].forEach(function(f){vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),box)});
function plain(x){return JSON.parse(JSON.stringify(x))}
var MO='2027-01';
function row(name,key,o){return Object.assign({id:box.tgId(MO,key,name),period:MO,name:name,key:key,goal:'',team:'',note:'',at:''},o)}
function num(s){return Number(String(s).replace(',','.'))||0}
var TREE=[{title:'Ana',legKey:'ANA SAMPLE',legGoal:72,nodes:[{name:'Budi Contoh',key:'BUDI CONTOH',goal:10}]},{title:'Cici',legKey:'CICI TEST',nodes:[{name:'Gina Dummy',label:'New'}]}];
function entries(){return box.spotJoin({brs:[{n:'Ana Sample',key:'ANA SAMPLE',v:3899,pan:0},{n:'Budi Contoh',key:'BUDI CONTOH',v:2408,pan:0},{n:'Cici Test',key:'CICI TEST',v:700,pan:0}],rising:[],sections:TREE,rootKey:'AJ'})}
function report(E,sections){return box.spotReport({date:'1 Jan 2027',tov:1000,tovGoal:0,pace:null,aj:{v:1,goal:0},sel:box.spotPick(E,['Ana Sample','Budi Contoh','Cici Test','Gina Dummy']),sections:sections,leg:function(){return 9000},pc:3000,fmt:function(n){return Math.round(n).toLocaleString('en-US')}})}

t('goals: the month turns on the 25th',function(){
 eq(['2026-11-24','2026-11-25','2026-12-24','2026-12-25','2026-12-31','2027-01-01','2027-02-24','2027-02-25'].map(box.goalMonth),['2026-11','2026-12','2026-12','2027-01','2027-01','2027-01','2027-02','2027-03']);
 eq([box.goalShift('2027-01',-1),box.goalShift('2027-01',-3),box.goalShift('2026-12',1)],['2026-12','2026-10','2027-01'])});
t('goals: one row per person per month, found by key then name, made only on a change',function(){
 var R=[],e={n:'Rina Mock',key:'',names:['rina mock']};
 eq(box.tgSet(R,MO,e,{goal:''},'1'),null);eq(R.length,0);
 var r=box.tgSet(R,MO,e,{goal:'5000'},'1');eq(plain(r),{id:'2027-01|rina mock',period:MO,name:'Rina Mock',key:'',goal:'5000',team:'',note:'',at:'1'});
 eq(box.tgSet(R,MO,e,{goal:'5000'},'2'),null);box.tgSet(R,MO,e,{goal:''},'3');eq([R.length,R[0].goal],[1,'']);
 /* later the person gets a genealogy key: still the same row */
 box.tgSet(R,MO,{n:'Rina Mock',key:'RINA MOCK',names:['rina mock']},{goal:'3000'},'4');eq([R.length,R[0].id],[1,'2027-01|rina mock']);
 R=[row('Old Name','ANA SAMPLE',{goal:'1'}),row('Ana Sample','OTHER',{goal:'2'})];
 eq(box.tgFind(R,MO,'ANA SAMPLE',['ana sample']).goal,'1');eq(box.tgFind(R,MO,'',['ana sample']).goal,'2');eq(box.tgFind(R,'2026-12','ANA SAMPLE',['ana sample']),null)});
t('goals: the list is that month\'s, else the nearest earlier one, and no name is dropped',function(){
 var S={'2026-10':['Old'],'2026-12':['Ana Sample','Nobody Here']},sel=function(m){return S[m]||null};
 eq(plain(box.goalNames(sel,Object.keys(S),MO)),{names:['Ana Sample','Nobody Here'],own:false});
 S[MO]=[];eq(plain(box.goalNames(sel,Object.keys(S),MO)),{names:[],own:true});
 var G=box.goalEntries(entries(),['Ana Sample','Nobody Here','Ana Sample','Nobody Here']);
 eq(plain(G.list.map(function(e){return [e.n,e.key]})),[['Ana Sample','ANA SAMPLE'],['Nobody Here','']]);eq(G.stubs.length,1);
 var R={'2026-11':[{n:'A'}],'2026-12':[{n:'B'}]};
 eq([box.goalRising(R,MO,true)[0].n,box.goalRising(R,MO,false).length,box.goalRising(R,'2026-11',true)[0].n],['B',0,'A'])});
t('goals: history comes from the newest pv row of the month; missing is no data, not zero',function(){
 var T=[{type:'pv',period:'2026-12',scope:'Ana Sample (LT)',value:'100,00',note:'ltsv:500,00|asof:2026-12-20'},{type:'pv',period:'2026-12',scope:'Ana Sample',value:'300,00',note:'ltsv:900,00|asof:2026-12-30'},
  {type:'pv',period:'2026-12',scope:'Ana Sample',value:'200,00',note:'asof:2026-12-25'},{type:'pv',period:'2026-11',scope:'Ana Sample',value:'0',note:''},{type:'tov',period:'2026-10',scope:'Ana Sample',value:'9'}];
 eq(plain(['2026-12','2026-11','2026-10'].map(function(m){return box.pvHist(T,'ANA SAMPLE',m,num)})),[{v:300,team:900},{v:0,team:0},null]);eq(box.pvHist(T,'','2026-12',num),null)});
t('goals: steps of 500 and 1,000, down to not set',function(){
 eq([box.goalStep(0,1),box.goalStep(500,-1),box.goalStep(0,-1)],[500,0,0]);
 eq([box.teamStep(0,1,10589),box.teamStep(11000,1,10589),box.teamStep(1000,-1,0),box.teamStep(0,-1,10589),box.teamStep(0,1,0)],[11000,12000,0,0,1000])});
t('goals: a month with no goal set is left exactly as it was',function(){
 var R=[row('Ana Sample','ANA SAMPLE',{note:'only a note'})],E=entries(),I={'BUDI CONTOH':{goal:10000,tg:0}};
 eq(box.tgSections(TREE,R,MO)===TREE,true);eq(box.tgGoals(E,R,MO).map(function(e){return e.goal}),entries().map(function(e){return e.goal}));
 eq(plain(box.tgInfo(I,R,MO,[['ANA SAMPLE','Ana Sample']],'AJ')),{'BUDI CONTOH':{goal:10000,tg:0}});
 eq(report(box.tgGoals(entries(),R,MO),box.tgSections(TREE,R,MO)),report(entries(),TREE))});
t('goals: a month with goals uses only them, in the report too, and the note goes nowhere',function(){
 var R=[row('Ana Sample','ANA SAMPLE',{goal:'5000',note:'SECRET line'}),row('Cici Test','CICI TEST',{team:'12000',note:'SECRET'}),row('Gina Dummy','',{goal:'3000'})];
 var E=box.tgGoals(entries(),R,MO),out=report(E,box.tgSections(TREE,R,MO));
 eq(out.indexOf('SECRET'),-1);
 eq(out.split('\n').filter(function(l){return /Leg|Ana|Budi|Cici T|Gina/.test(l)&&!/Behind/.test(l)}),['Ana Sample 3,899 / 5,000','Budi Contoh 2,408','Leg Cici 9,000 / 12,000','Cici Test 700','Gina Dummy New']);
 var I={'BUDI CONTOH':{goal:10000,tg:0},'ANA SAMPLE':{leg:1,tg:72000},'AJ':{goal:7000,tg:0}};
 box.tgInfo(I,R,MO,[['ANA SAMPLE','Ana Sample'],['BUDI CONTOH','Budi Contoh'],['CICI TEST','Cici Test'],['AJ','AJ']],'AJ');
 eq(plain(I),{'BUDI CONTOH':{goal:0,tg:0},'ANA SAMPLE':{leg:1,tg:0,goal:5000},'AJ':{goal:7000,tg:0},'CICI TEST':{goal:0,tg:12000}})});
