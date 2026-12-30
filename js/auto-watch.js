/* Silent automations show in the new Today's To do: an old Brain backup, or no message at all from HQ for a day.
   Read from the Chat rows (tab notifs, js/chat.js), and only once they came from the Sheet this session. */
if(typeof DYTODO==='undefined')window.DYTODO=[];
/* pure: rows = notifs rows, readAt = when they were read (ms), so an old read never counts as silence */
function awRows(rows,readAt){
 var last=0,backup=0,out=[];
 function ts(t){var m=/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(t||''));return m?Date.parse(m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':00+07:00'):0}
 function day(ms){return Math.floor((ms+7*36e5)/864e5)}
 if(!readAt)return out;
 (rows||[]).forEach(function(r){var x=ts(r.time);if(x>last)last=x;if(String(r.title)==='Brain backup'&&x>backup)backup=x});
 if(backup&&day(readAt)-day(backup)>=9)out.push({id:'aw-backup',text:'Brain backup is '+(day(readAt)-day(backup))+' days old',go:'chat:system'});
 if(last&&readAt-last>26*36e5)out.push({id:'aw-quiet',text:'HQ\u2019s automations have been quiet since '+new Date(day(last)*864e5).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).replace(',',''),go:'chat'});
 return out}
DYTODO.push(function(){return awRows(CH.rows,CH.readAt).map(function(r){return {id:r.id,text:r.text,tap:function(){ntOpen(r.go)}}})});
