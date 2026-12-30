/* Genealogy under Team (Daylight look): the Team and Group trees as plain rows. The tree itself (genX, gShow, gOpen) is in genealogy.js. */

/* names that are all capitals are shown in normal case; the titles SH, MH and SKG stay in capitals */
function gCase(s){s=String(s||'').replace(/^\s*&\s*/,'');
 if(/[A-Z]/.test(s)&&s===s.toUpperCase())s=s.toLowerCase().replace(/(^|[\s.\-\/(&,])([a-z])/g,function(m,a,c){return a+c.toUpperCase()}).replace(/\bPt\b/g,'PT');
 /* a title is one after a comma, or one that ends the name or the part before a comma */
 var up=function(m,a,t){return a+t.toUpperCase()};
 return s.replace(/(,\s*)(sh|mh|skg)\b\.?/gi,up).replace(/(\s)(sh|mh|skg)\.?(?=\s*(?:,|$))/gi,up)}
/* people in a tree: everyone but level 0, past people not counted */
function dyGenCount(all,t){var root=false;return all.filter(function(n){if(n.tree!==t||String(n.past)==='1')return false;if(!root&&!n.parent&&!n.hand){root=true;return false}return true}).length}
/* yyyy-mm-dd of the newest file behind the shown view */
function dyGenDay(){if(GTAB==='group'&&gfOn())return gfStampDay();var g0=genBase().filter(function(n){return n.tree===GTAB})[0],m=/^s(\d{4})(\d{2})(\d{2})/.exec(g0&&g0.snap||'');return m?m[1]+'-'+m[2]+'-'+m[3]:''}
function dyGenStamp(){var d=dyGenDay();if(!d)return '';var age=TD-dn(d);if(age===0)return 'Updated today';if(age===1)return 'Updated yesterday';
 var x=dateOf(dn(d));return 'Updated '+x.getUTCDate()+' '+MON[x.getUTCMonth()]+(d.slice(0,4)!==isoOf(TD).slice(0,4)?' '+d.slice(0,4):'')}
function gDay(v){var d=dn(v);if(d==null)return gMon(v);var x=dateOf(d);return x.getUTCDate()+' '+MON[x.getUTCMonth()]+' '+x.getUTCFullYear()}

/* the number columns of a view. A Group made from the Group PDF has only the last order */
function dyGenCols(){return GTAB==='team'?['GSV','LTSV','BBLK','Flex']:gfOn()?['Last order']:['Last order','PSV','GSV']}

function dyGenRow(n,depth){
 var pad=wide(),k=gKids(n.id).filter(gShow),open=gOpen(n),p=gPerson(n),past=String(n.past)==='1',team=GTAB==='team';
 var lt=/\(LT\)/i.test(n.name),nm=gCase(String(n.name).replace(/\s*\(LT\)\s*/i,'').trim()),file=GTAB==='group'&&gfOn();
 var quiet=team?depth>0&&!(gN(n.gsv)>0):past;
 var title=team?gTitle(n.hand?handStatus(n):n.status):n.status&&n.status!=='Root'&&n.status!=='Brand Affiliate'?n.status:'';
 if(lt)title=(title?title+', ':'')+'LT';
 if(n.hand)title+=(title?', ':'')+'by hand'+(n.miss?', sponsor not found':'');
 var fig=function(v){return n.hand||v===''||v==null?'–':num(gN(v))};
 var lines='';for(var i=0;i<Math.min(depth,pad?8:5);i++)lines+='<i class="gn-line" aria-hidden="true"></i>';
 var sign=k.length?'<button class="gn-sign" data-gtog="'+esc(n.id)+'" aria-label="'+(open?'Close ':'Open ')+esc(nm)+'" aria-expanded="'+open+'">'+(open?'&#8722;':'+')+'</button>':'<span class="gn-sign" aria-hidden="true"></span>';
 var wa=p&&(p.phone||p.ig)?'<button class="gn-msg" data-gwa="'+esc(n.id)+'" aria-label="Message '+esc(nm)+'">'+dySvg('chat',18)+'</button>':'';
 var last=n.last?gDay(n.last):'–';
 var name='<button class="gn-name" data-gtog="'+esc(n.id)+'" data-gname="1"><b>'+esc(nm)+'</b>'+(pad?(title?'<small>'+esc(title)+'</small>':''):'<small>'+esc(file?'Last order '+last+(title?', '+title:''):!team&&n.last?'Last order '+last+(title?', '+title:''):title)+'</small>')+'</button>';
 var cells='';
 if(pad)cells=team?'<span class="gn-a">'+fig(n.gsv)+'</span><span class="gn-a">'+(depth?fig(n.ltsv):'–')+'</span><span class="gn-c">'+fig(n.bblk)+'</span><span class="gn-d">'+(gN(n.flex)?fig(n.flex):'–')+'</span>'
  :'<span class="gn-l">'+esc(last)+'</span>'+(file?'':'<span class="gn-a">'+fig(n.psv)+'</span><span class="gn-a">'+fig(n.gsv)+'</span>');
 else if(!file)cells='<span class="gn-two"><span>'+fig(n.gsv)+'</span>'+(team?'<small>'+(depth?fig(n.ltsv):'–')+'</small>':'')+'</span>';
 var h='<li class="gn-row'+(quiet?' quiet':'')+'">'+lines+sign+name+wa+cells+'</li>';
 return h+(open?k.map(function(c){return dyGenRow(c,depth+1)}).join(''):'')}

function dyGenList(){
 var all=genX();GXC=gKidMap(all);
 try{var r=all.filter(function(n){return n.tree===GTAB&&!n.parent}).filter(gShow);
  if(!r.length)return '<p class="gn-none">'+(GQ?'Nobody matches.':GVOL&&GTAB==='team'?'Nobody has volume yet this period.':'Nothing in this tree yet.')+'</p>';
  return '<ul class="gn-list">'+r.map(function(n){return dyGenRow(n,0)}).join('')+'</ul>'}
 finally{GXC=null}}

/* one word for all: Open all while anything is closed */
function dyGenShut(){return genX().some(function(n){return n.tree===GTAB&&GOPEN[n.id]===false})}
/* close all closes the people under level 0, so the first line of the team stays; open all opens everything */
function dyGenFold(open){
 var all=genX(),roots={};all.forEach(function(n){if(n.tree===GTAB&&!n.parent)roots[n.id]=1});
 all.forEach(function(n){if(n.tree!==GTAB)return;if(open)delete GOPEN[n.id];else if(roots[n.parent])GOPEN[n.id]=false});render(true)}

/* the second toggle: Team hides people without volume, Group hides past people */
function dyGenOnly(){var team=GTAB==='team',on=team?GVOL:gpOn();
 return '<button class="gn-word gn-only" '+(team?'data-gvol':'data-gpast')+'="1" aria-pressed="'+on+'">'+(team?'Only with volume':'Hide past people')+'</button>'}

/* lines above the tree, filled by the Group page */
var DYGEN_TOP=window.DYGEN_TOP||[];

function dyGenPage(){
 var pad=wide(),past=MONPICK&&MONPICK<isoOf(TD).slice(0,7)?MONPICK:'',all=CFG.url?genX():[];
 var back='<button class="dy-find-back" data-dy="teamback">'+dySvg('left',20,2)+'Team</button>';
 var has=all.some(function(n){return n.tree===GTAB});
 var up=CFG.url?'<button class="gn-up" data-genup="1">Upload PDF</button>':'';
 var h1='<h1>Genealogy'+(past?', '+monMName(past):'')+'</h1>',stamp=has?'<span class="gn-stamp">'+dyGenStamp()+'</span>':'';
 var h='<div class="dy-gen'+(pad?' pad':'')+'"><div class="gn-top">'+back+'<span>'+(pad?stamp:'')+up+'</span></div>'+(pad?h1:'<div class="gn-h">'+h1+stamp+'</div>');
 if(!CFG.url)return h+emptyCard('No genealogy yet','Connect the Sheet in Sync, then upload the Genealogy PDF.',syncBtn())+'</div>';
 var tabs='<div class="gn-tabs" role="tablist" aria-label="Tree">'+['team','group'].map(function(t){var on=GTAB===t;
  return '<button role="tab" data-gt="'+t+'" aria-selected="'+on+'">'+(t==='team'?'Team':'Group')+' <small>'+dyGenCount(all,t)+'</small></button>'}).join('')+'</div>';
 var fold='<button class="gn-word" data-gall="'+(dyGenShut()?1:0)+'">'+(dyGenShut()?'Open all':'Close all')+'</button>';
 var search='<input id="gq" type="text" class="gn-q" placeholder="Search a name" aria-label="Search a name" autocomplete="off" value="'+esc(GQ)+'">';
 h+=pad?'<div class="gn-bar">'+tabs+'<div class="gn-tools">'+dyGenOnly()+fold+search+'</div></div>':tabs+search+'<div class="gn-tools">'+dyGenOnly()+fold+'</div>';
 if(!has)return h+'<p class="gn-none">'+(past?'No '+(GTAB==='team'?'Team':'Group')+' genealogy for '+pLab(past)+'.':'No '+(GTAB==='team'?'Team':'Group')+' genealogy yet. Upload the PDF and the tree shows up after you save.')+'</p></div>';
 if(!past)DYGEN_TOP.forEach(function(f){h+=f()});
 var cols=dyGenCols();
 h+='<div class="gn-head" aria-hidden="true"><span>Name</span>'+(pad?cols.map(function(c,i){return '<span class="'+(c==='Last order'?'gn-l':c==='BBLK'?'gn-c':c==='Flex'?'gn-d':'gn-a')+'">'+c+'</span>'}).join(''):GTAB==='team'?'<span>GSV, LTSV below</span>':gfOn()?'':'<span>GSV</span>')+'</div>';
 return h+'<div id="glist">'+dyGenList()+'</div></div>'}

DYACT.teamback=function(){tab='team';teamTab='Focus';SC.scrollTop=0;DY.html='';render()};
