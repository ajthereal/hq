/* HQ only: one health line a day in the new Today's To do. Tap opens the Health app, the tick asks the date. */
if(typeof DYTODO==='undefined')window.DYTODO=[];
function hpToday(){return isoOf(TD)}
DYTODO.push(function(){
 var t=hpToday(),e=hpHq(hpDue(HPL,HV,HL,t),t),p=e&&hxPerson(e.plan.pid);if(!p)return [];
 var what=e.kind?HPKIND[e.kind][0].toLowerCase():String(e.plan.what);if(e.kind==='eyes')what='eye check';
 return [{id:'health',text:hxShort(p)+', '+what,right:e.state==='ask'?'did they go?':hpWhen(e,t),
  tap:function(){location.href='health/'},tick:function(){hpTick(e.plan.id,hxShort(p)+', '+what)}}]});
function hpTick(id,title){
 var b=sheet('<h3>'+esc(title)+'</h3><label class="hx-f"><span>Done on</span><input type="date" id="hpd" value="'+hpToday()+'" max="'+hpToday()+'"></label><button class="btn" id="hps" style="margin-top:8px">Save</button><button class="btn alt" data-close="1">Cancel</button>');
 b.querySelector('#hps').onclick=function(){
  var d=b.querySelector('#hpd').value,t=hpToday();if(!d||d>t){toast('Pick a date that is not in the future');return}
  var moved=hpMove(HPL,HV,HL,t).plans,i=moved.map(function(p){return p.id}).indexOf(id);
  if(i<0){toast('That plan is not there any more');b.remove();return}
  moved[i]=hpDone(moved[i],d);HPL=moved;var sv=saveX('healthplan');b.remove();render(true);if(sv!==0)toast('Saved')}}
