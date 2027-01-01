const idleMilliseconds = 5 * 60 * 1000;
// Start under the expanding circle so it reveals the calendar, not just the pale background.
const entrances = [
  [".branding", 0, -14, 75],
  [".toolbar, #calendar", -18, 0, 150],
  [".details", 16, 0, 225],
  ["#log, #mark", -6, 14, 300],
  ["#selectDays", 6, 14, 345],
  ["#summary", -10, 0, 395],
  [".demo", 0, 10, 395]
];

export function createCover({ calendar, editor, interrupt, syncDate }) {
  const cover = document.getElementById("cover");
  const reveal = document.getElementById("reveal");
  const guide = document.getElementById("about");
  let animations, idleTimer, deadline, pressedOnCover, enterFromCover;

  function renewIdle() {
    deadline = Date.now() + idleMilliseconds;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(conceal, idleMilliseconds);
  }

  function resetReveal() {
    cover.classList.remove("opening");
    cover.style.removeProperty("--x");
    cover.style.removeProperty("--y");
    animations?.forEach(animation => animation.cancel());
    animations = null;
  }

  // Stack above any open sheet without closing it or discarding its draft.
  function conceal() {
    interrupt();
    clearTimeout(idleTimer);
    pressedOnCover = false;
    enterFromCover = true;
    calendar.cancelGesture();
    reveal.classList.remove("keyboard");
    resetReveal();
    if (!cover.open) cover.showModal();
    calendar.resetRoll();
  }

  // A suspended timer can run after the first input or lock callback.
  function expired() {
    return Date.now() >= deadline;
  }

  function onSwitch() {
    conceal();
    syncDate();
  }

  // Either half of a switch may be missing. Focus changes within a sheet are not switches.
  document.addEventListener("visibilitychange", onSwitch);
  for (const event of ["blur", "focus", "pagehide", "pageshow"]) window.addEventListener(event, onSwitch);

  function activity(event) {
    if (event.type === "pointermove" && !event.buttons) return;
    if (["pointerdown", "touchstart", "wheel", "keydown", "click"].includes(event.type)) calendar.stopRoll();
    if (!cover.open) {
      if (expired()) conceal();
      else renewIdle();
    }
    if (cover.open && !cover.contains(event.target)) {
      // Document touchstart and wheel listeners are passive by default.
      if (event.cancelable && event.type !== "touchstart" && event.type !== "wheel") event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  const inputs = ["pointerdown", "pointermove", "pointerup", "touchstart", "touchend", "wheel", "keydown", "click", "submit"];
  for (const event of inputs) document.addEventListener(event, activity, true);

  // Enter can keep repeating after the dialog restores focus to a form button.
  document.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    if (!event.repeat) enterFromCover = cover.open;
    else if (cover.open || enterFromCover || editor.inQuickFlow) event.preventDefault();
  });
  cover.onkeydown = event => {
    if (event.key === "Tab") reveal.classList.add("keyboard");
  };
  cover.oncancel = event => event.preventDefault();
  reveal.onpointerdown = () => { pressedOnCover = true; };

  function animateEntrance(duration, easing) {
    for (const [selector, x, y, delay] of entrances) {
      for (const block of document.querySelectorAll(selector)) {
        // Let the resting style supply the endpoint, including disabled opacity.
        animations.push(block.animate([
          { opacity: 0, transform: `translate(${x}px,${y}px)` }, {}
        ], { delay, duration, easing, fill: "backwards" }));
      }
    }
  }

  reveal.onclick = event => {
    if (animations || !cover.open || (event.detail && !pressedOnCover)) return;
    renewIdle();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      editor.rememberTap(event);
      cover.close();
      return;
    }
    // Motion tokens use ms. Cached stylesheets predate these two properties.
    const style = getComputedStyle(cover);
    const duration = parseFloat(style.getPropertyValue("--enter") || "240ms");
    const easing = style.getPropertyValue("--ease-out").trim() || "ease-out";
    const box = cover.getBoundingClientRect();
    cover.style.setProperty("--x", `${event.detail ? event.clientX - box.left : box.width / 2}px`);
    cover.style.setProperty("--y", `${event.detail ? event.clientY - box.top : box.height / 2}px`);
    cover.classList.add("opening");
    // The trailing edge of the feather must pass even the farthest corner.
    animations = [cover.animate({ "--radius": ["0%", "108%"] }, { duration: 450, easing, fill: "both" })];
    if (!editor.open && !guide.open) animateEntrance(duration, easing);
    animations.at(-1).onfinish = event => {
      if (event.target !== animations?.at(-1)) return;
      if (expired()) return conceal();
      cover.close();
      resetReveal();
    };
  };

  return { conceal, expired, get open() { return cover.open; } };
}
