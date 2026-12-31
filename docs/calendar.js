"use strict";
const $ = id => document.getElementById(id);
// Store civil days, not instants. Only the clock is read in the local timezone.
const dayMs = 86400000;
const localDay = (now = new Date()) => Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()) / dayMs;
const monthOf = (day,n=0) => {
  const date=new Date(day*dayMs);
  return Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+n,1)/dayMs;
};
const weekday = day => (new Date(day*dayMs).getUTCDay()+6)%7;
const format = (day,options) => new Date(day*dayMs).toLocaleDateString("en-US",{...options,timeZone:"UTC"});
const full = date => format(date,{weekday:"long",year:"numeric",month:"long",day:"numeric"});
const periods = ["Morning","Afternoon","Evening"];
const painLabel = value => value==="None"?"No pain":value?value+" pain":"";
let today=localDay(), selected=today, month=monthOf(today);
let picked=null, cursor;
const entries = new Map();
const small = matchMedia("(max-width: 540px)");
const mid = matchMedia("(max-width: 400px)");
let formDay;

function drawCalendar(){
  $("month").innerHTML=format(month,{month:"long"})+"<span> "+format(month,{year:"numeric"})+"</span>";
  const start=weekday(month);
  const n=Math.ceil((start+monthOf(month,1)-month)/7)*7;
  const first=month-start;
  const fragment=document.createDocumentFragment();
  for(let i=0;i<n;i++){
    const date=first+i,off=monthOf(date)!==month,chosen=date===selected;
    const log=off?undefined:entries.get(date), period=log?.period;
    const el=document.createElement("button");
    el.className="day"+(off?" off":"")+(period?" period":"")+(date>today?" future":"");
    el.type="button";
    el.tabIndex=chosen?0:-1;
    el.dataset.offset=String(i-start);
    const details=[log?.when?.toLowerCase(),period?"period logged":log?"check-in":""];
    el.setAttribute("aria-label",[full(date),...details].filter(Boolean).join(", "));
    el.setAttribute("aria-pressed",String(chosen));
    if(date===today) el.setAttribute("aria-current","date");
    el.innerHTML=`<span class="disc">${date-monthOf(date)+1}</span>`;
    el.addEventListener("click",()=>{
      if(!el.isConnected) return;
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
  const current=selected===today, log=entries.get(selected), future=selected>today;
  const label=format(selected,{month:small.matches?"short":"long",day:"numeric"});
  const name=current?"Today":format(selected,{weekday:small.matches?"short":"long"});
  $("dateTitle").textContent=name+", "+label;
  $("dateInfo").textContent=future?"Upcoming day":!log?"No entry":log.period?"Period":log.when||"Check-in";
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
  const change=month!==monthOf(date);
  selected=date;
  if(change){
    month=monthOf(selected);
    drawCalendar();
  } else {
    for(const el of $("days").children){
      const chosen=Number(el.dataset.offset)===selected-month;
      el.setAttribute("aria-pressed",String(chosen));
      el.tabIndex=chosen?0:-1;
    }
    updateDetails();
  }
  if(focus) focusSelected();
}
function moveMonth(n,focus=false){
  const target=monthOf(month,n);
  choose(Math.min(target+selected-month,monthOf(target,1)-1),focus);
}
$("today").onclick=()=>choose(today);
$("prev").onclick=()=>moveMonth(-1);
$("next").onclick=()=>moveMonth(1);
$("days").addEventListener("keydown",e=>{
  const week=weekday(picked?month+cursor:selected);
  const diff={ArrowRight:1,ArrowLeft:-1,ArrowDown:7,ArrowUp:-7,Home:-week,End:6-week};
  if(picked){
    if(!Object.hasOwn(diff,e.key)) return;
    if(validDay(cursor+diff[e.key])){cursor+=diff[e.key];preview();focusCursor()}
  } else if(Object.hasOwn(diff,e.key)) choose(selected+diff[e.key],true);
  else if(e.key==="PageUp"||e.key==="PageDown") moveMonth(e.key==="PageUp"?-1:1,true);
  else return;
  e.preventDefault();
});
// Offsets are zero-based within the visible month. Only Mark period writes entries.
const validDay = offset => offset>=0 && month+offset<monthOf(month,1) && month+offset<=today;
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
  if(month>today) return;
  picked=new Set();
  cursor=selected>today?today-month:selected-month;
  preview();
  focusCursor();
};
$("mark").onclick=()=>{
  if(!picked?.size || dragging) return;
  for(const offset of picked){
    selected=month+offset;
    entries.set(selected,{...entries.get(selected),period:true});
  }
  endSelection();
  focusSelected();
};
document.addEventListener("keydown",e=>{
  if(cover.open || e.key!=="Escape" || $("about").open) return;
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
for(const dialog of [$("about"),$("entry")]){
  dialog.querySelector(".close").onclick=()=>dialog.close();
  dialog.addEventListener("click",e=>{if(e.target===dialog) dialog.close()});
}
function limitMoods(){
  const full=$("feelings").querySelectorAll("[name=mood]:checked").length>=2;
  for(const mood of $("logForm").elements.namedItem("mood")) mood.disabled=full&&!mood.checked;
}
function openEntry(){
  if(selected>today){choose(today);return}
  formDay=selected;
  const prev=entries.get(formDay);
  $("logDate").textContent=full(formDay);
  $("logTitle").textContent=prev?"Edit check-in":"Daily check-in";
  $("delete").hidden=!prev;
  $("delete").textContent="Delete";
  $("period").checked=Boolean(prev?.period);
  function options(key,values){
    const saved=prev?.[key];
    const checked=value=>Array.isArray(saved)?saved.includes(value):saved===value;
    return values.map(value=>`<label><input type="checkbox" name="${key}" value="${value}" ${checked(value)?"checked":""}><span>${key==="pain"?painLabel(value):value}</span></label>`).join("");
  }
  $("choices").innerHTML=`
    <fieldset id="when"><legend>Time of day<small>Optional</small></legend>
      <div class="options">${options("when",periods)}</div>
    </fieldset>
    <fieldset id="feelings"><legend>How are you feeling?<small>Up to 2 moods</small></legend>
      <div class="options">
        ${options("mood",["Calm","Happy","Low","Tense"])}
        ${options("pain",["None","Mild","Moderate","Severe"])}
      </div>
    </fieldset>`;
  limitMoods();
  updateSave();
  $("entry").showModal();
}
function updateSave(){
  const future=formDay>today;
  $("logForm").querySelector("[type=submit]").disabled=future||!$("logForm").querySelector(":checked");
  $("logForm").querySelector(".sample").textContent=future?"This date is now in the future. You can’t save it yet.":"Preview only. Changes reset on refresh.";
}
$("log").onclick=openEntry;
$("logForm").onchange=e=>{
  $("delete").textContent="Delete";
  const input=e.target;
  if(input.name==="mood") limitMoods();
  if((input.name==="pain"||input.name==="when")&&input.checked) {
    for(const cb of e.currentTarget.elements.namedItem(input.name)) if(cb!==input) cb.checked=false;
  }
  updateSave();
};
$("logForm").onsubmit=e=>{
  e.preventDefault();
  syncDate();
  const form=new FormData(e.currentTarget);
  if(formDay>today || form.keys().next().done) return;
  entries.set(formDay,{
    when:form.get("when"),period:form.has("period"),mood:form.getAll("mood"),pain:form.get("pain")
  });
  $("entry").close();
  drawCalendar();
};
$("delete").onclick=()=>{
  if($("delete").textContent==="Delete"){
    $("delete").textContent="Confirm delete";return;
  }
  entries.delete(formDay);
  $("entry").close();
  drawCalendar();
};
function syncDate(){
  const day=localDay();
  if(day===today)return;
  cancelGesture();
  if(picked) endSelection();
  const follow=today===selected&&!$("entry").open;
  today=day;
  if($("entry").open) updateSave();
  if(follow){selected=today;month=monthOf(today)}
  drawCalendar();
}

// Check for timezone changes each minute, waking earlier at local midnight.
function watchDate(){
  syncDate();
  const now=new Date();
  const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
  setTimeout(watchDate,Math.min(60000,midnight-now));
}
watchDate();
small.addEventListener("change",updateDetails);
mid.addEventListener("change",updateDetails);
drawCalendar();

// Stack above any open sheet without closing it or discarding its draft.
const cover=$("cover");
const idleMs=5*60*1000;
let reveal, idleTimer, deadline, coverPress, coverEnter;
function renewIdle(){
  deadline=Date.now()+idleMs;
  clearTimeout(idleTimer);
  idleTimer=setTimeout(conceal,idleMs);
}
function conceal(){
  clearTimeout(idleTimer);
  coverPress=false;
  coverEnter=true;
  cancelGesture();
  $("reveal").classList.remove("keyboard");
  cover.classList.remove("opening");
  reveal?.cancel();
  reveal=null;
  if(!cover.open) cover.showModal();
}
// Either half of a switch may be missing. Don't capture focus changes inside sheets.
function onSwitch(){
  conceal();
  syncDate();
}
document.addEventListener("visibilitychange",onSwitch);
for(const event of ["blur","focus","pagehide","pageshow"]) window.addEventListener(event,onSwitch);

// A suspended timer can run after the first input. Never let that input act below the cover.
function activity(e){
  if(e.type==="pointermove" && !e.buttons) return;
  if(!cover.open){
    if(Date.now()>=deadline) conceal();
    else renewIdle();
  }
  if(cover.open && !cover.contains(e.target)){
    // Document touchstart and wheel listeners are passive by default.
    if(e.cancelable && e.type!=="touchstart" && e.type!=="wheel") e.preventDefault();
    e.stopImmediatePropagation();
  }
}
for(const event of ["pointerdown","pointermove","pointerup","touchstart","touchend","wheel","keydown","click","submit"])
  document.addEventListener(event,activity,true);
for(const event of ["pointerdown","keydown","click"]) document.addEventListener(event,syncDate,true);
// Enter can keep repeating after the dialog restores focus to a form button.
document.addEventListener("keydown",e=>{
  if(e.key!=="Enter") return;
  if(!e.repeat) coverEnter=cover.open;
  else if(cover.open || coverEnter) e.preventDefault();
});
cover.onkeydown=e=>{if(e.key==="Tab") $("reveal").classList.add("keyboard")};
cover.oncancel=e=>e.preventDefault();
$("reveal").onpointerdown=()=>{coverPress=true};
$("reveal").onclick=e=>{
  if(reveal || !cover.open || (e.detail && !coverPress)) return;
  renewIdle();
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){cover.close();return}
  const logo=cover.querySelector("img");
  const start=logo.getBoundingClientRect();
  const end=document.querySelector(".brand img").getBoundingClientRect();
  const x=end.left-start.left+(end.width-start.width)/2;
  const y=end.top-start.top+(end.height-start.height)/2;
  cover.classList.add("opening");
  reveal=logo.animate([
    {transform:"none"},
    {transform:"perspective(500px) rotateY(-35deg) rotate(-12deg) scale(1.12)",offset:.22,easing:"cubic-bezier(.36,0,.16,1)"},
    {transform:`translate(${x}px,${y}px) scale(${end.width/start.width})`}
  ],{duration:600,fill:"forwards"});
  reveal.onfinish=e=>{
    if(e.target!==reveal) return;
    if(Date.now()>=deadline){conceal();return}
    cover.close();
    cover.classList.remove("opening");
    reveal.cancel();
    reveal=null;
  };
};
document.body.hidden=false;
conceal();
