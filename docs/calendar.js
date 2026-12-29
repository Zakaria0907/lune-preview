"use strict";
const $ = id => document.getElementById(id);
const localDay = (date = new Date()) => new Date(date.getFullYear(),date.getMonth(),date.getDate(),12);
const shift = (date,n) => new Date(date.getFullYear(),date.getMonth(),date.getDate()+n,12);
const monthOf = (date,n=0) => new Date(date.getFullYear(),date.getMonth()+n,1,12);
const dateKey = date => Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()) / 86400000;
const format = (date,options) => date.toLocaleDateString("en-US",options);
const full = date => format(date,{weekday:"long",year:"numeric",month:"long",day:"numeric"});
const periods = ["Morning","Afternoon","Evening"];
const fields = [
  ["when","Time of day",periods],
  ["flow","Period flow",["None","Light","Medium","Heavy"]],
  ["mood","Mood",["Calm","Happy","Low","Tense"]],
  ["pain","Pain",["None","Mild","Moderate","Severe"]]
];
let today=localDay(), selected=today, month=monthOf(today);
const entries = new Map();
const small = matchMedia("(max-width: 540px)");
const mid = matchMedia("(max-width: 400px)");
const isPeriod = entry => Boolean(entry?.flow && entry.flow!=="None");
const isSame = (a,b) => dateKey(a)===dateKey(b);
const entryFor = day => entries.get(dateKey(day));
const getTime = () => new Date().getHours()<12 ? 0 : new Date().getHours()<17 ? 1 : 2;

// A small, fictional diary. Nothing is persisted or sent off the page.
const sample = [0,3,0,2,1,0,0,3,2,0,1,0,2,3,0,1,0,2,3,3,1,2,0,3,0,2,0,3,1,0];
for(let i=1;i<=110;i++){
  const offset=(21-i+120)%30, period=offset<5;
  const moment=period ? [2,3,3,1,2][offset] : sample[i%30];
  if(!moment) continue;
  entries.set(dateKey(shift(today,-i)),{
    when:periods[moment-1],
    flow:period ? ["Light","Medium","Heavy","Medium","Light"][offset] : "None",
    mood:["Happy","Calm","","Low","","Calm"][i%6],pain:period&&offset===1?"Mild":""
  });
}
const cycleDay = day => {
  let last;
  for(const [key,entry] of entries){
    if(key<=dateKey(day) && isPeriod(entry) && (last==null||key>last)) last=key;
  }
  if(last==null) return null;
  while(isPeriod(entries.get(last-1))) last--;
  return dateKey(day)-last+1;
};
document.body.insertAdjacentHTML("afterbegin",`
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <linearGradient id="ice" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#93ceff"/><stop offset="1" stop-color="#62aceb"/></linearGradient>
    <linearGradient id="blush" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#ffb2c5"/><stop offset="1" stop-color="#f8779b"/></linearGradient>
  </defs>
</svg>`);
function ring(when,delay=0,animate=true) {
  const gap=[66.67,33.33,0][periods.indexOf(when)];
  return `<svg class="ring${animate?" animate":""}" viewBox="0 0 52 52" aria-hidden="true" style="--gap:${gap};--delay:${delay}ms">
    <circle class="track" cx="26" cy="26" r="24.25"/>
    <circle class="arc" pathLength="100" cx="26" cy="26" r="24.25"/>
  </svg>`;
}
document.querySelector(".examples").innerHTML=periods.map((time,i)=>`<div class="example"><span class="disc" aria-hidden="true">${ring(time,i*100)}${i+7}</span>${time}</div>`).join("");
function drawCalendar(animate=true,celebrate=false){
  $("month").innerHTML=format(month,{month:"long"})+"<span> "+month.getFullYear()+"</span>";
  const start=(month.getDay()+6)%7;
  const n=Math.ceil((start+shift(monthOf(month,1),-1).getDate())/7)*7;
  const first=shift(month,-start);
  const fragment=document.createDocumentFragment();
  for(let i=0;i<n;i++){
    const date=shift(first,i),off=!isSame(monthOf(date),month),chosen=isSame(date,selected);
    const log=off?undefined:entryFor(date), period=isPeriod(log);
    const el=document.createElement("button");
    el.className="day"+(off?" off":"")+(log?" has-log":"")+(period?" period":"")+(date>today?" future":"");
    el.type="button";
    el.tabIndex=chosen?0:-1;
    el.dataset.offset=String(i-start);
    el.setAttribute("aria-label",full(date)+(log?", "+log.when.toLowerCase()+(period?", period flow":" check-in"):""));
    el.setAttribute("aria-pressed",String(chosen));
    if(isSame(date,today)) el.setAttribute("aria-current","date");
    const arc=log?ring(log.when,animate ? 10*i : 0,animate||(celebrate&&chosen)):"";
    el.innerHTML=`<span class="disc">${arc}<span>${date.getDate()}</span></span>`;
    el.addEventListener("click",()=>choose(date,true));
    fragment.append(el);
  }
  $("days").dataset.weeks=String(n/7);
  $("days").replaceChildren(fragment);
  updateDetails();
}
function updateDetails(){
  const current=isSame(selected,today), log=entryFor(selected), future=selected>today;
  const cycle=cycleDay(selected);
  const label=format(selected,{month:small.matches?"short":"long",day:"numeric"});
  const name=current?"Today":format(selected,{weekday:small.matches?"short":"long"});
  $("dateTitle").textContent=name+", "+label;
  let info=[];
  if(future) info.push("Upcoming day");
  else {
    if(cycle!=null) info.push("Cycle day "+cycle);
    if(log) info.push(isPeriod(log)?log.flow+" flow":log.when);
    if(!info.length) info.push("No entry");
  }
  $("dateInfo").textContent=info.join(" · ");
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
  const week=(selected.getDay()+6)%7;
  const diff={ArrowRight:1,ArrowLeft:-1,ArrowDown:7,ArrowUp:-7,Home:-week,End:6-week};
  if(Object.hasOwn(diff,e.key)) choose(shift(selected,diff[e.key]),true);
  else if(e.key==="PageUp"||e.key==="PageDown") moveMonth(e.key==="PageUp"?-1:1,true);
  else return;
  e.preventDefault();
});
let down=null;
$("calendar").addEventListener("touchstart",e=>{down=e.touches.length===1?e.touches[0]:null},{passive:true});
$("calendar").addEventListener("touchend",e=>{
  if(!down) return;
  const dx=e.changedTouches[0].clientX-down.clientX,dy=e.changedTouches[0].clientY-down.clientY;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.7) {
    if(e.cancelable) e.preventDefault();
    moveMonth(dx<0?1:-1);
  }
  down=null;
},{passive:false});
$("guide").onclick=()=>$("about").showModal();
$("done").onclick=()=>$("about").close();
for(const dialog of document.querySelectorAll("dialog")){
  dialog.querySelector(".close").onclick=()=>dialog.close();
  dialog.addEventListener("click",e=>{if(e.target===dialog) dialog.close()});
}
function openEntry(){
  if(selected>today){choose(today);return}
  const prev=entryFor(selected);
  $("logDate").textContent=full(selected);
  $("logTitle").textContent=prev?"Edit check-in":"Daily check-in";
  $("delete").hidden=!prev;
  $("delete").textContent="Delete";
  $("choices").innerHTML=fields.map(([key,label,opts])=>{
    const saved=prev?.[key]??(key==="when"?periods[getTime()]:"");
    const optional=key!=="when";
    return `<fieldset id="${key}"><legend>${label}${optional?"<small>Optional</small>":""}</legend>
       <div class="options">${opts.map(opt=>`<label><input type="${optional?"checkbox":"radio"}" name="${key}" value="${opt}" ${opt===saved?"checked":""}><span>${opt}</span></label>`).join("")}</div></fieldset>`;
  }).join("");
  $("entry").showModal();
}
$("log").onclick=openEntry;
$("choices").onchange=e=>{
  $("delete").textContent="Delete";
  const input=e.target;
  if(input.type==="checkbox"&&input.checked) {
    for(const cb of input.closest("fieldset").querySelectorAll("input")) if(cb!==input) cb.checked=false;
  }
};
$("logForm").onsubmit=e=>{
  e.preventDefault();
  const value=Object.fromEntries(new FormData(e.currentTarget));
  const before=entryFor(selected);
  entries.set(dateKey(selected),value);
  $("entry").close();
  drawCalendar(false,true);
  if(before && before.when!==value.when){
    const start=[66.67,33.33,0][periods.indexOf(before.when)];
    $("days").querySelector('[aria-pressed="true"] .ring').style.setProperty("--start",start);
  }
};
$("delete").onclick=()=>{
  if($("delete").textContent==="Delete"){
    $("delete").textContent="Confirm delete";return;
  }
  entries.delete(dateKey(selected));
  $("entry").close();
  drawCalendar(false);
};
function syncDate(){
  const day=localDay();
  if(isSame(day,today))return;
  const follow=isSame(today,selected)&&!$("entry").open;
  today=day;
  if(follow){selected=today;month=monthOf(today)}
  drawCalendar(false);
}
document.addEventListener("visibilitychange",syncDate);
setInterval(syncDate,60000);
small.addEventListener("change",updateDetails);
mid.addEventListener("change",updateDetails);
drawCalendar();
