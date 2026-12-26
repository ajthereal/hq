try{localStorage.removeItem('hq-journal')}catch(e){}
/* Brain note: appended to the "inbox" tab, new */
function brainSheet(){
 var s=sheet('<h3>Brain note</h3><textarea id="bnt" rows="7" placeholder="Type or dictate. A line can start with a tag like #hq or #jayden." autocomplete="off"></textarea><button class="btn" id="bns" style="margin-top:0">Save</button><button class="btn alt" data-close="1" style="margin-top:0">Close</button>'),ta=s.querySelector('#bnt');
 setTimeout(function(){try{ta.focus()}catch(e){}},60);
 s.querySelector('#bns').onclick=function(){var b=this,v=ta.value.trim();if(!v){toast('Write something first');return}if(!CFG.url){toast('Connect the Sheet first in Sync');return}
  b.disabled=true;b.textContent='Saving...';
  postAct({action:'inboxadd',text:v}).then(function(j){if(j&&j.ok){s.remove();toast('Saved to inbox');haptic(true)}else{b.disabled=false;b.textContent='Save';gpMsg('Note not saved',actErr(j,'The note'))}}).catch(function(){b.disabled=false;b.textContent='Save';gpMsg('Note not saved','Could not reach the Sheet. The note was not saved. Try again.')})}}
