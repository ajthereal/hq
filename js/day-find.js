/* Daylight look, Find: a plain list of the old pages for now (search and the real page come next). */
function dySyncRow(){
 var s=computeSync();
 if(s==='off')return 'Not connected';if(s==='err')return 'Not synced';if(s==='idle')return 'Syncing';
 if(!LASTOK)return 'Synced';
 var d=new Date(LASTOK+7*36e5);return 'Synced '+dyClock(d.getUTCHours()*60+d.getUTCMinutes())}
function dyFindPage(){
 var n=people.filter(function(p){return !isMerged(p)}).length,l=LISTS.filter(function(x){return x.status!=='archived'}).length;
 var rows=[['work','People',n?num(n):''],['lists','Lists',l?l+' active':''],['recordings','Recordings',''],['trips','Trips',''],['health','Health',''],['stock','Stock',''],['chat','Messages from HQ',chUnreadAll()?chUnreadAll()+' new':''],['more','Settings',dySyncRow()]];
 return '<div class="dy-findp">'+rows.map(function(r){return '<button data-dy="page" data-v="'+r[0]+'">'+r[1]+'<small>'+esc(r[2])+'</small></button>'}).join('')+'<button class="dy-oldb" data-dy="old" style="border:0">Go back to the old HQ</button></div>'}
DYACT.page=function(el){tab=el.dataset.v;if(tab==='chat')CH.open='';SC.scrollTop=0;render()};
