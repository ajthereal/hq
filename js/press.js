/* Press kit: tactile feedback for every tap. One delegated listener, a visible dip that lasts at least 110ms, a soft spring back, and light haptics where a physical control would click. */
(function(){
var PRESS='button,a[href],[role=button],[role=tab],[role=switch],[role=menuitem],label,summary,input[type=checkbox],input[type=radio]';
var HOLD=110,MOVE=10,cur=null;
function hasData(el){return el.dataset&&Object.keys(el.dataset).length>0}
function pick(t){
 if(!t||!t.closest)return null;
 for(var el=t;el&&el!==document.body&&el!==document.documentElement;el=el.parentElement){
  if(el.id==='scroller'||el.id==='app'||el.id==='frame'||el.id==='stage'||el.id==='hapt'||el.classList.contains('sheet')||el.classList.contains('sheet-bg'))return null;
  var btn=el.matches(PRESS);
  if(!btn&&!(hasData(el)&&!el.closest('.lb-frame')))continue;
  if(el.matches('[disabled],[aria-disabled=true],textarea,select,input[type=range],input[type=text],input[type=search],input[type=number],input[type=email],input[type=tel],input[type=url],input[type=password],input[type=date],input[type=time]'))return null;
  if(el.tagName==='LABEL'&&el.querySelector('textarea,select,input:not([type=checkbox]):not([type=radio])'))return null;
  var r=el.getBoundingClientRect();
  if(r.height>400||r.width*r.height>260000)return null;
  return el;
 }
 return null;
}
function end(el,immediate){
 if(!el||!el.classList.contains('is-pressed'))return;
 el.classList.remove('is-pressed');el.classList.add('pr-rel');
 setTimeout(function(){el.classList.remove('pr-rel')},immediate?200:320);
}
function release(immediate){
 var c=cur;if(!c)return;cur=null;
 var wait=immediate?0:Math.max(0,HOLD-(Date.now()-c.t));
 if(wait)setTimeout(function(){end(c.el,false)},wait);else end(c.el,immediate);
}
document.addEventListener('touchstart',function(){},{passive:true});
document.addEventListener('pointerdown',function(e){
 if(e.pointerType==='mouse'&&e.button!==0)return;
 if(cur)release(true);
 var el=pick(e.target);if(!el)return;
 var r=el.getBoundingClientRect(),soft=(r.width>=180&&r.height>=48)||(r.width*r.height>=14000&&!!el.querySelector('img,canvas'));
 el.classList.remove('pr-rel');el.classList.toggle('pr-soft',soft);el.classList.add('is-pressed');
 cur={el:el,t:Date.now(),x:e.clientX,y:e.clientY};
},{passive:true});
document.addEventListener('pointerup',function(){release(false)},{passive:true});
document.addEventListener('pointercancel',function(){release(true)},{passive:true});
document.addEventListener('pointermove',function(e){if(cur&&(Math.abs(e.clientX-cur.x)>MOVE||Math.abs(e.clientY-cur.y)>MOVE))release(true)},{passive:true});
document.addEventListener('scroll',function(){if(cur)release(true)},{passive:true,capture:true});
document.addEventListener('contextmenu',function(){if(cur)release(true)});

/* haptics on commit (click), never on pointerdown, so a cancelled scroll never buzzes */
var TICK='[data-tab],.pillnav button,.side button.it,.seg button,.seg2 button,.segc button,.rtab,[role=tab],[role=switch],.chip,.pill,.lb-bot button,.lb-top button,.toast .un,input[type=checkbox],input[type=radio],.btn';
document.addEventListener('click',function(e){
 var t=e.target&&e.target.closest?e.target.closest('[data-hap],'+TICK):null;
 if(!t||t.matches('[disabled],[aria-disabled=true]'))return;
 if(t.closest('.lb-frame'))return;
 var k=t.getAttribute('data-hap');
 if(!k){if(t.matches('.btn')&&/^\s*(delete|remove|replace|clear|reset|discard|sign out|disconnect)/i.test(t.textContent||''))k='warn';else k='light'}
 if(k==='none')return;
 var t0=Date.now();
 setTimeout(function(){if(window.HAPT_T&&window.HAPT_T>=t0-5)return;haptic(k)},0);
});
})();
