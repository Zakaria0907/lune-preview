// Previous time-of-day answers and first-notice times have different labels.
export const noticeLabels = {
  Morning: "Morning (7:00)", Afternoon: "Afternoon (13:00)",
  Evening: "Evening (19:00)", Night: "Night (1:00)"
};

export const labels = {
  Morning: "Morning", Afternoon: "Afternoon", Evening: "Evening",
  Irritable: "Irritable", Anxious: "Anxious", Low: "Low", Calm: "Calm", Happy: "Happy", Tense: "Tense",
  Sad: "Sad", Angry: "Angry", Strong: "Strong",
  Headache: "Headache", Cramps: "Cramps", Dizziness: "Dizziness",
  None: "No pain", Mild: "Mild", Moderate: "Moderate", Severe: "Severe",
  Nausea: "Nausea", Bloating: "Bloating", Fatigue: "Fatigue"
};

export function painLabel(id) {
  return id === "None" ? labels[id] : labels[id] + " pain";
}

const warnings = {
  unsupported: "Loom can’t read these saved entries.",
  unavailable: "Browser storage is blocked.",
  locks: "Saving unavailable in this browser.",
  stale: "Not saved · Entries changed elsewhere.",
  failed: "Not saved · Try again."
};

export function showWarning(element, issue) {
  element.toggleAttribute("data-warning", Boolean(issue));
  element.textContent = warnings[issue] || "";
}
