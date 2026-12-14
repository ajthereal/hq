/* ---------- More: settings and links to the other screens ---------- */
function more(){
 var tile=function(x){return '<button class="tile2" '+x[3]+'><span class="ic '+x[4]+'">'+ic(x[2],17)+'</span><span><b>'+x[0]+'</b><small>'+x[1]+'</small></span></button>'};
 var go=[['Stock',stkSub(),'inbox','data-tab="stock"','t-morning'],['Studio','Videos and shorts, opens the app','video','data-app="'+STUDIO_URL+'"','t-aft'],['Recordings',rcSub(),'headphones','data-tab="recordings"','t-eve'],['Trips','Trip schedule and prep','plane','data-tab="trips"','t-eve'],['Health','Growth, Omron scans, checkups','heart','data-tab="health"','t-eve']];
 var st=[['Sync',CFG.url?esc(syncInfo().t):'Connect Google Sheet','link','data-sync="1"','t-nod'],['Import contacts',RAW.length?RAW.length+' people from the old CRM':'Paste from the old CRM','users','data-impor="1"','t-nod'],['Notifications',ntSub(),'bell','data-ntset="1"','t-nod']];
 return topBar('')+'<div class="hrow"><h1>'+(wide()?'Settings &amp; sync':'More')+'</h1></div>'+(wide()?'':'<h2 class="sect">Go to</h2><div class="tiles2">'+go.map(tile).join('')+'</div><h2 class="sect">Settings</h2>')+'<div class="tiles2">'+st.map(tile).join('')+'</div>'}
