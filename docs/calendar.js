"use strict";

// A cached page loads this public entry as a classic deferred script.
(async function startCalendar() {
  const [{ localDay }, { createCalendar }, { createEditor }, { createCover }] = await Promise.all([
    import("./ui/dates.mjs?v=2841524e4e40"),
    import("./ui/week-calendar.mjs?v=74fbf29e9115"),
    import("./ui/editor.mjs?v=00d39a8ce8fd"),
    import("./ui/cover.mjs?v=45ee5f65c467")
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
    discard() { pending = null; }
  };
  const editor = createEditor(records, writes, syncDate);
  const calendar = createCalendar(records, writes);
  const guide = document.getElementById("about");

  // Preserve the draft or selection with a warning on interruption. Only an
  // explicit dismissal discards a pending action silently.
  function interrupt() {
    if (pending) finish("failed");
  }

  function finish(result) {
    pending = null;
    const issue = result === true ? null : result;
    if (editor.open) {
      editor.finish(issue);
      if (!issue) calendar.redraw();
    } else calendar.finish(issue);
  }

  async function persist(change) {
    if (diary.blocked || pending) return;
    pending = change;
    const editing = editor.open;
    // The lock callback runs later. Recheck expiry, date and ownership both
    // before staging and at publication, not just when the user pressed Save.
    function stillActive() {
      if (pending !== change) return false;
      if (cover.expired()) cover.conceal();
      syncDate();
      if (cover.open || editor.open !== editing) pending = null;
      return pending === change && (!editing || editor.dateAllowsSave);
    }
    const result = await diary.commit(change, stillActive, () => finish(true));
    if (pending === change) finish(result || "failed");
  }

  document.getElementById("log").onclick = event => {
    if (pending) return;
    const day = calendar.selectedDay;
    if (day > today) persist(writer => writer.toggle([day]));
    else editor.edit(day, event);
  };
  document.getElementById("guide").onclick = () => guide.showModal();
  document.getElementById("done").onclick = () => guide.close();
  for (const dialog of [guide, document.getElementById("entry")]) {
    dialog.querySelector(".close").onclick = () => dialog.close();
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
  }
  document.addEventListener("keydown", event => {
    if (!cover.open && event.key === "Escape" && !guide.open) calendar.escape();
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
  const cover = createCover({ calendar, editor, interrupt, syncDate });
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
