
/* ---------- content data (iPad and Mac) ---------- */
var CSTS=['Idea','Script','Recorded','With editor','Edited','Scheduled','Published'];
var CT=[
 {id:1,t:'600 calorie nasi padang',type:'YouTube',pillar:'Habits',st:'Script',due:'Wed 5 Nov',kids:[2,3,4]},
 {id:2,t:'Reels: nasi padang portions',type:'Reel',pillar:'Habits',st:'Idea',par:1},
 {id:3,t:'Carousel: 5 safest side dishes',type:'Carousel',pillar:'Habits',st:'Idea',par:1},
 {id:4,t:'Threads: nasi padang is still allowed',type:'Thread',pillar:'Habits',st:'Idea',par:1},
 {id:5,t:'Why the scale lies',type:'YouTube',pillar:'Science',st:'Recorded',due:'Mon 9 Nov',kids:[6,7]},
 {id:6,t:'Reels: weight vs fat',type:'Reel',pillar:'Science',st:'Script',par:5},
 {id:7,t:'Carousel: 3 numbers besides weight',type:'Carousel',pillar:'Science',st:'Idea',par:5},
 {id:8,t:'Protein 1,6 gram per kg',type:'YouTube',pillar:'Science',st:'With editor',due:'Wed 4 Nov',kids:[9]},
 {id:9,t:'Reels: count your daily protein',type:'Reel',pillar:'Science',st:'Edited',par:8},
 {id:10,t:'Reels: 30 g protein breakfast',type:'Reel',pillar:'Science',st:'Scheduled',pub:0,at:'07.00'},
 {id:11,t:'Threads: nasi padang portions',type:'Thread',pillar:'Habits',st:'Scheduled',pub:0,at:'12.00'},
 {id:12,t:'Carousel: sugar in bottled drinks',type:'Carousel',pillar:'Habits',st:'Scheduled',pub:2,at:'18.00'},
 {id:13,t:'Ibu Sari 90 day result',type:'Reel',pillar:'Results',st:'Published'},
 {id:14,t:'Weight down but fat the same?',type:'YouTube',pillar:'Science',st:'Idea'},
 {id:15,t:'Why you get hungry at 4 pm',type:'Reel',pillar:'Habits',st:'Idea'}
];
var TGC={YouTube:'yt',Reel:'rl',Carousel:'cr',Thread:'th'};
function normCt(r,i){return {id:Number(r.id)||(Date.now()+i),t:r.t,type:r.type||'Reel',pillar:r.pillar||'',st:r.st||'Idea',due:r.due||undefined,pub:r.pub?Number(r.pub):undefined,at:r.at||undefined}}
if(CFG.url){CT=[];try{CT=JSON.parse(localStorage.getItem('hq-content')||'[]')}catch(e){}}
function saveCt(){PEND.content=true;try{localStorage.setItem('hq-content',JSON.stringify(CT))}catch(e){}if(!CFG.url)return;setSync('idle');postTab('content',CT).then(function(j){setSync(j.ok?'ok':'err')}).catch(function(){setSync('err')})}
function pullContent(){if(!CFG.url)return;getTab('content').then(function(j){if(j.error)return;CT=j.rows.filter(function(r){return r.t}).map(normCt);try{localStorage.setItem('hq-content',JSON.stringify(CT))}catch(e){}if(!document.querySelector('.sheet-bg')&&tab==='content')renderBg()}).catch(function(){})}
function ctById(id){return CT.filter(function(c){return c.id===id})[0]}

/* ---------- Notion Pipeline ----------
   Notion is the master (one way into HQ, copied by notion-sync.gs every minute into the tabs pipeline and pipelinestatus).
   Only Status goes back: HQ writes the tab pipelinecmd and the script sends it to Notion. Nothing from Notion is stored in this repo. */
var PLST=['Script Ready','Recorded','Editing','Scheduled','Posted'];
var PL=[],PLSTAT=null,PLCMD=[],PLCMDDIRTY=false,plSeg='',plSegUser=false,plSel='';
try{PL=JSON.parse(localStorage.getItem('hq-pipeline')||'[]');PLSTAT=JSON.parse(localStorage.getItem('hq-plstat')||'null');PLCMD=JSON.parse(localStorage.getItem('hq-plcmd')||'[]')}catch(e){}
function plSave(){try{localStorage.setItem('hq-pipeline',JSON.stringify(PL));localStorage.setItem('hq-plstat',JSON.stringify(PLSTAT));localStorage.setItem('hq-plcmd',JSON.stringify(PLCMD))}catch(e){}}
function plById(id){return PL.filter(function(c){return c.id===id})[0]}
function plCmdRows(){return [{id:'-',st:'',at:''}].concat(PLCMD.map(function(c){return {id:c.id,st:c.st,at:String(c.at)}}))}
function plPushCmd(){if(!CFG.url)return;PLCMDDIRTY=true;setSync('idle');postTab('pipelinecmd',plCmdRows()).then(function(j){if(j&&j.ok)PLCMDDIRTY=false;setSync()}).catch(function(){setSync()})}
function plSetStatus(id,st){var c=plById(id);if(!c||c.st===st||PLST.indexOf(st)<0)return false;
 c.st=st;PLCMD=PLCMD.filter(function(x){return x.id!==id});PLCMD.push({id:id,st:st,at:Date.now()});plSave();plPushCmd();return true}
/* rows from the Sheet in, pending commands applied: a command ends when the Sheet shows its status, or after 3 minutes (the Sheet wins then) */
function plMerge(rows,now){var keep=[],by={};rows.forEach(function(r){by[r.id]=r});
 PLCMD.forEach(function(c){var r=by[c.id];if(!r||r.st===c.st)return;if(now-Number(c.at)<180000){r.st=c.st;keep.push(c)}});
 var changed=keep.length!==PLCMD.length;PLCMD=keep;return changed}
function pullPipeline(){if(!CFG.url)return;
 Promise.all([getTab('pipeline'),getTab('pipelinestatus')]).then(function(a){var j=a[0],s=a[1],ch=false;
  if(!j.error&&j.rows){var rows=j.rows.filter(function(r){return r.id&&r.t});ch=plMerge(rows,Date.now());PL=rows}
  if(!s.error&&s.rows&&s.rows[0])PLSTAT=s.rows[0];
  plSave();if(ch||PLCMDDIRTY)plPushCmd();
  if(!document.querySelector('.sheet-bg')&&tab==='content')renderBg()}).catch(function(){})}
function plDate(p){var n=dn(p);if(n==null)return '';var x=new Date(n*864e5);return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][x.getUTCDay()]+' '+x.getUTCDate()+' '+MONID[x.getUTCMonth()]}
function plList(st){return PL.filter(function(c){return c.st===st}).sort(function(a,b){var x=a.pub||'9999',y=b.pub||'9999';return x<y?-1:x>y?1:String(a.t).localeCompare(String(b.t))})}
function plStatLine(){if(!CFG.url)return '';
 var s=PLSTAT,st='font-size:12.5px;margin:6px 0 0;';
 if(!s)return '<p class="meta" style="'+st+'color:var(--mute)">Notion not connected yet</p>';
 if(s.ok!=='1')return '<p class="meta" style="'+st+'color:var(--crit)">Notion sync failed: '+esc(s.message||'no reason given')+'</p>';
 var t=String(s.at||''),d=new Date(t.replace(' ','T')+':00+07:00');
 if(!isNaN(d)&&Date.now()-d.getTime()>15*60000)return '<p class="meta" style="'+st+'color:var(--crit)">Notion sync stopped at '+esc(t.slice(11))+'. Run setupNotionSync in Apps Script again.</p>';
 return '<p class="meta" style="'+st+'color:var(--mute)">Notion synced '+esc(t.slice(11))+'</p>'}
function plCard(c,wideCard){
 return '<button class="cc'+(wideCard&&plSel===c.id?' sel':'')+'" data-plcard="'+esc(c.id)+'">'+(c.fmt?'<span class="tg '+(TGC[c.fmt]||'')+'">'+esc(c.fmt)+'</span>':'')+(wideCard&&c.pillar?'<span class="tg">'+esc(c.pillar)+'</span>':'')+'<b style="margin-top:7px">'+esc(c.t)+'</b>'+(c.pub?'<small>'+esc(plDate(c.pub))+'</small>':'')+(c.hook?'<small style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(c.hook)+'</small>':'')+'</button>'}
function plBody(c){
 var f=[['Hook',c.hook],['CTA',c.cta],['Pillar',c.pillar],['Week',c.week]].filter(function(x){return x[1]});
 return (c.fmt?'<span class="tg '+(TGC[c.fmt]||'')+'">'+esc(c.fmt)+'</span>':'')+(c.pub?'<span class="tg">'+esc(plDate(c.pub))+'</span>':'')
  +f.map(function(x){return '<div class="lbl" style="margin-top:12px">'+x[0]+'</div><p style="margin:4px 0 0;color:var(--ink);font-size:14px;line-height:1.45">'+esc(x[1])+'</p>'}).join('')
  +'<div class="lbl" style="margin-top:14px">Status</div><div class="chips" style="flex-wrap:wrap;margin-top:6px">'+PLST.map(function(s){return '<button class="chip" style="height:32px;padding:0 11px;font-size:12px" data-plset="'+s+'" data-plid="'+esc(c.id)+'" aria-pressed="'+(c.st===s)+'">'+s+'</button>'}).join('')+'</div>'}
function plLink(c){return c.url?'<a class="btn alt" href="'+esc(c.url)+'" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;text-decoration:none">Open in Notion</a>':''}
function plDetail(){var c=plById(plSel);if(!c)return '';return '<div class="card" style="margin-top:0"><h2 style="margin:0 0 8px;font-size:19px">'+esc(c.t)+'</h2>'+plBody(c)+plLink(c)+'</div>'}
function plPhone(){
 var cnt={};PLST.forEach(function(s){cnt[s]=PL.filter(function(c){return c.st===s}).length});
 if(!plSegUser){plSeg=PLST[0];for(var i=0;i<4;i++){if(cnt[PLST[i]]){plSeg=PLST[i];break}}}
 var L=plList(plSeg);
 return '<div class="seg">'+PLST.map(function(s){return '<button class="chip" data-plseg="'+s+'" aria-pressed="'+(plSeg===s)+'">'+s+' <em>'+cnt[s]+'</em></button>'}).join('')+'</div>'
  +'<div style="margin-top:12px">'+(L.length?L.map(function(c){return plCard(c,false)}).join(''):'<p class="meta" style="margin:8px 0 0">'+(PL.length?'Nothing in '+esc(plSeg)+'.':'No cards from Notion yet.')+'</p>')+'</div>'}
document.addEventListener('click',function(e){var el=e.target.closest('[data-plseg],[data-plcard],[data-plset]');if(!el)return;var d=el.dataset;
 if(d.plseg){plSeg=d.plseg;plSegUser=true;render(true);return}
 if(d.plcard){var c=plById(d.plcard);if(!c)return;
  if(wide()){plSel=c.id;ctSel=0;render(true);ctSheet();return}
  sheet('<h3>'+esc(c.t)+'</h3>'+plBody(c)+plLink(c));return}
 if(d.plset){var sb=el.closest('.sheet-bg'),ok=plSetStatus(d.plid,d.plset);if(sb)sb.remove();if(ok){plSeg=d.plset;plSegUser=true;haptic();toast('Moved to '+d.plset)}render(true)}});
