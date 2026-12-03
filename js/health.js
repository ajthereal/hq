var HP=[],HL=[],HV=[],HSEL='all',HMORE=false;
try{HP=JSON.parse(localStorage.getItem('hq-hpeople')||'[]');HL=JSON.parse(localStorage.getItem('hq-healthlog')||'[]');HV=JSON.parse(localStorage.getItem('hq-hvisits')||'[]')}catch(e){}
XT.healthpeople=['hq-hpeople',function(){return HP},function(r){HP=r}];
XT.healthlog=['hq-healthlog',function(){return HL},function(r){HL=r}];
XT.healthvisits=['hq-hvisits',function(){return HV},function(r){HV=r}];
var HN=[];try{HN=JSON.parse(localStorage.getItem('hq-hnotes')||'[]')}catch(e){}
XT.healthnotes=['hq-hnotes',function(){return HN},function(r){HN=r}];
var HX=[];try{HX=JSON.parse(localStorage.getItem('hq-hvax')||'[]')}catch(e){}
XT.healthvax=['hq-hvax',function(){return HX},function(r){HX=r}];
/* Vaccines are read-only here. The Sheet tab healthvax is the master, edited in the Sheet. */
function hxVax(p){
 var rows=HX.filter(function(r){return r.pid===p.id});if(!rows.length)return '';
 var order=[],by={};rows.forEach(function(r){if(!by[r.vaccine]){by[r.vaccine]=[];order.push(r.vaccine)}by[r.vaccine].push(r)});
 var given=rows.filter(function(r){return r.date}).length,chk=rows.filter(function(r){return String(r.check)==='1'}).length;
 var s='<details class="card"><summary style="cursor:pointer"><h2 style="display:inline">Vaccines</h2> <span class="meta">'+given+' doses recorded'+(chk?', '+chk+' to check against the book':'')+'</span></summary>';
 order.forEach(function(v){
  s+='<div class="hx-visit"><b>'+esc(v)+'</b>';
  by[v].forEach(function(r){
   var flag=String(r.check)==='1',dt=r.date||(r.raw?'not clear':'none recorded');
   s+='<p>'+(r.dose?'<small>'+esc(r.dose)+'</small> ':'')+esc(dt)+(flag?' '+hxChip('watch','Check book'):'')+(r.note?' <span class="meta">'+esc(r.note)+'</span>':'')+'</p>'});
  s+='</div>'});
 return s+'<p class="meta" style="margin:10px 0 0">Copied from the immunization book. Dates marked Check book were hard to read.</p></details>'}
var HKINDS={m:['Voice change','Wet dream','Morning erection','Body hair','Growth spurt','Other'],f:['Breast development','Body hair','First period','Growth spurt','Other']};
var HM={height:['Height','cm'],weight:['Weight','kg'],waist:['Waist','cm'],bodyfat:['Body fat','%'],muscle:['Skeletal muscle','%'],visceral:['Visceral fat','level'],rm:['Resting metabolism','kcal'],bodyage:['Body age','years'],bpsys:['Blood pressure, top','mmHg'],bpdia:['Blood pressure, bottom','mmHg'],pulse:['Pulse','bpm'],glucose:['Fasting glucose','mg/dL'],hba1c:['HbA1c','%'],tc:['Total cholesterol','mg/dL'],ldl:['LDL cholesterol','mg/dL'],hdl:['HDL cholesterol','mg/dL'],tg:['Triglycerides','mg/dL'],vitd:['Vitamin D','ng/mL'],testis:['Testicular volume','ml']};
var HRANGE={height:[50,230],weight:[5,250],waist:[30,200],bodyfat:[3,60],muscle:[5,70],visceral:[0.5,59],rm:[300,4000],bodyage:[6,99],bpsys:[60,260],bpdia:[30,160],pulse:[30,220],glucose:[30,600],hba1c:[3,18],tc:[50,500],ldl:[20,400],hdl:[10,150],tg:[20,2000],vitd:[2,200],testis:[1,30]};
function hxToday(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function hxParts(s){var a=String(s).split('-');return [+a[0],+a[1],+a[2]]}
function hxMonths(dob,on){var a=hxParts(dob),b=hxParts(on);return (b[0]-a[0])*12+(b[1]-a[1])+(b[2]-a[2])/30.4375}
function hxAgeY(dob,on){return Math.floor(hxMonths(dob,on)/12+1e-9)}
function hxAgeTxt(dob,on){var m=Math.floor(hxMonths(dob,on)+1e-9);return m<24?m+' months':Math.floor(m/12)+'y '+(m%12)+'m'}
function hxDays(a,b){return Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5)}
function hxNum(x){return x===''||x==null?NaN:parseFloat(String(x).replace(',','.'))}
function hxFmt(v,d){var n=Math.round(v*Math.pow(10,d))/Math.pow(10,d);return String(n)}
function hxCdf(z){var t=1/(1+0.2316419*Math.abs(z)),d=0.3989423*Math.exp(-z*z/2),p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p}
function hxLms(kind,sex,mo){var t=WHO[kind+(sex==='f'?2:1)];if(!t||mo<60||mo>228)return null;var a=Math.floor(mo),f=mo-a,x=t[a-60],y=t[Math.min(a+1,228)-60];return [x[0]+(y[0]-x[0])*f,x[1]+(y[1]-x[1])*f,x[2]+(y[2]-x[2])*f]}
function hxZ(v,l){return l[0]===0?Math.log(v/l[1])/l[2]:(Math.pow(v/l[1],l[0])-1)/(l[0]*l[2])}
function hxAt(l,z){return l[0]===0?l[1]*Math.exp(l[2]*z):l[1]*Math.pow(1+l[0]*l[2]*z,1/l[0])}
function hxPerson(id){return HP.filter(function(p){return p.id===id})[0]}
function hxShort(p){return p.short||String(p.name).split(' ')[0]}
function hxRows(pid,key){return HL.filter(function(r){return r.pid===pid&&r.metric===key&&r.void!=='1'&&!isNaN(hxNum(r.value))}).map(function(r,i){return {d:r.date,v:hxNum(r.value),i:i,src:r.src,id:r.id}}).sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:a.i-b.i})}
function hxLast(pid,key){var a=hxRows(pid,key);return a.length?a[a.length-1]:null}
function hxHeightAt(pid,date){var a=hxRows(pid,'height').filter(function(r){return r.d<=date});return a.length?a[a.length-1]:null}
function hxBmiSeries(pid){return hxRows(pid,'weight').map(function(w){var h=hxHeightAt(pid,w.d);return h?{d:w.d,v:w.v/Math.pow(h.v/100,2),w:w.v,h:h.v}:null}).filter(function(x){return x})}
function hxIsKid(p,on){return hxAgeY(p.dob,on)<19}
function hxChip(st,txt){return '<span class="hs '+st+'">'+esc(txt)+'</span>'}
/* One status per number: ok, watch, high, info. Adult cut-offs are screening ranges, not a diagnosis. */
function hxBmiAdult(b){return b<18.5?['watch','Under 18.5, below the usual range']:b<23?['ok','Normal (Asia-Pacific 18.5 to 22.9)']:b<25?['watch','Overweight range (Asia-Pacific 23 to 24.9)']:b<30?['high','Obese range I (Asia-Pacific 25 to 29.9)']:['high','Obese range II (30 and above)']}
function hxFatAdult(v,sex){var c=sex==='f'?[20,30,35]:[10,20,25];return v<c[0]?['watch','Low (Omron range)']:v<c[1]?['ok','Normal (Omron range)']:v<c[2]?['watch','High (Omron range)']:['high','Very high (Omron range)']}
function hxVisc(v){return v<10?['ok','Normal (1 to 9)']:v<15?['watch','High (10 to 14)']:['high','Very high (15 and above)']}
function hxBp(s,d){return s>=140||d>=90?['high','Stage 2 range (140/90 and above)']:s>=130||d>=80?['watch','Stage 1 range (130/80 and above)']:s>=120?['watch','Elevated (120 to 129 top, under 80 bottom)']:['ok','Normal (under 120/80)']}
function hxLab(key,v,sex){
 if(key==='glucose')return v<100?['ok','Normal fasting (under 100)']:v<126?['watch','Pre-diabetes range (100 to 125)']:['high','Diabetes range (126 and above)'];
 if(key==='hba1c')return v<5.7?['ok','Normal (under 5.7)']:v<6.5?['watch','Pre-diabetes range (5.7 to 6.4)']:['high','Diabetes range (6.5 and above)'];
 if(key==='tc')return v<200?['ok','Desirable (under 200)']:v<240?['watch','Borderline high (200 to 239)']:['high','High (240 and above)'];
 if(key==='ldl')return v<130?['ok',v<100?'Optimal (under 100)':'Near optimal (100 to 129)']:v<160?['watch','Borderline high (130 to 159)']:['high','High (160 and above)'];
 if(key==='hdl'){var lo=sex==='f'?50:40;return v>=lo?['ok','Good (at least '+lo+')']:['watch','Low (under '+lo+')']}
 if(key==='tg')return v<150?['ok','Normal (under 150)']:v<200?['watch','Borderline high (150 to 199)']:['high','High (200 and above)'];
 if(key==='vitd')return v>=30?['ok','Sufficient (30 and above)']:v>=20?['watch','Insufficient (20 to 29)']:['high','Deficient (under 20)'];
 if(key==='waist')return v>=(sex==='f'?80:90)?['watch','Above Asia-Pacific limit ('+(sex==='f'?80:90)+')']:['ok','Within Asia-Pacific limit'];
 return null}
function hxKid(p,bmi,h,date){
 var mo=hxMonths(p.dob,date),o={};
 if(bmi!=null){var lb=hxLms('b',p.sex,mo);if(lb){var z=hxZ(bmi,lb);o.bz=z;o.bp=hxCdf(z)*100;o.bmed=lb[1];o.b1=hxAt(lb,1);o.b2=hxAt(lb,2);o.bm=function(zz){return hxAt(lb,zz)}}}
 if(h!=null){var lh=hxLms('h',p.sex,mo);if(lh){var zh=hxZ(h,lh);o.hz=zh;o.hp=hxCdf(zh)*100;o.hmed=lh[1]}}
 return o}
function hxZs(z){return (z>0?'+':'')+z.toFixed(2)}
function hxKidBmiStatus(z){return z<-3?['high','Severe thinness (below -3 SD)']:z<-2?['watch','Thinness (-3 to -2 SD)']:z<0.95?['ok','Normal (-2 to +1 SD)']:z<=1.05?['watch','At the +1 SD line, the top of the normal band']:z<1.95?['watch','Overweight range (+1 to +2 SD)']:z<=2.05?['high','At the +2 SD line, the WHO border between overweight and obesity']:['high','Obesity range (above +2 SD)']}
function hxKidHeightStatus(z){return z<-3?['high','Severe stunting (below -3 SD)']:z<-2?['watch','Short for age (-3 to -2 SD)']:z>2?['info','Tall for age (above +2 SD)']:['ok','Normal (-2 to +2 SD)']}
/* Builds everything shown for one person: key numbers, flags and what is due. */
function hxAssess(p){
 var t=hxToday(),kid=hxIsKid(p,t),F=[],FL=[],DUE=[];
 var w=hxLast(p.id,'weight'),h=hxLast(p.id,'height'),bs=hxBmiSeries(p.id),bl=bs.length?bs[bs.length-1]:null;
 if(w)F.push({k:'Weight',v:hxFmt(w.v,1)+' kg',d:w.d});
 if(h)F.push({k:'Height',v:hxFmt(h.v,1)+' cm',d:h.d});
 if(bl){
  if(kid){var K=hxKid(p,bl.v,h?h.v:null,bl.d);
   if(K.bz!=null){var st=hxKidBmiStatus(K.bz);F.push({k:'BMI',v:hxFmt(bl.v,1),d:bl.d,st:st[0],note:'z '+hxZs(K.bz)+', '+hxFmt(K.bp,0)+'th percentile. '+st[1]});
    FL.push({st:st[0],txt:'BMI for age is '+hxFmt(bl.v,1)+' (z '+hxZs(K.bz)+', '+hxFmt(K.bp,0)+'th percentile). '+st[1]+'. WHO median at this age is '+hxFmt(K.bmed,1)+'.'});
    if(K.bz>1){var hh=bl.h/100;FL.push({st:'info',txt:'For '+hxShort(p)+'\'s current height the top of the WHO normal band (+1 SD) is about '+hxFmt(K.b1*hh*hh,1)+' kg and the median is about '+hxFmt(K.bmed*hh*hh,1)+' kg. In growing children the usual goal is steady weight while height catches up, so ask the doctor which approach fits.'})}}
   else F.push({k:'BMI',v:hxFmt(bl.v,1),d:bl.d,st:'info',note:'WHO tables start at age 5'});
   if(K.hz!=null){var sh=hxKidHeightStatus(K.hz);FL.push({st:sh[0],txt:'Height '+hxFmt(h.v,1)+' cm is z '+hxZs(K.hz)+' ('+hxFmt(K.hp,0)+'th percentile). '+sh[1]+'. WHO median at this age is '+hxFmt(K.hmed,1)+' cm.'})}}
  else{var sa=hxBmiAdult(bl.v);F.push({k:'BMI',v:hxFmt(bl.v,1),d:bl.d,st:sa[0],note:sa[1]});FL.push({st:sa[0],txt:'BMI '+hxFmt(bl.v,1)+'. '+sa[1]+'.'})}}
 var y=hxAgeY(p.dob,t);
 var bf=hxLast(p.id,'bodyfat');if(bf){if(!kid){var s1=hxFatAdult(bf.v,p.sex);F.push({k:'Body fat',v:hxFmt(bf.v,1)+'%',d:bf.d,st:s1[0],note:s1[1]});FL.push({st:s1[0],txt:'Body fat '+hxFmt(bf.v,1)+'%. '+s1[1]+'.'})}else F.push({k:'Body fat',v:hxFmt(bf.v,1)+'%',d:bf.d,st:'info',note:'Trend only for children. Read it with the doctor.'})}
 var mu=hxLast(p.id,'muscle');if(mu)F.push({k:'Skeletal muscle',v:hxFmt(mu.v,1)+'%',d:mu.d,st:'info',note:'Compare with the level the scale shows (1 to 5)'});
 var vi=hxLast(p.id,'visceral');if(vi&&!kid){var s2=hxVisc(vi.v);F.push({k:'Visceral fat',v:hxFmt(vi.v,1),d:vi.d,st:s2[0],note:s2[1]});FL.push({st:s2[0],txt:'Visceral fat level '+hxFmt(vi.v,1)+'. '+s2[1]+'.'})}
 var rm=hxLast(p.id,'rm');if(rm)F.push({k:'Resting metabolism',v:Math.round(rm.v)+' kcal',d:rm.d,st:'info'});
 var ba=hxLast(p.id,'bodyage');if(ba&&!kid){var df=Math.round(ba.v-y);F.push({k:'Body age',v:Math.round(ba.v)+'',d:ba.d,st:df>3?'watch':df<=0?'ok':'info',note:df===0?'Same as real age':(df>0?df+' years older than real age':(-df)+' years younger than real age')});if(df>3)FL.push({st:'watch',txt:'Body age is '+df+' years above real age.'})}
 var sy=hxLast(p.id,'bpsys'),di=hxLast(p.id,'bpdia');
 if(sy&&di){if(!kid){var s3=hxBp(sy.v,di.v);F.push({k:'Blood pressure',v:Math.round(sy.v)+'/'+Math.round(di.v),d:sy.d,st:s3[0],note:s3[1]});FL.push({st:s3[0],txt:'Blood pressure '+Math.round(sy.v)+'/'+Math.round(di.v)+'. '+s3[1]+'. One reading is not a diagnosis, repeat it on another day.'})}else F.push({k:'Blood pressure',v:Math.round(sy.v)+'/'+Math.round(di.v),d:sy.d,st:'info',note:'Children need age and height charts, ask the doctor'})}
 var tv=hxLast(p.id,'testis');if(tv&&p.sex==='m'){F.push({k:'Testicular volume',v:hxFmt(tv.v,0)+' ml',d:tv.d,st:'info',note:'4 ml or more is the usual start of puberty'});if(tv.v>=4){var ty=hxAgeY(p.dob,tv.d);FL.push(ty<9?{st:'watch',txt:'Testicular volume '+hxFmt(tv.v,0)+' ml before age 9. Puberty signs this early should be reviewed by the doctor.'}:{st:'info',txt:'Testicular volume '+hxFmt(tv.v,0)+' ml is the usual marker of puberty starting. Normal onset for boys is age 9 to 14. Keep watching voice, height speed and body hair.'})}}
 var pu=hxLast(p.id,'pulse');if(pu)F.push({k:'Pulse',v:Math.round(pu.v)+' bpm',d:pu.d,st:'info'});
 var wa=hxLast(p.id,'waist');if(wa){var sw=kid?null:hxLab('waist',wa.v,p.sex);F.push({k:'Waist',v:hxFmt(wa.v,1)+' cm',d:wa.d,st:sw?sw[0]:'info',note:sw?sw[1]:''});if(sw&&sw[0]!=='ok')FL.push({st:sw[0],txt:'Waist '+hxFmt(wa.v,1)+' cm. '+sw[1]+'.'})}
 ['glucose','hba1c','tc','ldl','hdl','tg','vitd'].forEach(function(k){var r=hxLast(p.id,k);if(!r)return;var s=kid?null:hxLab(k,r.v,p.sex);F.push({k:HM[k][0],v:hxFmt(r.v,k==='hba1c'?1:0)+' '+HM[k][1],d:r.d,st:s?s[0]:'info',note:s?s[1]:'Child ranges differ, use the lab printout'});if(s&&s[0]!=='ok')FL.push({st:s[0],txt:HM[k][0]+' '+hxFmt(r.v,k==='hba1c'?1:0)+' '+HM[k][1]+'. '+s[1]+'.'})});
 /* what is due */
 var hl=hxRows(p.id,'height'),lastH=hl.length?hl[hl.length-1].d:null;
 if(kid){if(!lastH)DUE.push('No height on record yet');else if(hxDays(lastH,t)>100)DUE.push('Height check due, last one '+hxDays(lastH,t)+' days ago (every 3 months)')}
 var om=HL.filter(function(r){return r.pid===p.id&&r.src==='Omron'&&r.void!=='1'}).map(function(r){return r.date}).sort(),lo=om.length?om[om.length-1]:null;
 if(!lo)DUE.push('No Omron scan yet');else if(hxDays(lo,t)>21)DUE.push('Omron scan due, last one '+hxDays(lo,t)+' days ago');
 var ck=HL.filter(function(r){return r.pid===p.id&&r.void!=='1'&&(r.src==='Clinic'||r.src==='Lab')}).map(function(r){return r.date}).concat(HV.filter(function(v){return v.pid===p.id}).map(function(v){return v.date})).sort(),lc=ck.length?ck[ck.length-1]:null;
 if(!lc)DUE.push('No checkup on record yet');else if(hxDays(lc,t)>365)DUE.push('Yearly checkup due, last one '+hxDays(lc,t)+' days ago');
 HV.filter(function(v){return v.pid===p.id&&v.fu&&v.fudate&&v.fudone!=='1'&&v.fudate<=t}).forEach(function(v){DUE.push('Follow-up due: '+v.fu+' ('+v.fudate+')')});
 return {kid:kid,F:F,FL:FL,DUE:DUE,age:hxAgeTxt(p.dob,t),worst:FL.reduce(function(a,f){return f.st==='high'?'high':(f.st==='watch'&&a!=='high'?'watch':a)},'ok')}}
/* ---- small charts ---- */
function hxSpark(pts,unit,dec){
 if(!pts.length)return '<p class="meta" style="margin:6px 0 0">Nothing logged yet</p>';
 var W=300,H=70,P=8,vs=pts.map(function(q){return q.v}),mn=Math.min.apply(null,vs),mx=Math.max.apply(null,vs);if(mn===mx){mn-=1;mx+=1}
 var t0=+new Date(pts[0].d),t1=+new Date(pts[pts.length-1].d);
 function X(q,i){return pts.length===1?W/2:P+(W-2*P)*(t1===t0?i/(pts.length-1):(new Date(q.d)-t0)/(t1-t0))}
 function Y(v){return H-P-(H-2*P)*(v-mn)/(mx-mn)}
 var line=pts.map(function(q,i){return X(q,i).toFixed(1)+','+Y(q.v).toFixed(1)}).join(' '),l=pts[pts.length-1],f=pts[0];
 return '<svg viewBox="0 0 '+W+' '+H+'" width="100%" role="img" aria-label="Trend">'+(pts.length>1?'<polyline points="'+line+'" fill="none" stroke="var(--chart)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>':'')+pts.map(function(q,i){return '<circle cx="'+X(q,i).toFixed(1)+'" cy="'+Y(q.v).toFixed(1)+'" r="'+(i===pts.length-1?4:2.6)+'" fill="'+(i===pts.length-1?'var(--ink)':'var(--chart)')+'"/>'}).join('')+'</svg><div class="hx-sub"><span>'+esc(f.d)+(pts.length>1?': '+hxFmt(f.v,dec)+'':'')+'</span><span>'+esc(l.d)+': <b>'+hxFmt(l.v,dec)+' '+unit+'</b></span></div>'}
function hxGrowth(p,kind){
 var pts=(kind==='b'?hxBmiSeries(p.id).map(function(q){return {m:hxMonths(p.dob,q.d),v:q.v}}):hxRows(p.id,'height').map(function(q){return {m:hxMonths(p.dob,q.d),v:q.v}})).filter(function(q){return q.m>=60&&q.m<=228});
 var nowM=hxMonths(p.dob,hxToday());if(nowM<60||nowM>228)return '';
 var lo=Math.max(60,Math.floor((pts.length?Math.min(pts[0].m,nowM):nowM)-12)),hi=Math.min(228,Math.ceil((pts.length?Math.max(pts[pts.length-1].m,nowM):nowM)+18));
 if(hi-lo<24){hi=Math.min(228,lo+24);lo=Math.max(60,hi-24)}
 var Z=[-2,-1,0,1,2],cur={},ymin=1e9,ymax=-1e9,m;
 Z.forEach(function(z){cur[z]=[];for(m=lo;m<=hi;m+=2){var v=hxAt(hxLms(kind,p.sex,m),z);cur[z].push([m,v]);if(v<ymin)ymin=v;if(v>ymax)ymax=v}});
 pts.forEach(function(q){if(q.v<ymin)ymin=q.v;if(q.v>ymax)ymax=q.v});
 var W=320,H=190,L=34,R=8,T=8,B=22,pad=(ymax-ymin)*0.05;ymin-=pad;ymax+=pad;
 function X(mm){return L+(W-L-R)*(mm-lo)/(hi-lo)}function Y(v){return H-B-(H-T-B)*(v-ymin)/(ymax-ymin)}
 var s='<svg viewBox="0 0 '+W+' '+H+'" width="100%" role="img" aria-label="WHO growth chart">';
 for(var g=0;g<4;g++){var gv=ymin+(ymax-ymin)*g/3;s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(gv).toFixed(1)+'" y2="'+Y(gv).toFixed(1)+'" stroke="var(--line)" stroke-width="1"/><text x="'+(L-4)+'" y="'+(Y(gv)+3).toFixed(1)+'" text-anchor="end" font-size="9" fill="var(--mute)">'+hxFmt(gv,kind==='b'?0:0)+'</text>'}
 for(var ay=Math.ceil(lo/12);ay<=Math.floor(hi/12);ay++){s+='<text x="'+X(ay*12).toFixed(1)+'" y="'+(H-6)+'" text-anchor="middle" font-size="9" fill="var(--mute)">'+ay+'y</text>'}
 Z.forEach(function(z){var d=cur[z].map(function(q,i){return (i?'L':'M')+X(q[0]).toFixed(1)+' '+Y(q[1]).toFixed(1)}).join('');s+='<path d="'+d+'" fill="none" stroke="'+(z===0?'var(--ink)':Math.abs(z)===2?'var(--warn)':'var(--mute)')+'" stroke-width="'+(z===0?1.6:1.1)+'"'+(Math.abs(z)===1?' stroke-dasharray="4 3"':'')+'/>';var e=cur[z][cur[z].length-1];s+='<text x="'+(X(e[0])-2).toFixed(1)+'" y="'+(Y(e[1])-3).toFixed(1)+'" text-anchor="end" font-size="8" fill="var(--mute)">'+(z>0?'+':'')+z+'</text>'});
 if(pts.length>1)s+='<polyline points="'+pts.map(function(q){return X(q.m).toFixed(1)+','+Y(q.v).toFixed(1)}).join(' ')+'" fill="none" stroke="var(--chart)" stroke-width="2"/>';
 pts.forEach(function(q,i){s+='<circle cx="'+X(q.m).toFixed(1)+'" cy="'+Y(q.v).toFixed(1)+'" r="'+(i===pts.length-1?4.5:3)+'" fill="var(--chart)" stroke="var(--bg)" stroke-width="1.5"/>'});
 return s+'</svg>'}
function hxVelocity(p){
 var a=hxRows(p.id,'height');if(a.length<2)return '';
 var l=a[a.length-1],q=null,i;for(i=a.length-2;i>=0;i--){if(hxDays(a[i].d,l.d)>=60){q=a[i];break}}
 if(!q)return '';var per=(l.v-q.v)/hxDays(q.d,l.d)*365.25,ym=hxMonths(p.dob,l.d)/12;
 var st=(ym>=5&&ym<10&&per<4)?'watch':'info';
 return '<div class="hx-vel">'+hxChip(st,hxFmt(per,1)+' cm per year')+'<span class="meta"> from '+esc(q.d)+' to '+esc(l.d)+(st==='watch'?'. Slower than the usual 5 to 6 cm per year before puberty, mention it at the next visit.':'. Usual growth before puberty is about 5 to 6 cm per year.')+'</span></div>'}
/* ---- pages ---- */
function hxTop(){return '<div class="top"><div class="stats"></div><div class="capsule"><button data-act="menu" aria-label="Menu">'+ic('dots',20)+'</button></div></div><div class="hrow"><h1>Family Health</h1></div>'}
function hxChips(){var s='<div class="chips" style="margin:0 0 14px"><button class="chip" data-hx="p:all" aria-pressed="'+(HSEL==='all')+'">Everyone</button>';HP.forEach(function(p){s+='<button class="chip" data-hx="p:'+esc(p.id)+'" aria-pressed="'+(HSEL===p.id)+'">'+esc(hxShort(p))+'</button>'});return s+'</div>'}
function healthPage(){
 var h=hxTop();
 if(!CFG.url)return h+'<p class="note">Connect the Sheet first in Sync. Health records are saved there so nothing is lost.</p>';
 if(!HP.length)return h+'<div class="missed"><b>No family profiles yet</b><p class="meta" style="margin:6px 0 0">Waiting for the healthpeople tab to load from your Sheet. Open HQ again in a moment.</p></div>';
 h+=hxChips();
 if(HSEL==='all'||!hxPerson(HSEL))return h+hxOverview();
 return h+hxProfile(hxPerson(HSEL))}
function hxOverview(){
 var s='<div class="list" style="gap:12px">';
 HP.forEach(function(p){var a=hxAssess(p),first=a.FL.filter(function(f){return f.st!=='info'})[0];
  s+='<button class="card hx-card" data-hx="p:'+esc(p.id)+'"><div class="hx-h"><b>'+esc(hxShort(p))+'</b><span class="meta">'+esc(a.age)+'</span>'+(a.FL.length?hxChip(a.worst,a.worst==='ok'?'On track':a.worst==='watch'?'Watch':'Talk to doctor'):hxChip('info','No data yet'))+'</div>'
  +'<div class="hx-nums">'+a.F.filter(function(f){return /^(Weight|Height|BMI|Body fat)$/.test(f.k)}).map(function(f){return '<span><small>'+esc(f.k)+'</small><b>'+esc(f.v)+'</b></span>'}).join('')+'</div>'
  +(first?'<p class="meta" style="margin:8px 0 0">'+esc(first.txt)+'</p>':'')
  +(a.DUE.length?'<p class="hx-due">'+ic('clock',14)+esc(a.DUE[0])+(a.DUE.length>1?' (+'+(a.DUE.length-1)+' more)':'')+'</p>':'')+'</button>'});
 return s+'</div><p class="meta" style="margin:14px 2px 0">A screening aid. It does not replace the doctor. Children are scored against WHO growth references, adults against standard screening ranges.</p>'}
function hxProfile(p){
 var a=hxAssess(p),t=hxToday(),s='<div class="card"><div class="hx-h"><b style="font-size:18px">'+esc(p.name)+'</b></div><p class="meta" style="margin:4px 0 0">'+esc(a.age)+', born '+esc(p.dob)+(p.sex==='f'?', female':', male')+'</p>';
 s+='<div class="chips" style="margin-top:12px"><button class="chip" data-hx="om">+ Omron scan</button><button class="chip" data-hx="ck">+ Checkup or labs</button><button class="chip" data-hx="visit">+ Doctor visit</button><button class="chip" data-hx="sum">Summary for a doctor</button></div></div>';
 if(a.DUE.length)s+='<div class="card hx-dues"><h2>Due</h2>'+a.DUE.map(function(d){return '<p class="hx-due">'+ic('clock',14)+esc(d)+'</p>'}).join('')+'</div>';
 if(a.FL.length){s+='<div class="card"><h2>Assessment</h2>'+a.FL.map(function(f){return '<div class="hx-flag">'+hxChip(f.st==='info'?'info':f.st,f.st==='ok'?'OK':f.st==='watch'?'Watch':f.st==='high'?'Flag':'Note')+'<p>'+esc(f.txt)+'</p></div>'}).join('')+'<p class="meta" style="margin:10px 0 0">Screening aid only. Decisions belong with the doctor.</p></div>'}
 else s+='<div class="card"><h2>Assessment</h2><p class="meta" style="margin:6px 0 0">Add height and weight to get the first assessment.</p></div>';
 if(a.F.length){s+='<div class="hx-grid">'+a.F.map(function(f){return '<div class="card hx-tile"><small>'+esc(f.k)+'</small><b>'+esc(f.v)+'</b>'+(f.st&&f.st!=='info'?hxChip(f.st,f.st==='ok'?'OK':f.st==='watch'?'Watch':'Flag'):'')+(f.note?'<span class="meta">'+esc(f.note)+'</span>':'')+'<span class="meta">'+esc(f.d)+'</span></div>'}).join('')+'</div>'}
 if(a.kid)s+=hxPuberty(p);
 if(a.kid){var gb=hxGrowth(p,'b'),gh=hxGrowth(p,'h');
  if(gb)s+='<div class="card"><h2>BMI for age (WHO)</h2>'+gb+'<p class="meta" style="margin:6px 0 0">Lines show -2, -1, median, +1 and +2 SD. Your child is the blue line.</p></div>';
  if(gh)s+='<div class="card"><h2>Height for age (WHO)</h2>'+gh+hxVelocity(p)+'</div>'}
 var T=[['weight','Weight','kg',1],['height','Height','cm',1],['bodyfat','Body fat','%',1],['muscle','Skeletal muscle','%',1],['visceral','Visceral fat','level',1],['bodyage','Body age','years',0],['rm','Resting metabolism','kcal',0]];
 var bmis=hxBmiSeries(p.id).map(function(q){return {d:q.d,v:q.v}});
 var tr='';if(bmis.length)tr+='<div class="hx-tr"><b>BMI</b>'+hxSpark(bmis,'',1)+'</div>';
 T.forEach(function(x){var r=hxRows(p.id,x[0]);if(r.length)tr+='<div class="hx-tr"><b>'+x[1]+'</b>'+hxSpark(r,x[2],x[3])+'</div>'});
 if(tr)s+='<div class="card"><h2>Trends</h2>'+tr+'</div>';
 s+=hxVax(p);
 var vs=HV.filter(function(v){return v.pid===p.id}).sort(function(x,y){return x.date<y.date?1:-1});
 s+='<div class="card"><h2>Doctor visits</h2>'+(vs.length?vs.map(function(v){return '<div class="hx-visit"><b>'+esc(v.date)+'</b> '+esc(v.doctor||'')+(v.spec?' <span class="meta">'+esc(v.spec)+'</span>':'')+(v.place?'<div class="meta">'+esc(v.place)+'</div>':'')+(v.reason?'<p><small>Reason</small> '+esc(v.reason)+'</p>':'')+(v.findings?'<p><small>Findings</small> '+esc(v.findings)+'</p>':'')+(v.fu?'<p><small>Follow-up</small> '+esc(v.fu)+(v.fudate?' ('+esc(v.fudate)+')':'')+(v.fudone==='1'?' '+hxChip('ok','Done'):(v.fudate&&v.fudate<=t?' <button class="chip" data-hx="fudone:'+esc(v.id)+'">Mark done</button>':''))+'</p>':'')+'</div>'}).join(''):'<p class="meta" style="margin:6px 0 0">No visits yet</p>')+'</div>';
 var lg=HL.filter(function(r){return r.pid===p.id}).sort(function(x,y){return x.date<y.date?1:x.date>y.date?-1:0}),lim=HMORE?lg.length:12;
 s+='<div class="card"><h2>History</h2>'+(lg.length?lg.slice(0,lim).map(function(r){var m=HM[r.metric]||[r.metric,r.unit||''];return '<div class="hx-log'+(r.void==='1'?' void':'')+'"><span>'+esc(r.date)+'</span><span>'+esc(m[0])+'</span><b>'+esc(r.value)+' '+esc(r.unit||m[1])+'</b><span class="meta">'+esc(r.src||'')+'</span>'+(r.void==='1'?'<span class="meta">marked wrong</span>':'<button class="chip" data-hx="void:'+esc(r.id)+'" aria-label="Mark wrong">Wrong?</button>')+'</div>'}).join('')+(lg.length>12?'<button class="chip" data-hx="more" style="margin-top:8px">'+(HMORE?'Show less':'Show all '+lg.length)+'</button>':'')+'<p class="meta" style="margin:10px 0 0">Nothing is ever deleted. A wrong entry is only marked and left out of the numbers.</p>':'<p class="meta" style="margin:6px 0 0">No entries yet</p>')+'</div>';
 return s}
/* ---- add forms ---- */
function hxField(k){var m=HM[k];return '<label class="hx-f"><span>'+m[0]+' <small>'+m[1]+'</small></span><input type="text" inputmode="decimal" data-k="'+k+'" autocomplete="off"></label>'}
function hxForm(p,title,keys,src){
 var b=sheet('<h3>'+esc(title)+'</h3><p class="meta" style="margin:0">'+esc(hxShort(p))+', '+esc(hxAgeTxt(p.dob,hxToday()))+'. Fill only what you measured.</p><label class="hx-f"><span>Date</span><input type="date" id="hxd" value="'+hxToday()+'" max="'+hxToday()+'"></label>'+(src?'':'<div class="chips" style="margin:6px 0"><button class="chip" data-s="Clinic" aria-pressed="true">Clinic</button><button class="chip" data-s="Lab" aria-pressed="false">Lab</button><button class="chip" data-s="Home" aria-pressed="false">Home</button></div>')+keys.map(hxField).join('')+'<label class="hx-f"><span>Note <small>optional</small></span><input type="text" id="hxn" autocomplete="off"></label><button class="btn" id="hxs" style="margin-top:8px">Save</button>');
 var sr=src||'Clinic';
 b.querySelectorAll('[data-s]').forEach(function(c){c.onclick=function(){sr=c.dataset.s;b.querySelectorAll('[data-s]').forEach(function(x){x.setAttribute('aria-pressed',x===c)})}});
 b.querySelector('#hxs').onclick=function(){
  var d=b.querySelector('#hxd').value,note=b.querySelector('#hxn').value.trim(),rows=[],bad='';
  if(!d||d>hxToday()){toast('Pick a date that is not in the future');return}
  b.querySelectorAll('[data-k]').forEach(function(i){var raw=i.value.trim();if(!raw)return;var v=hxNum(raw),k=i.dataset.k,r=HRANGE[k];if(isNaN(v)){bad=HM[k][0]+' is not a number';return}if(v<r[0]||v>r[1]){bad=HM[k][0]+' should be between '+r[0]+' and '+r[1]+' '+HM[k][1];return}rows.push({k:k,v:v})});
  if(bad){toast(bad);return}
  if(!rows.length){toast('Enter at least one number');return}
  var g='g'+Date.now().toString(36);
  rows.forEach(function(r,i){HL.push({id:g+i+Math.random().toString(36).slice(2,5),date:d,pid:p.id,src:sr,metric:r.k,value:String(r.v),unit:HM[r.k][1],note:note,grp:g,void:''})});
  var sv=saveX('healthlog');b.remove();render(true);if(sv!==0)toast('Saved '+rows.length+' number'+(rows.length>1?'s':'')+' for '+hxShort(p))}
 return b}
function hxOmron(p){var y=hxAgeY(p.dob,hxToday()),k=['weight','height'];if(y>=10)k=k.concat(['bodyfat','muscle','rm']);if(y>=18)k=k.concat(['visceral','bodyage']);var b=hxForm(p,'Omron HBF-375 scan',k,'Omron');var m=y<10?'The HBF-375 shows only weight and BMI under age 10. Height here is just for the BMI calculation.':y<18?'For ages 10 to 17 the scale shows body fat and muscle, but no visceral fat or body age.':'';if(m)b.querySelector('h3').insertAdjacentHTML('afterend','<p class="meta" style="margin:6px 0">'+m+'</p>')}
function hxCheckup(p){hxForm(p,'Checkup or labs',['height','weight','waist','bpsys','bpdia','pulse','glucose','hba1c','tc','ldl','hdl','tg','vitd'],'')}
function hxVisitForm(p){
 var b=sheet('<h3>Doctor visit</h3><p class="meta" style="margin:0">'+esc(hxShort(p))+'</p><label class="hx-f"><span>Date</span><input type="date" id="vd" value="'+hxToday()+'"></label><label class="hx-f"><span>Doctor</span><input type="text" id="vdoc" autocomplete="off"></label><label class="hx-f"><span>Specialty</span><input type="text" id="vsp" autocomplete="off"></label><label class="hx-f"><span>Place</span><input type="text" id="vpl" autocomplete="off"></label><label class="hx-f"><span>Reason</span><input type="text" id="vre" autocomplete="off"></label><label class="hx-f"><span>Findings and advice</span><input type="text" id="vfi" autocomplete="off"></label><label class="hx-f"><span>Follow-up <small>what</small></span><input type="text" id="vfu" autocomplete="off"></label><label class="hx-f"><span>Follow-up <small>date</small></span><input type="date" id="vfd"></label><button class="btn" id="vs" style="margin-top:8px">Save</button>');
 b.querySelector('#vs').onclick=function(){
  var g=function(i){return b.querySelector(i).value.trim()};
  if(!g('#vd')){toast('Pick the visit date');return}
  if(!g('#vdoc')&&!g('#vre')){toast('Add the doctor or the reason');return}
  HV.push({id:'v'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),date:g('#vd'),pid:p.id,doctor:g('#vdoc'),spec:g('#vsp'),place:g('#vpl'),reason:g('#vre'),findings:g('#vfi'),fu:g('#vfu'),fudate:g('#vfd'),fudone:''});
  var sv=saveX('healthvisits');b.remove();render(true);if(sv!==0)toast('Visit saved')}}
function hxPuberty(p){
 var y=hxAgeY(p.dob,hxToday());if(y<8||y>17)return '';
 var tv=hxLast(p.id,'testis'),ns=HN.filter(function(n){return n.pid===p.id}).sort(function(x,z){return x.date<z.date?1:x.date>z.date?-1:0});
 var s='<div class="card"><h2>Puberty watch</h2><div class="chips" style="margin-top:10px"><button class="chip" data-hx="pub">+ Puberty note</button></div>';
 if(tv&&p.sex==='m')s+='<p style="margin:10px 0 0;font-size:13.5px"><b>'+hxFmt(tv.v,0)+' ml</b> testicular volume <span class="meta">('+esc(tv.d)+')</span></p>';
 s+=hxVelocity(p);
 s+=ns.length?ns.slice(0,10).map(function(n){return '<div class="hx-visit"><b>'+esc(n.date)+'</b> '+esc(n.kind)+'<p>'+esc(n.text)+'</p></div>'}).join(''):'<p class="meta" style="margin:10px 0 0">No notes yet</p>';
 return s+'<p class="meta" style="margin:10px 0 0">Tell the doctor about '+(p.sex==='f'?'breast development before age 8, a first period before age 10, ':'voice breaking, wet dreams, ')+'new body hair, or growing faster than 7 cm a year.</p></div>'}
function hxPubForm(p){
 var ks=HKINDS[p.sex==='f'?'f':'m'],kind=ks[0];
 var b=sheet('<h3>Puberty note</h3><p class="meta" style="margin:0">'+esc(hxShort(p))+'</p><label class="hx-f"><span>Date</span><input type="date" id="pd" value="'+hxToday()+'" max="'+hxToday()+'"></label><div class="chips" style="margin:10px 0 0">'+ks.map(function(x,i){return '<button class="chip" data-k2="'+esc(x)+'" aria-pressed="'+(i===0)+'">'+esc(x)+'</button>'}).join('')+'</div><label class="hx-f"><span>What you saw</span><input type="text" id="pt" autocomplete="off"></label>'+(p.sex==='m'?'<label class="hx-f"><span>Testicular volume <small>ml, only if the doctor measured it</small></span><input type="text" inputmode="decimal" data-k="testis" autocomplete="off"></label>':'')+'<button class="btn" id="ps" style="margin-top:8px">Save</button>');
 b.querySelectorAll('[data-k2]').forEach(function(c){c.onclick=function(){kind=c.dataset.k2;b.querySelectorAll('[data-k2]').forEach(function(x){x.setAttribute('aria-pressed',x===c)})}});
 b.querySelector('#ps').onclick=function(){
  var d=b.querySelector('#pd').value,tx=b.querySelector('#pt').value.trim(),ti=b.querySelector('[data-k="testis"]'),tr=ti?ti.value.trim():'',tvv=NaN;
  if(!d||d>hxToday()){toast('Pick a date that is not in the future');return}
  if(tr){tvv=hxNum(tr);if(isNaN(tvv)||tvv<HRANGE.testis[0]||tvv>HRANGE.testis[1]){toast('Testicular volume should be between 1 and 30 ml');return}}
  if(!tx&&isNaN(tvv)){toast('Describe what you saw, or enter a volume');return}
  if(tx){HN.push({id:'n'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),date:d,pid:p.id,kind:kind,text:tx});saveX('healthnotes')}
  if(!isNaN(tvv)){var g='g'+Date.now().toString(36);HL.push({id:g+'t'+Math.random().toString(36).slice(2,5),date:d,pid:p.id,src:'Clinic',metric:'testis',value:String(tvv),unit:'ml',note:tx,grp:g,void:''});saveX('healthlog')}
  b.remove();render(true);toast('Saved for '+hxShort(p))}}
/* Plain-text summary a new doctor or hospital can read, so the record belongs to the family and not to one clinic. */
function hxSummary(p){
 var t=hxToday(),a=hxAssess(p),L=[];
 L.push('HEALTH SUMMARY: '+p.name);L.push('Born '+p.dob+' ('+a.age+'), '+(p.sex==='f'?'female':'male'));L.push('Prepared '+t+' from the family health record kept in HQ. Children are scored with the WHO 2007 growth reference.');L.push('');
 if(a.F.length){L.push('LATEST');a.F.forEach(function(f){L.push('- '+f.k+': '+f.v+' ('+f.d+')'+(f.note&&f.st!=='info'?', '+f.note:''))});L.push('')}
 var hr=hxRows(p.id,'height'),wr=hxRows(p.id,'weight'),ds={};hr.concat(wr).forEach(function(r){ds[r.d]=1});var dl=Object.keys(ds).sort();
 if(dl.length){L.push('GROWTH HISTORY (date, height, weight, BMI'+(a.kid?', BMI z-score':'')+')');
  dl.forEach(function(d){var h=hr.filter(function(r){return r.d===d}).pop(),w=wr.filter(function(r){return r.d===d}).pop(),hh=hxHeightAt(p.id,d),bm=w&&hh?w.v/Math.pow(hh.v/100,2):null,z='';
   if(a.kid&&bm){var K=hxKid(p,bm,null,d);if(K.bz!=null)z=', z '+hxZs(K.bz)}
   L.push('- '+d+': '+(h?hxFmt(h.v,1)+' cm':'-')+', '+(w?hxFmt(w.v,1)+' kg':'-')+(bm?', BMI '+hxFmt(bm,1)+z:''))});L.push('')}
 var oth=Object.keys(HM).filter(function(k){return k!=='height'&&k!=='weight'}).map(function(k){var r=hxRows(p.id,k);return r.length?'- '+HM[k][0]+' ('+HM[k][1]+'): '+r.map(function(x){return x.d+' '+hxFmt(x.v,1)}).join('; '):''}).filter(function(x){return x});
 if(oth.length){L.push('OTHER MEASUREMENTS');oth.forEach(function(x){L.push(x)});L.push('')}
 var vs=HV.filter(function(v){return v.pid===p.id}).sort(function(x,y){return x.date<y.date?1:-1});
 if(vs.length){L.push('DOCTOR VISITS');vs.forEach(function(v){L.push('- '+v.date+': '+[v.doctor,v.spec,v.place].filter(function(x){return x}).join(', ')+(v.reason?'. Reason: '+v.reason:'')+(v.findings?'. Findings: '+v.findings:'')+(v.fu?'. Follow-up: '+v.fu+(v.fudate?' ('+v.fudate+')':''):''))});L.push('')}
 var ns=HN.filter(function(n){return n.pid===p.id}).sort(function(x,y){return x.date<y.date?1:-1});
 if(ns.length){L.push('PUBERTY NOTES');ns.forEach(function(n){L.push('- '+n.date+' '+n.kind+': '+n.text)});L.push('')}
 L.push('Screening aid only, not a diagnosis. Measurements marked wrong are left out.');
 return L.join('\n')}
function hxSumSheet(p){
 var txt=hxSummary(p),b=sheet('<h3>Summary for a doctor</h3><p class="meta" style="margin:0">Copy this and send it or show it at any clinic. It is plain text.</p><textarea id="hxt" rows="14" readonly style="width:100%;border-radius:16px;border:1px solid var(--line);background:var(--bg);color:var(--ink);padding:10px;font:12px ui-monospace,monospace" aria-label="Summary"></textarea><button class="btn" id="hxc" style="margin-top:8px">Copy</button>');
 var ta=b.querySelector('#hxt');ta.value=txt;
 b.querySelector('#hxc').onclick=function(){
  function ok(){toast('Copied')}
  function fail(){ta.focus();ta.select();toast('Could not copy automatically. The text is selected, tap Copy in the iPhone menu')}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(ok).catch(function(){try{ta.focus();ta.select();document.execCommand('copy')?ok():fail()}catch(e){fail()}})}
  else{try{ta.focus();ta.select();document.execCommand('copy')?ok():fail()}catch(e){fail()}}}}
function hxAct(code){
 var p=HSEL!=='all'?hxPerson(HSEL):null;
 if(code.indexOf('p:')===0){HSEL=code.slice(2);HMORE=false;render();return}
 if(code==='more'){HMORE=!HMORE;render(true);return}
 if(!p&&code.indexOf('void:')!==0&&code.indexOf('fudone:')!==0)return;
 if(code==='om'){hxOmron(p);return}
 if(code==='ck'){hxCheckup(p);return}
 if(code==='visit'){hxVisitForm(p);return}
 if(code==='pub'){hxPubForm(p);return}
 if(code==='sum'){hxSumSheet(p);return}
 if(code.indexOf('void:')===0){var id=code.slice(5),r=HL.filter(function(x){return x.id===id})[0];if(!r)return;if(!confirm('Mark this entry as wrong? It stays in the history but is left out of the numbers.'))return;r.void='1';saveX('healthlog');render(true);return}
 if(code.indexOf('fudone:')===0){var vid=code.slice(7),v=HV.filter(function(x){return x.id===vid})[0];if(!v)return;v.fudone='1';saveX('healthvisits');render(true);return}}
