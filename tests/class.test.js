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

/* who is under who */
function P2(rows){return box.cxPeople(rows.map(function(r){return {id:r[0],name:r[1],keys:JSON.stringify([r[1].toUpperCase()]),off:'',under:r[2]||''}}))}
var GEN1=[{name:'OWNER CO',up:''},{name:'LEA LIM (LT)',up:'OWNER CO'},{name:'MO TAN',up:'Lea Lim (LT)'},{name:'NINA GO',up:'MO TAN'},{name:'PIA SUTEJA',up:'OWNER CO'},{name:'Rudi Hand',up:'nina go'},{name:'KIKI ONE',up:'MO TAN'},{name:'KIKI TWO',up:'PIA SUTEJA'}];
var TREE=[{title:'Owner',nodes:[{name:'Owner',key:'OWNER CO',children:[{name:'Vera'}]}]},{title:'Lea',legKey:'LEA LIM',nodes:[{name:'Lea',key:'LEA LIM',children:[{name:'Mo'},{name:'Sam Tia'}]}]},
 {title:'Mo Team',legKey:'MO TAN',nodes:[{name:'Mo Team',key:'MO TAN',children:[{name:'Tara'}]}]}];
function teams(rows,more){return box.cxTeams(Object.assign({people:P2(rows),gens:[GEN1],trees:[TREE],rising:[{n:'Uma',sp:'Pia Suteja'}],alias:[],owner:['OWNER CO','Owner']},more||{}))}
var TP=[['1','Lea Lim'],['2','Mo Tan'],['3','Nina'],['4','Rudi Hand'],['5','Sam'],['6','Tara'],['7','Pia Suteja'],['8','Uma'],['9','Vera'],['10','Kiki'],['11','Zed']];
function shape(T){return plain(T.groups).map(function(g){return [g.name,g.under,g.ids.map(function(i){return i+':'+T.of[i].depth}).join(' ')]})}
t('class teams from genealogy, goals tree, hand rows and rising, in order',function(){
 eq(shape(teams(TP)),[['Lea','','1:0 5:1'],['Mo Team','Under Lea','2:0 3:1 4:2 6:1'],['Direct to you','','7:0 8:1 9:0'],['Not placed yet','','10:0 11:0']])});
t('class teams: a one-word name joins only one person',function(){
 var T=teams(TP);eq([T.of['3'].under,T.of['5'].under,T.of['10'].under,T.of['9'].under],['Under Mo Tan','Under Lea Lim','Not placed yet','Direct to you'])});
t('class teams: a hand choice wins, and nobody can go under their own downline',function(){
 var T=teams(TP.map(function(r){return r[0]==='10'?['10','Kiki','4']:r[0]==='3'?['3','Nina','me']:r}));
 eq([T.of['10'].under,T.of['3'].under,T.of['10'].team],['Under Rudi Hand','Direct to you','me']);
 var v=plain(teams(TP).choices('2')).map(function(c){return c.v});
 eq([v[0],v.indexOf('2'),v.indexOf('3'),v.indexOf('4'),v.indexOf('1')>0],['me',-1,-1,-1,true]);
 eq(plain(teams([['3','Nina']]).choices('3')).map(function(c){return c.v}),['me','key:LEA LIM','key:MO TAN']);
 eq(teams([['3','Nina','key:LEA LIM']]).of['3'].under,'Under Lea')});
t('class teams: circles never loop, every person once',function(){
 var T=teams(TP.map(function(r){return r[0]==='10'?['10','Kiki','11']:r[0]==='11'?['11','Zed','10']:r}));
 var ids=[];T.groups.forEach(function(g){ids=ids.concat(plain(g.ids))});
 eq(ids.sort(),TP.map(function(r){return r[0]}).sort());eq(T.of['11'].team,'none')});
t('class teams: an older snapshot places someone the newest lacks',function(){
 eq(teams([['11','Zed Oh']],{gens:[GEN1,[{name:'ZED OH',up:'PIA SUTEJA'}]]}).of['11'].under,'Under Pia Suteja')});
t('class postmeeting text, event and rows with or without the new fields',function(){
 eq(box.cxPostText('Ani','09:00'),'Makasih uda join RCP, Ani! Lanjut ke postmeeting yuk, jam 9 ya');
 eq(box.cxPostText('Ani','09:30'),'Makasih uda join RCP, Ani! Lanjut ke postmeeting yuk, jam 9.30 ya');
 eq(box.cxPostText('Ani',''),'Makasih uda join RCP, Ani! Lanjut ke postmeeting yuk');
 eq(['RCP Postmeeting','RCP','Postmeeting'].map(box.cxIsPost),[true,false,false]);
 var G=box.cxLogs([log('2026-12-24','a','1'),Object.assign(log('2026-12-24','b','1'),{post:'09:02'})]);
 eq([box.cxStamp({ids:['a']},'2026-12-24',G,'post'),box.cxStamp({ids:['b']},'2026-12-24',G,'post')],['','09:02']);
 var old=plain(box.cxPeople([{id:'a',keys:'[]',off:''},{id:'b',keys:'[]',off:'into:a',under:'me'}]));eq(old[0].under,'me');
 var m=plain(S.mgMerge('classlog',[log('2026-12-24','a','1')],[Object.assign(log('2026-12-24','a','1'),{post:''})],[Object.assign(log('2026-12-24','a','1'),{post:'09:02'})]));
 eq(m.rows[0].post,'09:02')});
t('class came often and now gone is marked',function(){eq([box.cxCare({visits:5,streak:2}),box.cxCare({visits:4,streak:3}),box.cxCare({visits:8,streak:1})],[true,false,false])});
