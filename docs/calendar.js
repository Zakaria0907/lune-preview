"use strict";

// Keep the public entry valid as a classic deferred script, including in a cached page.
(async function startCalendar() {
  const [dates, text] = await Promise.all([
    import("./ui/dates.mjs?v=2841524e4e40"),
    import("./ui/check-in-labels.mjs?v=f77fddbc9f60")
  ]);
  const { localDay, monthStart, weekday, yearOf, formatDay, fullDate } = dates;
  const { noticeLabels, labels, painLabel, showWarning } = text;
  const $ = id => document.getElementById(id);
  let today=localDay(), selected=today;
  let picked=null, cursor;
  const diary=localDiary(window,checkIns,()=>today);
  let entries=diary.entries;
  const footer=document.querySelector(".demo"), sample=$("logForm").querySelector(".sample");
  const blocked=diary.blocked;
  let pending,problem=blocked;
  showWarning(footer,blocked);

  // A lock callback runs later. Never apply a draft after an edit, dismissal or cover.
  function interrupt(){
    if(pending) finish("failed");
  }
  function finish(result){
    pending=null;
    problem=result===true?null:result;
    if(!problem) entries=diary.entries;
    if($("entry").open){
      if(problem) updateSave();
      else {
        if(asking()) thankYou("Thank you!");
        else $("entry").close();
        drawCalendar();
      }
    }else{
      showWarning(footer,problem);
      if(!problem){
        if(picked){
          selected=[...picked].at(-1);
          endSelection();
        }else drawCalendar();
        focusDay(selected);
      }
    }
  }
  async function persist(change){
    if(blocked || pending) return;
    pending=change;
    const editing=$("entry").open;
    const result=await diary.commit(change,()=>{
      if(pending!==change) return false;
      if(Date.now()>=deadline) conceal();
      syncDate();
      if(cover.open || $("entry").open!==editing) pending=null;
      return pending===change && (!editing || (asking()?formDay===today:formDay<=today));
    },()=>finish(true));
    if(pending===change) finish(result || "failed");
  }
  const small = matchMedia("(max-width: 540px)");
  const mid = matchMedia("(max-width: 400px)");
  let formDay, confirmingDelete;

  // A five-week viewport over a moving origin. Keep the native scroller and
  // the touched button alive as weeks enter and leave the rendered window.
  const wheel=$("wheel"), days=$("days");
  const monday=date=>date-weekday(date);
  const center=1000;
  let origin, row, first, visibleMonth, settle, roll;
  function dayButton(date){
    const el=document.createElement("button");
    const log=entries.get(date);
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
    const current=selected===today, log=entries.get(selected), future=selected>today;
    const locked=future && !entries.plan([selected]);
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
    if($("mark").hidden) problem=blocked;
    interrupt();
    const count=picked.size;
    highlight();
    $("days").classList.add("selecting");
    $("summary").hidden=$("log").hidden=true;
    $("mark").hidden=false;
    const plan=entries.plan(picked);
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
  function limitMoods(){
    const full=$("feelings").querySelectorAll("[name=mood]:checked").length>=entries.maxMoods;
    for(const mood of $("feelings").querySelectorAll("[name=mood]")) mood.disabled=full&&!mood.checked;
  }
  const logForm=$("logForm");
  const questions={
    period:"Do you have your period today?",
    start:"Is this the first day of your period?",
    time:"When did you first notice your period?",
    feelings:"How are you feeling?"
  };
  const asking=()=>["period","start","time"].includes(logForm.dataset.step);
  let dismissTimer, lastTap;
  function updateQuestions(){
    const {step}=logForm.dataset;
    $("startStep").inert=step==="period";
    $("timeStep").inert=step!=="time";
    for(const button of $("quick").querySelectorAll("button")){
      const row=button.closest(".answers");
      button.disabled=formDay!==today || !!row && row.id!==step+"Answers";
    }
    for(const [id,answered] of [["yes",step!=="period"],["startYes",step==="time"]]){
      if(answered) $(id).setAttribute("aria-pressed","true");
      else $(id).removeAttribute("aria-pressed");
    }
  }
  function showStep(step,title=questions[step]){
    problem=null;
    showWarning(sample,null);
    logForm.dataset.step=step;
    if(asking()) updateQuestions();
    const heading=step==="start" || step==="time" ? $(step+"Title") : $("logTitle");
    heading.textContent=title;
    if($("entry").open) heading.focus();
  }
  function thankYou(message){
    showStep("done",message);
    logForm.querySelector(".close").setAttribute("aria-label","Close");
    dismissTimer=setTimeout(()=>$("entry").close(),1100);
  }
  $("quickTimes").innerHTML=entries.noticeTimes.map(value=>
    `<button type="button" data-time="${value}">${noticeLabels[value]}</button>`).join("");
  // Each tap in a burst must wait for a fresh press, including after a cover reveal.
  logForm.addEventListener("click",e=>{
    if(!logForm.dataset.step || !e.detail) return;
    if(lastTap && e.timeStamp-lastTap.timeStamp<350 &&
      Math.hypot(e.clientX-lastTap.clientX,e.clientY-lastTap.clientY)<36){
      e.preventDefault();
      e.stopImmediatePropagation();
      lastTap=e;
    }else lastTap=asking()?e:null;
  },true);
  $("quick").onclick=e=>{
    const button=e.target.closest("button");
    if(!button || button.disabled || !asking() || formDay!==today) return;
    const {step}=logForm.dataset;
    if(button.id==="back"){
      interrupt();
      return showStep(step==="time"?"start":"period");
    }
    if(pending) return;
    if(step==="period"){
      if(button.id==="no") thankYou("Thank you! Nothing to log.");
      if(button.id==="yes") showStep("start");
      if(button.id==="logFeelings") showStep("feelings");
      return;
    }
    if(step==="start" && button.id==="startYes") return showStep("time");
    const entry={...draft(),period:true};
    if(step==="time"){
      entry.firstDay=true;
      if(button.dataset.time) entry.noticed=button.dataset.time;
      else if(button.id!=="skip") return;
    }else if(button.id!=="startNo") return;
    persist(next=>next.save(formDay,entry));
  };
  function openEntry(event){
    if(pending) return;
    problem=blocked;
    if(selected>today){
      const date=selected;
      persist(next=>next.toggle([date]));
      return;
    }
    formDay=selected;
    const prev=entries.get(formDay);
    $("logDate").textContent=fullDate(formDay);
    clearTimeout(dismissTimer);
    lastTap=event.detail?event:null;
    logForm.querySelector(".close").setAttribute("aria-label","Close without saving");
    delete logForm.dataset.step;
    if(!prev && formDay===today && !blocked) showStep("period");
    else $("logTitle").textContent=prev?"Edit check-in":"Daily check-in";
    $("delete").hidden=!prev;
    confirmingDelete=false;
    $("delete").textContent="Delete";
    $("period").checked=Boolean(prev?.period);
    $("period").nextElementSibling.textContent=prev?.potential?"Confirm bleeding":"Period logged";
    $("firstDay").checked=Boolean(prev?.firstDay);
    $("clearOption").hidden=!prev?.potential;
    $("clearPotential").checked=false;
    function options(key,values,saved){
      const text=key==="noticed"?noticeLabels:labels;
      // Keep historical answers in FormData even if they stop being offered on new days.
      const answers=Array.isArray(saved)?saved:saved?[saved]:[];
      return [...new Set([...values,...answers])].map(value=>{
        const name=key==="pain"?`aria-label="${painLabel(value)}"`:"";
        return `<label><input type="checkbox" name="${key}" value="${value}" ${name} ${answers.includes(value)?"checked":""}><span>${text[value]}</span></label>`;
      }).join("");
    }
    $("choices").innerHTML=`
      <fieldset id="noticed"><legend>${questions.time} <small>Optional</small></legend>
        <div class="options">${options("noticed",entries.noticeTimes,prev?.noticed)}</div>
      </fieldset>
      ${prev?.time?`<fieldset id="when"><legend>Previous time of day <small>Optional</small></legend>
        <div class="options">${options("when",entries.times,prev.time)}</div>
      </fieldset>`:""}
      <div id="feelings" role="group" aria-label="${questions.feelings}">
        <fieldset><legend>Mood <small>Up to 2</small></legend>
          <div class="options">${options("mood",entries.moods,prev?.moods)}</div>
        </fieldset>
        <fieldset><legend>Pain <small>Pick one or skip</small></legend>
          <div class="options">${options("pain",entries.pains,prev?.pain)}</div>
        </fieldset>
        <fieldset><legend>Symptoms <small>Any that apply</small></legend>
          <div class="options">${options("symptom",entries.symptoms,prev?.symptoms)}</div>
        </fieldset>
      </div>`;
    limitMoods();
    updateSave();
    $("entry").showModal();
  }
  function draft(){
    const form=new FormData($("logForm"));
    const entry={time:form.get("when"),period:form.has("period"),moods:form.getAll("mood"),
      pain:form.get("pain"),symptoms:form.getAll("symptom")};
    if(entry.period && form.has("firstDay")){
      entry.firstDay=true;
      if(form.has("noticed")) entry.noticed=form.get("noticed");
    }
    return entry;
  }
  function updateSave(){
    $("firstDayOption").hidden=$("firstDay").disabled=!$("period").checked;
    $("noticed").hidden=$("noticed").disabled=!$("period").checked || !$("firstDay").checked;
    const future=formDay>today;
    $("delete").disabled=!!blocked || future;
    $("logForm").querySelector("[type=submit]").disabled=!!blocked || !entries.canSave(formDay,draft(),$("clearPotential").checked);
    showWarning(sample,problem);
    const changed=asking() && formDay!==today;
    if(asking()) updateQuestions();
    if(changed) sample.textContent="The date changed. Close and choose the day again.";
    else if(future) sample.textContent="This date is now in the future. You can’t save it yet.";
  }
  $("log").onclick=openEntry;
  $("logForm").onchange=e=>{
    interrupt();
    confirmingDelete=false;
    $("delete").textContent="Delete";
    const input=e.target;
    if(input.name==="mood") limitMoods();
    if(input.name==="period" && input.checked) $("clearPotential").checked=false;
    if(input.name==="clearPotential" && input.checked) $("period").checked=false;
    if(["pain","when","noticed"].includes(input.name)&&input.checked) {
      for(const cb of e.currentTarget.querySelectorAll(`[name=${input.name}]`)) if(cb!==input) cb.checked=false;
    }
    updateSave();
  };
  $("logForm").onsubmit=e=>{
    e.preventDefault();
    syncDate();
    if(asking() || logForm.dataset.step==="done") return;
    const entry=draft(), clear=$("clearPotential").checked;
    if(entries.canSave(formDay,entry,clear)) persist(next=>next.save(formDay,entry,clear));
  };
  $("delete").onclick=()=>{
    if(!confirmingDelete){
      interrupt();
      confirmingDelete=true;
      $("delete").textContent="Confirm delete";return;
    }
    persist(next=>next.remove(formDay));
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
    if(!$("entry").open) interrupt();
    cancelGesture();
    const follow=!picked && today===selected && !$("entry").open;
    today=day;
    if($("entry").open) updateSave();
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

  // Stack above any open sheet without closing it or discarding its draft.
  const cover=$("cover");
  const idleMs=5*60*1000;
  let reveal, idleTimer, deadline, coverPress, coverEnter;
  function renewIdle(){
    deadline=Date.now()+idleMs;
    clearTimeout(idleTimer);
    idleTimer=setTimeout(conceal,idleMs);
  }
  function resetReveal(){
    cover.classList.remove("opening");
    cover.style.removeProperty("--x");
    cover.style.removeProperty("--y");
    reveal?.forEach(animation=>animation.cancel());
    reveal=null;
  }
  function conceal(){
    interrupt();
    clearTimeout(idleTimer);
    coverPress=false;
    coverEnter=true;
    cancelGesture();
    $("reveal").classList.remove("keyboard");
    resetReveal();
    if(!cover.open) cover.showModal();
    if(roll) showDay(today);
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
    if(roll && ["pointerdown","touchstart","wheel","keydown","click"].includes(e.type)) stopRoll();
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
    else if(cover.open || coverEnter || ($("entry").open && logForm.dataset.step)) e.preventDefault();
  });
  cover.onkeydown=e=>{if(e.key==="Tab") $("reveal").classList.add("keyboard")};
  cover.oncancel=e=>e.preventDefault();
  $("reveal").onpointerdown=()=>{coverPress=true};
  $("reveal").onclick=e=>{
    if(reveal || !cover.open || (e.detail && !coverPress)) return;
    renewIdle();
    if(matchMedia("(prefers-reduced-motion: reduce)").matches){
      lastTap=e.detail?e:null;
      cover.close();return;
    }
    const box=cover.getBoundingClientRect();
    cover.style.setProperty("--x",`${e.detail?e.clientX-box.left:box.width/2}px`);
    cover.style.setProperty("--y",`${e.detail?e.clientY-box.top:box.height/2}px`);
    cover.classList.add("opening");
    // The trailing edge of the feather must pass even the farthest corner.
    reveal=[cover.animate({"--radius":["0%","108%"]},{duration:450,easing:"ease-out",fill:"both"})];
    // Return to an existing sheet in place. Otherwise show just the ribbon first.
    if(!$("entry").open && !$("about").open){
      for(const [selector,x,y,delay] of [
        [".branding",0,-14,450],
        [".toolbar, #calendar",-18,0,525],
        [".details",16,0,600],
        ["#log, #mark",-6,14,675],
        ["#selectDays",6,14,720],
        ["#summary",-10,0,770],
        [".demo",0,10,770]
      ]){
        for(const block of document.querySelectorAll(selector)){
          // Let the resting style supply the endpoint, including disabled opacity.
          reveal.push(block.animate([{opacity:0,transform:`translate(${x}px,${y}px)`},{}],
            {delay,duration:240,easing:"ease-out",fill:"backwards"}));
        }
      }
    }
    reveal.at(-1).onfinish=e=>{
      if(e.target!==reveal?.at(-1)) return;
      if(Date.now()>=deadline){conceal();return}
      cover.close();
      resetReveal();
    };
  };
  // Wait for CSS to size the wheel on cold WebKit loads. A slow native import
  // can also finish after the page's load event has already fired.
  function launch() {
    document.body.hidden=false;
    showDay(today);
    conceal();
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
