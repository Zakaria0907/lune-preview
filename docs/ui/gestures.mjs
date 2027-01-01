const holdMilliseconds = 240;
const movementTolerancePx = 9;
const sampleSpacingPx = 12;

export function dayFrom(target) {
  return Number(target?.closest(".day")?.dataset.day);
}

// Leave native vertical panning alone until a stationary hold wins. The
// calendar owns the selection; this module owns only the current stroke.
export function trackGestures(wheel, calendar) {
  let press, holdTimer, edgeFrame, lastFrameTime;
  let dragging = false;
  let suppressClick = false;

  function stop() {
    clearTimeout(holdTimer);
    cancelAnimationFrame(edgeFrame);
    press = null;
    dragging = false;
  }

  function cancel() {
    if (dragging) calendar.cancel(); // Ends the selection and stops this stroke.
    else stop();
  }

  function begin(point, target) {
    const day = dayFrom(target);
    if (!Number.isFinite(day)) return;
    press = { x: point.clientX, y: point.clientY, scroll: wheel.scrollTop, target: target.closest(".day") };
    holdTimer = setTimeout(() => {
      dragging = true;
      suppressClick = true;
      calendar.paint(day);
      calendar.preview();
    }, holdMilliseconds);
  }

  function paintAt(x, y) {
    const day = dayFrom(document.elementFromPoint(x, y));
    if (Number.isFinite(day)) calendar.paint(day);
  }

  function scrollEdge(now) {
    const { top, bottom, left, right } = wheel.getBoundingClientRect();
    const { x, y } = press;
    if (x < left || x >= right || y < top || y >= bottom) return;
    const edge = calendar.rowHeight * 0.43;
    const down = Math.min(1, Math.max(0, (y - bottom + edge) / edge));
    const up = Math.min(1, Math.max(0, (top + edge - y) / edge));
    const speed = down - up;
    if (!speed) return;

    const before = wheel.scrollTop;
    const elapsed = Math.min(50, now - lastFrameTime);
    wheel.scrollTop += Math.sign(speed) * Math.max(1, Math.abs(speed) * calendar.rowHeight * elapsed / 200);
    calendar.renderWeeks();
    if (wheel.scrollTop !== before) {
      const previous = calendar.cursor;
      paintAt(x, y);
      if (previous !== calendar.cursor) calendar.preview();
    }
    lastFrameTime = now;
    edgeFrame = requestAnimationFrame(scrollEdge);
  }

  function cancelHold() {
    suppressClick = true;
    stop();
  }

  function move(point) {
    if (!press) return;
    const { clientX: x, clientY: y } = point;
    const dx = x - press.x, dy = y - press.y;
    const distance = Math.hypot(dx, dy);
    if (!dragging) {
      if (distance > movementTolerancePx) cancelHold();
      return;
    }
    // Sample the stroke between sparse move events, never a span of dates.
    const steps = Math.ceil(distance / sampleSpacingPx);
    const previous = calendar.cursor;
    for (let i = 1; i <= steps; i++) paintAt(press.x + dx * i / steps, press.y + dy * i / steps);
    press.x = x;
    press.y = y;
    if (calendar.cursor !== previous) calendar.preview();
    cancelAnimationFrame(edgeFrame);
    lastFrameTime = performance.now();
    edgeFrame = requestAnimationFrame(scrollEdge);
  }

  function release(point) {
    if (!dragging) return stop();
    move(point);
    stop();
    calendar.preview();
    calendar.alignAfterRelease();
  }

  wheel.addEventListener("scroll", () => {
    if (press && !dragging && press.scroll !== wheel.scrollTop) cancelHold();
  });
  wheel.addEventListener("contextmenu", event => event.preventDefault());
  wheel.addEventListener("click", event => {
    if (suppressClick && event.detail) event.stopPropagation();
  }, true);

  document.addEventListener("pointerdown", event => {
    suppressClick = false;
    if (!event.isPrimary) return cancel();
    if (event.pointerType !== "touch" && event.button === 0 && wheel.contains(event.target)) begin(event, event.target);
  });
  window.addEventListener("pointermove", event => { if (event.pointerType !== "touch") move(event); });
  window.addEventListener("pointerup", event => { if (event.pointerType !== "touch") release(event); });
  window.addEventListener("pointercancel", event => { if (event.pointerType !== "touch") cancel(); });

  wheel.addEventListener("touchstart", event => {
    if (event.touches.length === 1) begin(event.touches[0], event.target);
    else cancel();
  }, { passive: true });
  wheel.addEventListener("touchmove", event => {
    if (dragging && !event.cancelable) return cancel();
    if (dragging) event.preventDefault();
    move(event.touches[0]);
  }, { passive: false });
  wheel.addEventListener("touchcancel", cancel);
  wheel.addEventListener("touchend", event => {
    if (!press) return;
    if (dragging && event.cancelable) event.preventDefault();
    release(event.changedTouches[0]);
  }, { passive: false });

  return {
    get target() { return press?.target; },
    get dragging() { return dragging; },
    stop, cancel,
    suppressRelease() { if (press) suppressClick = true; }
  };
}
