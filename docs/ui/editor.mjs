import { fullDate } from "./dates.mjs?v=2841524e4e40";
import { labels, noticeLabels, showWarning } from "./check-in-labels.mjs?v=7ccfa38cfb61";
import { createFeelings } from "./feelings.mjs?v=9082dc0fd51c";

const questions = {
  period: "Do you have your period today?",
  start: "Is this the first day of your period?",
  time: "When did you first notice your period?"
};

// Include retired choices only when saved on this date. IDs come from the
// validated model, never from arbitrary user text.
function options(name, choices, saved) {
  const captions = name === "noticed" ? noticeLabels : labels;
  const answers = saved ? [saved] : [];
  return [...new Set([...choices, ...answers])].map(value => {
    const checked = answers.includes(value) ? "checked" : "";
    return `<label><input type="checkbox" name="${name}" value="${value}" ${checked}><span>${captions[value]}</span></label>`;
  }).join("");
}

function choiceFields(entries, previous) {
  return `
    <fieldset id="noticed"><legend>${questions.time} <small>Optional</small></legend>
      <div class="options">${options("noticed", entries.noticeTimes, previous?.noticed)}</div>
    </fieldset>
    ${previous?.time ? `<fieldset id="when"><legend>Previous time of day <small>Optional</small></legend>
      <div class="options">${options("when", entries.times, previous.time)}</div>
    </fieldset>` : ""}`;
}

// A cached calendar entry may load the new module without a dismissal handler.
export function createEditor(records, writes, syncDate, dismiss = dialog => dialog.close()) {
  const byId = id => document.getElementById(id);
  const dialog = byId("entry");
  const form = byId("logForm");
  const warning = form.querySelector(".sample");
  const closeButton = form.querySelector(".close");
  const deleteButton = byId("delete");
  const period = byId("period");
  const clearPotential = byId("clearPotential");
  const firstDay = byId("firstDay");
  const quick = byId("quick");
  const saveButton = form.querySelector("[type=submit]");
  const sheet = createFeelings(form, dismiss, () => {
    writes.interrupt();
    refresh();
  }, applyFeelings);
  let formDay, problem, confirmingDelete, confirmingRemoval, dismissTimer, lastTap, feelings;

  // The form stays attached to the displayed date when the local clock changes.
  const asking = () => ["period", "start", "time"].includes(form.dataset.step);

  function readDraft() {
    const answers = new FormData(form);
    const draft = {
      time: answers.get("when"), period: answers.has("period"), ...feelings
    };
    if (draft.period && answers.has("firstDay")) {
      draft.firstDay = true;
      if (answers.has("noticed")) draft.noticed = answers.get("noticed");
    }
    return draft;
  }

  // Never use the last-answer shortcut to erase a mark or a previous time,
  // even if that control has been switched off in the current draft.
  function removingFeelingsOnly(draft) {
    if (draft.period || draft.time || draft.pain || draft.moods.length || draft.symptoms.length) return false;
    const saved = records.entries.get(formDay);
    return saved && !saved.period && !saved.potential && !saved.time;
  }

  const standalone = () => form.dataset.step === "period";
  sheet.card.onclick = () => {
    if (writes.pending || sheet.open || form.dataset.step === "done") return;
    resetDelete();
    sheet.show(records.entries, feelings, byId("logDate").textContent, standalone());
    refresh();
  };
  sheet.card.onkeydown = event => {
    if (event.repeat && event.key === "Enter") event.preventDefault();
  };

  function applyFeelings(answers) {
    if (!answers) {
      writes.discard();
      sheet.close();
      return;
    }
    if (writes.pending) return;
    syncDate();
    if (standalone()) {
      const draft = { ...readDraft(), ...answers };
      if (formDay === records.today && records.entries.canSave(formDay, draft)) {
        writes.persist(writer => writer.save(formDay, draft), byId("applyFeelings"));
      }
    } else {
      // Done edits the existing draft, including a partially answered Yes flow.
      // Only the parent editor's normal completion action can publish it.
      feelings = answers;
      sheet.close();
      refresh();
    }
  }

  function updateQuestions() {
    const { step } = form.dataset;
    byId("startStep").inert = step === "period";
    byId("timeStep").inert = step !== "time";
    for (const button of quick.querySelectorAll("button")) {
      const row = button.closest(".answers");
      button.disabled = formDay !== records.today || (!!row && row.id !== step + "Answers");
    }
    for (const [id, answered] of [["yes", step !== "period"], ["startYes", step === "time"]]) {
      if (answered) byId(id).setAttribute("aria-pressed", "true");
      else byId(id).removeAttribute("aria-pressed");
    }
  }

  function showStep(step, title = questions[step]) {
    problem = null;
    showWarning(warning, null);
    form.dataset.step = step;
    if (asking()) updateQuestions();
    const heading = step === "start" || step === "time" ? byId(step + "Title") : byId("logTitle");
    heading.textContent = title;
    if (dialog.open) heading.focus();
  }

  function thankYou(message) {
    showStep("done", message);
    closeButton.setAttribute("aria-label", "Close");
    dismissTimer = setTimeout(() => dismiss(dialog), 1100);
  }

  function refresh() {
    byId("firstDayOption").hidden = firstDay.disabled = !period.checked;
    const noticed = byId("noticed");
    noticed.hidden = noticed.disabled = !period.checked || !firstDay.checked;
    const future = formDay > records.today;
    deleteButton.disabled = !!records.blocked || future;
    const draft = readDraft();
    saveButton.disabled = !!records.blocked || future ||
      !(records.entries.canSave(formDay, draft, clearPotential.checked) || removingFeelingsOnly(draft));
    showWarning(warning, problem);
    const changed = asking() && formDay !== records.today;
    if (asking()) updateQuestions();
    const message = changed ? "The date changed. Close and choose the day again." :
      future ? "This date is now in the future. You can’t save it yet." : "";
    if (message) warning.textContent = message;
    if (sheet.open) sheet.refresh(answers => !records.blocked && !message &&
      (!standalone() || records.entries.canSave(formDay, { ...draft, ...answers })), problem, message);
  }

  function resetDelete() {
    confirmingDelete = confirmingRemoval = false;
    saveButton.classList.remove("danger");
    saveButton.textContent = "Save check-in";
    deleteButton.textContent = "Delete";
  }

  function edit(day, event) {
    problem = records.blocked;
    formDay = day;
    const previous = records.entries.get(formDay);
    byId("logDate").textContent = fullDate(formDay);
    clearTimeout(dismissTimer);
    rememberTap(event);
    closeButton.setAttribute("aria-label", "Close without saving");
    delete form.dataset.step;
    if (!previous && formDay === records.today && !records.blocked) showStep("period");
    else byId("logTitle").textContent = previous ? "Edit check-in" : "Daily check-in";
    deleteButton.hidden = !previous;
    resetDelete();
    period.checked = Boolean(previous?.period);
    period.nextElementSibling.textContent = previous?.potential ? "Confirm bleeding" : "Period logged";
    firstDay.checked = Boolean(previous?.firstDay);
    byId("clearOption").hidden = !previous?.potential;
    clearPotential.checked = false;
    byId("choices").innerHTML = choiceFields(records.entries, previous);
    feelings = { moods: previous?.moods ?? [], symptoms: previous?.symptoms ?? [], pain: previous?.pain ?? null };
    form.querySelector(".sheet").scrollTop = 0;
    refresh();
    dialog.showModal();
  }

  // Count suppressed taps too. A burst must not answer the question that
  // appeared underneath a finger, including after a reduced-motion reveal.
  function rememberTap(event) {
    lastTap = event.detail ? event : null;
  }

  function repeatsTap(event) {
    return lastTap && event.timeStamp - lastTap.timeStamp < 350 &&
      Math.hypot(event.clientX - lastTap.clientX, event.clientY - lastTap.clientY) < 36;
  }

  function guardBurst(event) {
    if (!event.detail) return;
    if (repeatsTap(event)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      rememberTap(event);
    } else if (event.target.closest("button") || event.target === event.currentTarget) rememberTap(event);
    else lastTap = null; // Repeated chip taps are intentional toggles.
  }
  dialog.addEventListener("click", guardBurst, true);
  const sheetDialog = byId("feelings");
  sheetDialog.addEventListener("click", guardBurst, true);

  // A native range acts on touchstart or mousedown, before a click can be
  // blocked. Suppress the entire second press, including the minimum-stop tap.
  let blockedPress;
  function guardSlider(event) {
    if (event.target.id !== "painLevel") return;
    if (event.type === "pointerdown") blockedPress = repeatsTap(event);
    if (!blockedPress) return;
    // Touch can end without a click; a held mouse can click much later.
    if (event.type !== "touchstart") lastTap = event;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  for (const type of ["pointerdown", "touchstart", "pointerup"]) {
    sheetDialog.addEventListener(type, guardSlider, true);
  }

  byId("quickTimes").innerHTML = records.entries.noticeTimes.map(value =>
    `<button type="button" data-time="${value}">${noticeLabels[value]}</button>`).join("");

  quick.onclick = event => {
    const button = event.target.closest("button");
    if (!button || button.disabled || !asking() || formDay !== records.today) return;
    const { step } = form.dataset;
    if (button.id === "back") {
      writes.interrupt();
      return showStep(step === "time" ? "start" : "period");
    }
    if (writes.pending) return;
    if (step === "period") {
      if (button.id === "no") thankYou("Thank you! Nothing to log.");
      if (button.id === "yes") showStep("start");
      return;
    }
    if (step === "start" && button.id === "startYes") return showStep("time");
    const draft = { ...readDraft(), period: true };
    if (step === "time") {
      draft.firstDay = true;
      if (button.dataset.time) draft.noticed = button.dataset.time;
      else if (button.id !== "skip") return;
    } else if (button.id !== "startNo") return;
    writes.persist(writer => writer.save(formDay, draft), button);
  };

  form.onchange = event => {
    writes.interrupt();
    resetDelete();
    const input = event.target;
    if (input.name === "period" && input.checked) clearPotential.checked = false;
    if (input.name === "clearPotential" && input.checked) period.checked = false;
    if (["when", "noticed"].includes(input.name) && input.checked) {
      for (const choice of form.querySelectorAll(`[name=${input.name}]`)) {
        if (choice !== input) choice.checked = false;
      }
    }
    refresh();
  };

  // Enter on a checkbox can also submit the form implicitly.
  form.onkeydown = event => {
    if (event.repeat && event.key === "Enter") event.preventDefault();
  };

  form.onsubmit = event => {
    event.preventDefault();
    syncDate();
    if (sheet.open || form.dataset.step || saveButton.disabled || writes.pending) return;
    const draft = readDraft();
    if (removingFeelingsOnly(draft)) {
      if (confirmingRemoval) return writes.persist(writer => writer.remove(formDay), saveButton);
      resetDelete();
      confirmingRemoval = true;
      saveButton.classList.add("danger");
      saveButton.textContent = "Confirm removal";
      return;
    }
    const clear = clearPotential.checked;
    if (records.entries.canSave(formDay, draft, clear)) {
      writes.persist(writer => writer.save(formDay, draft, clear), event.submitter ?? saveButton);
    }
  };

  deleteButton.onclick = () => {
    if (!confirmingDelete) {
      writes.interrupt();
      resetDelete();
      confirmingDelete = true;
      deleteButton.textContent = "Confirm delete";
      return;
    }
    writes.persist(writer => writer.remove(formDay), deleteButton);
  };

  function finish(issue) {
    problem = issue;
    if (problem) refresh();
    else if (sheet.open) {
      // A published feelings-only entry is no longer a draft, even during exit.
      dialog.inert = true;
      sheet.close(() => {
        dialog.inert = false;
        dialog.close();
      });
    } else if (asking()) thankYou("Thank you!");
    else dismiss(dialog);
  }

  return {
    edit, refresh, finish, rememberTap, cancelDrag: sheet.cancelDrag,
    discard() {
      clearTimeout(dismissTimer);
      writes.discard();
    },
    // A dismissed draft no longer pins the calendar to yesterday at midnight.
    get open() { return dialog.open && !dialog.inert; },
    get inQuickFlow() { return dialog.open && Boolean(form.dataset.step); },
    get dateAllowsSave() { return asking() ? formDay === records.today : formDay <= records.today; }
  };
}
