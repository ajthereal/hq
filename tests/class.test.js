/* RCP attendance rules (js/class-logic.js). Made-up names only. */
var fs=require('fs'),path=require('path'),vm=require('vm');
var box={window:{},console:console,setTimeout:setTimeout,clearTimeout:clearTimeout};vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','class-logic.js'),'utf8'),box);
function plain(x){return JSON.parse(JSON.stringify(x))}
function mtg(d,names){return {type:'mtg',scope:'rcp',period:d,note:JSON.stringify(names)}}
var ROWS=[mtg('2026-12-01',['Ani Wijaya','Budi','Sari','Guest One','Budi Santoso','Owner']),mtg('2026-12-02',['ANI','Budi Santoso','Sari','Dodo','Eka Putri']),
 mtg('2026-12-03',['ani wijaya','Dodo','Eka']),{type:'mtg',scope:'msm',period:'2026-12-03',note:'["Nobody Else"]'}];
function fill(){return plain(box.cxFill({brs:[{n:'Ani',key:'ANI WIJAYA'},{n:'Citra Lestari',key:'CITRA LESTARI'},{n:'Sari One',key:'SARI ONE'},{n:'Sari Two',key:'SARI TWO'},{n:'Root Co',key:'ROOT CO'}],
 lead:[{n:'Ani',key:'ANI WIJAYA'}],tree:{'CITRA LESTARI':'Citra L'},rec:box.cxRec(ROWS),skip:['ROOT CO','Owner']}))}
function by(list,name){return list.filter(function(p){return p.name===name})[0]}
function keys(p){return JSON.parse(p.keys)}

t('class first fill: every BR, others only from 2 records, owner left out',function(){
 var L=fill();
 eq(L.map(function(p){return p.name}).sort(),['Ani','Budi Santoso','Citra L','Dodo','Eka Putri','Sari','Sari One','Sari Two']);
 eq(by(L,'Guest One'),undefined,'one visit is not enough')});
t('class joining names: only when certain',function(){
 var L=fill();
 eq(keys(by(L,'Ani')),['ANI','ANI WIJAYA'],'leader key and one word of one person');
 eq(keys(by(L,'Budi Santoso')),['BUDI','BUDI SANTOSO'],'one word, one owner');
 eq(keys(by(L,'Eka Putri')),['EKA','EKA PUTRI']);
 eq(keys(by(L,'Sari')),['SARI'],'two people hold that word, so it stays on its own')});
t('class first fill gives the same ids on two devices',function(){eq(fill().map(function(p){return p.id}),fill().map(function(p){return p.id}))});

var P=plain(box.cxPeople([{id:'a',name:'Ani',keys:'["ANI WIJAYA","ANI"]',off:''},{id:'b',name:'Ben',keys:'["BEN"]',off:''},{id:'c',name:'Cy',keys:'["CY"]',off:''},{id:'d',name:'Dee',keys:'["DEE"]',off:''}]));
var REC=box.cxRec([mtg('2026-12-01',['Ani','Ben','Cy']),mtg('2026-12-02',['Ani','Cy']),mtg('2026-12-03',['Cy'])]);
function log(d,pid,came,rem){return {id:d+'|rcp|'+pid,date:d,'class':'rcp',pid:pid,came:came,reminded:rem||'',at:''}}
t('class came: a tick or an old list',function(){
 var G=box.cxLogs([log('2026-12-03','b','1'),log('2026-12-02','d','','07:40')],'rcp');
 eq([box.cxCame(P[1],'2026-12-03',REC,G),box.cxCame(P[0],'2026-12-01',REC,G),box.cxCame(P[3],'2026-12-02',REC,G)],[true,true,false]);
 eq(box.cxReminded(P[3],'2026-12-02',G),'07:40');
 eq(box.cxDates({},G),['2026-12-03'],'a reminder alone is not a record')});
t('class misses count only dates with a record',function(){
 var G={},D=box.cxDates(REC,G),s=plain(box.cxStats(P[0],'2026-12-10',D,REC,G));
 eq(s,{visits:2,total:3,streak:1,last:'2026-12-02',g:'miss'});
 eq(box.cxLine(s,'','2026-12-10'),'Missed last time, last came 2 Dec');
 eq(box.cxLine(box.cxStats(P[1],'2026-12-10',D,REC,G),'','2026-12-10'),'Missed the last 2, last came 1 Dec');
 eq(box.cxLine(box.cxStats(P[2],'2026-12-10',D,REC,G),'','2026-12-10'),'Came last time');
 eq(box.cxLine(box.cxStats(P[3],'2026-12-10',D,REC,G),'2026-12-09','2026-12-10'),'New');
 eq(box.cxLine(box.cxStats(P[3],'2026-12-10',D,REC,G),'','2026-12-10'),'Not joined yet')});
t('class order: missed (most visits, longest gap), never joined, came last time',function(){
 var D=box.cxDates(REC,{});
 eq(plain(box.cxOrder(P.map(function(p){return {p:p,s:box.cxStats(p,'2026-12-10',D,REC,{})}}))).map(function(x){return x.id+' '+x.g}),['a miss','b miss','d never','c last'])});
t('class same person: keys, ticks and records count together, and can be undone',function(){
 var rows=[{id:'a',name:'Ani',keys:'["ANI"]',off:''},{id:'z',name:'Aniek',keys:'["ANIEK"]',off:'into:a',phone:'628120000000'}];
 var p=plain(box.cxPeople(rows));eq(p.length,1);eq([p[0].keys,p[0].ids,p[0].phone],[['ANI','ANIEK'],['a','z'],'628120000000']);
 eq(box.cxCame(p[0],'2026-12-01',{},box.cxLogs([log('2026-12-01','z','1')])),true);
 rows[1].off='';eq(box.cxPeople(rows).length,2);
 eq(box.cxPeople([{id:'a',off:'into:z',keys:'[]'},{id:'z',off:'into:a',keys:'[]'}]).length,1,'merged both ways on two devices')});
t('class ticks reach Monitoring without counting a date twice',function(){
 var list=[{d:'2026-12-01',set:{'BEN':1}},{d:'2026-12-02',set:{'CY':1}}];
 var G=box.cxLogs([log('2026-12-01','a','1'),log('2026-12-04','a','1'),log('2026-12-03','a','')]);
 var out=plain(box.cxAddTicks(list,P,G,[{n:'Ani',key:'ANI LEGAL'}]));
 eq(out.map(function(x){return x.d}),['2026-12-01','2026-12-02','2026-12-04']);
 eq([out[0].set['BEN'],out[0].set['ANI LEGAL'],out[1].set['ANI LEGAL']],[1,1,undefined])});
t('class message text and event name',function(){
 eq(box.cxText('Ani','2026-12-24','2026-12-24',440,false).indexOf('Pagi Ani! Nanti'),0);
 eq(box.cxText('Ani','2026-12-24','2026-12-24',550,false).indexOf('Hai Ani, tadi'),0);
 eq(box.cxText('Ani','2026-12-25','2026-12-24',550,false).indexOf('Pagi Ani! Besok'),0);
 eq(box.cxText('Ani','2026-12-24','2026-12-24',550,true),'');
 eq(['RCP','RCP Zoom','RCP Postmeeting','BSE'].map(box.cxIsEvent),[true,true,false,false])});

/* two devices ticking different people: HQ's own merge guard, rows matched by id */
var S={window:{},syncDotSet:function(){},document:{body:null,addEventListener:function(){},getElementById:function(){return null},querySelector:function(){return null}},
 localStorage:{getItem:function(){return null},setItem:function(){},removeItem:function(){}},navigator:{},setTimeout:function(){},clearTimeout:function(){},console:console};
S.window.fetch=function(){};S.window.addEventListener=function(){};vm.createContext(S);
vm.runInContext('var XT={classlog:["x",function(){return []},function(){}]},tasks=[],TK=[];'+fs.readFileSync(path.join(__dirname,'..','js','sync.js'),'utf8'),S);
t('class merge by id across iPhone and iPad',function(){
 var base=[log('2026-12-24','a','1')],phone=[log('2026-12-24','a','1'),log('2026-12-24','b','1')],sheet=[log('2026-12-24','a',''),log('2026-12-24','c','1')];
 var m=plain(S.mgMerge('classlog',base,phone,sheet));
 eq(m.rows.map(function(r){return r.pid+':'+r.came}).sort(),['a:','b:1','c:1'])});
