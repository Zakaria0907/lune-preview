"use strict";
const $ = id => document.getElementById(id);
const localDay = (date = new Date()) => new Date(date.getFullYear(),date.getMonth(),date.getDate(),12);
const shift = (date,n) => new Date(date.getFullYear(),date.getMonth(),date.getDate()+n,12);
const monthOf = (date,n=0) => new Date(date.getFullYear(),date.getMonth()+n,1,12);
const dateKey = date => Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()) / 86400000;
const format = (date,options) => date.toLocaleDateString("en-US",options);
const full = date => format(date,{weekday:"long",year:"numeric",month:"long",day:"numeric"});
const periods = ["Morning","Afternoon","Evening"];
const painLabel = value => value==="None"?"No pain":value?value+" pain":"";
let today=localDay(), selected=today, month=monthOf(today);
let picked=null, cursor;
const entries = new Map();
const small = matchMedia("(max-width: 540px)");
const mid = matchMedia("(max-width: 400px)");
const isSame = (a,b) => dateKey(a)===dateKey(b);
const entryFor = day => entries.get(dateKey(day));
const getTime = () => new Date().getHours()<12 ? 0 : new Date().getHours()<17 ? 1 : 2;

const cycleDay = day => {
  let last;
  for(const [key,entry] of entries){
    if(key<=dateKey(day) && entry.period && (last==null||key>last)) last=key;
  }
  if(last==null) return null;
  while(entries.get(last-1)?.period) last--;
  return dateKey(day)-last+1;
};
function drawCalendar(){
  $("month").innerHTML=format(month,{month:"long"})+"<span> "+month.getFullYear()+"</span>";
  const start=(month.getDay()+6)%7;
  const n=Math.ceil((start+shift(monthOf(month,1),-1).getDate())/7)*7;
  const first=shift(month,-start);
  const fragment=document.createDocumentFragment();
  for(let i=0;i<n;i++){
    const date=shift(first,i),off=!isSame(monthOf(date),month),chosen=isSame(date,selected);
    const log=off?undefined:entryFor(date), period=log?.period;
    const el=document.createElement("button");
    el.className="day"+(off?" off":"")+(period?" period":"")+(date>today?" future":"");
    el.type="button";
    el.tabIndex=chosen?0:-1;
    el.dataset.offset=String(i-start);
    const details=[log?.when?.toLowerCase(),period?"period logged":log?"check-in":""];
    el.setAttribute("aria-label",[full(date),...details].filter(Boolean).join(", "));
    el.setAttribute("aria-pressed",String(chosen));
    if(isSame(date,today)) el.setAttribute("aria-current","date");
    el.innerHTML=`<span class="disc">${date.getDate()}</span>`;
    el.addEventListener("click",()=>{
      if(!picked){choose(date,true);return}
      cursor=i-start;
      if(!picked.delete(cursor)) picked.add(cursor);
      preview();
      focusCursor();
    });
    fragment.append(el);
  }
  $("days").dataset.weeks=String(n/7);
  $("days").replaceChildren(fragment);
  updateDetails();
}
function updateDetails(){
  if(picked) return;
  $("selectDays").disabled=month>today;
  const current=isSame(selected,today), log=entryFor(selected), future=selected>today;
  const cycle=cycleDay(selected);
  const label=format(selected,{month:small.matches?"short":"long",day:"numeric"});
  const name=current?"Today":format(selected,{weekday:small.matches?"short":"long"});
  $("dateTitle").textContent=name+", "+label;
  let info=[];
  if(future) info.push("Upcoming day");
  else {
    if(cycle!=null) info.push("Cycle day "+cycle);
    if(log) info.push(log.period?"Period":log.when||"Check-in");
    if(!info.length) info.push("No entry");
  }
  $("dateInfo").textContent=info.join(" · ");
  const feelings=[...(log?.mood??[]),painLabel(log?.pain)].filter(Boolean).join(" · ");
  if(feelings){
    const pill=document.createElement("span");
    pill.textContent=feelings;
    $("summary").replaceChildren(pill);
  } else $("summary").replaceChildren();
  $("plus").toggleAttribute("hidden",Boolean(log)||future);
  $("edit").toggleAttribute("hidden",!log||future);
  $("log").querySelector("span").textContent=future?"Back to today":log?(mid.matches?"Edit log":"Edit check-in"):current?"Log today":"Log day";
  if(future) $("log").removeAttribute("aria-haspopup");
  else $("log").setAttribute("aria-haspopup","dialog");
}
function focusSelected(){
  $("days").querySelector('[aria-pressed="true"]').focus({preventScroll:true});
}
function choose(date,focus=false){
  cancelGesture();
  if(picked) endSelection();
  const change=!isSame(month,monthOf(date));
  selected=localDay(date);
  if(change){
    month=monthOf(selected);
    drawCalendar();
  } else {
    for(const el of $("days").children){
      const chosen=Number(el.dataset.offset)===selected.getDate()-1;
      el.setAttribute("aria-pressed",String(chosen));
      el.tabIndex=chosen?0:-1;
    }
    updateDetails();
  }
  if(focus) focusSelected();
}
function moveMonth(n,focus=false){
  const target=monthOf(month,n);
  const number=Math.min(selected.getDate(),shift(monthOf(target,1),-1).getDate());
  choose(shift(target,number-1),focus);
}
$("today").onclick=()=>choose(today);
$("prev").onclick=()=>moveMonth(-1);
$("next").onclick=()=>moveMonth(1);
$("days").addEventListener("keydown",e=>{
  const week=((picked?shift(month,cursor):selected).getDay()+6)%7;
  const diff={ArrowRight:1,ArrowLeft:-1,ArrowDown:7,ArrowUp:-7,Home:-week,End:6-week};
  if(picked){
    if(!Object.hasOwn(diff,e.key)) return;
    if(validDay(cursor+diff[e.key])){cursor+=diff[e.key];preview();focusCursor()}
  } else if(Object.hasOwn(diff,e.key)) choose(shift(selected,diff[e.key]),true);
  else if(e.key==="PageUp"||e.key==="PageDown") moveMonth(e.key==="PageUp"?-1:1,true);
  else return;
  e.preventDefault();
});
// Offsets are zero-based within the visible month. Only Mark period writes entries.
const validDay = offset => offset>=0 && shift(month,offset)<monthOf(month,1) && shift(month,offset)<=today;
const offsetOf = el => Number(el?.closest('.day')?.dataset.offset);
function preview(){
  const count=picked.size;
  for(const el of $("days").children){
    const offset=offsetOf(el);
    el.disabled=!validDay(offset);
    el.tabIndex=offset===cursor?0:-1;
    el.setAttribute("aria-pressed",String(picked.has(offset)));
  }
  $("days").classList.add("selecting");
  $("summary").hidden=$("log").hidden=true;
  $("mark").hidden=false;
  $("mark").disabled=!count || dragging;
  $("selectDays").querySelector("span").textContent="Cancel";
  $("dateTitle").textContent=count+(count===1?" day selected":" days selected");
  $("dateInfo").textContent="Tap or hold & drag";
}
function endSelection(){
  clearTimeout(timer);
  down=null;
  dragging=false;
  picked=null;
  $("days").classList.remove("selecting");
  $("summary").hidden=$("log").hidden=false;
  $("mark").hidden=true;
  $("selectDays").querySelector("span").textContent="Select days";
  drawCalendar();
}
function focusCursor(){
  $("days").querySelector(`[data-offset="${cursor}"]`).focus({preventScroll:true});
}
$("selectDays").onclick=()=>{
  if(picked){endSelection();return}
  picked=new Set();
  cursor=selected>today?today.getDate()-1:selected.getDate()-1;
  preview();
  focusCursor();
};
$("mark").onclick=()=>{
  if(!picked?.size || dragging) return;
  for(const offset of picked){
    selected=shift(month,offset);
    entries.set(dateKey(selected),{...entryFor(selected),period:true});
  }
  endSelection();
  focusSelected();
};
document.addEventListener("keydown",e=>{
  if(e.key!=="Escape" || $("about").open) return;
  if(down) suppressClick=true;
  if(picked){endSelection();focusSelected()}
  else cancelGesture();
});

// Keep native vertical scrolling and horizontal month swipes until the hold wins.
const calendar=$("calendar");
let down, timer, dragging=false, suppressClick=false;
function cancelGesture(){
  clearTimeout(timer);
  down=null;
  if(dragging) endSelection();
}
function begin(point,target){
  down={x:point.clientX,y:point.clientY};
  const start=offsetOf(target);
  if(!validDay(start)) return;
  timer=setTimeout(()=>{
    dragging=suppressClick=true;
    cursor=start;
    picked??=new Set();
    picked.add(start);
    preview();
  },400);
}
function move(point){
  if(!down) return;
  const {clientX:x,clientY:y}=point;
  if(!dragging){
    if(Math.hypot(x-down.x,y-down.y)>9) clearTimeout(timer);
    return;
  }
  // Sample the stroke between sparse move events, never a span of dates.
  const dx=x-down.x,dy=y-down.y,steps=Math.ceil(Math.hypot(dx,dy)/12);
  const previous=cursor;
  for(let i=1;i<=steps;i++){
    const offset=offsetOf(document.elementFromPoint(down.x+dx*i/steps,down.y+dy*i/steps));
    if(validDay(offset)){cursor=offset;picked.add(offset)}
  }
  down={x,y};
  if(cursor!==previous) preview();
}
function release(point){
  clearTimeout(timer);
  if(dragging){
    move(point);
    dragging=false;
    $("mark").disabled=false;
  }
  down=null;
}
calendar.addEventListener("contextmenu",e=>e.preventDefault());
document.addEventListener("pointerdown",e=>{
  suppressClick=false;
  if(!e.isPrimary){cancelGesture();return}
  if(e.pointerType!=="touch" && e.button===0 && calendar.contains(e.target)) begin(e,e.target);
});
window.addEventListener("pointermove",e=>{if(e.pointerType!=="touch") move(e)});
window.addEventListener("pointerup",e=>{if(e.pointerType!=="touch") release(e)});
window.addEventListener("pointercancel",e=>{if(e.pointerType!=="touch") cancelGesture()});
window.addEventListener("blur",cancelGesture);
calendar.addEventListener("click",e=>{
  if(suppressClick && e.detail) e.stopPropagation();
},true);
calendar.addEventListener("touchstart",e=>{
  if(e.touches.length===1) begin(e.touches[0],e.target);
  else cancelGesture();
},{passive:true});
calendar.addEventListener("touchmove",e=>{
  if(dragging && e.cancelable) e.preventDefault();
  move(e.touches[0]);
},{passive:false});
calendar.addEventListener("touchcancel",cancelGesture);
calendar.addEventListener("touchend",e=>{
  if(!down) return;
  const point=e.changedTouches[0],dx=point.clientX-down.x,dy=point.clientY-down.y;
  const swipe=!picked && Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.7;
  if((dragging || swipe) && e.cancelable) e.preventDefault();
  release(point);
  if(swipe) moveMonth(dx<0?1:-1);
},{passive:false});
$("guide").onclick=()=>$("about").showModal();
$("done").onclick=()=>$("about").close();
for(const dialog of document.querySelectorAll("dialog")){
  dialog.querySelector(".close").onclick=()=>dialog.close();
  dialog.addEventListener("click",e=>{if(e.target===dialog) dialog.close()});
}
function limitMoods(){
  const full=$("feelings").querySelectorAll("[name=mood]:checked").length>=2;
  for(const mood of $("logForm").elements.namedItem("mood")) mood.disabled=full&&!mood.checked;
}
function openEntry(){
  if(selected>today){choose(today);return}
  const prev=entryFor(selected);
  $("logDate").textContent=full(selected);
  $("logTitle").textContent=prev?"Edit check-in":"Daily check-in";
  $("delete").hidden=!prev;
  $("delete").textContent="Delete";
  $("period").checked=Boolean(prev?.period);
  function options(key,values){
    const saved=prev?.[key]??(!prev&&key==="when"?periods[getTime()]:null);
    const checked=value=>Array.isArray(saved)?saved.includes(value):saved===value;
    const type=key==="when"?"radio":"checkbox";
    return values.map(value=>`<label><input type="${type}" name="${key}" value="${value}" ${checked(value)?"checked":""}><span>${key==="pain"?painLabel(value):value}</span></label>`).join("");
  }
  $("choices").innerHTML=`
    <fieldset id="when"><legend>Time of day</legend>
      <div class="options">${options("when",periods)}</div>
    </fieldset>
    <fieldset id="feelings"><legend>How are you feeling?<small>Up to 2 moods</small></legend>
      <div class="options">
        ${options("mood",["Calm","Happy","Low","Tense"])}
        ${options("pain",["None","Mild","Moderate","Severe"])}
      </div>
    </fieldset>`;
  limitMoods();
  $("entry").showModal();
}
$("log").onclick=openEntry;
$("logForm").onchange=e=>{
  $("delete").textContent="Delete";
  const input=e.target;
  if(input.name==="mood") limitMoods();
  if(input.name==="pain"&&input.checked) {
    for(const cb of e.currentTarget.elements.namedItem(input.name)) if(cb!==input) cb.checked=false;
  }
};
$("logForm").onsubmit=e=>{
  e.preventDefault();
  const form=new FormData(e.currentTarget);
  if(form.keys().next().done) entries.delete(dateKey(selected));
  else entries.set(dateKey(selected),{
    when:form.get("when"),period:form.has("period"),mood:form.getAll("mood"),pain:form.get("pain")
  });
  $("entry").close();
  drawCalendar();
};
$("delete").onclick=()=>{
  if($("delete").textContent==="Delete"){
    $("delete").textContent="Confirm delete";return;
  }
  entries.delete(dateKey(selected));
  $("entry").close();
  drawCalendar();
};
function syncDate(){
  const day=localDay();
  if(isSame(day,today))return;
  cancelGesture();
  if(picked) endSelection();
  const follow=isSame(today,selected)&&!$("entry").open;
  today=day;
  if(follow){selected=today;month=monthOf(today)}
  drawCalendar();
}
document.addEventListener("visibilitychange",()=>{
  if(document.hidden) cancelGesture();
  syncDate();
});
setInterval(syncDate,60000);
small.addEventListener("change",updateDetails);
mid.addEventListener("change",updateDetails);
drawCalendar();
