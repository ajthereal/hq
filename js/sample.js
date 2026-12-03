function wdOf(day){return new Date(day*864e5).getUTCDay()}
function dateOf(day){return new Date(day*864e5)}

/* ---------- people (generated to prove scale) ---------- */
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
var FIRST=['Rina','Dewi','Hendra','Sari','Tomi','Andre','Maya','Budi','Lina','Yosef','Citra','Rudi','Vina','Felix','Grace','Agus','Nia','Kevin','Stella','Jonathan','Mira','Bayu','Elsa','Hana','Ivan','Joko','Karin','Lucas','Monica','Nando'];
var LAST=['Wijaya','Anggraeni','Lim','Putri','Gunawan','Santoso','Halim','Tan','Susanto','Hartono','Kusuma','Pratama','Setiawan','Chandra','Lestari','Wibowo','Tjandra','Salim','Darma','Hidayat'];
var NOTES={Namelist:['Old friend, never talked about this','Met through tennis','Referred by family'],Relationship:['Warming up, talked twice already','Interested in weight loss','Likes the Reels content'],Prospect:['Saw the Prysm result','Wants to keep talking this week','Asked about price'],Closing:['Asked about the 3 month package','Just needs to pick a start date','Waiting on her husband\'s decision'],Customer:['First order arrived','Needs a results check this month','Ready to share the result'],'TRME Active':['Day 7, weight down','Day 21, energy up','Day 45, waist is smaller'],'Warming Partner':['Started asking how the business works','Joined the first Zoom'],Partner:['Active in the team','Building a namelist'],'Not Now':['Said later, check again next month']};
var people=(function(){
 var r=rng(7),out=[],seen={};
 var fixed=[['Rina','Wijaya','Prospect',-1,6,'Saw the Prysm result, wants to keep talking'],['Dewi','Anggraeni','TRME Active',0,1,'Day 7, weight down 1.8 kg'],['Hendra','Lim','Closing',0,3,'Asked about the 3 month package'],['Sari','Putri','Customer',3,12,'Day 90, ready to share the result'],['Tomi','Gunawan','Namelist',null,70,'Tennis friend, never talked about this']];
 fixed.forEach(function(f,i){var n=f[0]+' '+f[1];seen[n]=1;out.push({id:i,n:n,st:f[2],next:f[3],last:f[4],note:f[5]})});
 var i=5;
 while(out.length<420){
  var f=FIRST[Math.floor(r()*FIRST.length)],l=LAST[Math.floor(r()*LAST.length)],n=f+' '+l;
  if(seen[n])continue;seen[n]=1;
  var w=r(),st=w<.45?'Namelist':w<.58?'Relationship':w<.70?'Prospect':w<.74?'Closing':w<.84?'Customer':w<.91?'TRME Active':w<.94?'Warming Partner':w<.96?'Partner':'Not Now';
  var nx=null,q=r();
  if(st!=='Not Now'&&st!=='Namelist')nx=q<.12?null:Math.floor(r()*40)-10;
  if(st==='Namelist'&&q<.15)nx=Math.floor(r()*30)-4;
  var nt=NOTES[st];out.push({id:i++,n:n,st:st,next:nx,last:Math.floor(r()*120),note:nt[Math.floor(r()*nt.length)]});
 }
 return out;
})();
var AVC=['#A9D7EA','#F7D3E8','#D3D6F7','#BDE8D1','#FBD7B8','#EADFB5'];
function avc(p){return AVC[p.id%AVC.length]}
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function dueTxt(n){if(n===null)return '';if(n<0)return 'Overdue '+(-n)+'d';if(n===0)return 'Today';if(n===1)return 'Tomorrow';if(n<7)return WD[wdOf(TD+n)].slice(0,3);var d=dateOf(TD+n);return d.getUTCDate()+' '+MON[d.getUTCMonth()]}
function msgFor(p,kind){var f=p.n.split(' ')[0];
 if(kind==='bd')return 'Happy birthday '+f+'! Wishing you good health and lots of energy. All the best for your year ahead.';
 if(kind==='reo')return 'Hi '+f+', I think your stock is running low. Want me to set up this month\'s order? I would also like to see your progress.';
 if(kind&&kind.indexOf('chk')===0)return 'Hi '+f+', it is day '+kind.slice(3)+'. What are your weight, body age and lean mass today? Send me a photo and I will log it.';
 if(p.st==='TRME Active')return 'Hi '+f+', how is today going? Are your meals and sleep okay? Send me a photo of your plate and I will take a look.';
 if(p.st==='Closing')return 'Hi '+f+', here are the details we talked about. Want me to help you start today?';
 if(p.st==='Customer')return 'Hi '+f+', I would like to see your progress this month. Do you have 10 minutes to chat?';
 if(p.st==='Prospect')return 'Hi '+f+', I would like to continue talking about your Prysm result. Do you have 10 minutes today?';
 return 'Hi '+f+', it has been a while. Free for coffee this week?'}

/* ---------- team data ---------- */
/* Leader list (display name, legal-name key, panelist flag) lives in the Sheet: teamdata rows with type "lead". Nothing about the team is stored in this repo. */
var LEAD=[],LKEY={};
function buildLead(){var L=[],K={};TDATA.forEach(function(r){if(r.type!=='lead')return;var j={};try{j=JSON.parse(r.note||'{}')}catch(e){}L.push({n:r.scope,v:0,pan:j.pan?1:0});if(j.key)K[r.scope]=String(j.key).toUpperCase()});LEAD=L;LKEY=K}
function pacePersonal(){var t=isoOf(TD),dim=new Date(+t.slice(0,4),+t.slice(5,7),0).getDate();return 3000*(+t.slice(8,10))/dim}
function status(m){var pc=pacePersonal();if(m.v>=3000)return 'reached';if(m.pan)return 'pan';if(m.v>=pc)return 'track';if(m.v>=pc*.6)return 'behind';return 'urgent'}
var STL={reached:'Reached',track:'On track',behind:'Behind',urgent:'Urgent',pan:'Panelist'};
