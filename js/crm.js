/* ---------- CRM: quick new name, Moved up and Said no ----------
   Same move-up map, reasons and 3-month rule as crm.gs (Apps Script). The server compares every people save
   with the Sheet and writes the stagelog line itself, so nothing here posts to stagelog. */
/*CRM-LOGIC-START*/
var CRM_UPC={'Namelist':['Relationship'],'Relationship':['Prospect'],'Prospect':['Closing'],'Closing':['TRME Active','Customer','Warming Partner'],'TRME Active':['Customer','Warming Partner'],'Customer':['Warming Partner'],'Warming Partner':['Partner'],'Partner':[],'Not Now':['Relationship']};
var CRM_WHY=['not interested','money','timing','other'];
function crmUps(st){return (CRM_UPC[st]||[]).slice()}
/* same day 3 months later; a day the month does not have becomes its last day (30 Nov -> 28 Feb) */
function crmPlus3(iso){var p=String(iso).split('-'),y=+p[0],m=+p[1]-1+3,d=+p[2],ty=y+Math.floor(m/12),tm=m%12,dim=new Date(Date.UTC(ty,tm+1,0)).getUTCDate();return new Date(Date.UTC(ty,tm,Math.min(d,dim))).toISOString().slice(0,10)}
/*CRM-LOGIC-END*/
function crmCap(s){s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1)}
/* quick add field at the top of People */
function crmQuickBox(){return '<div class="search qbox"><label><input id="crmq" type="text" placeholder="+ New name" autocomplete="off" autocapitalize="words" enterkeyhint="done" aria-label="New name"><button class="qadd" data-crmadd="1" aria-label="Add name">'+ic('plus',20)+'</button></label></div>'}
function crmPush(nm){var t=isoOf(TD);
 RAW.push({added:t,id:nm.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+Date.now().toString(36),name:nm,stage:'Namelist',tags:'',market:'',phone:'',email:'',lastContact:'',lastOrder:'',nextDate:'',nextAction:'',hot:'',notes:'',verify:'',trmeStart:'',sponsor:'',birthday:'',noReason:'',created:t});
 savePeople();render(true);toast(nm+' added');haptic();
 var f=$('#crmq');if(f)try{f.focus()}catch(e){}}
function crmAdd(){var el=$('#crmq');if(!el)return;var nm=el.value.trim();if(!nm)return;
 if(!CFG.url){toast('Connect the Sheet first so the name is saved');return}
 var lo=nm.toLowerCase(),ex=RAW.filter(function(r){return String(r.name||'').trim().toLowerCase()===lo})[0]||(nameTaken(nm)||{}).raw;
 if(ex){var b=sheet('<h3>'+esc(String(ex.name).trim())+' is already in HQ ('+esc(ex.stage||'no stage')+')</h3><p class="meta" style="margin:0">Add a new person anyway?</p><button class="btn" id="crmdup">Add anyway</button><button class="btn alt" data-close="1">Cancel</button>');
  b.querySelector('#crmdup').onclick=function(){b.remove();el.value='';crmPush(nm)};return}
 el.value='';crmPush(nm)}
/* Moved up and Said no buttons (person details and the expanded row) */
function crmBtns(p,row){if(!p||!p.raw)return '';var h='',cls=row?'':'btn sm alt';
 if(crmUps(p.st).length)h+='<button'+(cls?' class="'+cls+'"':'')+' data-crmup="'+p.id+'">Moved up</button>';
 if(p.st!=='Not Now')h+='<button'+(cls?' class="'+cls+'"':'')+' data-crmno="'+p.id+'">Said no</button>';
 return h}
function crmSaidNo(p){var r=p&&p.raw;return r&&p.st==='Not Now'&&r.noReason?' · Said no: '+esc(r.noReason):''}
function crmPrev(r){return {stage:r.stage||'',lastContact:r.lastContact||'',nextDate:r.nextDate||'',noReason:r.noReason||'',nextAction:r.nextAction||'',waiting:r.waiting||''}}
function crmDone(p,prev,msg){var r=p.raw;savePeople();document.querySelectorAll('.sheet-bg').forEach(function(x){x.remove()});QORD=null;render(true);haptic();
 toastU(msg,function(){Object.keys(prev).forEach(function(k){r[k]=prev[k]});savePeople();QORD=null;render(true)})}
function crmMove(p,to){var r=p.raw,prev=crmPrev(r),t=isoOf(TD),nd=dn(r.nextDate);
 r.stage=to;r.lastContact=t;if(nd==null||nd<=TD)r.nextDate=isoOf(TD+cad(to));r.noReason='';
 crmDone(p,prev,p.n+' moved to '+to)}
function crmNo(p,why){var r=p.raw,prev=crmPrev(r),nd=crmPlus3(isoOf(TD));
 r.stage='Not Now';r.noReason=why;r.nextDate=nd;r.nextAction='Try again';r.waiting='';
 crmDone(p,prev,p.n+' moved to Not Now. Try again on '+dueTxt(dn(nd)-TD))}
function crmGet(id){var p=people[+id];if(!p||!p.raw){toast('Connect the Sheet first so the stage is saved');return null}return p}
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target&&e.target.id==='crmq'){e.preventDefault();crmAdd()}});
document.addEventListener('click',function(e){var el=e.target.closest('[data-crmadd],[data-crmup],[data-crmno],[data-crmto],[data-crmwhy]');if(!el)return;var d=el.dataset,p;
 if(d.crmadd){crmAdd();return}
 if(d.crmup){if(!(p=crmGet(d.crmup)))return;var ups=crmUps(p.st);if(!ups.length){toast(p.n+' is already at the last stage');return}
  if(ups.length===1){crmMove(p,ups[0]);return}
  sheet('<h3>'+esc(p.n)+' moved up to</h3><div class="chips" style="flex-wrap:wrap">'+ups.map(function(s){return '<button class="chip" data-crmto="'+p.id+'|'+esc(s)+'">'+esc(s)+'</button>'}).join('')+'</div><button class="btn alt" data-close="1">Cancel</button>');return}
 if(d.crmto){var k=d.crmto.split('|');if(!(p=crmGet(k[0])))return;if(crmUps(p.st).indexOf(k[1])<0){toast('That stage does not follow '+p.st);return}crmMove(p,k[1]);return}
 if(d.crmno){if(!(p=crmGet(d.crmno)))return;
  sheet('<h3>Why did '+esc(p.n)+' say no?</h3><div class="chips" style="flex-wrap:wrap">'+CRM_WHY.map(function(w){return '<button class="chip" data-crmwhy="'+p.id+'|'+w+'">'+crmCap(w)+'</button>'}).join('')+'</div><button class="btn alt" data-close="1">Cancel</button>');return}
 if(d.crmwhy){var w=d.crmwhy.split('|');if(!(p=crmGet(w[0])))return;if(CRM_WHY.indexOf(w[1])<0)return;crmNo(p,w[1]);return}});
