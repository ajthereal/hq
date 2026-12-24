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

/* couples split in two */
function row(id,name,keys,more){return Object.assign({id:id,name:name,keys:JSON.stringify(keys),off:'',under:'',added:''},more||{})}
function pair(more){return [row('a','Ann',['ANN BOB','ANN LEGAL','ANN']),row('b','Bob',['BOB'],Object.assign({pair:'a',split:'2026-12-10'},more||{}))]}
function two(rows){var all=box.cxPeople(rows||pair()),f=function(i){return all.filter(function(p){return p.id===i})[0]};return {all:all,a:f('a'),b:f('b')}}
var SH=box.cxRec([mtg('2026-12-08',['Ann Bob']),mtg('2026-12-09',['Someone']),mtg('2026-12-15',['Ann Legal']),mtg('2026-12-16',['Bob'])]);
function came(x,day,rec,G){return [box.cxCame(x.a,day,rec,G),box.cxCame(x.b,day,rec,G)]}
function tap(x,who,day,rec,rows){var w=box.cxTap(x[who],x.all,day,rec,box.cxLogs(rows));if(!w)return null;
 plain(w).forEach(function(v){var r=rows.filter(function(l){return l.date===day&&l.pid===v[0]})[0];if(r)r.came=v[1];else rows.push(log(day,v[0],v[1]))});
 return came(x,day,rec,box.cxLogs(rows))}
t('pair: shared history until the split, own after it',function(){
 var x=two(),G=box.cxLogs([log('2026-12-10','a','1'),log('2026-12-11','a','1')]);
 eq([came(x,'2026-12-08',SH,G),came(x,'2026-12-09',SH,G),came(x,'2026-12-10',SH,G),came(x,'2026-12-11',SH,G)],[[true,true],[false,false],[true,true],[true,false]]);
 eq([came(x,'2026-12-15',SH,G),came(x,'2026-12-16',SH,G)],[[true,false],[false,true]],'old lists after the split');
 eq(came(x,'2026-12-08',SH,box.cxLogs([log('2026-12-08','b','0')])),[true,false],'own 0 wins');
 eq(came(x,'2026-12-09',SH,box.cxLogs([log('2026-12-09','b','1')])),[false,true]);
 eq(box.cxDates({},box.cxLogs([log('2026-12-09','b','0')])),[])});
t('pair: lists that already held them apart are not mirrored, ticks still are',function(){
 var rec=box.cxRec([mtg('2026-12-01',['Bob']),mtg('2026-12-02',['Ann'])]),x=two();
 eq(came(x,'2026-12-02',rec,{}),[true,false]);
 eq(came(x,'2026-12-03',rec,box.cxLogs([log('2026-12-03','a','1')])),[true,true]);
 eq(tap(x,'b','2026-12-01',rec,[]),null,'own old list stays ticked')});
t('pair: unticking either half leaves the other as shown',function(){
 var x=two(),d='2026-12-09',rows=[];
 eq(tap(x,'a',d,SH,rows),[true,true]);
 eq(tap(x,'a',d,SH,rows),[false,true],'first unticked');
 eq(tap(x,'b',d,SH,rows),[false,false]);
 rows=[log(d,'a','1')];
 eq(tap(x,'b',d,SH,rows),[true,false],'mirrored second unticked');
 eq(rows.filter(function(r){return r.pid==='b'})[0].came,'0');
 eq(tap(x,'b',d,SH,rows),[true,true]);
 eq(tap(x,'b','2026-12-08',SH,[]),[true,false],'second mirrored from an old list can be cleared');
 eq(tap(x,'a','2026-12-08',SH,[]),null);
 rows=[log('2026-12-11','a','1'),log('2026-12-11','b','1')];
 eq(tap(x,'a','2026-12-11',SH,rows),[false,true]);
 eq(rows.length,2)});
t('pair: the quiet line says so while the last record is shared',function(){
 var x=two(),D=box.cxDates(SH,{}),line=function(p,day){return box.cxLine(box.cxStats(p,day,D,SH,{}),'',day)};
 eq([line(x.a,'2026-12-09'),line(x.b,'2026-12-09')],['As a pair, came last time','As a pair, came last time']);
 eq(line(x.b,'2026-12-10'),'As a pair, missed last time, last came 8 Dec');
 eq([line(x.a,'2026-12-16'),line(x.b,'2026-12-16')],['Came last time','Missed the last 2, last came 8 Dec'])});
t('pair: Monitoring counts the couple once, under the first',function(){
 var x=two(),lead=[{n:'Ann',key:'ANN LEGAL'},{n:'Bob',key:'OTHER BOB'}];
 var out=plain(box.cxAddTicks([{d:'2026-12-16',set:{'BOB':1}}],x.all,box.cxLogs([log('2026-12-17','b','1'),log('2026-12-17','a','1'),log('2026-12-18','b','0')]),lead));
 eq(out.map(function(e){return [e.d,e.set['ANN LEGAL'],e.set['OTHER BOB']]}),[['2026-12-16',1,undefined],['2026-12-17',1,undefined]])});
t('pair: the second sits right after the first, before their downlines, without joining names',function(){
 var P=function(under){return box.cxPeople([row('1','Lea',['LEA LIM']),row('2','Mo',['MO TAN']),row('3','Nina',['NINA GO']),row('1b','Sam',['SAM'],{pair:'1',split:'2026-12-10'}),row('2b','Tara',['TARA'],{pair:'2',split:'2026-12-10',under:under||''}),row('9','Pia',['PIA SUTEJA'])])};
 var T=box.cxTeams({people:P(),gens:[GEN1],trees:[TREE],rising:[],alias:[],owner:['OWNER CO','Owner']});
 eq(shape(T),[['Lea','','1:0 1b:0'],['Mo Team','Under Lea','2:0 2b:0 3:1'],['Direct to you','','9:0']]);
 eq([T.of['1b'].under,T.of['2b'].under,T.of['2'].under,T.of['3'].under],['Direct to you','Under Lea Sam','Under Lea Sam','Under Mo Tara']);
 eq(plain(T.choices('2')).map(function(c){return c.v}).indexOf('2b'),-1,'no circle through the partner');
 T=box.cxTeams({people:P('9'),gens:[GEN1],trees:[TREE],rising:[],alias:[],owner:['OWNER CO','Owner']});
 eq([T.of['2b'].under,T.of['2b'].team],['Under Pia','me']);
 var H=P();H.filter(function(p){return p.id==='2'})[0].off=true;
 T=box.cxTeams({people:H,gens:[GEN1],trees:[TREE],rising:[],alias:[],owner:['OWNER CO','Owner']});
 eq(shape(T)[1],['Mo Team','Under Lea','3:0 2b:0'])});
t('pair: follows a merged first half, and splits, undoes, joins and splits again',function(){
 var m=box.cxPeople(pair().concat([row('z','Zed',['ZED'])]).map(function(r){return r.id==='a'?Object.assign(r,{off:'into:z'}):r}));
 eq(plain(m.filter(function(p){return p.id==='b'})[0].of.id),'z');
 var rows=[row('a','Ann Bob',['ANN BOB'])],was=JSON.stringify(rows);
 var split=function(){return box.cxSplit(rows,box.cxPeople(rows),'a','Ann','Bob','2026-12-24')};
 var u=split();
 eq([rows[0].name,plain(JSON.parse(rows[0].keys)),rows[1].name,rows[1].keys,rows[1].pair,rows[1].split],['Ann',['ANN BOB','ANN'],'Bob','["BOB"]','a','2026-12-24']);
 eq(rows[1].id,box.cxId('a|pair'),'two devices give the same id');
 box.cxUnsplit(rows,u);eq(JSON.stringify(rows),was);
 split();rows[0].name='Ann Bob';rows[1].off='into:a';eq(box.cxPeople(rows).length,1);
 var u2=split();eq([rows.length,rows[1].off,box.cxPeople(rows).length],[2,'',2]);
 box.cxUnsplit(rows,u2);eq([rows.length,rows[1].off,rows[0].name],[2,'into:a','Ann Bob'])});
t('pair: first name in messages',function(){eq(['Dan (Vera)','Dan(Vera)','Ann'].map(box.cxFirst),['Dan','Dan','Ann'])});
t('pair: a split keeps today apart unless the couple already came',function(){
 var p=box.cxPeople([row('a','Ann Bob',['ANN BOB'])])[0],day=function(G){return box.cxSplitDay(p,'2026-12-24','2026-12-23',{},box.cxLogs(G))};
 eq([day([]),day([log('2026-12-24','a','1')])],['2026-12-23','2026-12-24']);
 eq(box.cxSplitDay(p,'2026-12-24','2026-12-23',box.cxRec([mtg('2026-12-24',['Ann Bob'])]),{}),'2026-12-24');
 var x=two(pair({split:'2026-12-23'}));
 eq(came(x,'2026-12-24',{},box.cxLogs([log('2026-12-24','a','1')])),[true,false])});
t('pair: no split day only sets two people side by side',function(){
 var x=two(pair({split:''})),G=box.cxLogs([log('2026-12-09','a','1')]);
 eq([came(x,'2026-12-09',SH,G),came(x,'2026-12-08',SH,G),came(x,'2026-12-16',SH,G)],[[true,false],[true,false],[false,true]]);
 eq(box.cxLine(box.cxStats(x.b,'2026-12-10',box.cxDates(SH,G),SH,G),'','2026-12-10'),'Not joined yet');
 eq(plain(box.cxTap(x.a,x.all,'2026-12-09',SH,G)),[['a','']]);
 var out=plain(box.cxAddTicks([],x.all,box.cxLogs([log('2026-12-17','b','1')]),[{n:'Ann',key:'ANN LEGAL'}]));
 eq(out[0].set['ANN LEGAL'],undefined)});
t('pair: a second with their own row keeps their downline, and still sits by the first',function(){
 var P=function(split){return box.cxPeople([row('1','Lea',['LEA LIM']),row('2','Pia',['PIA SUTEJA']),row('2b','Nina',['NINA GO'],{pair:'2',split:split}),row('r','Rudi Hand',['RUDI HAND'])])};
 var go=function(split,gen){return box.cxTeams({people:P(split),gens:[gen||GEN1],trees:[TREE],rising:[],alias:[],owner:['OWNER CO','Owner']})};
 eq([go('').of.r.under,go('').of['2b'].under],['Under Nina','Direct to you']);
 eq(shape(go(''))[1],['Direct to you','','2:0 2b:0 r:1']);
 var T=go('',[{name:'OWNER CO',up:''},{name:'NINA GO',up:'OWNER CO'},{name:'PIA SUTEJA',up:'NINA GO'}]);
 eq([T.of['2'].under,T.of['2b'].under,T.of['2'].team],['Direct to you','Direct to you','me'],'the first under the second never loops')});
t('pair: a second with other rows counted into them is still a half',function(){
 var rows=pair().concat([row('c','Bobby',['BOBBY'],{off:'into:b'})]),x=two(rows);
 eq([x.all.length,plain(x.b.ids),x.b.of.id,x.a.half.id],[2,['b','c'],'a','b']);
 eq(came(x,'2026-12-11',{},box.cxLogs([log('2026-12-11','c','1')])),[false,true]);
 rows[1].off='into:a';eq(box.cxPeople(rows).length,1);
 box.cxSplit(rows,box.cxPeople(rows),'a','Ann','Bob','2026-12-23');x=two(rows);
 eq([rows.length,plain(x.b.ids),x.b.of.id],[3,['b','c'],'a'])});
