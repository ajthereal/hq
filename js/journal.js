/* Journal card on Today: tonight's draft comes from the "journaldraft" tab */
var JR=[];try{JR=JSON.parse(localStorage.getItem('hq-journal')||'[]')}catch(e){}
function pullJournal(){if(!CFG.url)return;getTab('journaldraft').then(function(j){if(j.error||!j.rows)return;JR=j.rows.filter(function(r){return r.date&&r.draft&&String(r.draft).trim()});try{localStorage.setItem('hq-journal',JSON.stringify(JR))}catch(e){}if(!document.querySelector('.sheet-bg'))renderBg()}).catch(function(){})}
function jrCur(){var t=isoOf(TD),y=isoOf(TD-1),pick=null;JR.forEach(function(r){var d=dIso(r.date);if((d===t||d===y)&&(r.status==='draft'||r.status==='unconfirmed')&&(!pick||d>=dIso(pick.date)))pick=r});return pick}
function jrCard(){var r=jrCur();if(!r)return '';var d=dIso(r.date);
 return '<div class="card jr"><h2>Journal for '+(d===isoOf(TD)?'today':'yesterday')+'</h2><p class="jrt">'+esc(r.draft)+'</p><div class="jrb"><button class="btn sm" data-jr="ok">OK</button><button class="btn sm alt" data-jr="edit">Edit</button></div></div>'}
function jrSave(r,text,done){if(!CFG.url){toast('Connect the Sheet first in Sync');return}var d=dIso(r.date);
 postAct({action:'journalupdate',date:d,status:'confirmed',final:text}).then(function(j){
  if(j&&j.ok){r.status='confirmed';r.final=text;try{localStorage.setItem('hq-journal',JSON.stringify(JR))}catch(e){}if(done)done();toast('Journal saved');haptic(true);render(true)}
  else{gpMsg('Journal not saved',actErr(j,'The journal'))}}).catch(function(){gpMsg('Journal not saved','Could not reach the Sheet. The journal was not saved. Try again.')})}
function jrEdit(){var r=jrCur();if(!r)return;
 var s=sheet('<h3>Edit journal</h3><textarea id="jrx" rows="9" autocomplete="off"></textarea><button class="btn" id="jrs" style="margin-top:0">Save</button><button class="btn alt" data-close="1" style="margin-top:0">Cancel</button>');
 var ta=s.querySelector('#jrx');ta.value=r.draft;
 s.querySelector('#jrs').onclick=function(){var v=ta.value.trim();if(!v){toast('Write something first');return}jrSave(r,v,function(){s.remove()})}}
/* Brain note: appended to the "inbox" tab, new */
function brainSheet(){
 var s=sheet('<h3>Brain note</h3><textarea id="bnt" rows="7" placeholder="Type or dictate. A line can start with a tag like #hq or #jayden." autocomplete="off"></textarea><button class="btn" id="bns" style="margin-top:0">Save</button><button class="btn alt" data-close="1" style="margin-top:0">Close</button>'),ta=s.querySelector('#bnt');
 setTimeout(function(){try{ta.focus()}catch(e){}},60);
 s.querySelector('#bns').onclick=function(){var b=this,v=ta.value.trim();if(!v){toast('Write something first');return}if(!CFG.url){toast('Connect the Sheet first in Sync');return}
  b.disabled=true;b.textContent='Saving...';
  postAct({action:'inboxadd',text:v}).then(function(j){if(j&&j.ok){s.remove();toast('Saved to inbox');haptic(true)}else{b.disabled=false;b.textContent='Save';gpMsg('Note not saved',actErr(j,'The note'))}}).catch(function(){b.disabled=false;b.textContent='Save';gpMsg('Note not saved','Could not reach the Sheet. The note was not saved. Try again.')})}}
