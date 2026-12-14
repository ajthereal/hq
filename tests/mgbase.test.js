var fs=require('fs'),vm=require('vm'),path=require('path');
var src=fs.readFileSync(path.join(__dirname,'..','js','sync.js'),'utf8');
/* a fake device storage shared by two loads of sync.js, so the second load is a reload */
var store={},LS={getItem:function(k){return k in store?store[k]:null},setItem:function(k,v){store[k]=String(v)},removeItem:function(k){delete store[k]}};
function load(){var ctx={console:console,setTimeout:function(){return 0},clearTimeout:function(){},toast:function(){},syncDotSet:function(){},
 localStorage:LS,document:{addEventListener:function(){},getElementById:function(){return null},querySelector:function(){return null}},
 XT:{touchlog:['hq-tlog',function(){return []},function(){}]},Response:function(){},Proxy:Proxy,Date:Date,JSON:JSON,Object:Object,Array:Array,String:String,Math:Math};
 ctx.window=ctx;ctx.fetch=function(){};ctx.addEventListener=function(){};vm.createContext(ctx);vm.runInContext(src,ctx);return ctx}
t('mg base: kept in memory only while nothing waits to be saved',function(){
 var c=load();vm.runInContext("mgSetBase('touchlog',[{id:'1',v:'a'}])",c);
 eq(store['hq-base-touchlog'],undefined,'not on the device');eq(vm.runInContext("mgBase('touchlog')",c),[{id:'1',v:'a'}],'in memory')});
t('mg base: a save queued before a reload still finds its base',function(){
 var c=load();vm.runInContext("mgSetBase('touchlog',[{id:'1',v:'a'}]);PEND.touchlog=true",c);
 var c2=load();eq(vm.runInContext("mgBase('touchlog')",c2),[{id:'1',v:'a'}],'base after reload');
 vm.runInContext("PEND.touchlog=false",c2);eq(store['hq-base-touchlog'],undefined,'removed once sent')});
