import { formatDay, monthStart, weekday } from "./dates.mjs?v=2841524e4e40";
import { showWarning } from "./check-in-labels.mjs?v=f77fddbc9f60";
import { dayButton, renderDetails, renderSelection } from "./day-display.mjs?v=d4c86348aed7";
import { dayFrom, trackGestures } from "./gestures.mjs?v=8a41947338b8";

// The CSS track has 1,000 weeks on either side of the five-week viewport.
const centerWeek = 1000;
const visibleWeeks = 5;
const visibleDays = 7 * visibleWeeks;
const middleOffset = Math.floor(visibleDays / 2);
const bufferDays = 3 * 7;
const snapDelayMs = 180;
const monday = day => day - weekday(day);

function firstWeekFor(day) {
  return Math.max(monday(monthStart(day)), monday(day) - (visibleWeeks - 1) * 7);
}

export function createCalendar(records, writes) {
  const wheel = document.getElementById("wheel");
  const days = document.getElementById("days");
  const mark = document.getElementById("mark");
  const selectDays = document.getElementById("selectDays");
  const footer = document.querySelector(".demo");
  const screen = {
    shortDates: matchMedia("(max-width: 540px)"),
    shortActions: matchMedia("(max-width: 400px)")
  };

  let selectedDay = records.today;
  // null means browsing; an empty Set means picking dates with none yet chosen.
  let pickedDays = null;
  let cursor;
  let origin, rowHeight, firstVisible, visibleMonth, snapTimer, rollFrame;
  const isVisible = day => day >= firstVisible && day < firstVisible + visibleDays;
  const gridRow = day => 1 + (monday(day) - origin) / 7;
  showWarning(footer, records.blocked);

  const gesture = trackGestures(wheel, {
    get rowHeight() { return rowHeight; },
    get cursor() { return cursor; },
    paint(day) {
      cursor = day;
      pickedDays ??= new Set();
      pickedDays.add(day);
    },
    preview, renderWeeks,
    cancel: endSelection,
    alignAfterRelease() {
      // Keep the last painted cell visible if it just entered at either edge.
      const afterLast = firstVisible + visibleDays;
      if (cursor >= firstVisible - 7 && cursor < firstVisible) wheel.scrollTop -= rowHeight / 2;
      if (cursor >= afterLast && cursor < afterLast + 7) wheel.scrollTop += rowHeight / 2;
      alignWeek();
    }
  });

  function updateDetails() {
    if (!pickedDays) renderDetails(selectedDay, visibleMonth, records, screen);
  }
  for (const query of Object.values(screen)) query.addEventListener("change", updateDetails);

  function highlight() {
    const active = pickedDays ? cursor : selectedDay;
    let tabStop = active;
    if (!isVisible(active)) {
      tabStop = pickedDays && isVisible(records.today) ? records.today : firstVisible + middleOffset;
    }
    for (const button of days.children) {
      const day = dayFrom(button);
      button.tabIndex = day === tabStop ? 0 : -1;
      button.setAttribute("aria-pressed", String(pickedDays ? pickedDays.has(day) : day === selectedDay));
    }
  }

  // Keep the native scroller and the pressed button alive while weeks enter
  // and leave the rendered window. Rebase before reaching either end.
  function renderWeeks(force = false) {
    const top = origin + 7 * Math.round(wheel.scrollTop / rowHeight);
    if (!force && firstVisible === top) return;
    firstVisible = top;
    const month = monthStart(firstVisible + middleOffset);
    if (visibleMonth !== month) {
      visibleMonth = month;
      const name = formatDay(month, { month: "long" });
      const year = formatDay(month, { year: "numeric" });
      document.getElementById("month").innerHTML = `${name}<span> ${year}</span>`;
      updateDetails();
    }
    if (Math.abs(firstVisible - origin - centerWeek * 7) > 900 * 7) {
      origin = firstVisible - centerWeek * 7;
      wheel.scrollTop = centerWeek * rowHeight;
      for (const button of days.children) button.style.gridRow = Math.max(1, gridRow(dayFrom(button)));
    }
    const from = firstVisible - bufferDays;
    const until = firstVisible + visibleDays + bufferDays;
    for (const button of [...days.children]) {
      const day = dayFrom(button);
      if ((day < from || day >= until) && button !== gesture.target) button.remove();
      else button.classList.toggle("off", monthStart(day) !== month);
    }
    let next = days.firstElementChild;
    for (let day = from; day < until; day++) {
      while (next && dayFrom(next) < day) next = next.nextElementSibling;
      if (next && dayFrom(next) === day) continue;
      const button = dayButton(day, gridRow(day), records);
      button.classList.toggle("off", monthStart(day) !== month);
      days.insertBefore(button, next);
    }
    highlight();
  }

  function stopRoll() {
    cancelAnimationFrame(rollFrame);
    rollFrame = null;
  }

  function redraw(top = firstVisible) {
    stopRoll();
    origin = top - centerWeek * 7;
    rowHeight = wheel.getBoundingClientRect().height / visibleWeeks;
    days.replaceChildren();
    wheel.scrollTop = centerWeek * rowHeight;
    renderWeeks(true);
    updateDetails();
  }

  function showToday() {
    redraw(firstWeekFor(records.today));
  }

  function rollToToday() {
    const top = firstWeekFor(records.today);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return redraw(top);
    stopRoll();
    highlight();
    updateDetails();
    const distance = (top - origin) / 7 - wheel.scrollTop / rowHeight;
    if (!distance) return;

    // Keep both ends of long trips in motion. Skip whole weeks at peak speed.
    let skipped = Math.sign(distance) * Math.max(0, Math.floor(Math.abs(distance)) - 8);
    const travel = distance - skipped;
    const durationMs = Math.min(460, 220 + 30 * Math.abs(travel));
    const start = performance.now();
    function step(now) {
      const progress = Math.max(0, Math.min(1, (now - start) / durationMs));
      if (skipped && progress >= 0.5) {
        redraw(top - Math.sign(skipped) * 28);
        skipped = 0;
      }
      // The virtual origin can move during a roll. Work back from the destination.
      const remaining = travel * (1 + Math.cos(Math.PI * progress)) / 2;
      wheel.scrollTop = ((top - origin) / 7 - skipped - remaining) * rowHeight;
      renderWeeks();
      rollFrame = progress < 1 ? requestAnimationFrame(step) : null;
    }
    rollFrame = requestAnimationFrame(step);
  }

  function alignWeek() {
    if (rollFrame || gesture.dragging) return;
    // A press can interrupt the roll until just after the snap timer fires.
    if (gesture.target) {
      snapTimer = setTimeout(alignWeek, snapDelayMs);
      return;
    }
    wheel.scrollTop = Math.round(wheel.scrollTop / rowHeight) * rowHeight;
    renderWeeks();
  }

  wheel.addEventListener("scroll", () => {
    renderWeeks();
    clearTimeout(snapTimer);
    snapTimer = setTimeout(alignWeek, snapDelayMs);
  });

  function watchSize() {
    new ResizeObserver(() => {
      const height = wheel.getBoundingClientRect().height;
      if (!height || rowHeight === height / visibleWeeks) return;
      if (rollFrame) showToday();
      else redraw();
    }).observe(wheel);
  }

  function focusDay(day) {
    if (day < firstVisible || day >= firstVisible + visibleDays) redraw(monday(day) - 14);
    days.querySelector(`[data-day="${day}"]`).focus({ preventScroll: true });
  }

  function choose(day) {
    writes.interrupt();
    gesture.cancel();
    selectedDay = day;
    if (day < firstVisible || day >= firstVisible + visibleDays) redraw(firstWeekFor(day));
    highlight();
    updateDetails();
    focusDay(day);
  }

  function moveMonth(offset) {
    const target = monthStart(visibleMonth, offset);
    const day = Math.min(target + selectedDay - monthStart(selectedDay), monthStart(target, 1) - 1);
    if (!pickedDays) {
      writes.interrupt();
      selectedDay = day;
    }
    redraw(firstWeekFor(day));
    return day;
  }

  document.getElementById("today").onclick = () => {
    if (gesture.target) return;
    if (!pickedDays) {
      writes.interrupt();
      selectedDay = records.today;
    }
    rollToToday();
  };
  document.getElementById("prev").onclick = () => moveMonth(-1);
  document.getElementById("next").onclick = () => moveMonth(1);

  days.addEventListener("click", event => {
    const day = dayFrom(event.target);
    if (!Number.isFinite(day)) return;
    if (!pickedDays) return choose(day);
    cursor = day;
    if (!pickedDays.delete(day)) pickedDays.add(day);
    preview();
    focusDay(day);
  });

  days.addEventListener("keydown", event => {
    const day = dayFrom(event.target);
    const column = weekday(day);
    const offsets = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7, Home: -column, End: 6 - column };
    if (Object.hasOwn(offsets, event.key)) {
      const next = day + offsets[event.key];
      if (!pickedDays) choose(next);
      else {
        cursor = next;
        focusDay(cursor);
        preview();
      }
    } else if (!pickedDays && (event.key === "PageUp" || event.key === "PageDown")) {
      focusDay(moveMonth(event.key === "PageUp" ? -1 : 1));
    } else return;
    event.preventDefault();
  });

  function preview() {
    writes.interrupt();
    highlight();
    days.classList.add("selecting");
    document.getElementById("summary").hidden = document.getElementById("log").hidden = true;
    mark.hidden = false;
    const plan = records.entries.plan(pickedDays);
    mark.disabled = !!records.blocked || !plan || gesture.dragging;
    renderSelection(pickedDays.size, plan);
  }

  function endSelection() {
    writes.discard();
    showWarning(footer, records.blocked);
    gesture.stop();
    pickedDays = null;
    days.classList.remove("selecting");
    document.getElementById("summary").hidden = document.getElementById("log").hidden = false;
    mark.hidden = true;
    selectDays.querySelector("span").textContent = "Select days";
    redraw();
  }

  selectDays.onclick = () => {
    if (pickedDays) return endSelection();
    pickedDays = new Set();
    cursor = isVisible(selectedDay) ? selectedDay : firstVisible + middleOffset;
    preview();
    focusDay(cursor);
  };
  mark.onclick = () => {
    if (!pickedDays?.size || gesture.dragging) return;
    const dates = [...pickedDays];
    writes.persist(writer => writer.toggle(dates));
  };

  function escape() {
    gesture.suppressRelease();
    if (!pickedDays) return gesture.cancel();
    endSelection();
    focusDay(selectedDay);
  }

  function finish(issue) {
    showWarning(footer, issue);
    if (issue) return;
    if (pickedDays) {
      selectedDay = [...pickedDays].at(-1);
      endSelection();
    } else redraw();
    focusDay(selectedDay);
  }

  function dateChanged(previousDay, editing) {
    if (pickedDays) preview();
    if (!pickedDays && selectedDay === previousDay && !editing) {
      selectedDay = records.today;
      showToday();
    } else redraw();
  }

  return {
    get selectedDay() { return selectedDay; },
    showToday, watchSize, redraw, finish, dateChanged, escape,
    cancelGesture: gesture.cancel,
    stopRoll() { if (rollFrame) stopRoll(); },
    resetRoll() { if (rollFrame) showToday(); }
  };
}
