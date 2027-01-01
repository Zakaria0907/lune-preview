"use strict";

// Keep the public entry valid as a classic deferred script, including in a cached page.
(async function startCalendar() {
  const [dates, { createEditor }, { createCover }, { trackGestures, dayFrom }, display, text] = await Promise.all([
    import("./ui/dates.mjs?v=2841524e4e40"),
    import("./ui/editor.mjs?v=00d39a8ce8fd"),
    import("./ui/cover.mjs?v=45ee5f65c467"),
    import("./ui/gestures.mjs?v=8a41947338b8"),
    import("./ui/day-display.mjs?v=d4c86348aed7"),
    import("./ui/check-in-labels.mjs?v=f77fddbc9f60")
  ]);
  const { localDay, monthStart, weekday, formatDay } = dates;
  const { showWarning } = text;
  const $ = id => document.getElementById(id);
  let today=localDay(), selected=today;
  let picked=null, cursor;
  const diary = localDiary(window, checkIns, () => today);
  const { blocked } = diary;
  const records = {
    get today() { return today; },
    get entries() { return diary.entries; },
    blocked,
    issue: diary.issue
  };
  let pending;
  const writes = {
    get pending() { return Boolean(pending); },
    interrupt, persist
  };
  const footer = document.querySelector(".demo");
  showWarning(footer, blocked);
  const editor = createEditor(records, writes, syncDate);

  // A lock callback runs later. Never apply a draft after an edit, dismissal or cover.
  function interrupt() {
    if (pending) finish("failed");
  }

  function finish(result) {
    pending = null;
    const issue = result === true ? null : result;
    if (editor.open) {
      editor.finish(issue);
      if (!issue) drawCalendar();
      return;
    }
    showWarning(footer, issue);
    if (issue) return;
    if (picked) {
      selected = [...picked].at(-1);
      endSelection();
    } else drawCalendar();
    focusDay(selected);
  }

  async function persist(change) {
    if (blocked || pending) return;
    pending = change;
    const editing = editor.open;
    const result = await diary.commit(change, () => {
      if (pending !== change) return false;
      if (cover.expired()) cover.conceal();
      syncDate();
      if (cover.open || editor.open !== editing) pending = null;
      return pending === change && (!editing || editor.dateAllowsSave);
    }, () => finish(true));
    if (pending === change) finish(result || "failed");
  }

  const screen = {
    shortDates: matchMedia("(max-width: 540px)"),
    shortActions: matchMedia("(max-width: 400px)")
  };

  // A five-week viewport over a moving origin. Keep the native scroller and
  // the touched button alive as weeks enter and leave the rendered window.
  const wheel=$("wheel"), days=$("days");
  const monday=date=>date-weekday(date);
  const center=1000;
  let origin, row, first, visibleMonth, settle, roll;
  const gesture = trackGestures(wheel, {
    get rowHeight() { return row; },
    get cursor() { return cursor; },
    paint(day) {
      cursor = day;
      picked ??= new Set();
      picked.add(day);
    },
    preview, renderWeeks,
    cancel: endSelection,
    alignAfterRelease() {
      // Keep the last painted cell visible if it just entered at either edge.
      if (cursor >= first - 7 && cursor < first) wheel.scrollTop -= row / 2;
      if (cursor >= first + 35 && cursor < first + 42) wheel.scrollTop += row / 2;
      alignWeek();
    }
  });

  function highlight(){
    const active=picked?cursor:selected;
    const tab=active>=first && active<first+35?active:
      picked && today>=first && today<first+35?today:first+17;
    for(const el of days.children){
      const date=dayFrom(el);
      el.tabIndex=date===tab?0:-1;
      el.setAttribute("aria-pressed",String(picked?picked.has(date):date===selected));
    }
  }
  function renderWeeks(force=false){
    const top=origin+7*Math.round(wheel.scrollTop/row);
    if(!force && first===top) return;
    first=top;
    const month=monthStart(first+17);
    if(visibleMonth!==month){
      visibleMonth=month;
      $("month").innerHTML=formatDay(month,{month:"long"})+"<span> "+formatDay(month,{year:"numeric"})+"</span>";
      updateDetails();
    }
    // Rebase before either end, without detaching an active touch target.
    if(Math.abs(first-origin-center*7)>900*7){
      origin=first-center*7;
      wheel.scrollTop=center*row;
      for(const el of days.children) el.style.gridRow=Math.max(1,1+(monday(dayFrom(el))-origin)/7);
    }
    const from=first-21, until=first+56;
    for(const el of [...days.children]){
      const date=dayFrom(el);
      if((date<from || date>=until) && el!==gesture.target) el.remove();
      else el.classList.toggle("off",monthStart(date)!==month);
    }
    let next=days.firstElementChild;
    for(let date=from;date<until;date++){
      while(next && dayFrom(next)<date) next=next.nextElementSibling;
      if(next && dayFrom(next)===date) continue;
      const el = display.dayButton(date, 1 + (monday(date) - origin) / 7, records);
      el.classList.toggle("off",monthStart(date)!==month);
      days.insertBefore(el,next);
    }
    highlight();
  }
  function stopRoll(){
    cancelAnimationFrame(roll);
    roll=null;
  }
  function drawCalendar(top=first){
    stopRoll();
    origin=top-center*7;
    row=wheel.getBoundingClientRect().height/5;
    days.replaceChildren();
    wheel.scrollTop=center*row;
    renderWeeks(true);
    updateDetails();
  }
  function showDay(date,smooth=false){
    const top=Math.max(monday(monthStart(date)),monday(date)-28);
    if(!smooth || matchMedia("(prefers-reduced-motion: reduce)").matches) return drawCalendar(top);
    stopRoll();
    highlight();
    updateDetails();
    const distance=(top-origin)/7-wheel.scrollTop/row;
    if(!distance) return;
    // Keep both ends of a long trip in motion. Skip whole weeks at peak speed.
    let skip=Math.sign(distance)*Math.max(0,Math.floor(Math.abs(distance))-8);
    const travel=distance-skip, duration=Math.min(460,220+30*Math.abs(travel));
    const start=performance.now();
    function step(now){
      const t=Math.max(0,Math.min(1,(now-start)/duration));
      if(skip && t>=.5){
        drawCalendar(top-Math.sign(skip)*28);
        skip=0;
      }
      // The virtual origin can move during a roll. Work back from the destination.
      const remaining=travel*(1+Math.cos(Math.PI*t))/2;
      wheel.scrollTop=((top-origin)/7-skip-remaining)*row;
      renderWeeks();
      roll=t<1?requestAnimationFrame(step):null;
    }
    roll=requestAnimationFrame(step);
  }
  function alignWeek(){
    if(roll || gesture.dragging) return;
    // A press can interrupt the roll until just after the snap timer fires.
    if(gesture.target){settle=setTimeout(alignWeek,180);return}
    wheel.scrollTop=Math.round(wheel.scrollTop/row)*row;
    renderWeeks();
  }
  wheel.addEventListener("scroll",()=>{
    renderWeeks();
    clearTimeout(settle);
    settle=setTimeout(alignWeek,180);
  });
  function updateDetails() {
    if (!picked) display.renderDetails(selected, visibleMonth, records, screen);
  }
  function focusDay(date){
    if(date<first || date>=first+35) drawCalendar(monday(date)-14);
    days.querySelector(`[data-day="${date}"]`).focus({preventScroll:true});
  }
  function choose(date,focus=false){
    interrupt();
    gesture.cancel();
    selected=date;
    if(date<first || date>=first+35) showDay(date);
    highlight();
    updateDetails();
    if(focus) focusDay(date);
  }
  function moveMonth(n,focus=false){
    const target=monthStart(visibleMonth,n);
    const date=Math.min(target+selected-monthStart(selected),monthStart(target,1)-1);
    if(!picked){interrupt();selected=date}
    showDay(date);
    if(focus) focusDay(date);
  }
  $("today").onclick=()=>{
    if(gesture.target) return;
    if(!picked){interrupt();selected=today}
    showDay(today,true);
  };
  $("prev").onclick=()=>moveMonth(-1);
  $("next").onclick=()=>moveMonth(1);
  days.addEventListener("click",e=>{
    const date=dayFrom(e.target);
    if(!Number.isFinite(date)) return;
    if(!picked){choose(date,true);return}
    cursor=date;
    if(!picked.delete(date)) picked.add(date);
    preview();
    focusDay(date);
  });
  days.addEventListener("keydown",e=>{
    const date=dayFrom(e.target),week=weekday(date);
    const diff={ArrowRight:1,ArrowLeft:-1,ArrowDown:7,ArrowUp:-7,Home:-week,End:6-week};
    if(Object.hasOwn(diff,e.key)){
      const next=date+diff[e.key];
      if(!picked) choose(next,true);
      else {cursor=next;focusDay(cursor);preview()}
    } else if(!picked && (e.key==="PageUp"||e.key==="PageDown")) moveMonth(e.key==="PageUp"?-1:1,true);
    else return;
    e.preventDefault();
  });
  function preview(){
    interrupt();
    const count=picked.size;
    highlight();
    $("days").classList.add("selecting");
    $("summary").hidden=$("log").hidden=true;
    $("mark").hidden=false;
    const plan=records.entries.plan(picked);
    $("mark").disabled=!!blocked || !plan || gesture.dragging;
    display.renderSelection(count, plan);
  }
  function endSelection(){
    pending=null;
    showWarning(footer,blocked);
    gesture.stop();
    picked=null;
    $("days").classList.remove("selecting");
    $("summary").hidden=$("log").hidden=false;
    $("mark").hidden=true;
    $("selectDays").querySelector("span").textContent="Select days";
    drawCalendar();
  }
  $("selectDays").onclick=()=>{
    if(picked){endSelection();return}
    picked=new Set();
    cursor=selected>=first && selected<first+35?selected:first+17;
    preview();
    focusDay(cursor);
  };
  $("mark").onclick=()=>{
    if(!picked?.size || gesture.dragging) return;
    const dates=[...picked];
    persist(next=>next.toggle(dates));
  };
  document.addEventListener("keydown",e=>{
    if(cover.open || e.key!=="Escape" || $("about").open) return;
    gesture.suppressRelease();
    if(picked){endSelection();focusDay(selected)}
    else gesture.cancel();
  });

  $("guide").onclick=()=>$("about").showModal();
  $("done").onclick=()=>$("about").close();
  for(const dialog of [$("about"),$("entry")]){
    dialog.querySelector(".close").onclick=()=>dialog.close();
    dialog.addEventListener("click",e=>{if(e.target===dialog) dialog.close()});
  }
  $("log").onclick = event => {
    if (pending) return;
    const day = selected;
    if (day > today) persist(writer => writer.toggle([day]));
    else editor.edit(day, event);
  };

  let actionDay;
  function syncDate(event){
    const day=localDay();
    // Never reinterpret an action if the date changed during the press or lock wait.
    if(event?.target.closest?.("#log,#mark")){
      if(event.type==="click"){
        if((actionDay??today)!==day) event.stopImmediatePropagation();
        actionDay=null;
      }else if(!event.repeat) actionDay=today;
      else if(event.key==="Enter") event.preventDefault();
    }
    if(day===today)return;
    if(!editor.open) interrupt();
    gesture.cancel();
    const follow=!picked && today===selected && !editor.open;
    today=day;
    if(editor.open) editor.refresh();
    if(picked) preview();
    if(follow){selected=today;showDay(today)}
    else drawCalendar();
  }

  // Check for timezone changes each minute, waking earlier at local midnight.
  function watchDate(){
    syncDate();
    const now=new Date();
    const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
    setTimeout(watchDate,Math.min(60000,midnight-now));
  }
  watchDate();
  for (const query of Object.values(screen)) query.addEventListener("change", updateDetails);

  const cover = createCover({
    calendar: {
      cancelGesture: gesture.cancel,
      stopRoll() { if (roll) stopRoll(); },
      resetRoll() { if (roll) showDay(today); }
    },
    editor, interrupt, syncDate
  });
  // Privacy intercepts expired actions before the calendar can reinterpret them.
  for (const event of ["pointerdown", "keydown", "click"]) document.addEventListener(event, syncDate, true);

  // Wait for CSS to size the wheel on cold WebKit loads. A slow native import
  // can also finish after the page's load event has already fired.
  function launch() {
    document.body.hidden=false;
    showDay(today);
    cover.conceal();
    new ResizeObserver(()=>{
      const height=wheel.getBoundingClientRect().height;
      if(height && row!==height/5){
        if(roll) showDay(today);
        else drawCalendar();
      }
    }).observe(wheel);
  }
  if (document.readyState === "complete") launch();
  else window.addEventListener("load", launch, { once: true });
})();
