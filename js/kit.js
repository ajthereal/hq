/* ---------- shared UI pieces: header pill with sync dot, header meta line, empty card, segmented control, back link, scroll edge cue ---------- */
I.cal='<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>';
I.uplus='<circle cx="9" cy="8" r="3"/><path d="M3 20c.6-3.4 3-5 6-5s5.4 1.6 6 5M18 8v6M15 11h6"/>';
I.upload='<path d="M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14"/>';
/* sync dot text: says plainly when HQ is not connected or not synced, stays quiet when all is fine */
var SYNCLAB={ok:'Synced',err:'Not synced',idle:'Syncing',off:'Not connected'};
function syncHint(s){return s==='off'||s==='err'?SYNCLAB[s]:''}
function syncDot(quiet){var s=syncState||'off';
 return '<button class="cap-sync'+(quiet?' quiet':'')+'" id="sdot" data-s="'+s+'" data-act="menu" aria-label="'+SYNCLAB[s]+'. Open settings"><i aria-hidden="true"></i><em>'+syncHint(s)+'</em></button>'}
function syncDotSet(s){var d=document.getElementById('sdot');if(!d)return;d.dataset.s=s;d.setAttribute('aria-label',SYNCLAB[s]+'. Open settings');var e=d.querySelector('em');if(e)e.textContent=syncHint(s)}
/* header pill, same order on every tab: sync dot, then the menu, then the tab's own buttons */
function cap(extra,quiet){return '<div class="capsule">'+syncDot(quiet)+'<button data-act="menu" aria-label="Menu">'+ic('dots',20)+'</button>'+(extra||'')+'</div>'}
function capAdd(attr,label){return '<button '+attr+' aria-label="'+label+'">'+ic('plus',22)+'</button>'}
/* top bar: left side is the back link (iPhone pages opened from More) or a quiet meta line; Sample data joins the meta line */
function fromMore(){return !wide()&&['content','trips','health','recordings','stock'].indexOf(tab)>-1}
function metaTxt(t){var s=CFG.url?'':'Sample data';return [t,s].filter(Boolean).join(' · ')}
function topBar(meta,extra){var m=metaTxt(meta);
 var left=fromMore()?'<button class="backl" data-tab="more">'+ic('left',18)+'More</button>':'<div class="stats">'+(m?'<span class="meta-l">'+m+'</span>':'')+'</div>';
 /* on iPhone the word next to the dot only shows when the left side has room; the dot and its label are always there */
 return '<div class="top">'+left+cap(extra,!wide()&&!fromMore()&&m.length>16)+'</div>'}
/* on pages with a back link the meta line moves under the title */
function subMeta(meta){var m=metaTxt(meta);return fromMore()&&m?'<p class="sub">'+m+'</p>':''}
/* one empty state: title, one line, optional button */
function emptyCard(title,line,btn){return '<div class="ecard"><b>'+title+'</b>'+(line?'<p>'+line+'</p>':'')+(btn||'')+'</div>'}
function syncBtn(){return '<button class="btn sm" data-sync="1">Open Sync</button>'}
/* one segmented control for every in-page view switch. items: [value,label,count?]; attr is the data attribute the handlers already read */
function segc(items,cur,attr,label,id){return '<div class="segc"'+(id?' id="'+id+'"':'')+' role="tablist"'+(label?' aria-label="'+label+'"':'')+'>'+items.map(function(x){var on=x[0]===cur;return '<button role="tab" '+attr+'="'+esc(x[0])+'" aria-selected="'+on+'" aria-pressed="'+on+'">'+x[1]+(x[2]!=null&&x[2]!==''?' <em>'+x[2]+'</em>':'')+'</button>'}).join('')+'</div>'}
/* horizontal scroll areas (.hcue) fade at the edge that still has more to show */
function cueOne(el){var a=el.scrollLeft>4,b=el.scrollLeft+el.clientWidth<el.scrollWidth-4;el.classList.toggle('cue-l',a);el.classList.toggle('cue-r',b)}
function cueAll(){document.querySelectorAll('.hcue').forEach(cueOne)}
document.addEventListener('scroll',function(e){var t=e.target;if(t&&t.classList&&t.classList.contains('hcue'))cueOne(t)},true);
window.addEventListener('resize',function(){setTimeout(cueAll,60)});
