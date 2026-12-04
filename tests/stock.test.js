var fs=require('fs'),vm=require('vm'),path=require('path');
var src=fs.readFileSync(path.join(__dirname,'..','js','stock.js'),'utf8');
var a=src.indexOf('/*STK-LOGIC-START*/'),b=src.indexOf('/*STK-LOGIC-END*/');
if(a<0||b<0)throw new Error('STK-LOGIC markers missing in js/stock.js');
var ctx={console:console};vm.createContext(ctx);vm.runInContext(src.slice(a,b),ctx);
var mv=function(o){return Object.assign({'Date':'2026-01-01','Batch':'b1','Action':'arrived','Product':'TRME Shake','Qty':'1','Expiry':'2027-06','From':'','To':'rack','Person':'','Place':''},o)};
t('stock logic loads and exports stkBal',function(){eq(typeof ctx.stkBal,'function')});
t('arrived adds to the rack',function(){
 var bal=ctx.stkBal([mv({Qty:'3'})]);var q=bal.filter(function(l){return l.place==='rack'&&l.product==='TRME Shake'}).reduce(function(s,l){return s+l.qty},0);eq(q,3)});
t('arrived then give takes it off the rack',function(){
 var bal=ctx.stkBal([mv({Qty:'3'}),mv({Action:'give',Qty:'1',From:'rack',To:'out',Person:'Ann',Batch:'b2'})]);
 var q=bal.filter(function(l){return l.place==='rack'&&l.product==='TRME Shake'}).reduce(function(s,l){return s+l.qty},0);eq(q,2)});
