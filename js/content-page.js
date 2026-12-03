
/* ---------- Content: board on iPad and Mac, capture on iPhone ---------- */
function ccard(c){
 var kids=c.kids?'<small>'+c.kids.length+(c.kids.length===1?' spin-off':' spin-offs')+'</small>':'';
 return '<button class="cc'+(ctSel===c.id?' sel':'')+'" data-ct="'+c.id+'"><span class="tg '+TGC[c.type]+'">'+esc(c.type)+'</span><span class="tg">'+esc(c.pillar)+'</span><b style="margin-top:7px">'+esc(c.t)+'</b>'+(c.due?'<small>Deadline '+esc(c.due)+'</small>':'')+kids+'</button>'}
function ctDetail(){
 var c=ctById(ctSel);if(!c)return '';
 var h='<div class="card" style="margin-top:0"><span class="tg '+TGC[c.type]+'">'+esc(c.type)+'</span><span class="tg">'+esc(c.pillar)+'</span><h2 style="margin-top:8px;font-size:19px">'+esc(c.t)+'</h2>';
 if(c.par)h+='<p>Spin-off of "'+esc(ctById(c.par).t)+'"</p>';
 h+='<div class="lbl" style="margin-top:14px">Status</div><div class="chips" style="flex-wrap:wrap;margin-top:6px">'+CSTS.map(function(s){return '<button class="chip" style="height:32px;padding:0 11px;font-size:12px" data-cmove="'+s+'" aria-pressed="'+(c.st===s)+'">'+s+'</button>'}).join('')+'</div></div>';
 if(c.kids)h+='<div class="card"><h2>Spin-offs</h2>'+c.kids.map(function(k,i){var x=ctById(k);return '<div class="lrow'+(i?'':' first')+'"><div class="lt"><b>'+esc(x.t)+'</b><span class="cs pan">'+x.st+'</span></div></div>'}).join('')+'</div>';
 if(c.due)h+='<div class="card"><h2>Deadline</h2><p>'+esc(c.due)+'</p></div>';
 return h}
function ctBoard(){
 if(CFG.url)return '<div class="board hcue">'+(CT.length?'<div class="col"><h3><span>Local ideas</span><span>'+CT.length+'</span></h3>'+CT.map(ccard).join('')+'</div>':'')+PLST.map(function(s){var L=plList(s);return '<div class="col"><h3><span>'+s+'</span><span>'+L.length+'</span></h3>'+L.map(function(c){return plCard(c,true)}).join('')+'</div>'}).join('')+'</div>';
 var h='<div class="board hcue">'+CSTS.map(function(s){var L=CT.filter(function(c){return c.st===s});return '<div class="col"><h3><span>'+s+'</span><span>'+L.length+'</span></h3>'+L.map(ccard).join('')+'</div>'}).join('')+'</div>';
 return h}
function ctSchedule(){
 var mon=TD-((new Date(TD*864e5).getUTCDay()+6)%7),DW=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],days=DW.map(function(w,i){var x=new Date((mon+i)*864e5);return w+' '+x.getUTCDate()+' '+MONID[x.getUTCMonth()]});
 return '<div class="sch-w hcue"><div class="sch">'+days.map(function(d,i){var L=CT.filter(function(c){return c.pub===i}),P=PL.filter(function(c){return dn(c.pub)===mon+i});
  return '<div class="sd"><h3>'+d+'</h3>'+P.map(function(c){return '<button class="cc'+(plSel===c.id?' sel':'')+'" data-plcard="'+esc(c.id)+'"><span class="tg '+(TGC[c.fmt]||'')+'">'+esc(c.fmt||'')+'</span><b style="margin-top:6px">'+esc(c.t)+'</b><small>'+esc(c.st)+'</small></button>'}).join('')+L.map(function(c){return '<button class="cc" data-ct="'+c.id+'"><span class="tg '+TGC[c.type]+'">'+esc(c.type)+'</span><b style="margin-top:6px">'+esc(c.t)+'</b><small>'+c.at+'</small></button>'}).join('')+'</div>'}).join('')+'</div></div>'}
/* iPad and Mac: card details open as a sheet, so the board keeps its full width */
function ctSheet(){var det=CFG.url&&plById(plSel)?plDetail():ctDetail();if(!det)return;var s=document.querySelector('.sheet-bg.ctsheet'),h=det+'<button class="btn alt" data-close="1">Close</button>';
 if(s){s.querySelector('.sheet').innerHTML=h;return}s=sheet(h);s.classList.add('ctsheet');s.addEventListener('click',function(e){if(e.target===s||e.target.closest('[data-close]')){ctSel=0;plSel='';document.querySelectorAll('.cc.sel').forEach(function(c){c.classList.remove('sel')})}})}
function content(){
 var top=topBar('One video, all its spin-offs',capAdd('data-add="today"','Add'))+'<div class="hrow"><h1>Content</h1></div>'+subMeta('One video, all its spin-offs')+(CFG.url?plStatLine():'');
 if(CFG.url&&!wide()){var ideas=CT.filter(function(c){return c.st==='Idea'});return top+plPhone()+'<div class="gp"><span class="gpb nod">'+ic('spark',16)+'Capture ideas</span></div><div class="card" style="margin-top:0"><div class="search" style="position:static;padding:0"><label><input id="idea" type="text" placeholder="New idea, keep it short"><button data-idea="1" aria-label="Save idea" style="color:var(--ink);width:44px;height:44px;display:grid;place-items:center;margin:-12px -12px -12px 0">'+ic('plus',20)+'</button></label></div>'+(ideas.length?ideas.map(function(c){return '<div class="tline"><b>'+esc(c.t)+'</b></div>'}).join(''):'<p class="meta" style="margin:10px 0 0">Still empty. Write your first idea above.</p>')+'</div>'}
 if(wide()){
  var view='<div class="seg" style="margin-top:12px">'+['Board','Schedule'].map(function(v){return '<button class="chip" data-cv="'+v+'" aria-pressed="'+(ctView===v)+'">'+v+'</button>'}).join('')+'</div>';
  return top+view+(ctView==='Board'?ctBoard():ctSchedule())}
 var need=[['Record the nasi padang script','Today, 15.00','video','lav'],['Send brief to editor','Due Wednesday','chat','peach'],['Approve the breakfast Reels','Scheduled Monday 07:00','film','mint']];
 var h=top+'<div class="gp"><span class="gpb eve">'+ic('clock',16)+'Needs you ('+need.length+')</span></div><div class="list">'+need.map(function(n){return '<div class="task"><div class="ic '+n[3]+'">'+ic(n[2]==='film'?'video':n[2],17)+'</div><button class="tb" data-act="item"><b>'+n[0]+'</b><small>'+n[1]+'</small></button></div>'}).join('')+'</div>';
 h+='<div class="gp"><span class="gpb nod">'+ic('spark',16)+'Capture ideas</span></div><div class="card" style="margin-top:0"><div class="search" style="position:static;padding:0"><label><input id="idea" type="text" placeholder="New idea, keep it short"><button data-idea="1" aria-label="Save idea" style="color:var(--ink);width:44px;height:44px;display:grid;place-items:center;margin:-12px -12px -12px 0">'+ic('plus',20)+'</button></label></div><div class="tline"><b>Sugar in bottled drinks</b><small>Pillar Habits</small></div><div class="tline"><b>Why you get hungry at 4 pm</b><small>Pillar Habits</small></div></div>';
 return h+'<div class="card"><h2>Full pipeline is on iPad and Mac</h2><p>The board, posting schedule and spin-off details need a wide screen. On iPhone you just capture ideas and clear what is waiting for you.</p></div>'}
/* More: Go to (pages that are not in the tab bar, grouped like the iPad sidebar) and Settings. Tints follow the group: every day, make, personal */
function more(){
 var tile=function(x){return '<button class="tile2" '+x[3]+'><span class="ic '+x[4]+'">'+ic(x[2],17)+'</span><span><b>'+x[0]+'</b><small>'+x[1]+'</small></span></button>'};
 var go=[['Stock',stkSub(),'inbox','data-tab="stock"','t-morning'],['Content','Ideas and posting schedule','video','data-tab="content"','t-aft'],['Recordings',rcSub(),'headphones','data-tab="recordings"','t-eve'],['Trips','Trip schedule and prep','plane','data-tab="trips"','t-eve'],['Health','Growth, Omron scans, checkups','heart','data-tab="health"','t-eve']];
 var st=[['Sync',CFG.url?esc(syncInfo().t):'Connect Google Sheet','link','data-sync="1"','t-nod'],['Import contacts',RAW.length?RAW.length+' people from the old CRM':'Paste from the old CRM','users','data-impor="1"','t-nod'],['Telegram reminders',tgSub(),'chat','data-tgset="1"','t-nod']];
 return topBar('')+'<div class="hrow"><h1>'+(wide()?'Settings &amp; sync':'More')+'</h1></div>'+(wide()?'':'<h2 class="sect">Go to</h2><div class="tiles2">'+go.map(tile).join('')+'</div><h2 class="sect">Settings</h2>')+'<div class="tiles2">'+st.map(tile).join('')+'</div><p class="note">Library reader build 11</p>'}
