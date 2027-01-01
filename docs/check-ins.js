"use strict";

// The browser loads this as a classic script. Only the model factory is shared.
const checkIns = (() => {
  // Stored IDs outlive changes to the input policy and display labels.
  // "None" is an explicit pain answer; null is not.
  const storedTimes = Object.freeze(["Morning", "Afternoon", "Evening"]);
  const noticeTimes = Object.freeze([...storedTimes, "Night"]);
  const activeMoods = ["Happy", "Calm", "Sad", "Angry", "Anxious"];
  const activeSymptoms = ["Fatigue", "Nausea", "Headache", "Cramps", "Dizziness"];
  const storedMoods = [...activeMoods, "Low", "Tense", "Irritable"];
  const storedSymptoms = [...activeSymptoms, "Bloating"];
  const storedPains = ["None", "Mild", "Moderate", "Strong", "Severe"];
  const legacySymptoms = ["Nausea", "Bloating", "Fatigue"];
  const requiredFields = ["period", "time", "moods", "pain", "symptoms"];

  function civilDay(day) {
    return Number.isInteger(day) && Math.abs(day) <= 100000000;
  }

  function hasDetails(entry) {
    return entry.time !== null || entry.moods.length > 0 || entry.symptoms.length > 0 || entry.pain !== null;
  }

  function validChoices(values, ids, limit = ids.length) {
    return Array.isArray(values) && values.length <= limit && new Set(values).size === values.length &&
      [...values].every(id => ids.includes(id));
  }

  function validEntry(entry, source, legacy) {
    const stored = source === "stored";
    const potential = stored && entry?.potential === true && entry.period === false;
    const firstDay = entry?.period === true && entry.firstDay === true;
    const noticed = firstDay && noticeTimes.includes(entry.noticed);
    // Optional fields count only when their value and companion fields are valid.
    const fieldCount = requiredFields.length + Number(potential) + Number(firstDay) + Number(noticed);
    if (!entry || Object.keys(entry).length !== fieldCount) return false;
    if (!requiredFields.every(key => Object.hasOwn(entry, key))) return false;

    const { period, time, moods, pain } = entry;
    // Cached v4 scripts rely on this validator for both reads and staged writes.
    if (legacy && (pain === "Strong" || !validChoices(moods, ["Calm", "Happy", "Low", "Tense", "Irritable", "Anxious"], 2) ||
      !validChoices(entry.symptoms, legacySymptoms))) return false;
    return typeof period === "boolean" &&
      (time === null || storedTimes.includes(time)) &&
      (pain === null || storedPains.includes(pain)) &&
      validChoices(moods, storedMoods) && validChoices(entry.symptoms, storedSymptoms) &&
      (!stored || potential || period || hasDetails(entry));
  }

  function copy(entry) {
    return { ...entry, moods: [...entry.moods], symptoms: [...entry.symptoms] };
  }

  function sameAnswers(values, saved) {
    return values.length === saved?.length && values.every(id => saved.includes(id));
  }

  // store reads/writes one civil day at a time. today() can change during a session.
  return function checkIns(store, today, policy = {}) {
    // Deferred scripts can come from different releases. Never feed v5 answers
    // to an old classic tab-store, which would publish them as v4.
    const legacy = typeof tabStore !== "undefined" && !tabStore.version;
    const maxMoods = policy.maxMoods ?? (legacy ? 2 : storedMoods.length);
    const times = policy.times ? Object.freeze([...policy.times]) : storedTimes;
    const moods = Object.freeze([...(policy.moods || (legacy ? ["Irritable", "Anxious", "Low"] : activeMoods))]);
    const symptoms = Object.freeze([...(policy.symptoms || (legacy ? legacySymptoms : activeSymptoms))]);
    const pains = Object.freeze([...(policy.pains || (legacy ? ["None", "Moderate", "Severe"] : storedPains))]);

    function writable(day) {
      const now = today();
      return civilDay(day) && civilDay(now) && day <= now;
    }

    // Missing is undefined. An unreadable record must never look like a blank date.
    function get(day) {
      if (!civilDay(day)) throw new RangeError("Invalid civil day");
      const entry = store.read(day);
      if (entry === undefined) return;
      if (!validEntry(entry, "stored", legacy)) throw new Error("Unsupported check-in");
      return copy(entry);
    }

    function prepare(day, draft, clearPotential) {
      if (!writable(day) || !validEntry(draft, "draft", legacy)) return null;
      const previous = get(day);
      const { time, moods: chosen, pain } = draft;
      // Only new choices face today's policy. Preserve the order of unchanged answers.
      if (time !== null && time !== previous?.time && !times.includes(time)) return null;
      if (pain !== null && pain !== previous?.pain && !pains.includes(pain)) return null;
      const sameMoods = sameAnswers(chosen, previous?.moods);
      if (!sameMoods && chosen.length > maxMoods) return null;
      if (chosen.some(id => !moods.includes(id) && !previous?.moods.includes(id))) return null;
      if (draft.symptoms.some(id => !symptoms.includes(id) && !previous?.symptoms.includes(id))) return null;

      if (!draft.period && !hasDetails(draft)) {
        // A bare mark can be switched off. Erasing independent answers requires Delete.
        if (previous?.period && !hasDetails(previous)) return copy(draft);
        if (!previous?.potential) return null;
        if (clearPotential === true) {
          if (hasDetails(previous)) return null;
        } else if (!hasDetails(previous)) return null; // Nothing changed on a bare potential.
      }

      const next = copy(draft);
      if (sameMoods) next.moods = previous.moods;
      if (sameAnswers(draft.symptoms, previous?.symptoms)) next.symptoms = previous.symptoms;
      if (!draft.period && clearPotential !== true && previous?.potential) next.potential = true;
      return next;
    }

    function canSave(day, draft, clearPotential) {
      return prepare(day, draft, clearPotential) !== null;
    }

    function save(day, draft, clearPotential = false) {
      const next = prepare(day, draft, clearPotential);
      if (!next) return false;
      if (!next.period && !next.potential && !hasDetails(next)) return remove(day);
      store.write(day, next);
      return true;
    }

    // Plan and apply use the same rule: any existing mark means unmark, never fill gaps.
    function selection(days) {
      if (typeof days?.[Symbol.iterator] !== "function") return null;
      const dates = [...new Set(days)];
      const now = today();
      if (!dates.length || !civilDay(now) || !dates.every(civilDay)) return null;
      const targets = dates.map(day => ({ day, entry: get(day), future: day > now }));
      // After a clock rollback, protect logged days even if the selection includes other dates.
      if (targets.some(({ future, entry }) => future && entry && (entry.period || hasDetails(entry)))) return null;
      const marked = targets.filter(({ entry }) => entry?.period || entry?.potential);
      const unmark = marked.length > 0;
      const changes = unmark ? marked : targets;
      const potential = changes.filter(({ entry, future }) => unmark ? entry.potential : future).length;
      return { changes, plan: { unmark, period: changes.length - potential, potential } };
    }

    function plan(days) {
      return selection(days)?.plan ?? null;
    }

    function toggle(days) {
      const action = selection(days);
      if (!action) return false;
      const { unmark } = action.plan;
      for (const { day, entry, future } of action.changes) {
        if (unmark && !hasDetails(entry)) {
          store.remove(day);
          continue;
        }
        const next = entry || { time: null, moods: [], pain: null, symptoms: [] };
        next.period = !unmark && !future;
        if (unmark) {
          delete next.potential;
          delete next.firstDay;
          delete next.noticed;
        } else if (future) next.potential = true;
        store.write(day, next);
      }
      return true;
    }

    function remove(day) {
      if (!writable(day) || !get(day)) return false;
      store.remove(day);
      return true;
    }

    return { get, canSave, save, plan, toggle, remove, times, noticeTimes, moods, pains, symptoms, maxMoods };
  };
})();

if (typeof module !== "undefined") module.exports = checkIns;
