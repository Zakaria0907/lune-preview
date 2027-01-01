import { fullDate } from "./dates.mjs?v=2841524e4e40";
import { labels, noticeLabels, painLabel, showWarning } from "./check-in-labels.mjs?v=f77fddbc9f60";

const questions = {
  period: "Do you have your period today?",
  start: "Is this the first day of your period?",
  time: "When did you first notice your period?",
  feelings: "How are you feeling?"
};

// Include retired choices only when saved on this date. IDs come from the
// validated model, never from arbitrary user text.
function options(name, choices, saved) {
  const captions = name === "noticed" ? noticeLabels : labels;
  const answers = Array.isArray(saved) ? saved : saved ? [saved] : [];
  return [...new Set([...choices, ...answers])].map(value => {
    const aria = name === "pain" ? `aria-label="${painLabel(value)}"` : "";
    const checked = answers.includes(value) ? "checked" : "";
    return `<label><input type="checkbox" name="${name}" value="${value}" ${aria} ${checked}><span>${captions[value]}</span></label>`;
  }).join("");
}

function choiceFields(entries, previous) {
  return `
    <fieldset id="noticed"><legend>${questions.time} <small>Optional</small></legend>
      <div class="options">${options("noticed", entries.noticeTimes, previous?.noticed)}</div>
    </fieldset>
    ${previous?.time ? `<fieldset id="when"><legend>Previous time of day <small>Optional</small></legend>
      <div class="options">${options("when", entries.times, previous.time)}</div>
    </fieldset>` : ""}
    <div id="feelings" role="group" aria-label="${questions.feelings}">
      <fieldset><legend>Mood <small>Up to ${entries.maxMoods}</small></legend>
        <div class="options">${options("mood", entries.moods, previous?.moods)}</div>
      </fieldset>
      <fieldset><legend>Pain <small>Pick one or skip</small></legend>
        <div class="options">${options("pain", entries.pains, previous?.pain)}</div>
      </fieldset>
      <fieldset><legend>Symptoms <small>Any that apply</small></legend>
        <div class="options">${options("symptom", entries.symptoms, previous?.symptoms)}</div>
      </fieldset>
    </div>`;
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
  let formDay, problem, confirmingDelete, dismissTimer, lastTap;

  // The form stays attached to the displayed date when the local clock changes.
  const asking = () => ["period", "start", "time"].includes(form.dataset.step);

  function readDraft() {
    const answers = new FormData(form);
    const draft = {
      time: answers.get("when"), period: answers.has("period"), moods: answers.getAll("mood"),
      pain: answers.get("pain"), symptoms: answers.getAll("symptom")
    };
    if (draft.period && answers.has("firstDay")) {
      draft.firstDay = true;
      if (answers.has("noticed")) draft.noticed = answers.get("noticed");
    }
    return draft;
  }

  function limitMoods() {
    const group = byId("feelings");
    const atLimit = group.querySelectorAll("[name=mood]:checked").length >= records.entries.maxMoods;
    for (const mood of group.querySelectorAll("[name=mood]")) mood.disabled = atLimit && !mood.checked;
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
    form.querySelector("[type=submit]").disabled = !!records.blocked ||
      !records.entries.canSave(formDay, readDraft(), clearPotential.checked);
    showWarning(warning, problem);
    const changed = asking() && formDay !== records.today;
    if (asking()) updateQuestions();
    if (changed) warning.textContent = "The date changed. Close and choose the day again.";
    else if (future) warning.textContent = "This date is now in the future. You can’t save it yet.";
  }

  function resetDelete() {
    confirmingDelete = false;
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
    limitMoods();
    refresh();
    dialog.showModal();
  }

  // Count suppressed taps too. A burst must not answer the question that
  // appeared underneath a finger, including after a reduced-motion reveal.
  function rememberTap(event) {
    lastTap = event.detail ? event : null;
  }

  form.addEventListener("click", event => {
    if (!form.dataset.step || !event.detail) return;
    if (lastTap && event.timeStamp - lastTap.timeStamp < 350 &&
      Math.hypot(event.clientX - lastTap.clientX, event.clientY - lastTap.clientY) < 36) {
      event.preventDefault();
      event.stopImmediatePropagation();
      rememberTap(event);
    } else lastTap = asking() ? event : null;
  }, true);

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
      if (button.id === "logFeelings") showStep("feelings");
      return;
    }
    if (step === "start" && button.id === "startYes") return showStep("time");
    const draft = { ...readDraft(), period: true };
    if (step === "time") {
      draft.firstDay = true;
      if (button.dataset.time) draft.noticed = button.dataset.time;
      else if (button.id !== "skip") return;
    } else if (button.id !== "startNo") return;
    writes.persist(writer => writer.save(formDay, draft));
  };

  form.onchange = event => {
    writes.interrupt();
    resetDelete();
    const input = event.target;
    if (input.name === "mood") limitMoods();
    if (input.name === "period" && input.checked) clearPotential.checked = false;
    if (input.name === "clearPotential" && input.checked) period.checked = false;
    if (["pain", "when", "noticed"].includes(input.name) && input.checked) {
      for (const choice of form.querySelectorAll(`[name=${input.name}]`)) {
        if (choice !== input) choice.checked = false;
      }
    }
    refresh();
  };

  form.onsubmit = event => {
    event.preventDefault();
    syncDate();
    if (asking() || form.dataset.step === "done") return;
    const draft = readDraft();
    const clear = clearPotential.checked;
    if (records.entries.canSave(formDay, draft, clear)) writes.persist(writer => writer.save(formDay, draft, clear));
  };

  deleteButton.onclick = () => {
    if (!confirmingDelete) {
      writes.interrupt();
      confirmingDelete = true;
      deleteButton.textContent = "Confirm delete";
      return;
    }
    writes.persist(writer => writer.remove(formDay));
  };

  function finish(issue) {
    problem = issue;
    if (problem) refresh();
    else if (asking()) thankYou("Thank you!");
    else dismiss(dialog);
  }

  return {
    edit, refresh, finish, rememberTap,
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
