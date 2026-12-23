var fs=require('fs'),vm=require('vm'),path=require('path');
var read=function(f){return fs.readFileSync(path.join(__dirname,'..',f),'utf8')};
var st=read('js/stock.js'),ctx={console:console,atob:atob,decodeURIComponent:decodeURIComponent,encodeURIComponent:encodeURIComponent};vm.createContext(ctx);
vm.runInContext(st.slice(st.indexOf('/*STK-LOGIC-START*/'),st.indexOf('/*STK-LOGIC-END*/')),ctx);
vm.runInContext(read('stock/stock-logic.js'),ctx);
var item=function(n,g,sw){return{Name:n,Group:g,Kind:'item',Contents:'',Swap:sw||'',Active:'yes'}},set=function(n,c){return{Name:n,Group:'TRME',Kind:'set',Contents:c,Swap:'',Active:'yes'}};
var P=[item('LifePak','TRME'),item('TRME MyEDGE','TRME'),item('TRME CS Control','TRME'),item('TRME MC Complex','TRME'),item('TRME JumpStart','TRME'),item('TRME TrimShake vanilla','TRME','TrimShake'),item('TRME TrimShake chocolate','TRME','TrimShake'),item('TRME Shaker bottle','TRME'),item('TRME Reset','Supplements'),
 set('TRME full set','1 TRME JumpStart; 3 TRME MyEDGE; 3 TRME CS Control; 3 TRME MC Complex; 6 TrimShake*; 3 LifePak; 1 TRME Shaker bottle'),set('TRME monthly','1 TRME MyEDGE; 1 TRME CS Control; 1 TRME MC Complex; 2 TrimShake*; 1 LifePak'),set('TRME Kickstart','1 TRME JumpStart; 1 TRME MyEDGE; 1 TRME CS Control; 1 TRME MC Complex; 2 TrimShake*; 1 LifePak; 1 TRME Shaker bottle')];
function lines(j,m,shake,sb,flav){var o=[];var add=function(p,q){if(q)o.push({product:p,qty:q})};add('TRME JumpStart',j);add('TRME MyEDGE',m);add('TRME CS Control',m);add('TRME MC Complex',m);add('TRME TrimShake '+(flav||'vanilla'),shake);add('LifePak',m);add('TRME Shaker bottle',sb);return o}
t('owed text: full set, months, or a list',function(){
 eq(ctx.saOwedText(lines(1,3,6,1,'chocolate'),P),'Full TRME set, chocolate');
 eq(ctx.saOwedText(lines(0,2,4,0),P),'2 months of TRME, vanilla');
 eq(ctx.saOwedText(lines(0,1,2,0),P),'1 month of TRME, vanilla');
 eq(ctx.saOwedText([{product:'LifePak',qty:3},{product:'TRME Reset',qty:1}],P),'3 LifePak, 1 Reset');
 var mixed=lines(0,1,1,0).concat({product:'TRME TrimShake chocolate',qty:1});
 eq(ctx.saOwedText(mixed,P).indexOf('month'),-1,'two flavours are listed')});
t('first month: Kickstart out of a full set, nothing when there is only one month',function(){
 var f=ctx.saFirstMonth(lines(1,3,6,1),P);eq(f['trme jumpstart'],1);eq(f['trme trimshake vanilla'],2);eq(f['trme shaker bottle'],1);
 eq(ctx.saFirstMonth(lines(0,1,2,0),P),null);eq(ctx.saFirstMonth(lines(0,2,4,0),P)['lifepak'],1)});
t('what is still to come',function(){
 eq(ctx.saLeft('Sari',lines(0,2,4,0),P),'Sari still has 2 months to come.');
 eq(ctx.saLeft('Sari',[],P),'Nothing left to give Sari after this.');
 eq(ctx.saLeft('Sari',[{product:'LifePak',qty:2}],P),'Sari still has 2 LifePak to come.')});
t('waiting colour by days',function(){eq([0,6,7,13,14,20,21,44,45].map(ctx.saColor),['dawn','dawn','morn','morn','free','free','noon','noon','aft']);eq(ctx.saBandColor(25),'free');eq(ctx.saBandColor(60),'aft')});
t('expiry circles',function(){
 eq(['','2026-11','2026-12','2027-06','2027-07','2027-12','2028-01'].map(function(e){return ctx.saLife(e,'2026-12-24')}),['none','gone','soon','soon','mid','mid','long']);
 eq(ctx.saDots([{expiry:'',qty:1},{expiry:'2028-05',qty:1},{expiry:'2027-03',qty:2}],'2026-12-24'),['soon','soon','long','none'])});
t('shelves fold in the order TRME, Supplements, Skin, Other, fullest first',function(){
 var r=[{product:'x',group:'Other',total:1,batches:[]},{product:'TRME MyEDGE',group:'TRME',total:2,batches:[]},{product:'LifePak',group:'TRME',total:9,batches:[]},{product:'s',group:'Skin',total:1,batches:[]},{product:'TRME Reset',group:'Supplements',total:3,batches:[]}];
 var sh=ctx.saShelves(r,P);eq(sh.map(function(s){return s.group}),['TRME','Supplements','Skin','Other']);eq(sh[0].items[0].product,'LifePak');eq(sh[0].total,11)});
t('shelf note and use these first',function(){
 var r=[{product:'ageLOC Dermatic Effects',total:1,batches:[{expiry:'2024-05',qty:1}]},{product:'TRME MyEDGE',total:3,batches:[{expiry:'2027-03',qty:3}]},{product:'TRME CS Control',total:1,batches:[{expiry:'2027-04',qty:1}]},{product:'TRME JumpStart',total:1,batches:[{expiry:'2027-04',qty:1}]}];
 eq(ctx.saShelfNote([r[0]],'2026-12-24'),'1 expired');eq(ctx.saShelfNote([r[2]],'2026-12-24'),'CS Control ends April 2027');
 eq(ctx.saUseFirst(r,'2026-12-24',3).map(function(u){return u.label+' | '+u.when}),['Dermatic Effects | expired May 2024','3 MyEDGE | March 2027','CS Control, JumpStart | April 2027'])});
t('set aside expiry is followed from the moves',function(){
 var m=[{Person:'Sari',Product:'LifePak',Qty:'2',Expiry:'2028-01',From:'rack',To:'owed'},{Person:'Sari',Product:'LifePak',Qty:'1',Expiry:'2027-05',From:'rack',To:'owed'},{Person:'Sari',Product:'LifePak',Qty:'1',Expiry:'2027-05',From:'owed',To:'out'}];
 eq(ctx.saAside(m,'sari','LifePak'),[{expiry:'2028-01',qty:2}]);eq(ctx.saSplit(ctx.saAside(m,'Sari','LifePak'),3),[{expiry:'2028-01',qty:2},{expiry:'',qty:1}])});
t('history sentences',function(){
 var b=function(a,p,l){return{action:a,person:p,lines:l}},L=function(pr,q,f,to,e){return{Product:pr,Qty:String(q),From:f,To:to,Expiry:e||''}};
 eq(ctx.saStory(b('give','Sari',[L('LifePak',3,'owed','out'),L('TRME MyEDGE',4,'owed','out')])).title,'Handed 7 items to Sari');
 eq(ctx.saStory(b('arrived','',[L('LifePak',12,'nuskin','rack')])).title,'12 LifePak arrived');
 eq(ctx.saStory(b('count','',[L('LifePak',2,'rack','count'),L('LifePak',2,'count','rack','2028-01')])).title,'Added an expiry date to 2 LifePak');
 eq(ctx.saStory(b('count','',[L('LifePak',2,'rack','count')])).detail,'2 fewer')});
t('connection line from HQ',function(){
 var line='HQ-CONNECT '+btoa(encodeURIComponent(JSON.stringify({u:'https://example.com/exec',t:'a b+é'})));
 eq(ctx.saConnParse('  '+line+' '),{url:'https://example.com/exec',token:'a b+é'});eq(ctx.saConnParse('https://example.com'),null);eq(ctx.saConnParse('HQ-CONNECT abc'),null)});
t('stock/host.js copies match the HQ originals',function(){
 var h=read('stock/host.js'),lines={'js/sync.js':['var CFG=','function lsFull'],'js/tasks.js':['function isoOf','function getTab'],'js/ui.js':['function postAct'],'js/people.js':['function normPhone']};
 Object.keys(lines).forEach(function(f){lines[f].forEach(function(start){
  var src=read(f),i=src.indexOf(start),line=src.slice(i,src.indexOf('\n',i));
  eq(h.indexOf(line)>-1,true,start+' differs from '+f)})})});
