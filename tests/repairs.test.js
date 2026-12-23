var fs=require('fs'),vm=require('vm'),path=require('path');
var noop=function(){},el={addEventListener:noop,getElementById:function(){return null},querySelector:function(){return null}};
var ctx={console:console,setTimeout:function(){return 0},clearTimeout:noop,toast:noop,syncDotSet:noop,document:el,
 localStorage:{getItem:function(){return null},setItem:noop,removeItem:noop},tasks:[]};
ctx.window=ctx;ctx.fetch=noop;ctx.addEventListener=noop;
vm.createContext(ctx);
['sync','tasks','people','sample','today','monitoring'].forEach(function(f){vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),ctx,{filename:f+'.js'})});
var run=function(s){return vm.runInContext(s,ctx)};
var day=function(s){return Date.parse(s+'T00:00:00Z')/864e5};
var on=function(s){ctx.TD=day(s)};
on('2026-12-24');
var bad={id:'Tue Dec 08 2026 00:00:00 GMT+0700 (Waktu Indonesia Barat)',t:'Call supplier',day:'Some Name',part:'',dur:'',ic:'',c:'',done:''};
t('shifted task rows become one proper task, and a second merge changes nothing',function(){
 var local=[run('normTask')(bad)],m=run('mgMerge')('tasks',[bad],local,[bad]);
 eq(m.rows.length,1);eq(m.rows[0].day,day('2026-12-08'));eq(m.rows[0].part,'morning');eq(m.rows[0].done,false);
 eq(m.rows[0].id,local[0].id);eq(m.rows[0].id>=9e14&&m.rows[0].id<Number.MAX_SAFE_INTEGER,true);
 var sheet=m.rows.map(run('mgStr')),again=run('mgMerge')('tasks',sheet,m.rows,sheet);
 eq(again.rows.length,1);eq(again.ext,[]);eq(run('mgStr')(again.rows[0]),sheet[0])});
var P=function(n,st,sent,x){return Object.assign({id:0,n:n,st:st,last:5,phone:'62800',ig:'',raw:{id:n,waiting:'1',sentDate:sent}},x||{})};
t('noReplyList: order and exclusions',function(){
 var old='2026-11-01',hold=P('hold','Closing',old);hold.raw.nextAction='On hold';
 var hot=P('hot','Prospect','2026-12-01');hot.raw.hot='yes';
 var lc=P('lastContact','Prospect','');lc.raw.lastContact='2026-10-01';
 var idle=P('notWaiting','Closing',old);idle.raw.waiting='';
 ctx.people=[P('namelist','Namelist',old),P('noContact','Closing',old,{phone:''}),P('newer','Prospect','2026-12-05'),lc,hot,P('closing','Closing','2026-12-10'),
  P('recent','Closing','2026-12-11'),P('today','Closing',old,{last:0}),P('no','Not Now',old),P('merged','Merged',old),P('partner','Partner',old),hold,idle];
 eq(run('noReplyList()').map(function(p){return p.n}),['closing','hot','lastContact','newer','namelist','noContact'])});
t('merged people are left out of grpP, their purchases still count in gvMonth',function(){
 ctx.people=[P('a','Customer',''),P('m','Merged',''),P('pt','Partner','')];
 ctx.PUR=[{pid:'a',date:'2026-12-02',gv:'100'},{pid:'m',date:'2026-12-03',gv:'50'},{pid:'pt',date:'2026-12-04',gv:'9'}];
 eq(run('grpP()').map(function(p){return p.n}),['a']);eq(run('gvMonth()'),150)});
t('goalMe: largest pdl this month, then cfg goal_personal, then 10,000',function(){
 var pdl=function(d,v){return {type:'pdl',period:d,value:v}},cfg={type:'cfg',scope:'goal_personal',value:'7000'};
 ctx.TDATA=[pdl('2026-12-07','4000'),pdl('2026-12-14','6000'),pdl('2026-11-30','99000'),cfg];eq(run('goalMe()'),6000);
 eq(run("myDl('2026-12')"),[{d:'2026-12-31',g:6000,def:1}],'passed deadlines are not the goal');
 ctx.TDATA=[cfg];eq(run('goalMe()'),7000);ctx.TDATA=[];eq(run('goalMe()'),10000)});
t('daysLeft counts today',function(){eq(run('daysLeft()'),8);on('2026-12-31');eq(run('daysLeft()'),1);on('2027-02-01');eq(run('daysLeft()'),28);on('2026-12-24')});
t('agoTxt wording',function(){eq([0,1,15,60,61,90,730,731].map(run('agoTxt')),['Today','Yesterday','15 days ago','60 days ago','2 months ago','2 months ago','24 months ago','2 years ago'])});
