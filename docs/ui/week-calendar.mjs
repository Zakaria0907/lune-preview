import { formatDay, monthStart, weekday } from "./dates.mjs?v=2841524e4e40";
import { showWarning } from "./check-in-labels.mjs?v=7ccfa38cfb61";
import { dayButton, renderDetails, renderSelection } from "./day-display.mjs?v=cbb400be9e5e";
import { dayFrom, trackGestures } from "./gestures.mjs?v=8a41947338b8";
import { monthRows } from "./month-rows.mjs?v=2c895619f6fb";

const bufferDays = 3 * 7;
const snapDelayMs = 180;

export function createCalendar(records, writes) {
  const wheel = document.getElementById("wheel");
  const days = document.getElementById("days");
  const today = document.getElementById("today");
  // Cached markup still groups Today with the old month controls.
  today.closest(".nav")?.replaceWith(today);
  document.querySelector('use[href="#upIcon"]')?.closest("li").remove();
  wheel.closest(".calendar-layout").classList.add("months");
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
  let track, rowHeight, rowCount, gap, height, tail = 0;
  let firstVisible, untilVisible, visibleMonth, snapTimer, rollFrame;
  const isVisible = day => day >= firstVisible && day < untilVisible;
  const middleDay = () => Math.floor((firstVisible + untilVisible - 1) / 2);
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
      const row = track.forDay(cursor);
      if (row && row.top + rowHeight > wheel.scrollTop && row.top < wheel.scrollTop + height + tail) {
        revealRow(row);
      }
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
      tabStop = pickedDays && isVisible(records.today) ? records.today : middleDay();
    }
    for (const button of days.children) {
      const day = dayFrom(button);
      button.tabIndex = day === tabStop ? 0 : -1;
      button.setAttribute("aria-pressed", String(pickedDays ? pickedDays.has(day) : day === selectedDay));
    }
  }

  function buildTrack(day) {
    track = monthRows(day, rowHeight, gap);
    days.style.height = `${track.height}px`;
  }

  function revealRow(row) {
    if (row.first < firstVisible) wheel.scrollTop = row.top;
    if (row.first >= untilVisible) {
      wheel.scrollTop = track.offset(row, 1 - rowCount).top;
    }
  }

  // Keep the native scroller and the pressed button alive while rows enter
  // and leave the rendered window. Preserve the sub-row offset on rebase.
  function renderWeeks(force = false) {
    let y = wheel.scrollTop;
    let top = track.nearest(y);
    if (y < 100 * rowHeight || y + height > track.height - 100 * rowHeight) {
      buildTrack(top.first);
      y += track.forDay(top.first).top - top.top;
      wheel.scrollTop = y;
      top = track.forDay(top.first);
      for (const button of days.children) {
        button.style.top = `${track.forDay(dayFrom(button))?.top ?? -rowHeight}px`;
      }
    }
    const last = track.offset(top, rowCount - 1);
    // Aligned rows borrow space from the bottom margin. Keep the
    // hit-test edge stationary throughout a paint stroke.
    const extra = last.top + rowHeight - top.top - height;
    if (extra !== tail && !gesture.dragging && Math.abs(y - top.top) < 1) {
      tail = extra;
      wheel.style.setProperty("--tail", `${tail}px`);
    }
    // A sliver of the real cell still counts, even before the row snaps.
    const current = track.forDay(records.today);
    const inView = current && current.top + rowHeight > y && current.top < y + height + tail;
    if (gap && today.inert !== Boolean(inView)) {
      if (document.activeElement === today) wheel.focus({ preventScroll: true });
      today.inert = Boolean(inView);
    }
    if (!force && firstVisible === top.first) return;
    firstVisible = top.first;
    untilVisible = last.until;
    const month = monthStart(firstVisible);
    if (visibleMonth !== month) {
      visibleMonth = month;
      const name = formatDay(month, { month: "long" });
      const year = formatDay(month, { year: "numeric" });
      document.getElementById("month").innerHTML = `${name}<span> ${year}</span>`;
      updateDetails();
    }
    const from = firstVisible - bufferDays;
    const until = untilVisible + bufferDays;
    for (const button of [...days.children]) {
      const day = dayFrom(button);
      if ((day < from || day >= until) && button !== gesture.target) button.remove();
    }
    let next = days.firstElementChild;
    for (let day = from; day < until; day++) {
      while (next && dayFrom(next) < day) next = next.nextElementSibling;
      if (next && dayFrom(next) === day) continue;
      const button = dayButton(day, 1, records);
      button.style.top = `${track.forDay(day).top}px`;
      days.insertBefore(button, next);
    }
    highlight();
  }

  function stopRoll() {
    cancelAnimationFrame(rollFrame);
    rollFrame = null;
  }

  function measure() {
    const style = getComputedStyle(days);
    // CSS rounds to whole rows; display scaling can report 351.989px for 352px.
    const step = Math.round(parseFloat(style.gridAutoRows));
    const count = Math.round(parseFloat(getComputedStyle(wheel).height) / step);
    const nextGap = Math.round(parseFloat(style.rowGap)) || 0; // No gap or pill in cached CSS.
    if (rowCount === count && rowHeight === step && gap === nextGap) return false;
    rowHeight = step;
    rowCount = count;
    gap = nextGap;
    height = count * step;
    if (gap) today.textContent = "Click to go today";
    track = null;
    return true;
  }

  function firstWeekFor(day) {
    const row = day - weekday(day);
    return Math.max(monthStart(day), row - (rowCount - 1) * 7);
  }

  function redraw(top = firstVisible) {
    stopRoll();
    if (!track?.forDay(top)) buildTrack(top);
    days.replaceChildren();
    wheel.scrollTop = track.forDay(top).top;
    renderWeeks(true);
    updateDetails();
  }

  function showToday() {
    measure();
    redraw(firstWeekFor(records.today));
  }

  function rollToToday() {
    const top = firstWeekFor(records.today);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return redraw(top);
    stopRoll();
    highlight();
    updateDetails();
    const startY = wheel.scrollTop;
    const origin = track.nearest(startY);
    const destination = track.forDay(top);
    const distance = destination ? destination.top - startY : Math.sign(top - firstVisible) * Infinity;
    if (!distance) return;

    // Keep both ends of long trips in motion, skipping the middle at peak speed.
    const travel = Math.sign(distance) * Math.min(8 * rowHeight, Math.abs(distance));
    const durationMs = Math.min(460, 220 + 30 * Math.abs(travel) / rowHeight);
    const start = performance.now();
    function step(now) {
      const progress = Math.max(0, Math.min(1, (now - start) / durationMs));
      const remaining = travel * (1 + Math.cos(Math.PI * progress)) / 2;
      // Either half can cross a rebase. Resolve the endpoint on the current track.
      if (progress < 0.5) {
        wheel.scrollTop = track.forDay(origin.first).top + (startY - origin.top) + travel - remaining;
      } else {
        if (!track.forDay(top)) buildTrack(top);
        wheel.scrollTop = track.forDay(top).top - remaining;
      }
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
    wheel.scrollTop = track.nearest(wheel.scrollTop).top;
    renderWeeks();
  }

  wheel.addEventListener("scroll", () => {
    renderWeeks();
    clearTimeout(snapTimer);
    snapTimer = setTimeout(alignWeek, snapDelayMs);
  });

  function watchSize() {
    new ResizeObserver(() => {
      if (!measure()) return;
      const focused = dayFrom(document.activeElement);
      const restore = isVisible(focused);
      if (rollFrame) showToday();
      else redraw();
      if (restore) focusDay(focused);
    }).observe(wheel);
  }

  function focusDay(day) {
    if (!isVisible(day)) {
      const row = track.forDay(day);
      if (!row) redraw(firstWeekFor(day));
      else {
        revealRow(row);
        renderWeeks();
      }
    }
    days.querySelector(`[data-day="${day}"]`).focus({ preventScroll: true });
  }

  function choose(day) {
    writes.interrupt();
    gesture.cancel();
    selectedDay = day;
    highlight();
    updateDetails();
    focusDay(day);
  }

  function moveMonth(offset) {
    const target = monthStart(visibleMonth, offset);
    const day = Math.min(target + selectedDay - monthStart(selectedDay), monthStart(target, 1) - 1);
    writes.interrupt();
    selectedDay = day;
    redraw(firstWeekFor(day));
    return day;
  }

  today.onclick = () => {
    if (gesture.target) return;
    if (!pickedDays) {
      writes.interrupt();
      selectedDay = records.today;
    }
    rollToToday();
  };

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
    document.getElementById("log").hidden = true;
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
    document.getElementById("log").hidden = false;
    mark.hidden = true;
    selectDays.querySelector("span").textContent = "Select days";
    redraw();
  }

  selectDays.onclick = () => {
    if (pickedDays) return endSelection();
    pickedDays = new Set();
    cursor = isVisible(selectedDay) ? selectedDay : middleDay();
    preview();
    focusDay(cursor);
  };
  mark.onclick = () => {
    if (!pickedDays?.size || gesture.dragging) return;
    const dates = [...pickedDays];
    writes.persist(writer => writer.toggle(dates), mark);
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
