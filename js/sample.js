function wdOf(day){return new Date(day*864e5).getUTCDay()}
function dateOf(day){return new Date(day*864e5)}

/* ---------- people helpers. people[] is filled from the Sheet by buildPeople (no sample people any more) ---------- */
var people=[];
/* small seeded random, still used by the old pdetail fallback in people-page.js */
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
var AVC=['#A9D7EA','#F7D3E8','#D3D6F7','#BDE8D1','#FBD7B8','#EADFB5'];
function avc(p){return AVC[p.id%AVC.length]}
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function dueTxt(n){if(n===null)return '';if(n<0)return 'Overdue '+(-n)+'d';if(n===0)return 'Today';if(n===1)return 'Tomorrow';if(n<7)return WD[wdOf(TD+n)].slice(0,3);var d=dateOf(TD+n);return d.getUTCDate()+' '+MON[d.getUTCMonth()]}

/* past-only dates, n days ago (follow-ups keep dueTxt) */
function agoTxt(n){if(n<=0)return 'Today';if(n===1)return 'Yesterday';if(n>730)return Math.floor(n/365)+' years ago';if(n>60)return Math.floor(n/30.4)+' months ago';return n+' days ago'}

/* ---------- team data ---------- */
/* Leader list (display name, legal-name key, panelist flag) lives in the Sheet: teamdata rows with type "lead". Nothing about the team is stored in this repo. */
var LEAD=[],LKEY={};
function buildLead(){var L=[],K={};TDATA.forEach(function(r){if(r.type!=='lead')return;var j={};try{j=JSON.parse(r.note||'{}')}catch(e){}L.push({n:r.scope,v:0,pan:j.pan?1:0});if(j.key)K[r.scope]=String(j.key).toUpperCase()});LEAD=L;LKEY=K}
function pacePersonal(){var t=isoOf(TD),dim=new Date(+t.slice(0,4),+t.slice(5,7),0).getDate();return 3000*(+t.slice(8,10))/dim}
function status(m){var pc=pacePersonal();if(m.v>=3000)return 'reached';if(m.pan)return 'pan';if(m.v>=pc)return 'track';if(m.v>=pc*.6)return 'behind';return 'urgent'}
var STL={reached:'Reached',track:'On track',behind:'Behind',urgent:'Urgent',pan:'Panelist'};
