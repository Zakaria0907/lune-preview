"use strict";

// A cached page loads this public entry as a classic deferred script.
(async function startCalendar() {
  const [{ localDay }, { createCalendar }, { createEditor }, { createCover }] = await Promise.all([
    import("./ui/dates.mjs?v=2841524e4e40"),
    import("./ui/week-calendar.mjs?v=f3308e3236bb"),
    import("./ui/editor.mjs?v=a10db9c3c7ff"),
    import("./ui/cover.mjs?v=97749e88348b")
  ]);

  let today = localDay();
  let pressedDay, pending;
  const diary = localDiary(window, checkIns, () => today);
  // Components read the latest published snapshot, never a retained writer.
  const records = {
    get today() { return today; },
    get entries() { return diary.entries; },
    blocked: diary.blocked,
    issue: diary.issue
  };
  const writes = {
    get pending() { return Boolean(pending); },
    interrupt, persist,
    discard() {
      pending?.button?.removeAttribute("aria-busy");
      pending = null;
    }
  };
  const editor = createEditor(records, writes, syncDate, dismiss);
  const calendar = createCalendar(records, writes);
  const guide = document.getElementById("about");
  const entry = document.getElementById("entry");
  let finishExit;

  // Preserve the draft or selection with a warning on interruption. Only an
  // explicit dismissal discards a pending action silently.
  function interrupt() {
    if (pending) finish("failed");
  }

  function finish(result) {
    writes.discard();
    const issue = result === true ? null : result;
    if (editor.open) {
      editor.finish(issue);
      if (!issue) calendar.redraw();
    } else calendar.finish(issue);
  }

  async function persist(change, button) {
    if (diary.blocked || pending) return;
    const write = { button };
    pending = write;
    // Cached components may still pass only the change callback.
    button?.setAttribute("aria-busy", "true");
    const editing = editor.open;
    // The lock callback runs later. Recheck expiry, date and ownership both
    // before staging and at publication, not just when the user pressed Save.
    function stillActive() {
      if (pending !== write) return false;
      if (cover.expired()) cover.conceal();
      syncDate();
      if (pending === write && (cover.open || editor.open !== editing)) writes.discard();
      return pending === write && (!editing || editor.dateAllowsSave);
    }
    function complete(result) {
      if (pending === write) finish(result || "failed");
    }
    const result = await diary.commit(change, stillActive, () => complete(true));
    complete(result);
  }

  document.getElementById("log").onclick = event => {
    if (pending) return;
    const day = calendar.selectedDay;
    if (day > today) persist(writer => writer.toggle([day]), event.currentTarget);
    else editor.edit(day, event);
  };

  // Discard at intent, not at the end of the animation: a lock may arrive
  // during the exit. Keep native modality and scroll lock until the last frame.
  function dismiss(dialog) {
    if (!dialog.open || finishExit) return;
    if (dialog === entry) editor.discard();
    const motion = dialog.getAnimations({ subtree: true }).filter(animation =>
      ["appear", "shade", "rise"].includes(animation.animationName));
    if (cover.open || !motion.some(animation => animation.currentTime > 0)) return dialog.close();

    dialog.inert = true;
    function close() {
      if (finishExit !== close) return;
      finishExit = null;
      dialog.inert = false;
      dialog.close();
      // Flush the closed style. Otherwise WebKit can reuse the reversed,
      // transparent animation and inert focus state on a same-frame reopen.
      dialog.getAnimations();
    }
    finishExit = close;
    for (const animation of motion) animation.reverse();
    // Switching to reduced motion cancels the animations instead of finishing.
    Promise.allSettled(motion.map(animation => animation.finished)).then(close);
  }

  const guideButton = document.getElementById("guide");
  guideButton.onclick = () => guide.showModal();
  guideButton.onkeydown = event => {
    // Closing restores focus here while Enter can still be repeating.
    if (event.repeat && event.key === "Enter") event.preventDefault();
  };
  document.getElementById("done").onclick = () => dismiss(guide);
  for (const dialog of [guide, entry]) {
    dialog.querySelector(".close").onclick = () => dismiss(dialog);
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dismiss(dialog);
    });
    dialog.oncancel = event => {
      event.preventDefault();
      dismiss(dialog);
    };
  }
  document.addEventListener("keydown", event => {
    if (cover.open || event.key !== "Escape") return;
    if (!guide.open && !entry.open) return calendar.escape();
    event.preventDefault();
    dismiss(guide.open ? guide : entry);
  });

  function syncDate(event) {
    const day = localDay();
    // A held key or a tap spanning midnight cannot approve a different action.
    if (event?.target.closest?.("#log,#mark")) {
      if (event.type === "click") {
        if ((pressedDay ?? today) !== day) event.stopImmediatePropagation();
        pressedDay = null;
      } else if (!event.repeat) pressedDay = today;
      else if (event.key === "Enter") event.preventDefault();
    }
    if (day === today) return;
    if (!editor.open) interrupt();
    calendar.cancelGesture();
    const previousDay = today;
    today = day;
    if (editor.open) editor.refresh();
    calendar.dateChanged(previousDay, editor.open);
  }

  // Check for timezone changes each minute, waking earlier at local midnight.
  function watchDate() {
    syncDate();
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    setTimeout(watchDate, Math.min(60000, midnight - now));
  }
  watchDate();
  const cover = createCover({
    calendar, editor, syncDate,
    interrupt() {
      finishExit?.();
      editor.cancelDrag?.();
      interrupt();
    }
  });
  // Inert prevents native activation, but not scripted clicks or requestSubmit.
  for (const type of ["click", "keydown", "submit"]) document.addEventListener(type, event => {
    if (!finishExit) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  // Privacy intercepts expired input before the calendar can act on it.
  for (const event of ["pointerdown", "keydown", "click"]) document.addEventListener(event, syncDate, true);

  // Wait for CSS to size the wheel on cold WebKit loads. A slow native import
  // can also finish after the page's load event has already fired.
  function launch() {
    document.body.hidden = false;
    calendar.showToday();
    cover.conceal();
    calendar.watchSize();
  }
  if (document.readyState === "complete") launch();
  else window.addEventListener("load", launch, { once: true });
})();
