/* js/year-logic.js and year.gs. Made-up names and numbers only. */
var fs=require('fs'),path=require('path'),vm=require('vm');
var box={};vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','year-logic.js'),'utf8'),box);
function plain(x){return JSON.parse(JSON.stringify(x))}
t('year: twelve targets grow and add up to the goal',function(){
 var T=box.yrTargets(1000,24000),s=T.reduce(function(a,b){return a+b},0);
 eq(T.length,12);eq(Math.abs(s-24000)<12,true,'sum '+s);eq(T.every(function(v,i){return !i||v>T[i-1]}),true);eq(box.yrTargets(null,5).length,0);eq(box.yrTargets(10,0).length,0)});
t('year: months come from the org rows of that year, the later row wins',function(){
 var R=[{type:'tov',scope:'org',period:'2030-01',value:'5'},{type:'tov',scope:'org',period:'2030-01',value:'7'},{type:'tov',scope:'personal',period:'2030-02',value:'9'},{type:'tov',scope:'org',period:'2029-12',value:'3'}];
 eq(plain(box.yrMonths(R,2030,Number)).slice(0,3),[7,null,null]);eq(box.yrMonths(R,'2029',Number)[11],3)});
t('year: pace against the day of the month',function(){
 var p=box.yrPace(400,1000,15,30);eq([p.done,p.pace,p.gap,p.near],[40,10,100,800]);
 eq(box.yrPace(0,1000,2,30).near,null,'too early to say');eq(box.yrPace(700,1000,15,30).gap,-200)});
t('year: committed is three in a row',function(){
 eq([[3,3,3,0],[0,3,3,0],[0,3,3,3],[3,0,3,3],[3,3,0,3],[null,null,3,3],[3,3,3,null]].map(function(h){return box.yrCommit(h,3)}),['in','near','in','','','','in'])});
t('year: steps by quarter',function(){eq(plain(box.yrSteps(30)),[9,16,23,30]);eq(plain(box.yrStep(30,4)),{n:16,end:6})});
t('year: never the same photo twice in a row, and one photo stays',function(){
 for(var i=0;i<20;i++)eq(box.yrPick(['a','b','c'],'b',i/20)==='b',false);eq(box.yrPick(['a'],'a',.9),'a');eq(box.yrPick([],'',.1),'');eq(box.yrPick(['a','b'],'x',.9999),'b')});
t('year: free time for reels',function(){
 var S=box.yrSlots([{d:1,busy:[[600,1080]]},{d:2,busy:[[780,900]]},{d:3,busy:[]},{d:5,busy:[[540,720]]}],90,2);
 eq(plain(S),[{d:3,a:600,b:690,next:0},{d:5,a:750,b:840,next:0}]);
 eq(box.yrSlots([{d:1,busy:[[600,1080]]}],90,2).length,0);
 eq(plain(box.yrSlots([{d:2,busy:[[690,1080]]}],90,2)),[{d:2,a:600,b:690,next:690}],'an exact fit starts at once')});
t('year: paid off and the estimate',function(){
 eq(plain(box.yrDebt(100,{'2030-01':10,'2030-02':10})),{paid:20,left:80,end:'2030-10'});eq(plain(box.yrDebt(100,{})),{paid:0,left:100,end:''});eq(box.yrDebt(20,{'2030-01':20}).end,'');
 eq([box.yrWhen('2031-02'),box.yrWhen('2031-07'),box.yrWhen('2031-11')],['early 2031','the middle of 2031','late 2031'])});
t('year: only the wife gets the dream, only the upline the lines',function(){
 var o={n:5,vol:10,target:20,month:'May',behind:2,com:1,comGoal:30,stepN:9,stepMonth:'June',dream:'Boat',leads:1,lines:6,note:'Hi',who:'wife'},w=box.yrMessage(o,String);
 eq(/Boat/.test(w)&&!/lines/.test(w)&&/2 behind pace/.test(w)&&/Hi$/.test(w),true);o.who='up';var u=box.yrMessage(o,String);eq(!/Boat/.test(u)&&/1 of 6 lines/.test(u),true)});

t('year: finished books of this year, both kinds',function(){eq(box.yrBooksDone({'2030-01':{main:{t:'A',done:'x'},light:{t:'B',done:'x'}},'2030-02':{main:{t:'C',done:''}},'2029-12':{main:{t:'D',done:'x'}}},2030),2);eq(box.yrBooksDone(null,2030),0)});

/* ---------- year.gs with a pretend Sheet, Drive and settings ---------- */
function server(){
 var rows=[],props={},cache={},files={},sent=[],now='10:00',dow='7',n=0;
 function range(r,c,h,w){return {setNumberFormat:function(){return this},setValues:function(v){v.forEach(function(x,i){rows[r-1+i]=x.slice()});return this}}}
 var folder={getId:function(){return 'F'},createFile:function(b){var id='p'+(++n);files[id]={getParents:function(){var k=0;return {hasNext:function(){return k<1},next:function(){k++;return folder}}},getBlob:function(){return {getContentType:function(){return 'image/jpeg'},getBytes:function(){return b}}}};return {getId:function(){return id}}}};
 files.other={getParents:function(){return {hasNext:function(){return false}}}};
 var g={console:console,JSON:JSON,Logger:{log:function(){}},hqChat:function(k,t){sent.push(t);return true},
  sh_:function(){return {getLastRow:function(){return rows.length},getRange:range,getDataRange:function(){return {getValues:function(){return rows}}}}},
  LockService:{getScriptLock:function(){return {waitLock:function(){},releaseLock:function(){}}}},
  PropertiesService:{getScriptProperties:function(){return {getProperty:function(k){return props[k]||null},setProperty:function(k,v){props[k]=v}}}},
  CacheService:{getScriptCache:function(){return {get:function(k){return cache[k]||null},put:function(k,v){cache[k]=v}}}},
  DriveApp:{Access:{PRIVATE:1},getFolderById:function(){return folder},getFoldersByName:function(){return {hasNext:function(){return false}}},createFolder:function(){return folder},getFileById:function(id){return files[id]}},
  Utilities:{DigestAlgorithm:{},Charset:{},getUuid:function(){return 'salt'},computeDigest:function(a,s){return 'h('+s+')'},base64Encode:function(x){return 'b'+x},base64Decode:function(x){return x},newBlob:function(b){return b},formatDate:function(d,z,f){return f==='HH:mm'?now:f==='u'?dow:'2030-01-06'}}};
 vm.createContext(g);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','year.gs'),'utf8'),g);
 return {act:function(o){return plain(g.yearAction_(o))},tick:function(t,d){now=t;dow=d||'1';g.yearTick()},sent:sent,rows:rows,props:props,cache:cache}}
t('year.gs: a secret dream never shows up without the code',function(){
 var S=server();
 eq(S.act({op:'save',kind:'dream',id:'d1',data:{name:'Boat'}}).ok,true);
 eq(S.act({op:'save',kind:'dream',id:'d2',data:{name:'Hush',secret:true}}).error,'code');
 var pic=S.act({op:'photo',photo:{mime:'image/jpeg',base64:'xx'}}).id;
 eq(S.act({op:'pic',id:pic}).error,'not-found','a photo of no dream');
 eq(S.act({op:'save',kind:'dream',id:'d2',data:{name:'Hush',secret:true,photos:[pic]},code:'abcd'}).ok,true);
 var g=S.act({op:'get'});eq(g.dreams.map(function(d){return d.name}),['Boat']);eq(/Hush|secret|d2/.test(JSON.stringify(g)),false);
 eq(S.act({op:'secret',code:'nope'}).error,'code');eq(S.act({op:'pic',id:pic}).error,'not-found');eq(S.act({op:'pic',id:pic,code:'abcd'}).ok,true);
 eq(S.act({op:'secret',code:'abcd'}).dreams[0].name,'Hush');
 eq(S.act({op:'save',kind:'dream',id:'d2',data:{name:'Hush'}}).error,'code','opening it up needs the code too');
 eq(S.act({op:'save',kind:'dream',id:'d2',data:{name:'Hush'},code:'abcd'}).ok,true);eq(S.act({op:'get'}).dreams.length,2);eq(S.rows.length,3,'one row each and the header')});
t('year.gs: five wrong codes close it for a while',function(){
 var S=server();S.act({op:'secret',code:'abcd'});for(var i=0;i<5;i++)S.act({op:'secret',code:'wrong'});
 eq(/Too many/.test(S.act({op:'secret',code:'abcd'}).message),true);S.cache.YEAR_BAD='';eq(S.act({op:'secret',code:'abcd'}).ok,true)});
t('year.gs: photos outside the folder and wrong kinds are refused',function(){
 var S=server();S.act({op:'save',kind:'dream',id:'d1',data:{name:'A',photos:['other']}});eq(S.act({op:'pic',id:'other'}).error,'not-found');
 eq(S.act({op:'save',kind:'people',id:'x',data:{}}).error,'bad-request');eq(S.act({op:'save',kind:'set',id:'d1',data:{}}).error,'bad-request');eq(S.act({op:'photo',photo:{mime:'text/html',base64:'x'}}).error,'bad-request')});
t('year.gs: settings keep what was not sent, and the amounts stay out of the normal reply',function(){
 var S=server();S.act({op:'save',kind:'set',id:'set',data:{goal:5,min:3}});S.act({op:'save',kind:'set',id:'set',data:{goal:6}});S.act({op:'save',kind:'debt',id:'debt',data:{total:77123}});
 var g=S.act({op:'get'});eq([g.set.goal,g.set.min],[6,3]);eq(JSON.stringify(g).indexOf('77123'),-1);eq(S.act({op:'debt'}).debt.total,77123)});
t('year.gs: each message once, in its hour, the week only on Sunday',function(){
 var S=server();S.tick('08:55');eq(S.sent.length,0);S.tick('09:02');S.tick('09:07');eq(S.sent,['Go talk to someone']);S.tick('14:00');S.tick('18:05');S.tick('20:31');S.tick('21:40');
 eq(S.sent,['Go talk to someone','How is it going so far?','Close the day']);
 S=server();S.tick('18:05','7');eq(S.sent,['Your week is ready']);S=server();S.tick('11:00');eq(S.sent.length,0,'too late, not sent');
 S.act({op:'save',kind:'set',id:'set',data:{times:{am:'11:30',pm:'bad'}}});S.tick('11:31');S.tick('14:01');eq(S.sent.length,2)});
t('apps-script.gs: the tab is never read or written by name',function(){
 var s=fs.readFileSync(path.join(__dirname,'..','apps-script.gs'),'utf8'),get=s.indexOf('String(e.parameter.name ||'),post=s.indexOf("String(b.name || '').trim())) return json_({ error: 'private' })");
 eq(get>0&&get<s.indexOf('const tail ='),true);eq(post>0&&post<s.indexOf('write_(b.name, b.rows)'),true);eq(post>s.indexOf("if (b.token !== TOKEN)"),true);eq(s.indexOf("n.toLowerCase() === 'year'")>0,true)});
