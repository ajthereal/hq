/* people.gs: pure logic between PPL-LOGIC-START and PPL-LOGIC-END, then every op against a small fake Sheet. Made-up names only. */
var fs=require('fs'),vm=require('vm'),path=require('path');
var src=fs.readFileSync(path.join(__dirname,'..','people.gs'),'utf8');
var a=src.indexOf('/*PPL-LOGIC-START*/'),b=src.indexOf('/*PPL-LOGIC-END*/');
if(a<0||b<0)throw new Error('PPL-LOGIC markers missing in people.gs');
var L={console:console,Math:Math,JSON:JSON};vm.createContext(L);vm.runInContext(src.slice(a,b),L);

/* ---- names and phones ---- */
t('pplNorm_: titles, case, spaces, "Surname, Given"',function(){
 eq(L.pplNorm_('  Kak  Rina   Tan '),'rina tan');eq(L.pplNorm_('Bu Ani'),'ani');eq(L.pplNorm_('TAN, RINA'),'rina tan');
 eq(L.pplNorm_('Dr. Budi S.'),'budi s');eq(L.pplNorm_('Ko'),'ko');eq(L.pplNorm_('Pak Ko Hendra'),'hendra')});
t('pplSim_: word order does not matter, typos score high',function(){
 eq(L.pplSim_('Rina Tan','Tan Rina'),1);if(L.pplSim_('Rina Tanuwijaya','Rina Tanuwijaja')<0.88)throw new Error('should be close');
 if(L.pplSim_('Rina Tan','Budi Santoso')>0.5)throw new Error('should be far')});
t('pplPhone_ matches the server phone rule',function(){eq(L.pplPhone_('0812-3456-789'),'628123456789');eq(L.pplPhone_('+62 812 3456 789'),'628123456789');eq(L.pplPhone_('9123 4567'),'6591234567')});

/* ---- merge plan ---- */
var K={id:'rina-tan',name:'Rina Tan',stage:'Customer',phone:'0812345678',email:'',tags:'vip, bsd',notes:'Likes tea',lastContact:'2026-11-01',lastOrder:'2026-10-01',added:'2026-05-01',aliases:'',market:'Jakarta'};
var M={id:'rina-2',name:'Kak Rina',stage:'Prospect',phone:'08129999999',email:'rina@example.com',tags:'BSD; tennis',notes:'Met at OPP',lastContact:'2026-12-01',lastOrder:'',added:'2026-03-01',aliases:'Rin',market:'Bandung'};
t('merge plan: blanks filled, differences kept unless picked',function(){
 var p=L.pplMergePlan_(K,M,{});
 eq(p.keep.email,'rina@example.com');eq(p.keep.stage,undefined);eq(p.keep.phone,undefined);eq(p.keep.market,undefined);eq(p.keep.name,undefined);
 eq(p.keep.lastContact,'2026-12-01');eq(p.keep.lastOrder,undefined);eq(p.keep.added,'2026-03-01');
 eq(p.keep.notes,'Likes tea · from Kak Rina: Met at OPP');eq(p.keep.tags,'vip; bsd; tennis');eq(p.keep.aliases,'Rin; Kak Rina');
 eq(p.merged,{stage:'Merged',mergedInto:'rina-tan'});eq(p.keep.id,undefined)});
t('merge plan: picks take the other value, the kept name never sits in aliases',function(){
 var p=L.pplMergePlan_(K,M,{name:'merge',stage:'merge',phone:'merge'});
 eq(p.keep.name,'Kak Rina');eq(p.keep.stage,'Prospect');eq(p.keep.phone,'08129999999');eq(p.keep.aliases,'Rin; Rina Tan')});
t('merge plan: a broken old merge row never makes the kept person Merged',function(){
 var p=L.pplMergePlan_(K,{id:'x',name:'Rina T',stage:'Merged',notes:''},{stage:'merge'});eq(p.keep.stage,undefined);eq(p.keep.aliases,'Rina T')});

/* ---- matching ---- */
var PEOPLE=[{id:'a',name:'Rina Tan',phone:'0812 3456 789',stage:'Customer'},{id:'b',name:'Budi Santoso',phone:'',stage:'Namelist',aliases:'Budi S; Om Budi'},
 {id:'c',name:'Dewi Lestari',phone:'',stage:'Prospect',officialName:'LESTARI, DEWI AYU'},{id:'d',name:'Ani',stage:'Namelist'},{id:'e',name:'Ani',stage:'Customer'},
 {id:'f',name:'Rina Tan',stage:'Merged',mergedInto:'a'}];
t('pplMatch_: same phone first',function(){eq(L.pplMatch_({externalName:'Someone Else',phone:'+628123456789'},PEOPLE),{personId:'a',score:3,reason:'Same phone'})});
t('pplMatch_: same name, alias or official name',function(){
 eq(L.pplMatch_({externalName:'SANTOSO, BUDI'},PEOPLE).personId,'b');eq(L.pplMatch_({externalName:'Om Budi'},PEOPLE).personId,'b');
 eq(L.pplMatch_({externalName:'LESTARI, DEWI AYU'},PEOPLE),{personId:'c',score:2,reason:'Same name'})});
t('pplMatch_: two people with the same name gives no candidate',function(){eq(L.pplMatch_({externalName:'Ani'},PEOPLE),{personId:'',score:2,reason:'Could be several people'})});
t('pplMatch_: close spelling, merged rows ignored',function(){
 eq(L.pplMatch_({externalName:'Budi Santosa'},PEOPLE),{personId:'b',score:1,reason:'Similar name'});
 eq(L.pplMatch_({externalName:'Nobody Here'},PEOPLE).personId,'');eq(L.pplMatch_({externalName:'Anni'},PEOPLE).personId,'')});

/* ---- old merges ---- */
t('pplTarget_: mergedInto, notes and chains',function(){
 var by={a:{id:'a',stage:'Customer'},m1:{id:'m1',stage:'Merged',notes:'merged into m2.'},m2:{id:'m2',stage:'Merged',mergedInto:'a'},m3:{id:'m3',stage:'Merged',notes:'merged into nobody'},m4:{id:'m4',stage:'Merged',mergedInto:'m4'}};
 eq(L.pplTarget_(by.m1,by),'a');eq(L.pplTarget_(by.m2,by),'a');eq(L.pplTarget_(by.m3,by),'');eq(L.pplTarget_(by.m4,by),'')});
t('pplNiceName_ and pplSlug_',function(){eq(L.pplNiceName_('TAN, RINA AYU'),'Rina Ayu Tan');eq(L.pplSlug_('Rina Tan',{'rina-tan':1,'rina-tan-2':1}),'rina-tan-3')});

/* ---- every op against a fake Sheet ---- */
function fakeSheet(tabs){
 var S={};
 function mk(name,rows){var d=rows.map(function(r){return r.slice()});var sh={name:name,d:d,
  getLastRow:function(){return d.length},getLastColumn:function(){return d.reduce(function(m,r){return Math.max(m,r.length)},0)},
  getDataRange:function(){return sh.getRange(1,1,Math.max(d.length,1),Math.max(sh.getLastColumn(),1))},
  getRange:function(r,c,nr,nc){nr=nr||1;nc=nc||1;var g={setNumberFormat:function(){return g},
    getValues:function(){var o=[];for(var i=0;i<nr;i++){var row=[];for(var j=0;j<nc;j++){var x=(d[r-1+i]||[])[c-1+j];row.push(x==null?'':x)}o.push(row)}return o},
    getValue:function(){return g.getValues()[0][0]},
    setValues:function(v){for(var i=0;i<nr;i++){while(d.length<r+i)d.push([]);for(var j=0;j<nc;j++)d[r-1+i][c-1+j]=v[i][j]}return g},
    setValue:function(v){return g.setValues([[v]])}};return g}};S[name]=sh;return sh}
 Object.keys(tabs).forEach(function(n){mk(n,tabs[n])});
 var sp={getSheetByName:function(n){return S[n]||null},insertSheet:function(n){return mk(n,[])},getId:function(){return 'x'}};
 return {S:S,sp:sp,rows:function(n){var d=S[n].d,h=d[0];return d.slice(1).map(function(r){var o={};h.forEach(function(k,i){o[k]=r[i]==null?'':String(r[i])});return o})}}}
function load(tabs){
 var F=fakeSheet(tabs),ctx={console:console,Math:Math,JSON:JSON,Date:Date,Object:Object,Array:Array,String:String,
  ss_:function(){return F.sp},backup_:function(n){ctx.backups.push(n)},backups:[],
  LockService:{getScriptLock:function(){return {waitLock:function(){},releaseLock:function(){}}}},
  SpreadsheetApp:{flush:function(){}},Utilities:{formatDate:function(d,tz,f){return f.length>10?'2026-12-27 10:00':'2026-12-27'}}};
 vm.createContext(ctx);vm.runInContext(src,ctx);ctx.F=F;ctx.act=function(b){return JSON.parse(JSON.stringify(ctx.pplAction_(b)))};return ctx}
var PH=['id','name','stage','phone','email','notes','tags','lastContact','added'];
function base(){return {
 people:[PH,['rina-tan','Rina Tan','Customer','0812345678','','Likes tea','vip','2026-11-01','2026-05-01'],['rina-2','Kak Rina','Prospect','','r@example.com','Met at OPP','','2026-12-01','2026-03-01'],
  ['old-1','Rina T','Merged','','','merged into rina-2','','',''],['lost-1','Ghost','Merged','','','merged into nobody','','',''],['budi','Budi Santoso','Namelist','','','','','','']],
 touchlog:[['id','pid','date','type'],['t1','rina-2','2026-12-01','Sent'],['t2','old-1','2026-01-01','Sent'],['t3','rina-tan','2026-11-01','Sent']],
 listmembers:[['lid','pid','status'],['L1','rina-2','Invited'],['L1','rina-tan','Came'],['L2','rina-2',''],['L3','old-1','']],
 stagelog:[['date','personId','name','from','to','reason','via'],['2026-12-01','rina-2','Kak Rina','Namelist','Prospect','','hq']],
 treenodes:[['snap','id','name','parent','tree','status','hq'],['s202612010900','n1','TAN, RINA','','group','','rina-2'],['s202612010900','n2','SANTOSO, BUDI','n1','group','',''],['s202612010900','n3','WIJAYA, NEW','n1','group','','']]}}

t('op merge: cells, history rows, stagelog, mergelog; listmembers clash left alone',function(){
 var c=load(base()),r=c.act({op:'merge',keepId:'rina-tan',mergeId:'rina-2',pick:{}});
 eq(r.ok,true);eq(r.moved,{touchlog:1,listmembers:1,stagelog:1,treenodes:1});eq(r.left.length,1);eq(r.left[0].lid,'L1');
 var P=c.F.rows('people'),k=P[0],m=P[1];
 eq(k.email,'r@example.com');eq(k.lastContact,'2026-12-01');eq(k.added,'2026-03-01');eq(k.aliases,'Kak Rina');eq(k.stage,'Customer');
 eq(m.stage,'Merged');eq(m.mergedInto,'rina-tan');
 eq(c.F.rows('touchlog').map(function(x){return x.pid}),['rina-tan','old-1','rina-tan']);
 eq(c.F.rows('listmembers').map(function(x){return x.pid}),['rina-2','rina-tan','rina-tan','old-1']);
 var sl=c.F.rows('stagelog');eq(sl.length,2);eq(sl[0].personId,'rina-tan');eq([sl[1].personId,sl[1].from,sl[1].to,sl[1].via],['rina-2','Prospect','Merged','merge']);
 eq(c.F.rows('mergelog').length,1);eq(c.F.rows('treenodes')[0].hq,'rina-tan');
 if(c.backups.indexOf('people')<0||c.backups.indexOf('touchlog')<0)throw new Error('backup missing')});
t('op merge: refuses a merged keep and a merge row that already has a target',function(){
 var c=load(base());eq(c.act({op:'merge',keepId:'old-1',mergeId:'budi'}).error,'bad-request');eq(c.act({op:'merge',keepId:'budi',mergeId:'old-1'}).error,'bad-request');
 eq(c.act({op:'merge',keepId:'budi',mergeId:'lost-1'}).ok,true);eq(c.F.rows('people')[3].mergedInto,'budi')});
t('op unmerge: puts every cell and row back, once',function(){
 var c=load(base()),before=JSON.stringify([c.F.rows('people'),c.F.rows('touchlog'),c.F.rows('listmembers'),c.F.rows('treenodes')]);
 var r=c.act({op:'merge',keepId:'rina-tan',mergeId:'rina-2',pick:{name:'merge'}});eq(c.F.rows('people')[0].name,'Kak Rina');
 var u=c.act({op:'unmerge',mergeLogId:r.mergeLogId});eq(u.ok,true);eq(u.changedSince,[]);eq(u.notFound,0);
 var after=[c.F.rows('people'),c.F.rows('touchlog'),c.F.rows('listmembers'),c.F.rows('treenodes')];
 /* new columns stay (blank), values match */
 after[0]=after[0].map(function(p){var o={};PH.forEach(function(k){o[k]=p[k]});return o});
 eq(JSON.stringify(after),before);
 var sl=c.F.rows('stagelog');eq([sl[2].from,sl[2].to,sl[2].via],['Merged','Prospect','undo merge']);
 eq(c.F.rows('mergelog')[0].undone,'2026-12-27');eq(c.act({op:'unmerge',mergeLogId:r.mergeLogId}).error,'done')});
t('op unmerge: a cell edited since the merge is left and listed',function(){
 var c=load(base()),r=c.act({op:'merge',keepId:'rina-tan',mergeId:'rina-2'});
 c.F.S.people.d[1][4]='new@example.com';
 var u=c.act({op:'unmerge',mergeLogId:r.mergeLogId});eq(u.changedSince.map(function(x){return x.field}),['email']);eq(c.F.rows('people')[0].email,'new@example.com')});
t('op notdupe: sorted pair, no repeats',function(){
 var c=load(base());eq(c.act({op:'notdupe',a:'rina-tan',b:'budi'}).added,true);eq(c.act({op:'notdupe',a:'budi',b:'rina-tan'}).added,false);
 eq(c.F.rows('notdupes'),[{a:'budi',b:'rina-tan',date:'2026-12-27'}])});
t('op repair: follows notes, re-points, lists the unresolved, undo works',function(){
 var c=load(base()),r=c.act({op:'repair'});
 eq(r.fixed,1);eq(r.moved,{touchlog:1,listmembers:1});eq(r.unresolved,[{id:'lost-1',name:'Ghost'}]);
 eq(c.F.rows('people')[2].mergedInto,'rina-2');eq(c.F.rows('touchlog')[1].pid,'rina-2');
 var lg=c.F.rows('mergelog')[0];eq(lg.by,'repair');
 eq(c.act({op:'unmerge',mergeLogId:lg.id}).ok,true);eq(c.F.rows('touchlog')[1].pid,'old-1');eq(c.F.rows('people')[2].mergedInto,'')});
t('op suggest + link: same, new, not mine, undo; repeats only refresh',function(){
 var c=load(base()),s=c.act({op:'suggest',system:'vg',items:[{externalId:'ID1',externalName:'SANTOSO, BUDI'},{externalId:'ID2',externalName:'LIM, SARI',data:{stage:'Partner'}},{externalId:'ID3',externalName:'X Y Z'}]});
 eq(s,{ok:true,linked:{},suggested:3,confirmed:0});
 var Lk=c.F.rows('links');eq([Lk[0].personId,Lk[0].reason,Lk[0].status],['budi','Same name','suggested']);eq(Lk[1].personId,'');
 var a1=c.act({op:'link',linkId:Lk[0].id,decision:'same'});eq(a1.ok,true);
 var P=c.F.rows('people');eq([P[4].officialName,P[4].nuskinId],['SANTOSO, BUDI','ID1']);
 var a2=c.act({op:'link',linkId:Lk[1].id,decision:'new'});eq(a2.created,{id:'sari-lim',name:'Sari Lim',stage:'Partner'});
 P=c.F.rows('people');eq([P[5].id,P[5].source,P[5].nuskinId,P[5].added],['sari-lim','Nu Skin','ID2','2026-12-27']);
 eq(c.act({op:'link',linkId:Lk[2].id,decision:'notmine'}).link.status,'notmine');
 eq(c.act({op:'link',linkId:Lk[2].id,decision:'undo'}).link.status,'suggested');eq(c.act({op:'link',linkId:Lk[1].id,decision:'undo'}).error,'bad-request');
 var s2=c.act({op:'suggest',system:'vg',items:[{externalId:'ID1',externalName:'SANTOSO, BUDI'},{externalId:'ID3',externalName:'X Y Z Q'}]});
 eq(s2,{ok:true,linked:{ID1:'budi'},suggested:0,confirmed:0});eq(c.F.rows('links').length,3);eq(c.F.rows('links')[2].externalName,'X Y Z Q')});
t('op suggest: autoLinkPhone in crmcfg confirms same-phone matches',function(){
 var tb=base();tb.crmcfg=[['key','value'],['autoLinkPhone','1']];var c=load(tb);
 eq(c.act({op:'suggest',system:'vg',items:[{externalId:'ID9',externalName:'Whoever',phone:'+62 812 345 678'}]}),{ok:true,linked:{ID9:'rina-tan'},suggested:0,confirmed:1})});
t('op suggestTree: blank hq nodes of the newest group snapshot, link sets hq',function(){
 var c=load(base()),r=c.act({op:'suggestTree'});eq([r.ok,r.nodes,r.suggested],[true,2,2]);
 var Lk=c.F.rows('links');eq(Lk[0].personId,'budi');eq(c.act({op:'link',linkId:Lk[0].id,decision:'same'}).ok,true);eq(c.F.rows('treenodes')[1].hq,'budi');
 eq(c.act({op:'link',linkId:Lk[1].id,decision:'new'}).created.stage,'Namelist');eq(c.F.rows('treenodes')[2].hq,'new-wijaya')});
t('unknown op answers a plain error',function(){var c=load(base());eq(c.act({op:'nope'}).error,'bad-op')});
t('apps-script.gs sends action people to people.gs, right under the token check',function(){
 var s=fs.readFileSync(path.join(__dirname,'..','apps-script.gs'),'utf8'),i=s.indexOf("if (b.token !== TOKEN) return json_({ error: 'token' });\n"),j=s.indexOf("if (b.action === 'people' && typeof pplAction_ === 'function')");
 if(i<0||j<0||j-i>80)throw new Error('people line missing or not under the token check')});
