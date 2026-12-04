var fs=require('fs'),vm=require('vm'),path=require('path');
var src=fs.readFileSync(path.join(__dirname,'..','js','sync.js'),'utf8');
var ctx={console:console,setTimeout:function(){return 0},clearTimeout:function(){},toast:function(){},syncDotSet:function(){},
 localStorage:{getItem:function(){return null},setItem:function(){}},document:{addEventListener:function(){},getElementById:function(){return null},querySelector:function(){return null}},
 XT:{touchlog:['hq-tlog',function(){return []},function(){}]},Response:function(){},Proxy:Proxy,Date:Date,JSON:JSON,Object:Object,Array:Array,String:String,Math:Math};
ctx.window=ctx;ctx.fetch=function(){};ctx.addEventListener=function(){};
vm.createContext(ctx);vm.runInContext(src,ctx);
var M=function(base,local,remote){return vm.runInContext('mgMerge',ctx)('touchlog',base,local,remote)};
var ids=function(m){return m.rows.map(function(r){return r.id}).sort()};
t('mgMerge: device deletes X while the sheet edited X -> X is kept (sheet version)',function(){
 var base=[{id:'1',v:'a'},{id:'2',v:'b'}],local=[{id:'1',v:'a'}],remote=[{id:'1',v:'a'},{id:'2',v:'B-edited'}];
 var m=M(base,local,remote);eq(ids(m),['1','2']);eq(m.rows.filter(function(r){return r.id==='2'})[0].v,'B-edited')});
t('mgMerge: device deletes X, sheet did not touch X -> X is deleted',function(){
 var base=[{id:'1',v:'a'},{id:'2',v:'b'}],m=M(base,[{id:'1',v:'a'}],base);eq(ids(m),['1'])});
t('mgMerge: device adds a row, sheet added another -> both kept',function(){
 var base=[{id:'1',v:'a'}],m=M(base,[{id:'1',v:'a'},{id:'2',v:'local'}],[{id:'1',v:'a'},{id:'3',v:'sheet'}]);eq(ids(m),['1','2','3'])});
t('mgMerge: device edits a row, sheet unchanged -> device edit wins',function(){
 var base=[{id:'1',v:'a'}],m=M(base,[{id:'1',v:'mine'}],base);eq(m.rows[0].v,'mine')});
t('mgMerge: sheet edits a row the device did not touch -> sheet edit comes in',function(){
 var base=[{id:'1',v:'a'}],m=M(base,[{id:'1',v:'a'}],[{id:'1',v:'theirs'}]);eq(m.rows[0].v,'theirs')});
