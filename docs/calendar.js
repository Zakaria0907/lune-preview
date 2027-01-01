"use strict";

// Keep the public entry valid as a classic deferred script, including in a cached page.
(async function startCalendar() {
  const [dates, { createEditor }, { createCover }, text] = await Promise.all([
    import("./ui/dates.mjs?v=2841524e4e40"),
    import("./ui/editor.mjs?v=00d39a8ce8fd"),
    import("./ui/cover.mjs?v=45ee5f65c467"),
    import("./ui/check-in-labels.mjs?v=f77fddbc9f60")
  ]);
  const { localDay, monthStart, weekday, yearOf, formatDay, fullDate } = dates;
  const { labels, painLabel, showWarning } = text;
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

  const small = matchMedia("(max-width: 540px)");
  const mid = matchMedia("(max-width: 400px)");

  // A five-week viewport over a moving origin. Keep the native scroller and
  // the touched button alive as weeks enter and leave the rendered window.
  const wheel=$("wheel"), days=$("days");
  const monday=date=>date-weekday(date);
  const center=1000;
  let origin, row, first, visibleMonth, settle, roll;
  function dayButton(date){
    const el=document.createElement("button");
    const log=records.entries.get(date);
    el.className="day"+(log?.period?" period":log?.potential?" potential":"")+(date>today?" future":"");
    el.type="button";
    el.dataset.day=date;
    el.style.gridRow=1+(monday(date)-origin)/7;
    el.style.gridColumn=1+weekday(date);
    const details=[labels[log?.time]?.toLowerCase(),log?.period?"period logged":log?.potential?"potential period":log?"check-in":""];
    el.setAttribute("aria-label",[fullDate(date),...details].filter(Boolean).join(", "));
    if(date===today) el.setAttribute("aria-current","date");
    const start=monthStart(date), boundary=date===start || date+1===monthStart(date,1);
    const label=boundary?`<small>${formatDay(date,{month:"short"})}</small>`:"";
    el.innerHTML=`<span class="disc">${label}${date-start+1}</span>`;
    return el;
  }
  function highlight(){
    const active=picked?cursor:selected;
    const tab=active>=first && active<first+35?active:
      picked && today>=first && today<first+35?today:first+17;
    for(const el of days.children){
      const date=dayOf(el);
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
      for(const el of days.children) el.style.gridRow=Math.max(1,1+(monday(dayOf(el))-origin)/7);
    }
    const from=first-21, until=first+56;
    for(const el of [...days.children]){
      const date=dayOf(el);
      if((date<from || date>=until) && el!==down?.target) el.remove();
      else el.classList.toggle("off",monthStart(date)!==month);
    }
    let next=days.firstElementChild;
    for(let date=from;date<until;date++){
      while(next && dayOf(next)<date) next=next.nextElementSibling;
      if(next && dayOf(next)===date) continue;
      const el=dayButton(date);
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
    if(roll || dragging) return;
    // A press can interrupt the roll until just after the snap timer fires.
    if(down){settle=setTimeout(alignWeek,180);return}
    wheel.scrollTop=Math.round(wheel.scrollTop/row)*row;
    renderWeeks();
  }
  wheel.addEventListener("scroll",()=>{
    if(down && !dragging && down.scroll!==wheel.scrollTop){suppressClick=true;stopStroke()}
    renderWeeks();
    clearTimeout(settle);
    settle=setTimeout(alignWeek,180);
  });
  function updateDetails(){
    if(picked) return;
    const current=selected===today, log=records.entries.get(selected), future=selected>today;
    const locked=future && !records.entries.plan([selected]);
    const showYear=yearOf(selected)!==yearOf(today) || yearOf(selected)!==yearOf(visibleMonth);
    const label=formatDay(selected,{month:small.matches?"short":"long",day:"numeric",year:showYear?"numeric":undefined});
    const name=current?"Today":formatDay(selected,{weekday:small.matches?"short":"long"});
    $("dateTitle").textContent=name+", "+label;
    $("dateInfo").textContent=diary.issue?"Unavailable":locked?"Check-in not editable yet":
      log?.potential?"Potential period":future?"Upcoming day":!log?"No entry":log.period?"Period":labels[log.time]||"Check-in";
    const feelings=log?.moods.map(id=>labels[id]) ?? [];
    if(log?.pain) feelings.push(painLabel(log.pain));
    const symptoms=log?.symptoms.map(id=>labels[id]) ?? [];
    const count=feelings.length+symptoms.length;
    if(count){
      const pill=document.createElement("span");
      // Four labels fit on the narrowest phone. Keep longer summaries in two intact groups.
      pill.textContent=count>4 ? feelings.join(" · ")+"\n"+symptoms.join(" · ") : [...feelings,...symptoms].join(" · ");
      $("summary").replaceChildren(pill);
    } else $("summary").replaceChildren();
    $("plus").toggleAttribute("hidden",Boolean(log)||future);
    $("edit").toggleAttribute("hidden",!log||future);
    $("log").disabled=future && (!!blocked || locked);
    $("log").querySelector("span").textContent=future?(locked?"Unavailable":log?.potential?"Clear potential":"Mark potential"):
      log?(mid.matches?"Edit log":"Edit check-in"):current?"Log today":"Log day";
    if(future) $("log").removeAttribute("aria-haspopup");
    else $("log").setAttribute("aria-haspopup","dialog");
  }
  const dayOf=el=>Number(el?.closest('.day')?.dataset.day);
  function focusDay(date){
    if(date<first || date>=first+35) drawCalendar(monday(date)-14);
    days.querySelector(`[data-day="${date}"]`).focus({preventScroll:true});
  }
  function choose(date,focus=false){
    interrupt();
    cancelGesture();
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
    if(down) return;
    if(!picked){interrupt();selected=today}
    showDay(today,true);
  };
  $("prev").onclick=()=>moveMonth(-1);
  $("next").onclick=()=>moveMonth(1);
  days.addEventListener("click",e=>{
    const date=dayOf(e.target);
    if(!Number.isFinite(date)) return;
    if(!picked){choose(date,true);return}
    cursor=date;
    if(!picked.delete(date)) picked.add(date);
    preview();
    focusDay(date);
  });
  days.addEventListener("keydown",e=>{
    const date=dayOf(e.target),week=weekday(date);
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
    $("mark").disabled=!!blocked || !plan || dragging;
    $("mark").textContent=plan?.unmark?"Unmark all":plan?.potential?(plan.period?"Mark days":"Mark potential"):"Mark period";
    $("selectDays").querySelector("span").textContent="Cancel";
    $("dateTitle").textContent=count+(count===1?" day selected":" days selected");
    $("dateInfo").textContent=!count?"Tap or hold & drag":!plan?"Future check-in not editable yet":
      [plan.period && `${plan.period} period${plan.period===1?"":" days"}`,plan.potential && `${plan.potential} potential`].filter(Boolean).join(" · ");
  }
  function endSelection(){
    pending=null;
    showWarning(footer,blocked);
    stopStroke();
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
    if(!picked?.size || dragging) return;
    const dates=[...picked];
    persist(next=>next.toggle(dates));
  };
  document.addEventListener("keydown",e=>{
    if(cover.open || e.key!=="Escape" || $("about").open) return;
    if(down) suppressClick=true;
    if(picked){endSelection();focusDay(selected)}
    else cancelGesture();
  });

  // Leave vertical panning to the browser unless a stationary hold wins.
  let down, timer, dragging=false, suppressClick=false, frame, lastFrame;
  function stopStroke(){
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    down=null;
    dragging=false;
  }
  function cancelGesture(){
    if(dragging) endSelection();
    else stopStroke();
  }
  function begin(point,target){
    const start=dayOf(target);
    if(!Number.isFinite(start)) return;
    down={x:point.clientX,y:point.clientY,scroll:wheel.scrollTop,target:target.closest('.day')};
    timer=setTimeout(()=>{
      dragging=suppressClick=true;
      cursor=start;
      picked??=new Set();
      picked.add(start);
      preview();
    },240);
  }
  function paint(x,y){
    const date=dayOf(document.elementFromPoint(x,y));
    if(Number.isFinite(date)){cursor=date;picked.add(date)}
  }
  function scrollEdge(now){
    const {top,bottom,left,right}=wheel.getBoundingClientRect();
    const {x,y}=down;
    if(x<left || x>=right || y<top || y>=bottom) return;
    const edge=row*.43;
    const speed=Math.min(1,Math.max(0,(y-bottom+edge)/edge))-Math.min(1,Math.max(0,(top+edge-y)/edge));
    if(!speed) return;
    const before=wheel.scrollTop;
    wheel.scrollTop+=Math.sign(speed)*Math.max(1,Math.abs(speed)*row*Math.min(50,now-lastFrame)/200);
    renderWeeks();
    if(wheel.scrollTop!==before){
      const previous=cursor;
      paint(x,y);
      if(previous!==cursor) preview();
    }
    lastFrame=now;
    frame=requestAnimationFrame(scrollEdge);
  }
  function move(point){
    if(!down) return;
    const {clientX:x,clientY:y}=point;
    const dx=x-down.x,dy=y-down.y;
    if(!dragging){
      if(Math.hypot(dx,dy)>9){suppressClick=true;stopStroke()}
      return;
    }
    // Sample the stroke between sparse move events, never a span of dates.
    const steps=Math.ceil(Math.hypot(dx,dy)/12);
    const previous=cursor;
    for(let i=1;i<=steps;i++) paint(down.x+dx*i/steps,down.y+dy*i/steps);
    down.x=x;down.y=y;
    if(cursor!==previous) preview();
    cancelAnimationFrame(frame);
    lastFrame=performance.now();
    frame=requestAnimationFrame(scrollEdge);
  }
  function release(point){
    if(!dragging){stopStroke();return}
    move(point);
    stopStroke();
    preview();
    // Keep the last painted cell visible if it just entered at either edge.
    if(cursor>=first-7 && cursor<first) wheel.scrollTop-=row/2;
    if(cursor>=first+35 && cursor<first+42) wheel.scrollTop+=row/2;
    alignWeek();
  }
  wheel.addEventListener("contextmenu",e=>e.preventDefault());
  document.addEventListener("pointerdown",e=>{
    suppressClick=false;
    if(!e.isPrimary){cancelGesture();return}
    if(e.pointerType!=="touch" && e.button===0 && wheel.contains(e.target)) begin(e,e.target);
  });
  window.addEventListener("pointermove",e=>{if(e.pointerType!=="touch") move(e)});
  window.addEventListener("pointerup",e=>{if(e.pointerType!=="touch") release(e)});
  window.addEventListener("pointercancel",e=>{if(e.pointerType!=="touch") cancelGesture()});
  wheel.addEventListener("click",e=>{
    if(suppressClick && e.detail) e.stopPropagation();
  },true);
  wheel.addEventListener("touchstart",e=>{
    if(e.touches.length===1) begin(e.touches[0],e.target);
    else cancelGesture();
  },{passive:true});
  wheel.addEventListener("touchmove",e=>{
    if(dragging && !e.cancelable){cancelGesture();return}
    if(dragging) e.preventDefault();
    move(e.touches[0]);
  },{passive:false});
  wheel.addEventListener("touchcancel",cancelGesture);
  wheel.addEventListener("touchend",e=>{
    if(!down) return;
    if(dragging && e.cancelable) e.preventDefault();
    release(e.changedTouches[0]);
  },{passive:false});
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
    cancelGesture();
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
  small.addEventListener("change",updateDetails);
  mid.addEventListener("change",updateDetails);

  const cover = createCover({
    calendar: {
      cancelGesture,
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
