/* js/group-logic.js: the Group PDF. Made-up people only. */
var fs=require('fs'),path=require('path'),vm=require('vm');
var box={};vm.createContext(box);
var read=function(f){return fs.readFileSync(path.join(__dirname,'..','js',f),'utf8')};
var cln=read('cleanup.js');vm.runInContext(cln.slice(cln.indexOf('/*CLN-LOGIC-START*/'),cln.indexOf('/*CLN-LOGIC-END*/')),box);
vm.runInContext("function dIso(s){var m=/^(\\d{4})-(\\d\\d)-(\\d\\d)/.exec(String(s||''));return m?m[0]:''}",box);
vm.runInContext(read('group-logic.js'),box);
function plain(x){return JSON.parse(JSON.stringify(x))}
var X=[50.66,68.78,217.67,307,336.78,366.56,396.33,426.11,485.67];
/* one person as pdf.js gives them: a list of lines per column */
function person(y,cells){var out=[];cells.forEach(function(c,i){[].concat(c).forEach(function(s,k){if(s!=='')out.push({s:s,x:X[i],y:y-k*8,w:s.length*3})})});return out}
function pdf(people,o){o=o||{};
 var items=[{s:'Genealogy type',x:73,y:676},{s:o.type||'Group',x:150,y:676},{s:'Commission Period',x:56,y:664},{s:o.period===undefined?'December 2026':o.period,x:150,y:664},{s:'Level',x:43,y:638},{s:'Name',x:131,y:638},{s:'Order',x:310,y:630},{s:'sary',x:372,y:630},{s:'Page 1/',x:540,y:16,w:31},{s:'1',x:571,y:16,w:5}];
 var y=608;people.forEach(function(p){var it=person(y,p);items=items.concat(it);y-=22});return [items]}
var ROOT=['0','PT. SAMPLE HOLDING','Lapis',['11/9/20','26'],['Novem','ber 24'],['7/13/20','20 (6)'],['Indone','sia'],['+62081100000','01'],['office@gm','ail.com']];
var ANA=['1',['ANA PUTRI SAMPLE','PANJANG'],'Brand Affiliate',['12/29/2','026'],['Februa','ry 29'],['1/10/20','26 (0)'],['Indone','sia'],['+62081200000','022'],['ana@example.co','m']];
var BUDI=['2','BUDI CONTOH','Member','',['June','16'],['12/29/2','025 (1)'],'Singapore','+6590000003','office+budi@gmail.com'];
function parse(rows,o){return box.gfParse(pdf(rows,o))}

t('group: columns by x, lines by y, wrapped cells joined (names with a space, the rest without)',function(){
 var P=parse([ROOT,ANA,BUDI]);eq(P.errors,[]);eq([P.type,P.period,P.rows.length],['Group','2026-12',3]);
 eq(plain(P.rows[1]),{lvl:1,name:'ANA PUTRI SAMPLE PANJANG',title:'Brand Affiliate',last:'2026-12-29',birth:'--02-29',join:'2026-01-10',market:'Indonesia',phone:'6281200000022',email:'ana@example.com'});
 eq([P.rows[0].phone,P.rows[0].birth],['628110000001','--11-24']);eq([P.rows[2].last,P.rows[2].birth,P.rows[2].join],['','--06-16','2025-12-29'])});
t('group: a birthday and a date printed as one piece are two columns again',function(){
 var P=pdf([ROOT]);P[0]=P[0].concat(person(586,['1','CICI TEST','Brand Affiliate','6/1/2026']),[{s:'April 12 4/30/20',x:336.78,y:586,w:56},{s:'25 (1) ',x:366.56,y:578,w:29}]);
 var R=box.gfParse(P);eq(R.errors,[]);eq([R.rows[1].birth,R.rows[1].join],['--04-12','2025-04-30'])});
t('group: the next page has no header and may continue a person',function(){
 var P=pdf([ROOT,['1','DODI MOCK','Brand Affiliate','','','','','','']]);P.push(person(745,['2','EKA DEMO','Brand Affiliate',['12/29/2','026']]));
 var R=box.gfParse(P);eq(R.errors,[]);eq(R.rows.map(function(r){return r.name}),['PT. SAMPLE HOLDING','DODI MOCK','EKA DEMO']);eq(R.rows[2].last,'2026-12-29')});
t('group: anything unreadable stops with a line that names it',function(){
 var has=function(P,re){if(!P.errors.some(function(e){return re.test(e)}))throw new Error('no error '+re+': '+JSON.stringify(P.errors))};
 has(parse([ROOT,BUDI]),/BUDI CONTOH.*jumps from level 0 to 2/);
 var bad=ANA.slice();bad[3]='13/40/2026';has(parse([ROOT,bad]),/last order date of "ANA PUTRI SAMPLE PANJANG".*13\/40\/2026/);
 bad=ANA.slice();bad[4]='Smarch 3';has(parse([ROOT,bad]),/birth date/);
 bad=ANA.slice();bad[5]='2026';has(parse([ROOT,bad]),/anniversary date/);
 bad=ANA.slice();bad[1]='';has(parse([ROOT,bad]),/level 1 has no name/);
 bad=ANA.slice();bad[0]='';has(parse([ROOT,bad]),/could not be read/);
 has(parse([ROOT],{type:'Team'}),/not a Group/);has(parse([ROOT],{period:''}),/commission period/);has(parse([ANA]),/not level 0/)});
t('group: the type line names the report',function(){
 eq([box.gfType(pdf([ROOT])),box.gfType(pdf([ROOT],{type:'Team'})),box.gfType([[{s:'hello',x:1,y:1}]])],['Group','Team',''])});

function P(lvl,name,o){return Object.assign({lvl:lvl,name:name,title:'Brand Affiliate',last:'',birth:'',join:'2026-01-05',market:'Indonesia',phone:'',email:''},o)}
var FILE=[P(0,'PT. SAMPLE HOLDING',{phone:'6281'}),P(1,'ANA SAMPLE',{last:'2026-11-01'}),P(2,'BUDI CONTOH'),P(1,'CICI TEST')];
var keys=function(L){return L.map(function(r){return r.name}).sort()};
t('group: only new, changed and gone people are written; older rows stay; the same file writes nothing new',function(){
 var a=box.gfPlan([],FILE,'2026-11-30');eq([a.rows.length,a.added.length,a.same],[5,4,false]);
 var again=box.gfPlan(a.rows,FILE,'2026-11-30');eq([again.same,again.added.length,again.rows.length],[true,0,5]);
 var later=box.gfPlan(a.rows,FILE,'2026-12-05');eq([later.rows.length,later.rows.filter(function(r){return r.asof==='2026-12-05'}).map(function(r){return r.key})],[6,['_file']]);
 var f2=[FILE[0],P(1,'NEW ONE'),P(1,'ANA SAMPLE',{last:'2026-12-20'}),P(1,'CICI TEST')];
 var b=box.gfPlan(a.rows,f2,'2026-12-30');
 eq([keys(b.added),keys(b.left),keys(b.newer)],[['NEW ONE'],['BUDI CONTOH'],['ANA SAMPLE']]);
 eq(keys(b.rows.filter(function(r){return r.asof==='2026-12-30'&&r.key!=='_file'})),['ANA SAMPLE','BUDI CONTOH','NEW ONE']);
 eq(b.rows.filter(function(r){return r.asof==='2026-11-30'}).length,5);
 var now=box.gfSorted(box.gfCur(b.rows)).filter(function(r){return r.gone!=='1'});eq(now.map(function(r){return r.name}),['PT. SAMPLE HOLDING','NEW ONE','ANA SAMPLE','CICI TEST']);
 /* back again later: a new row, not gone */
 var c=box.gfPlan(b.rows,FILE,'2027-01-02');eq(box.gfCur(c.rows)['budi contoh|2026-01-05'].gone,'')});
t('group: the same date replaces that date, and a decision is never lost',function(){
 var a=box.gfPlan([],FILE,'2026-12-30'),k='ana sample|2026-01-05';box.gfCur(a.rows)[k].pid='p1';
 var b=box.gfPlan(a.rows,[FILE[0],P(1,'ANA SAMPLE',{last:'2026-12-29'}),FILE[3]],'2026-12-30');
 eq([box.gfCur(b.rows)[k].pid,b.rows.filter(function(r){return r.asof==='2026-12-30'}).length,keys(b.left)],['p1',4,['BUDI CONTOH']]);
 var c=box.gfPlan(b.rows,FILE,'2027-01-02');eq(box.gfCur(c.rows)[k].pid,'p1')});
t('group: two people with one name and join date stay two people',function(){
 var a=box.gfPlan([],[FILE[0],P(1,'ANA SAMPLE'),P(1,'ANA SAMPLE')],'2026-12-30');eq(a.rows.length,4);eq(box.gfCur(a.rows)['ana sample|2026-01-05#2'].name,'ANA SAMPLE')});

function cur(list){var a=box.gfPlan([],list,'2026-12-30');return box.gfSorted(box.gfCur(a.rows))}
t('group: names match whatever the order, commas, dots, case and titles',function(){
 ['SAMPLE, ANA','Ana Sample, S.H.','dr. ana sample','Ir.Ana Sample SH','ana sample skg','Ana Sample, M.H'].forEach(function(n){eq(box.gfNorm(n),box.gfNorm('ANA SAMPLE'),n)});
 eq(box.gfNorm('Sh'),'sh')});
t('group: automatic only for one live person; a merged match follows to who they were merged into',function(){
 var hq=[{id:'a',name:'Ana Sample, SH',stage:'Customer'},{id:'o',name:'Budi Contoh',stage:'Merged',mergedInto:'n'},{id:'n',name:'Budi Baru',stage:'Partner'},{id:'c1',name:'Cici Test'},{id:'c2',name:'Test Cici'}];
 var m=box.gfMatch(cur(FILE),hq);eq(plain(m.auto),{'ana sample|2026-01-05':'a','budi contoh|2026-01-05':'n'});
 eq(plain(m.unclear),[{key:'cici test|2026-01-05',sug:['c1','c2']}])});
t('group: a name twice in the file, or a person already linked, is never automatic',function(){
 var m=box.gfMatch(cur([FILE[0],P(1,'ANA SAMPLE'),P(1,'ANA SAMPLE')]),[{id:'a',name:'Ana Sample'}]);eq([plain(m.auto),m.unclear.length],[{},2]);
 var L=cur(FILE);L[1].pid='b';m=box.gfMatch(L,[{id:'b',name:'Budi Contoh'}]);eq(m.auto['budi contoh|2026-01-05'],undefined);eq(m.unclear.filter(function(u){return u.key===L[1].key}).length,0);
 L[3].pid='-';eq(box.gfMatch(L,[]).unclear.map(function(u){return u.key}),['budi contoh|2026-01-05'])});
t('group: suggestions by any name part and by phone, but never by a shared phone',function(){
 var f=[FILE[0],P(1,'RINA MOCK',{phone:'62855'}),P(1,'TONO DUMMY',{phone:'62866'}),P(1,'WATI DEMO',{phone:'62866'}),P(1,'YANA FAKE',{phone:'6281'})];
 var hq=[{id:'ph',name:'Someone Else',phone:'0855'},{id:'fn',name:'Rina Kartika'},{id:'sh',name:'Other',phone:'0866'},{id:'rt',name:'Another',phone:'081'}];
 var m=box.gfMatch(cur(f),hq),s={};m.unclear.forEach(function(u){s[u.key.split('|')[0]]=plain(u.sug)});
 eq(s,{'mock rina':['ph','fn'],'dummy tono':[],'demo wati':[],'fake yana':[]});
 var own=box.gfOwn([{lvl:'0',phone:'6281',email:'office@x.com'},{lvl:'1',phone:'62855',email:'rina@x.com'},{lvl:'1',phone:'6281',email:'office+a@x.com'},{lvl:'1',email:'b@x.com'},{lvl:'1',email:'b@x.com'},{lvl:'1',email:'rina+b@x.com'}]);
 eq([own.phone({phone:'62855'}),own.phone({phone:'6281'}),own.email({email:'rina@x.com'}),own.email({email:'office+a@x.com'}),own.email({email:'b@x.com'}),own.email({email:'rina+b@x.com'}),own.email({email:'office@x.com'})],['62855','','rina@x.com','','','',''])});
t('group: fills an empty birthday and a newer order date, nothing else',function(){
 var r={birthday:'',lastOrder:'2026-10-01',stage:'Partner',phone:'1'};
 eq(plain(box.gfFill(r,{birth:'--03-05',last:'2026-12-01'})),{birthday:'',lastOrder:'2026-10-01'});eq(r,{birthday:'--03-05',lastOrder:'2026-12-01',stage:'Partner',phone:'1'});
 eq(plain(box.gfFill(r,{birth:'--04-06',last:'2026-11-01'})),{});
 var old={birthday:'5 March',lastOrder:'sometime'};eq(plain(box.gfFill(old,{birth:'--04-06',last:'2026-11-01'})),{})});

function n(key,o){return Object.assign({key:key,pid:'',birth:'',join:'',last:'',hqLast:'',bought:'',contacted:'',stage:''},o)}
var texts=function(L){return L.map(function(x){return x.key+': '+x.text})};
t('needs you: birthdays from 3 days ago to 14 ahead, over the year end',function(){
 var L=[n('a',{birth:'--01-07'}),n('b',{birth:'--12-28'}),n('c',{birth:'--12-27'}),n('d',{birth:'--01-15'}),n('e',{birth:'--12-31'}),n('f',{birth:'--01-14'}),n('g',{birth:'1990-01-01'}),n('x',{birth:'--01-01',pid:'-'})];
 eq(texts(box.gfNeeds(L,'2026-12-31')),['b: Birthday was 28 Dec','e: Birthday today','g: Birthday 1 Jan','a: Birthday 7 Jan','f: Birthday 14 Jan']);
 eq(texts(box.gfNeeds([n('a',{birth:'--12-30'})],'2027-01-02')),['a: Birthday was 30 Dec'])});
t('needs you: 29 February falls on the 28th in a short year',function(){
 eq(box.gfBdayIn('--02-29','2027-02-14'),14);eq(box.gfBdayIn('--02-29','2027-03-03'),-3);eq(box.gfBdayIn('--02-29','2027-03-04'),null);eq(box.gfBdayIn('--02-29','2028-02-28'),1)});
t('needs you: check in 30 to 75 days after the newest order, no order yet for a year; quiet when contacted or Not Now',function(){
 var L=[n('a',{last:'2026-12-01'}),n('b',{last:'2026-12-02'}),n('c',{last:'2026-10-17'}),n('d',{last:'2026-10-16'}),n('e',{last:'2026-10-20',hqLast:'2026-12-20'}),n('f',{last:'2026-08-01',bought:'2026-11-01'}),
  n('g',{join:'2025-12-31'}),n('h',{join:'2025-12-30'}),n('i',{join:'2026-10-05',contacted:'2026-12-17'}),n('j',{join:'2026-10-05',contacted:'2026-12-16'}),n('k',{last:'2026-11-01',stage:'Not Now'}),n('m',{birth:'--01-02',last:'2026-11-01',stage:'Not Now'})];
 eq(texts(box.gfNeeds(L,'2026-12-31')),['m: Birthday 2 Jan','a: Check in, ordered 1 Dec','f: Check in, ordered 1 Nov','c: Check in, ordered 17 Oct','j: No order yet, joined 5 Oct','g: No order yet, joined 31 Dec'])});
t('needs you: each person once',function(){
 eq(texts(box.gfNeeds([n('a',{pid:'p',birth:'--01-02',last:'2026-11-01'}),n('b',{pid:'p',last:'2026-11-01'})],'2026-12-31')),['a: Birthday 2 Jan'])});
t('group: names in capitals show in normal case, titles stay in capitals',function(){
 var src=read('day-gen.js'),a=src.indexOf('function gCase('),b=src.indexOf('\n/*',a);vm.runInContext(src.slice(a,b),box);
 eq(['ANA SAMPLE, SH.','ANA SAMPLE, SH, MH','BUDI CONTOH SKG','Cici Test, Sh.','DODI MOCK SH., MH','SHANTI SH MOCK','PT. SAMPLE HOLDING','Sh'].map(function(n){return box.gCase(n)}),
  ['Ana Sample, SH','Ana Sample, SH, MH','Budi Contoh SKG','Cici Test, SH','Dodi Mock SH, MH','Shanti Sh Mock','PT. Sample Holding','Sh'])});
