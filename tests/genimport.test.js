var fs=require('fs'),vm=require('vm'),path=require('path');
var src=fs.readFileSync(path.join(__dirname,'..','js','gen-import.js'),'utf8');
var ctx={};vm.createContext(ctx);
vm.runInContext(src.slice(src.indexOf('/*GP-PARSER-START*/'),src.indexOf('/*GP-PARSER-END*/')),ctx);
/* one line of the PDF per row of pieces, top to bottom */
var parse=function(lines){return JSON.parse(JSON.stringify(ctx.gpParse([lines.map(function(l,i){return l.map(function(s,j){return {s:s,x:j*50,y:800-i*20}})}).reduce(function(a,b){return a.concat(b)},[])])))};
var head=['Commission Period December 2026'],br='Brand Representative';
var root=['0','ROOT PERSON','Gold','1','100.00','150.00','-'];
var fresh=['1','NEW PERSON',br,'0','0.00','0','-'];
var tree=[head,root,['1','LEG PERSON',br,'0','150.00','150.00','-'],fresh];
t('a bare zero LTSV is read and the tree passes the check',function(){
 var P=parse(tree),r=P.rows[2];eq(P.errors,[]);eq([r.name,r.title,r.gsv,r.ltsv],['NEW PERSON',br,0,0]);eq(Array.from(ctx.gpCheck(P)),[])});
t('a bare zero GSV is read',function(){
 var P=parse([head,['1','NEW PERSON',br,'0','0','0.00','-']]);eq(P.errors,[]);eq(P.rows[0].gsv,0)});
t('a whole number like 1,000 or 12 is still refused',function(){
 ['1,000','12'].forEach(function(v){var P=parse([head,['1','NEW PERSON',br,'0','0.00',v,'-']]);
  eq(P.rows.length,0);eq(/^This line could not be read/.test(P.errors[0]),true)})});
t('a row of dashes still works',function(){
 var P=parse([head,['1','NEW PERSON',br,'-','-','-','-']]);eq(P.errors,[]);eq([P.rows[0].gsv,P.rows[0].ltsv],[0,0])});
t('page number and date lines are ignored',function(){
 var P=parse([head,['2'],['1','3'],['14','December','2026']]);eq(P.errors,[]);eq(P.rows,[])});
t('a ">" marker between GSV and LTSV is ignored in every piece shape',function(){
 [['155.00','>','0'],['155.00 >','0'],['155.00','> 0'],['155.00 > 0']].forEach(function(mid){
  var P=parse([head,['1','NEW PERSON',br,'0'].concat(mid,'-')]);eq(P.errors,[]);
  var r=P.rows[0];eq([r.name,r.title,r.bblk,r.gsv,r.ltsv],['NEW PERSON',br,0,155,0])})});
t('a deep person with "155.00 > 0" is rebuilt and the tree passes the check',function(){
 var P=ctx.gpParse([[head,root,
  ['1','LEG PERSON',br,'0','100.00','255.00','-'],
  ['2','MID PERSON',br,'0','0.00','155.00','-'],
  ['3','DEEP PERSON',br,'0','155.00 > 0','-']
 ].map(function(l,i){return l.map(function(s,j){return {s:s,x:j*50,y:800-i*20}})}).reduce(function(a,b){return a.concat(b)},[])]);
 ctx.gpFix(P);eq(Array.from(ctx.gpCheck(P)),[]);eq(P.rows[3].ltsv,155)});
t('a ">" line with a whole number like 12 is still refused',function(){
 var P=parse([head,['1','NEW PERSON',br,'0','155.00 > 12','-']]);
 eq(P.rows.length,0);eq(/^This line could not be read.*155\.00 > 12/.test(P.errors[0]),true)});
