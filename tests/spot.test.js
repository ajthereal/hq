/* js/spot-logic.js: joining names and the report to the uplines. Made-up names only. */
var fs=require('fs'),path=require('path'),vm=require('vm');
var box={};vm.createContext(box);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','spot-logic.js'),'utf8'),box);
function br(n,v,extra){return Object.assign({n:n,key:n.toUpperCase()+' LEGAL',v:v,pan:0},extra)}
var BRS=[br('Ana Sample',3899),br('Budi Contoh',2408),br('William Satu',0),br('William Dua',100),br('Cici',700),br('Pan Demo',0,{pan:1})];
var RIS=[{n:'Rina Mock'},{n:'Dodi Test Jaya'},{n:'Eka Putra'},{n:'Eka Wati'}];
var TREE=[
 {title:'Ana',legKey:'ANA SAMPLE LEGAL',legGoal:72,nodes:[{name:'Budi Contoh',key:'BUDI CONTOH LEGAL',goal:10,children:[{name:'Dodi',label:'Chasing BR'},{name:'Cici',goal:3}]},{name:'William',label:'?'},{name:'Eka'},{name:'AJ'}]},
 {title:'Cici',legKey:'CICI LEGAL',legGoal:5,nodes:[{name:'Gina Dummy',label:'New'}]},
 {title:'No leg numbers',nodes:[{name:'Hadi Sample'}]}];
var E=box.spotJoin({brs:BRS,rising:RIS,sections:TREE,rootKey:'AJ LEGAL'});
function get(n){return box.spotFind(E,n)}
function fmt(n){return Math.round(n).toLocaleString('en-US')}
t('one entry per person: key first, then name; two that could be meant stay apart; AJ left out',function(){
 eq(E.filter(function(e){return /^Dodi/.test(e.n)}).length,1);eq([get('Dodi').n,get('Dodi').rising,get('Dodi').label],['Dodi Test Jaya',true,'Chasing BR']);
 eq(E.filter(function(e){return /^William/.test(e.n)}).map(function(e){return e.n}),['William Satu','William Dua','William']);
 eq(E.filter(function(e){return /^Eka/.test(e.n)}).map(function(e){return e.n}),['Eka Putra','Eka Wati','Eka']);
 eq(E.filter(function(e){return e.n==='AJ'}).length,0);eq(E.filter(function(e){return e.n==='Budi Contoh'}).length,1)});
t('old saved names still count',function(){
 eq(box.spotPick(E,['Ana Sample','Dodi','Nobody','Ana Sample']).map(function(e){return e.n}),['Ana Sample','Dodi Test Jaya'])});
t('their own leg comes first, and the goal is the tree goal',function(){
 eq([get('Cici').sec,get('Cici').goal,get('Budi Contoh').goal,get('Ana Sample').goal,get('Ana Sample').sec],[1,3000,10000,0,0])});
function report(names){
 return box.spotReport({date:'30 Dec 2026',tov:54869,tovGoal:143105,pace:{pct:40,need:44118},aj:{v:2066,goal:5000},sel:box.spotPick(E,names),sections:TREE,
  leg:function(sc){return sc.legKey==='ANA SAMPLE LEGAL'?10589:900},pc:3000,fmt:fmt})}
t('report: only the spotted, legs in tree order, nobody twice',function(){
 eq(report(['Rina Mock','Hadi Sample','Gina Dummy','Cici','Dodi','Budi Contoh','Ana Sample']),[
 'Monitoring AJ \u00b7 30 Dec 2026','','TOV 54,869 / 143,105 (38%)','Pace 40%, need 44,118 per day','','AJ 2,066 / 5,000','',
 'Leg Ana 10,589 / 72,000','Ana Sample 3,899','Budi Contoh 2,408 / 10,000','  Dodi Test Jaya Chasing BR',
 'Leg Cici 900 / 5,000','Cici 700 / 3,000','Gina Dummy New','','Hadi Sample','','Others','Rina Mock Rising','',
 'Reached 3,000: 1 of 3','Behind pace, needs a call: Budi Contoh, Cici'].join('\n'))});
t('report: a child whose parent is not spotted is not indented; a panelist is never behind',function(){
 eq(report(['Dodi','Pan Demo']).split('\n').slice(7),['Leg Ana 10,589 / 72,000','Dodi Test Jaya Chasing BR','','Others','Pan Demo 0','','Reached 3,000: 0 of 1'])});
t('All names: every pickable person is there once, BRs by points, the rest by name',function(){
 var G=box.spotGroups(E),all=[].concat.apply([],G.map(function(g){return g[1]}));
 eq(G.map(function(g){return g[0]}),['Brand Representatives','Rising','Others']);
 eq(all.map(function(e){return e.n}).sort(),E.map(function(e){return e.n}).sort());
 eq(G[0][1].map(function(e){return e.n}).slice(0,3),['Ana Sample','Budi Contoh','Cici']);
 eq(G[2][1].map(function(e){return e.n}),['Eka','Gina Dummy','Hadi Sample','William'])});
