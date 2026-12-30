/* ---------- Chat: everything HQ sends you, in threads (Leads, Meetings, Monitoring, System, Daily). Data: Sheet tab notifs, written by chat.gs ---------- */
var CHK=[['leads','Leads','users'],['meetings','Meetings','cal'],['monitoring','Monitoring','chart'],['system','System','gear'],['daily','Daily','sun']];
var CH={rows:[],open:'',err:'',loaded:false,busy:false,at:0,readAt:0},CHSEEN=null,CHBAD=false;
try{CH.rows=JSON.parse(localStorage.getItem('hq-chat')||'[]')}catch(e){}
try{CHSEEN=JSON.parse(localStorage.getItem('hq-chat-seen')||'null')}catch(e){}
function chTs(t){var m=/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(t||''));return m?Date.parse(m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':00+07:00'):0}
/* rows written before chat.gs have no kind: work it out from the title or link. Old daily follow-up pushes are not shown (follow-ups live in People) */
function chKind(r){
 var k=String(r.kind||'').trim();if(k&&CHK.some(function(x){return x[0]===k}))return k;
 var t=String(r.title||''),u=String(r.url||'');
 if(/^Follow up/i.test(t))return '';
 if(/^In \d+ min/i.test(t))return 'meetings';
 if(/^Monitoring/i.test(t)||/[?&]go=monitoring/.test(u))return 'monitoring';
 return 'system'}
function chList(){return CH.rows.map(function(r){return {ts:chTs(r.time),time:String(r.time),title:String(r.title||''),body:String(r.body||''),url:String(r.url||''),status:String(r.status||''),reason:String(r.reason||''),kind:chKind(r)}}).filter(function(m){return m.ts&&m.kind}).sort(function(a,b){return a.ts-b.ts})}
function chBy(k){return chList().filter(function(m){return m.kind===k})}
function chSeenSave(){try{localStorage.setItem('hq-chat-seen',JSON.stringify(CHSEEN))}catch(e){}}
/* first run: whatever is already there counts as read */
function chSeenInit(){if(CHSEEN||!CH.rows.length)return;CHSEEN={};chList().forEach(function(m){if(m.ts>(CHSEEN[m.kind]||0))CHSEEN[m.kind]=m.ts});chSeenSave()}
function chUnread(k){if(!CHSEEN)return 0;var s=CHSEEN[k]||0;return chBy(k).filter(function(m){return m.ts>s&&!(CH.open===k&&tab==='chat')}).length}
function chUnreadAll(){var n=0;CHK.forEach(function(x){n+=chUnread(x[0])});return n}
function chMarkOpen(){if(!CH.open||!CHSEEN)return;var l=chBy(CH.open);if(l.length){CHSEEN[CH.open]=l[l.length-1].ts;chSeenSave()}}
function chPull(){
 if(!CFG.url||CH.busy)return;CH.busy=true;var before=chUnreadAll();
 getTab('notifs',400).then(function(j){
  if(j.error)throw new Error(ntWhy(j));
  CH.rows=(j.rows||[]).filter(function(r){return r.time}).slice(-400);CH.err='';CH.loaded=true;CH.at=CH.readAt=Date.now();
  try{localStorage.setItem('hq-chat',JSON.stringify(CH.rows))}catch(e){}
  chSeenInit();chMarkOpen()}).catch(function(e){CH.err=String(e&&e.message||e).slice(0,140);CH.loaded=true}).then(function(){
  CH.busy=false;
  if(tab==='chat'&&!document.querySelector('.sheet-bg'))render(true);else{if(tab==='today'&&!document.querySelector('.sheet-bg'))renderBg();if(chUnreadAll()!==before)renderNav()}})}
function chDay(ts){var d=Math.floor((ts+7*36e5)/864e5);if(d===TD)return 'Today';if(d===TD-1)return 'Yesterday';return new Date(d*864e5).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})}
function chHM(m){return m.time.slice(11,16)}
function chPrev(m){var t=(m.body||m.title).replace(/\s+/g,' ').trim();return t.length>70?t.slice(0,68)+'…':t}
function chShort(m){var d=Math.floor((m.ts+7*36e5)/864e5);return d===TD?chHM(m):d===TD-1?'Yesterday':m.time.slice(5,10).split('-').reverse().join('/')}
function chPage(){
 var top=topBar('')+'<div class="hrow"><h1>Chat</h1></div>';
 if(!CFG.url)return top+emptyCard('Chat needs the Google Sheet link','Messages from HQ are saved in your Sheet. Connect it in Sync and they show up here.',syncBtn());
 var h=top;
 if(CH.err)h+='<p class="meta ch-note" role="alert">Could not refresh Chat: '+esc(CH.err)+(CH.rows.length?' Showing what was saved on this device.':'')+'</p>';
 var shown=0;
 h+='<div class="card ch-list" style="margin-top:12px">';
 CHK.forEach(function(x){var l=chBy(x[0]);var last=l[l.length-1],u=chUnread(x[0]);shown++;
  h+='<button class="lrow ch-t'+(shown>1?'':' first')+'" data-chopen="'+x[0]+'"><span class="ch-ic">'+ic(x[2],20)+'</span><span class="ch-m"><b>'+x[1]+'</b><span>'+(last?esc(chPrev(last)):'Nothing yet')+'</span></span><span class="ch-r">'+(last?'<small class="meta">'+esc(chShort(last))+'</small>':'')+(u?'<em class="bd ch-bd" aria-label="'+u+' unread">'+u+'</em>':'')+'</span></button>'});
 h+='</div>';
 if(!CH.loaded&&!CH.rows.length)h+='<p class="meta ch-note">Loading…</p>';
 else if(!CH.rows.length&&!CH.err)h+='<p class="meta ch-note">Nothing here yet. Once chat.gs is in your Apps Script, messages from HQ land here.</p>';
 return h}
function chBubble(m){
 var g=ntGo(m.url),bad=m.status==='failed',id=g.indexOf('person:')===0?decodeURIComponent(g.slice(7)):'',p=id?byPid(id):null,h='';
 h+='<div class="ch-b'+(bad?' bad':'')+'"><b>'+esc(m.title)+'</b>'+(m.body?'<span>'+esc(m.body).replace(/\n/g,'<br>')+'</span>':'');
 if(bad)h+='<small class="ch-why">'+(m.reason?'Push did not go out: '+esc(m.reason):'Push did not go out. No reason was saved.')+'</small>';
 var btn='';
 if(g&&g!=='chat'&&g.indexOf('chat:')!==0)btn+='<button class="chip" data-chgo="'+esc(g)+'">Open</button>';
 if(m.kind==='leads'&&p&&p.phone)btn+='<button class="chip" data-chwa="'+esc(id)+'">WhatsApp</button>';
 if(btn)h+='<div class="chips ch-act">'+btn+'</div>';
 h+='<small class="meta ch-time">'+(m.status==='sent'?'<i class="ch-bell">'+ic('bell',12)+'</i>':'')+chHM(m)+'</small></div>';
 return h}
function chThread(k){
 var def=CHK.filter(function(x){return x[0]===k})[0]||[k,k,'chat'],l=chBy(k);
 var h='<div class="top"><button class="backl" data-chback="1">'+ic('left',18)+'Chat</button>'+cap('',true)+'</div><div class="hrow"><h1>'+def[1]+'</h1></div>';
 if(CH.err)h+='<p class="meta ch-note" role="alert">Could not refresh Chat: '+esc(CH.err)+'</p>';
 if(!l.length)return h+emptyCard('Nothing here yet','Messages for '+def[1]+' show up in this thread.');
 var day='';h+='<div class="ch-th">';
 l.forEach(function(m){var d=chDay(m.ts);if(d!==day){day=d;h+='<div class="ch-day"><span>'+esc(d)+'</span></div>'}h+=chBubble(m)});
 return h+'</div>'}
function chatPage(){if(CH.open)return chThread(CH.open);return chPage()}
document.addEventListener('click',function(e){
 var t=e.target.closest('[data-tab="chat"]');if(t&&CH.open){CH.open=''}
},true);
document.addEventListener('click',function(e){
 var o=e.target.closest('[data-chopen]'),b=e.target.closest('[data-chback]'),g=e.target.closest('[data-chgo]'),w=e.target.closest('[data-chwa]');
 if(o){CH.open=o.dataset.chopen;chMarkOpen();render();SC.scrollTop=SC.scrollHeight;renderNav();return}
 if(b){CH.open='';render();return}
 if(g){ntOpen(g.dataset.chgo);return}
 if(w){var p=byPid(w.dataset.chwa);if(!p){toast('That person is not in HQ any more');return}openWA(p,{type:'Follow-up'})}});
/* show the newest message when a thread opens */
(function(){var r=window.render;if(typeof r!=='function')return;window.render=function(keep){r(keep);if(tab==='chat'&&CH.open&&!keep)SC.scrollTop=SC.scrollHeight}})();
window.addEventListener('load',function(){if(CFG.url){setTimeout(chPull,2500);setInterval(function(){if(!document.hidden)chPull()},300000)}});
document.addEventListener('visibilitychange',function(){if(!document.hidden&&CFG.url&&Date.now()-CH.at>30000)chPull()});
