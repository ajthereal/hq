/* js/cleanup.js pure logic between CLN-LOGIC-START and CLN-LOGIC-END, birthday reading in js/today.js, and the wiring. Made-up names only. */
var fs=require('fs'),vm=require('vm'),path=require('path');
var read=function(f){return fs.readFileSync(path.join(__dirname,'..',f),'utf8')};
var src=read('js/cleanup.js'),a=src.indexOf('/*CLN-LOGIC-START*/'),b=src.indexOf('/*CLN-LOGIC-END*/');
if(a<0||b<0)throw new Error('CLN-LOGIC markers missing in js/cleanup.js');
var C={console:console,Math:Math,JSON:JSON,Date:Date,Array:Array};vm.createContext(C);vm.runInContext(src.slice(a,b),C);
var G=vm.createContext({Math:Math,JSON:JSON});vm.runInContext(read('people.gs').slice(read('people.gs').indexOf('/*PPL-LOGIC-START*/'),read('people.gs').indexOf('/*PPL-LOGIC-END*/')),G);

t('clnNorm matches pplNorm_ in people.gs',function(){['  Kak Rina  Tan','TAN, RINA','Bu Ani','Dr. Budi S.','Ko','Pak Ko Hendra','Ci Mei-Ling'].forEach(function(x){eq(C.clnNorm(x),G.pplNorm_(x),x)})});
t('clnPhone matches pplPhone_',function(){['0812-3456-789','+62 812 3456 789','9123 4567','6281234'].forEach(function(x){eq(C.clnPhone(x),G.pplPhone_(x),x)})});

var P=[{id:'a',name:'Rina Tan',phone:'0812 3456 7890',stage:'Customer'},{id:'b',name:'Kak Rina Tan',phone:'',stage:'Prospect'},{id:'c',name:'Budi',phone:'+62 812 3456 7890',stage:'Namelist'},
 {id:'d',name:'Budi Santoso',stage:'Namelist'},{id:'e',name:'Budi Hartono',stage:'Namelist'},{id:'f',name:'Dewi Lestarii',stage:'Namelist'},{id:'g',name:'Dewi Lestari',stage:'Partner'},
 {id:'h',name:'Sari',stage:'Namelist'},{id:'i',name:'Sari Lim',stage:'Customer'},{id:'j',name:'Rina Tan',stage:'Merged'},{id:'k',name:'',phone:'123',stage:'Namelist'}];
t('clnPairs: phone, name, similar spelling, short name, strongest first',function(){
 var r=C.clnPairs(P,[]).map(function(x){return [x.reason,x.a,x.b||x.cands.join(',')]});
 eq(r,[['Same phone','a','c'],['Same name','a','b'],['Similar spelling','g','f'],['Short name','h','i'],['Short name, could be several','c','d,e']])});
t('clnPairs: notdupes are skipped, merged rows ignored',function(){
 var r=C.clnPairs(P,[{a:'c',b:'a'},{a:'i',b:'h'},{a:'c',b:'d'}]);
 eq(r.map(function(x){return x.reason}),['Same name','Similar spelling','Short name']);eq([r[2].a,r[2].b],['c','e'])});
t('clnTarget follows mergedInto and notes',function(){var by={a:{id:'a',stage:'Customer'},m:{id:'m',stage:'Merged',notes:'merged into n'},n:{id:'n',stage:'Merged',mergedInto:'a'},x:{id:'x',stage:'Merged',notes:''}};
 eq(C.clnTarget(by.m,by),'a');eq(C.clnTarget(by.x,by),'')});
t('birthday: read, store and show',function(){
 eq(C.clnBday('1985-11-24'),{y:1985,m:11,d:24});eq(C.clnBday('--03-05'),{y:0,m:3,d:5});eq(C.clnBday('5 March'),{y:0,m:3,d:5});eq(C.clnBday('05 Mar'),{y:0,m:3,d:5});eq(C.clnBday('someday'),null);
 eq(C.clnBdStore(5,3,''),'--03-05');eq(C.clnBdStore(24,11,1985),'1985-11-24');eq(C.clnBdStore('','',''),'');eq(C.clnBdStore(5,'',''),null);eq(C.clnBdStore(31,2,''),null);eq(C.clnBdStore(29,2,''),'--02-29');eq(C.clnBdStore(29,2,2027),null);
 eq(C.clnBdText('--03-05'),'5 March');eq(C.clnBdText('1985-11-24'),'24 November 1985')});
t('clnDiff: only fields filled differently on both sides',function(){
 var f=[['stage','Stage'],['phone','Phone'],['email','Email']];eq(C.clnDiff({stage:'Customer',phone:'0812345678',email:''},{stage:'Prospect',phone:'+62 812345678',email:'x@y.z'},f).map(function(x){return x[0]}),['stage'])});
t('clnHits: name, other names and official name',function(){
 var R=[{id:'a',name:'Budi Santoso',stage:'X',aliases:'Om Budi'},{id:'b',name:'Ani',stage:'X',officialName:'LESTARI, ANI'},{id:'c',name:'Budi',stage:'Merged'}];
 eq(C.clnHits(R,'om').map(function(r){return r.id}),['a']);eq(C.clnHits(R,'lestari').map(function(r){return r.id}),['b']);eq(C.clnHits(R,'budi').map(function(r){return r.id}),['a'])});
t('clnMask shows the last 4 digits only',function(){eq(C.clnMask('0812-3456-7890'),'•••• 7890');eq(C.clnMask(''),'')});

/* today.js bdParse reads the new birthday formats too */
t('bdParse reads yyyy-mm-dd, --mm-dd and old text',function(){var s=read('js/today.js'),m=/function bdParse\([\s\S]*?\n function bdIn/.exec(s)||/function bdParse[\s\S]*?return \{m:mo,d:d\}\}/.exec(s);
 var X=vm.createContext({});vm.runInContext(m[0].replace(/\n function bdIn$/,''),X);
 eq(X.bdParse('1985-11-24'),{m:11,d:24});eq(X.bdParse('--03-05'),{m:3,d:5});eq(X.bdParse('5 March'),{m:3,d:5});eq(X.bdParse('05 Mar'),{m:3,d:5})});

/* wiring and copy */
t('cleanup.js is loaded before boot.js and cached by the service worker',function(){var h=read('index.html'),w=read('sw.js');
 if(h.indexOf('js/cleanup.js')<0||h.indexOf('js/cleanup.js')>h.indexOf('js/boot.js'))throw new Error('index.html');if(w.indexOf("'js/cleanup.js'")<0)throw new Error('sw.js SHELL')});
t('Clean up is reachable: render map, Find row, old People link, ?go=cleanup',function(){
 if(read('js/render.js').indexOf('cleanup:cleanupPage')<0)throw new Error('render');if(read('js/day-find.js').indexOf("['cleanup','Clean up'")<0)throw new Error('find');
 if(read('js/people-page.js').indexOf('data-tab="cleanup"')<0)throw new Error('people');if(read('js/notify.js').indexOf("go==='cleanup'")<0)throw new Error('deep link')});
t('the missing Apps Script message is the plain one',function(){if(src.indexOf("HQ's Apps Script doesn't have the people file yet. Paste it and redeploy, then try again.")<0)throw new Error('copy changed')});
