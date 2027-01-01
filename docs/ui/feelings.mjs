import { createFeelingControls } from "./feeling-controls.mjs?v=1e430cc13560";
import { showWarning } from "./check-in-labels.mjs?v=7ccfa38cfb61";

// Only the handle captures vertical gestures. The body scrolls natively and
// the range keeps its horizontal touch behavior, even on a short screen.
function dragSheet(dialog, cancel) {
  const handle = dialog.querySelector(".sheet-handle");
  let start;
  function reset() {
    start = null;
    dialog.style.removeProperty("translate");
  }
  handle.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    handle.setPointerCapture(event.pointerId);
    start = event;
  };
  handle.onpointermove = event => {
    if (event.pointerId !== start?.pointerId) return;
    dialog.style.translate = `0 ${Math.max(0, event.clientY - start.clientY)}px`;
  };
  handle.onpointerup = event => {
    if (event.pointerId !== start?.pointerId) return;
    const distance = event.clientY - start.clientY;
    const fast = distance > 32 && distance > (event.timeStamp - start.timeStamp) * .6;
    const translate = dialog.style.translate;
    reset();
    if (fast || distance > dialog.clientHeight * .2) {
      // Reverse from the release point, not from the fully opened position.
      const rise = dialog.getAnimations().find(animation => animation.animationName === "rise");
      if (rise) {
        rise.effect.setKeyframes([{ transform: "translateY(100%)" }, { transform: `translateY(${distance}px)` }]);
        rise.effect.updateTiming({ easing: "ease-out" });
        rise.finish();
      }
      cancel();
    } else if (translate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialog.animate([{ translate }, { translate: "none" }], { duration: 260, easing: "cubic-bezier(.2,.9,.3,1.12)" });
    }
  };
  handle.onlostpointercapture = reset;
  return reset;
}

export function createFeelings(form, dismiss, onChange, apply) {
  // Build the paired controls together: even a cached page has the quick link,
  // but it may not have a bottom sheet or a separate scroll region yet.
  const card = document.getElementById("logFeelings");
  const body = document.createElement("div");
  body.className = "sheet";
  body.append(...form.childNodes);
  form.classList.remove("sheet");
  form.append(body, card);
  // Keep the neutral hook for cached sheets that supplied the 44px targets.
  card.className = "button secondary neutral feeling-card";
  card.setAttribute("aria-haspopup", "dialog");
  card.innerHTML = `<span>How are you feeling?</span><svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>`;
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="feelings" class="bottom-sheet" aria-labelledby="feelingsTitle" aria-describedby="feelingsDate">
      <form id="feelingsForm">
        <div class="sheet-handle" aria-hidden="true"></div>
        <div class="sheet-scroll">
          <h2 id="feelingsTitle" tabindex="-1" autofocus>How are you feeling?</h2>
          <p id="feelingsDate"></p>
          <div id="feelingChoices"></div>
        </div>
        <footer class="sheet-footer">
          <p class="sample" id="feelingsWarning" role="status"></p>
          <div class="form-actions">
            <button class="button secondary neutral wide" id="cancelFeelings" type="button">Cancel</button>
            <button class="button neutral wide" id="applyFeelings" type="submit">Save</button>
          </div>
        </footer>
      </form>
    </dialog>`);
  const dialog = document.getElementById("feelings");
  const submit = document.getElementById("applyFeelings");
  const controls = createFeelingControls(document.getElementById("feelingChoices"), onChange);
  const warning = document.getElementById("feelingsWarning");
  const cancel = () => apply(null);
  const cancelDrag = dragSheet(dialog, cancel);
  document.getElementById("cancelFeelings").onclick = cancel;
  dialog.onclick = event => {
    if (event.target === dialog) cancel();
  };
  dialog.oncancel = event => {
    event.preventDefault();
    cancel();
  };
  dialog.onkeydown = event => {
    if (event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      cancel();
    }
    if (event.key === "Enter" && event.repeat) event.preventDefault();
  };
  document.getElementById("feelingsForm").onsubmit = event => {
    event.preventDefault();
    if (dialog.open && !submit.disabled) apply(controls.read());
  };
  return {
    card, cancelDrag,
    get open() { return dialog.open; },
    show(entries, answers, date, standalone) {
      controls.reset(entries, answers);
      document.getElementById("feelingsDate").textContent = date;
      submit.textContent = standalone ? "Save" : "Done";
      dialog.showModal();
      dialog.querySelector(".sheet-scroll").scrollTop = 0;
    },
    refresh(canApply, problem, message) {
      submit.disabled = !canApply(controls.read());
      showWarning(warning, problem);
      if (message) warning.textContent = message;
    },
    close(afterClose) {
      cancelDrag();
      dismiss(dialog);
      if (!afterClose) return;
      if (dialog.open) dialog.addEventListener("close", afterClose, { once: true });
      else afterClose();
    }
  };
}
