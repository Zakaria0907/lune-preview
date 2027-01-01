import { labels, painLabel } from "./check-in-labels.mjs?v=7ccfa38cfb61";

const artwork = {
  Happy: "meowmoji/meowsmileopenmouth.webp", Calm: "meowmoji/meowuwu.webp", Sad: "meowmoji/meowcry.webp",
  Angry: "meowmoji/meowmad.webp", Anxious: "meowmoji/meownervoussweat.webp",
  Fatigue: "meowmoji/meowsleeping.webp", Nausea: "meowmoji/meownauseated.webp", Headache: "meowmoji/notlikemeowcry.webp",
  Cramps: "meowmoji/meowweary.webp", Dizziness: "meowmoji/meowdizzy.webp"
};

function chips(name, heading, choices, selected) {
  const previous = selected.filter(id => !choices.includes(id));
  function chip(id) {
    const cat = artwork[id];
    return `<label class="chip">
      <input type="checkbox" name="${name}" value="${id}" ${selected.includes(id) ? "checked" : ""}>
      <span>${cat ? `<img alt="" src="${cat}" width="28" height="28">` : ""}${labels[id]}</span>
    </label>`;
  }
  return `<fieldset class="${name}">
    <legend>${heading}</legend>
    <div class="chips">${choices.map(chip).join("")}</div>
    ${previous.length ? `<div class="chips previous">Previously logged ${previous.map(chip).join("")}</div>` : ""}
  </fieldset>`;
}

export function createFeelingControls(container, onChange) {
  let pain;

  function reset(entries, answers) {
    container.innerHTML = `
      <fieldset class="pain">
        <legend id="painTitle">Pain level</legend>
        <div class="pain-caption">
          <span id="painValue" aria-hidden="true"></span>
          <button class="button quiet" id="clearPain" type="button" aria-label="Clear pain level">Clear</button>
        </div>
        <div class="slider">
          <input id="painLevel" aria-labelledby="painTitle" name="pain" type="range" min="1" max="${entries.pains.length}" step="1">
          <span class="track" aria-hidden="true">${entries.pains.map(() => "<i></i>").join("")}</span>
        </div>
      </fieldset>
      ${chips("mood", "Mood", entries.moods, answers.moods)}
      ${chips("symptom", "Symptoms", entries.symptoms, answers.symptoms)}`;

    const slider = container.querySelector("#painLevel");
    const value = container.querySelector("#painValue");
    const clear = container.querySelector("#clearPain");
    function display(id) {
      pain = id;
      slider.value = Math.max(1, entries.pains.indexOf(id) + 1);
      slider.setAttribute("aria-valuetext", id ? painLabel(id) : "Not set");
      slider.parentElement.dataset.level = id ? slider.value : "";
      clear.hidden = !id;
      const word = document.createElement("span");
      word.textContent = id ? labels[id] : "Not set";
      value.replaceChildren(word);
    }
    display(answers.pain);

    function choose(id) {
      if (id === pain) return;
      const previous = value.firstElementChild;
      // Never flash a skipped stop at full opacity during a quick drag.
      previous.style.opacity = getComputedStyle(previous).opacity;
      value.parentElement.querySelector(".outgoing")?.remove();
      previous.className = "outgoing";
      previous.setAttribute("aria-hidden", "true");
      value.before(previous);
      display(id);
      onChange();
    }
    // A native range at its minimum emits no input when that stop is tapped.
    const select = () => choose(entries.pains[slider.valueAsNumber - 1]);
    slider.oninput = slider.onclick = select;
    slider.onpointerup = event => {
      if (event.button === 0 && !pain) select();
    };
    slider.onkeydown = event => {
      if ([" ", "Enter"].includes(event.key)) {
        event.preventDefault();
        if (!event.repeat) select();
      } else if (!pain && ["Home", "ArrowLeft", "ArrowDown", "PageDown"].includes(event.key)) {
        choose(entries.pains[0]);
      }
    };
    clear.onclick = () => {
      slider.focus();
      choose(null);
    };
    container.onchange = event => {
      if (event.target.type === "checkbox") onChange();
    };
  }

  function read() {
    const selected = name => Array.from(container.querySelectorAll(`[name=${name}]:checked`), input => input.value);
    return { moods: selected("mood"), symptoms: selected("symptom"), pain };
  }
  return { reset, read };
}
