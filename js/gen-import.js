/*GP-PARSER-START*/
var GP_TITLE=/\s(Blue Diamond|Brand Representative|Diamond|Emerald|Ruby|Lapis|Gold|Silver|Platinum|Pearl|Sapphire|Bronze)$/;
var GP_MON=['january','february','march','april','may','june','july','august','september','october','november','december'];
function gpNum(s){s=String(s).trim();if(s==='-'||s==='')return null;if(!/^\d{1,3}(,\d{3})*(\.\d+)?$|^\d+(\.\d+)?$/.test(s))return NaN;return parseFloat(s.replace(/,/g,''))}
/* File named yyyymmddhhmm (e.g. 202612020828.pdf) sets the as-of date, so it wins over the PDF's creation date */
function gpNameDate(n){var m=/(?:^|\D)(20\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?!\d)/.exec(String(n||''));if(!m)return '';
 var mo=+m[2],d=+m[3],h=+m[4],mi=+m[5];if(mo<1||mo>12||d<1||h>23||mi>59||d>new Date(+m[1],mo,0).getDate())return '';return m[1]+'-'+m[2]+'-'+m[3]}
function gpDate(cd){var m=/^D:(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?(Z|[+-]\d{2}'?\d{2}'?)?/.exec(String(cd||''));if(!m)return '';
 var ms=Date.UTC(+m[1],+m[2]-1,+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0)),z=m[7];
 if(z&&z!=='Z'){var o=/([+-])(\d{2})'?(\d{2})/.exec(z);ms-=(o[1]==='-'?-1:1)*((+o[2])*60+(+o[3]))*60000}
 return new Date(ms+7*36e5).toISOString().slice(0,10)}
/* pages: array of pages, each an array of {s:text,x:number,y:number}. Returns {period,rows,errors} */
function gpParse(pages){
 var lines=[],errors=[],rows=[],period='';
 pages.forEach(function(items){
  var its=items.filter(function(i){return String(i.s).trim()}).sort(function(a,b){return b.y-a.y||a.x-b.x}),cur=null;
  its.forEach(function(i){if(!cur||Math.abs(cur.y-i.y)>3){cur={y:i.y,it:[]};lines.push(cur)}cur.it.push(i)});
  });
 lines.forEach(function(L){L.it.sort(function(a,b){return a.x-b.x});L.t=L.it.map(function(i){return String(i.s).trim()});L.txt=L.t.join(' ').replace(/\s+/g,' ')});
 lines.forEach(function(L){var m=/Commission Period\s+([A-Za-z]+)\s+(\d{4})/i.exec(L.txt);if(m&&!period){var mi=GP_MON.indexOf(m[1].toLowerCase());if(mi>-1)period=m[2]+'-'+('0'+(mi+1)).slice(-2)}});
 lines.forEach(function(L){
  var t=L.t;if(!/^\d{1,2}$/.test(t[0]))return;
  /* Nu Skin sometimes prints a ">" marker between GSV and LTSV, on its own or glued to the figures: it is dropped */
  t=[].concat.apply([],t.map(function(s){return />/.test(s)&&/^[\d,.\- >]+$/.test(s)?s.split('>').map(function(x){return x.trim()}).filter(Boolean):s}));
  /* a line that starts with a level number is a person row; one that does not read (a wrapped name, a figure like 1,000) stops the save instead of dropping that person.
     Lines of one or two pieces (a page number) and dates ("14 December 2026") are not person rows */
  var bad=function(){if(t.length>=3&&GP_MON.indexOf(String(t[1]).toLowerCase())<0)errors.push('This line could not be read, so nothing is saved: "'+L.txt.slice(0,90)+'"')};
  if(t.length<6){bad();return}
  var n=t.length,fx=t[n-1],lt=t[n-2],gs=t[n-3],bb=t[n-4],mid=t.slice(1,n-4);
  /* a new month starts with every figure shown as "-" (zero), so a dash is accepted in all four number columns.
     Nu Skin also prints a bare "0" for a new Brand Representative, so only that is accepted in GSV and LTSV besides 0.00 style; "12" or "1,000" is still refused */
  if(!/^\d+$|^-$/.test(bb)||!/^\d+$|^-$/.test(fx)||!/^[\d,]+\.\d+$|^[-0]$/.test(lt)||!/^[\d,]+\.\d+$|^[-0]$/.test(gs)){bad();return}
  var name,title,m=GP_TITLE.exec(' '+mid.join(' ').replace(/\s+/g,' '));
  if(m){title=m[1];name=(' '+mid.join(' ').replace(/\s+/g,' ')).slice(0,m.index).trim()}
  else if(mid.length>=2){title=mid[mid.length-1];name=mid.slice(0,-1).join(' ')}
  else{errors.push('Could not tell the title from the name on level '+t[0]+': '+mid.join(' '));return}
  var gv=gpNum(gs),lv=gpNum(lt);
  rows.push({lvl:+t[0],name:name,title:title,bblk:bb==='-'?0:+bb,gsv:gv===null?0:gv,ltsv:lv===null&&+t[0]>0?0:lv,flex:gpNum(fx)})});
 return {period:period,rows:rows,errors:errors}}
function gpCheck(P){
 var e=P.errors.slice(),R=P.rows;
 if(!P.period)e.push('The commission period was not found in the PDF');
 if(!R.length){e.push('No rows were found in the PDF');return e}
 if(R[0].lvl!==0)e.push('The first row is not level 0');
 if(R.filter(function(r){return r.lvl===0}).length!==1)e.push('There should be exactly one level 0 row');
 var seen={},sum={},stack=[],i;
 R.forEach(function(r,k){r._k=k;sum[k]=0;
  if(seen[r.name])e.push('The name "'+r.name+'" appears twice');seen[r.name]=1;
  if(isNaN(r.gsv)||r.gsv===null||(r.ltsv!==null&&isNaN(r.ltsv)))e.push('A number could not be read on "'+r.name+'"');
  if(k>0&&r.lvl>R[k-1].lvl+1)e.push('"'+r.name+'" jumps from level '+R[k-1].lvl+' to '+r.lvl);
  stack.length=r.lvl;r._p=r.lvl>0&&stack[r.lvl-1]!=null?stack[r.lvl-1]:-1;stack[r.lvl]=k;
  if(r.lvl>0&&r._p<0)e.push('"'+r.name+'" has no parent row');
  if(r.lvl>0&&r.ltsv===null)e.push('"'+r.name+'" has no LTSV')});
 R.forEach(function(r){if(r._p>=0&&r.ltsv!==null&&!isNaN(r.ltsv))sum[r._p]+=r.ltsv});
 R.forEach(function(r,k){if(r.lvl===0)return;var want=r.gsv+sum[k];if(Math.abs(want-r.ltsv)>0.01)e.push('LTSV does not add up for "'+r.name+'": the PDF says '+gpFmt(r.ltsv)+', own GSV plus the legs below gives '+gpFmt(want))});
 return e}
/* Nu Skin's LTSV can lag on the first days of a month: a person shows LTSV 0.00 while people below them already have GSV.
   Only that exact case is repaired (PDF LTSV is 0 but own GSV plus the legs below is more). The LTSV is rebuilt bottom-up from GSV and listed in P.fixed.
   Any other mismatch is still refused by gpCheck. */
function gpFix(P){var R=P.rows,st=[],par=[],i;P.fixed=[];
 R.forEach(function(r,k){st.length=r.lvl;par[k]=r.lvl>0&&st[r.lvl-1]!=null?st[r.lvl-1]:-1;st[r.lvl]=k});
 var sum=R.map(function(){return 0});
 for(i=R.length-1;i>0;i--){var r=R[i];if(isNaN(r.gsv)||r.gsv===null)return;
  var want=r.gsv+sum[i];
  if(r.ltsv===0&&want>0.005){P.fixed.push({name:r.name,was:0,now:want});r.ltsv=Math.round(want*100)/100}
  if(par[i]>=0&&r.ltsv!==null&&!isNaN(r.ltsv))sum[par[i]]+=r.ltsv}}
function gpFmt(n){return n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}
function gpSummary(P){var R=P.rows,root=R[0],legs=R.filter(function(r){return r.lvl===1}),org=root.gsv;legs.forEach(function(l){org+=l.ltsv});return {org:org,personal:root.gsv,legs:legs}}
/*GP-PARSER-END*/
var GPST=null;
function gpLoad(){if(window.pdfjsLib)return Promise.resolve();return new Promise(function(res,rej){var s=document.createElement('script');s.src='assets/pdfjs/pdf.min.js';s.onload=function(){try{window.pdfjsLib.GlobalWorkerOptions.workerSrc='assets/pdfjs/pdf.worker.min.js';res()}catch(e){rej(e)}};s.onerror=function(){rej(new Error('pdf.js did not load'))};document.head.appendChild(s)})}
function gpMsg(title,text,list){var h='<h3>'+esc(title)+'</h3><p class="meta" style="margin:0;font-size:13.5px;line-height:1.5;color:var(--ink)">'+esc(text)+'</p>';if(list&&list.length)h+='<div class="flag" style="margin:0">'+list.slice(0,6).map(function(x){return '<div>'+esc(x)+'</div>'}).join('')+(list.length>6?'<div>and '+(list.length-6)+' more</div>':'')+'</div>';sheet(h+'<button class="btn alt" data-close="1" style="margin-top:0">Close</button>')}
/* Saved snap names are plain, PDF names may end in " (LT)": both sides are matched with genNorm (js/monitoring.js, loaded first). */
function gpPrev(T,asof){var ds={};T.forEach(function(r){if(r.type==='snap'){var d=dIso(r.period);if(d&&d<asof)ds[d]=1}});var ks=Object.keys(ds).sort(),last=ks[ks.length-1];if(!last)return null;var m={};T.forEach(function(r){if(r.type==='snap'&&dIso(r.period)===last){var o=jparse(r.note,{});m[genNorm(r.scope)]={g:nf(r.value),l:o.ltsv==null?null:+o.ltsv}}});return {date:last,m:m}}
function gpStart(file){
 if(!CFG.url){toast('Connect the Sheet first in Sync');return}
 var wait=sheet('<h3>Genealogy PDF</h3><p class="meta" style="margin:0">Reading the PDF on this device...</p>');
 var fail=function(t,x,l){wait.remove();gpMsg(t,x,l)};
 var rd=new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(fr.result)};fr.onerror=function(){rej(new Error('The file could not be opened'))};fr.readAsArrayBuffer(file)});
 rd.then(function(buf){return gpLoad().then(function(){return window.pdfjsLib.getDocument({data:new Uint8Array(buf)}).promise})}).then(function(doc){
  var pgs=[],i;var chain=Promise.resolve();
  for(i=1;i<=doc.numPages;i++)(function(n){chain=chain.then(function(){return doc.getPage(n)}).then(function(p){return p.getTextContent()}).then(function(tc){pgs.push(tc.items.map(function(it){return {s:it.str,x:it.transform[4],y:it.transform[5],w:it.width}}))})})(i);
  return chain.then(function(){return doc.getMetadata()}).then(function(md){return {pages:pgs,cd:md&&md.info&&md.info.CreationDate}})}).then(function(r){
  /* the "Genealogy type" line decides which report this is; without the line it is read as Team, as before */
  var type=gfType(r.pages),asof=gpNameDate(file.name)||gpDate(r.cd);
  if(type==='Group')return gfStart(r.pages,asof,fail,wait);
  if(type&&type!=='Team'){fail('This report cannot be read','It says "Genealogy type '+type+'". HQ reads the Team and the Group report. Nothing was saved.');return}
  var P=gpParse(r.pages);gpFix(P);var errs=gpCheck(P);
  if(!asof)errs.push('The PDF has no creation date and the file name is not yyyymmddhhmm, so the as-of date is unknown');
  if(errs.length){fail('The PDF did not pass the check','Nothing was saved. '+(P.rows.length?P.rows.length+' rows were read.':''),errs);return}
  return getTab('teamdata').then(function(j){
   if(j.error||!j.rows){fail('Could not read the Sheet','Nothing was saved. Check your connection and try again.');return}
   var T=j.rows.filter(function(x){return x.type});
   var same=T.filter(function(x){return x.type==='snap'&&dIso(x.period)===asof}),redo=false;
   if(same.length){var sm={};same.forEach(function(x){var o=jparse(x.note,{});sm[genNorm(x.scope)]=nf(x.value)+'|'+(o.ltsv==null?'':+o.ltsv)});
    var diff=same.length!==P.rows.length||P.rows.some(function(r){var k=sm[genNorm(r.name)];return k==null||k!==r.gsv+'|'+(r.lvl===0||r.ltsv==null?'':r.ltsv)});
    /* same numbers: only "Already saved" when the Genealogy tree has that day too; a save that stopped half way gets saved again */
    if(!diff)return getTab('treenodes').then(function(g){
     if(g.error||!g.rows){fail('Could not read the Sheet','Nothing was saved. The Genealogy tree could not be read: '+(syncReason(g)||'no rows came back.')+' Try again.');return}
     var day='s'+asof.replace(/-/g,'');
     if(g.rows.some(function(x){return x.tree==='team'&&String(x.snap).slice(0,9)===day})){fail('Already saved','The Sheet already has this snapshot as of '+dLab(asof)+', and the numbers have not changed. Nothing was written.');return}
     wait.remove();GPST={P:P,asof:asof,redo:true,treeOnly:true,prev:gpPrev(T,asof)};gpPreview()},function(){fail('Could not read the Sheet','Nothing was saved. The Genealogy tree could not be read. Check your connection and try again.')});
    redo=true}
   wait.remove();GPST={P:P,asof:asof,redo:redo,prev:gpPrev(T,asof)};gpPreview()},function(){fail('Could not reach the Sheet','The PDF was read fine, but nothing was saved. Check your connection and try again.')})}).catch(function(err){fail('Could not read the PDF','Nothing was saved. '+String(err&&err.message||err).slice(0,120))})}
function gpPreview(){
 var S=GPST,P=S.P,sm=gpSummary(P),R=P.rows,prev=S.prev,h='<h3>Genealogy PDF</h3><p class="meta" style="margin:0">'+pLab(P.period)+' · as of '+dLab(S.asof)+' · '+R.length+' people</p>';
 if(S.treeOnly)h+='<p class="meta" style="margin:0">The team numbers for this day are in the Sheet, but the Genealogy tree does not have this day. Saving writes it again so both match.</p>';
 else if(S.redo)h+='<p class="meta" style="margin:0">The Sheet already has a snapshot for this day with other numbers. Saving replaces it.</p>';
 if(P.fixed&&P.fixed.length)h+='<p class="meta" style="margin:0">The PDF shows LTSV 0.00 for '+P.fixed.map(function(x){return esc(x.name)}).join(', ')+', but volume sits at or below them. HQ adds it up from the GSV column, so TOV is own GSV plus everything under them. Your own LTSV is not printed in the PDF, HQ works it out.</p>';
 var row=function(a,b){return '<div class="lt"><b>'+esc(a)+'</b><span class="meta">'+esc(b)+'</span></div>'};
 h+=row('Org TOV (GSV + LTSV)',gpFmt(sm.org))+row('Your GSV',gpFmt(sm.personal))+row('Your LTSV (everyone under you)',gpFmt(sm.org-sm.personal));
 h+='<div class="lbl">Legs (TOV = own GSV + LTSV)</div>'+sm.legs.map(function(l){return row(l.name,gpFmt(l.ltsv)+' = '+gpFmt(l.gsv)+' + '+gpFmt(l.ltsv-l.gsv))}).join('');
 var low=R.filter(function(r){return r.gsv<3000});
 h+='<div class="lbl">Below 3,000 GSV ('+low.length+')</div>'+(low.length?low.map(function(r){return row(r.name,gpFmt(r.gsv))}).join(''):'<p class="meta" style="margin:0">Everyone is at 3,000 or more.</p>');
 if(prev){var ch=[],nw=[];R.forEach(function(r){var o=prev.m[genNorm(r.name)];if(!o){nw.push(r);return}var d=r.gsv-o.g,dl=r.ltsv!=null&&o.l!=null?r.ltsv-o.l:0;if(Math.abs(d)>=0.005||Math.abs(dl)>=0.005)ch.push({n:r.name,d:d,dl:dl})});
  ch.sort(function(a,b){return Math.abs(b.d)-Math.abs(a.d)});
  h+='<div class="lbl">Changes since '+dLab(prev.date)+' ('+ch.length+')</div>'+(ch.length?ch.slice(0,12).map(function(c){return row(c.n,(c.d>=0?'+':'')+gpFmt(c.d)+' GSV')}).join('')+(ch.length>12?'<p class="meta" style="margin:0">and '+(ch.length-12)+' more</p>':''):'<p class="meta" style="margin:0">No GSV changes.</p>');
  h+='<div class="lbl">New names ('+nw.length+')</div>'+(nw.length?nw.map(function(r){return row(r.name,r.title+' · '+gpFmt(r.gsv))}).join(''):'<p class="meta" style="margin:0">No new names.</p>')}
 else h+='<p class="meta" style="margin:0">No earlier snapshot in the Sheet, so there is nothing to compare with yet.</p>';
 h+='<button class="btn" id="gps">Save</button><button class="btn alt" data-close="1" style="margin-top:0">Cancel</button>';
 var sb=sheet(h);
 sb.querySelector('#gps').onclick=function(){var b=this;b.disabled=true;b.textContent='Saving...';
  /* treeMissing: the server found this day in teamdata but not in the tree, so the same save is sent once more as a replace */
  var send=function(rep){return postAct({action:'teamupdate',period:P.period,asof:S.asof,replace:rep,people:R.map(function(r){return {lvl:r.lvl,name:r.name,title:r.title,bblk:r.bblk,gsv:r.gsv,ltsv:r.ltsv,flex:r.flex}})}).then(function(j){return j&&j.error==='exists'&&j.treeMissing&&!rep?send(true):j})};
  send(!!S.redo).then(function(j){
   if(j&&j.ok){sb.remove();toast('Saved: '+j.people+' people, as of '+dLab(S.asof));haptic(true);GPST=null;pullTeam();pullGen()}
   else{b.disabled=false;b.textContent='Save';var m=sb.querySelector('.gperr');if(!m){m=document.createElement('div');m.className='flag gperr';m.style.margin='0';b.parentNode.insertBefore(m,b)}m.textContent=actErr(j,'The snapshot')}
  }).catch(function(){b.disabled=false;b.textContent='Save';toast('Could not reach the Sheet. Nothing was saved. Try again.')})}}
function genUpBtn(main){return '<button class="btn sm'+(main?'':' alt')+'" data-genup="1">'+ic('upload',16)+'Upload Genealogy PDF</button>'}
function genPick(){var f=document.getElementById('genfile');if(!f){f=document.createElement('input');f.type='file';f.id='genfile';f.accept='application/pdf,.pdf';f.style.display='none';f.onchange=function(){var x=f.files&&f.files[0];f.value='';if(x)gpStart(x)};document.body.appendChild(f)}f.click()}
