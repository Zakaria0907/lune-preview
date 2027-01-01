import { formatDay, fullDate, monthStart, weekday, yearOf } from "./dates.mjs?v=2841524e4e40";
import { labels, painLabel } from "./check-in-labels.mjs?v=f77fddbc9f60";

export function dayButton(day, gridRow, records) {
  const button = document.createElement("button");
  const entry = records.entries.get(day);
  button.className = "day";
  if (entry?.period) button.classList.add("period");
  else if (entry?.potential) button.classList.add("potential");
  if (day > records.today) button.classList.add("future");
  button.type = "button";
  button.dataset.day = day;
  button.style.gridRow = gridRow;
  button.style.gridColumn = 1 + weekday(day);

  const description = [fullDate(day), labels[entry?.time]?.toLowerCase()];
  if (entry?.period) description.push("period logged");
  else if (entry?.potential) description.push("potential period");
  else if (entry) description.push("check-in");
  button.setAttribute("aria-label", description.filter(Boolean).join(", "));
  if (day === records.today) button.setAttribute("aria-current", "date");

  const start = monthStart(day);
  const boundary = day === start || day + 1 === monthStart(day, 1);
  const label = boundary ? `<small>${formatDay(day, { month: "short" })}</small>` : "";
  button.innerHTML = `<span class="disc">${label}${day - start + 1}</span>`;
  return button;
}

function dayStatus(issue, locked, entry, future) {
  if (issue) return "Unavailable";
  if (locked) return "Check-in not editable yet";
  if (entry?.potential) return "Potential period";
  if (future) return "Upcoming day";
  if (!entry) return "No entry";
  if (entry.period) return "Period";
  return labels[entry.time] || "Check-in";
}

function renderSummary(entry) {
  const summary = document.getElementById("summary");
  const feelings = entry?.moods.map(id => labels[id]) ?? [];
  if (entry?.pain) feelings.push(painLabel(entry.pain));
  const symptoms = entry?.symptoms.map(id => labels[id]) ?? [];
  const count = feelings.length + symptoms.length;
  if (!count) return summary.replaceChildren();
  const pill = document.createElement("span");
  // Four labels fit on the narrowest phone. Keep longer summaries in two intact groups.
  pill.textContent = count > 4
    ? feelings.join(" · ") + "\n" + symptoms.join(" · ")
    : [...feelings, ...symptoms].join(" · ");
  summary.replaceChildren(pill);
}

export function renderDetails(day, month, records, screen) {
  const current = day === records.today;
  const entry = records.entries.get(day);
  const future = day > records.today;
  const locked = future && !records.entries.plan([day]);
  const showYear = yearOf(day) !== yearOf(records.today) || yearOf(day) !== yearOf(month);
  const length = screen.shortDates.matches ? "short" : "long";
  const label = formatDay(day, { month: length, day: "numeric", year: showYear ? "numeric" : undefined });
  const name = current ? "Today" : formatDay(day, { weekday: length });
  document.getElementById("dateTitle").textContent = name + ", " + label;
  document.getElementById("dateInfo").textContent = dayStatus(records.issue, locked, entry, future);
  renderSummary(entry);

  document.getElementById("plus").toggleAttribute("hidden", Boolean(entry) || future);
  document.getElementById("edit").toggleAttribute("hidden", !entry || future);
  const log = document.getElementById("log");
  const action = log.querySelector("span");
  log.disabled = future && (!!records.blocked || locked);
  if (future) {
    action.textContent = locked ? "Unavailable" : entry?.potential ? "Clear potential" : "Mark potential";
    log.removeAttribute("aria-haspopup");
  } else {
    if (entry) action.textContent = screen.shortActions.matches ? "Edit log" : "Edit check-in";
    else action.textContent = current ? "Log today" : "Log day";
    log.setAttribute("aria-haspopup", "dialog");
  }
}

export function renderSelection(count, plan) {
  const mark = document.getElementById("mark");
  if (plan?.unmark) mark.textContent = "Unmark all";
  else if (plan?.potential) mark.textContent = plan.period ? "Mark days" : "Mark potential";
  else mark.textContent = "Mark period";
  document.getElementById("selectDays").querySelector("span").textContent = "Cancel";
  document.getElementById("dateTitle").textContent = count + (count === 1 ? " day selected" : " days selected");
  const info = document.getElementById("dateInfo");
  if (!count) info.textContent = "Tap or hold & drag";
  else if (!plan) info.textContent = "Future check-in not editable yet";
  else {
    const parts = [];
    if (plan.period) parts.push(`${plan.period} period${plan.period === 1 ? "" : " days"}`);
    if (plan.potential) parts.push(`${plan.potential} potential`);
    info.textContent = parts.join(" · ");
  }
}
