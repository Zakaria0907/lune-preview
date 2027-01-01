"use strict";

// Translate between the published row shape and the model's check-in shape.
// Bare marks stay sparse. A full form retains explicitly unanswered fields.
const tabStore = (rows = new Map()) => {
  function read(day) {
    if (!rows.has(day)) return;
    const row = rows.get(day);
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("Unsupported tab record");

    const count = Object.keys(row).length;
    if (count === 1 && Object.hasOwn(row, "period") && row.period === true) {
      return { period: true, time: null, moods: [], pain: null, symptoms: [] };
    }
    const potential = Object.hasOwn(row, "potential") && row.potential === true;
    if (count === 1 && potential) {
      return { period: false, potential: true, time: null, moods: [], pain: null, symptoms: [] };
    }

    if (!["period", "when", "mood", "pain"].every(key => Object.hasOwn(row, key))) {
      throw new Error("Unsupported tab record");
    }
    const { when, mood, symptoms = [], ...rest } = row;
    // Reject collisions rather than hiding an unknown stored field during translation.
    if (Object.hasOwn(rest, "time") || Object.hasOwn(rest, "moods")) throw new Error("Unsupported tab record");
    return { ...rest, time: when, moods: mood, symptoms };
  }

  function write(day, { period, time, moods, pain, symptoms, potential, firstDay, noticed }) {
    const previous = rows.get(day);
    const bare = (period || potential) && !firstDay && time === null && !moods.length && !symptoms.length && pain === null;
    if (bare && (!previous || !Object.hasOwn(previous, "when"))) {
      rows.set(day, potential ? { potential } : { period });
      return;
    }
    const row = { when: time, period, mood: moods, pain };
    if (symptoms.length) row.symptoms = symptoms;
    if (potential) row.potential = potential;
    if (firstDay) row.firstDay = firstDay;
    if (noticed) row.noticed = noticed;
    rows.set(day, row);
  }

  return { read, write, remove: day => rows.delete(day) };
};

tabStore.version = 5;

const localDiary = (host, checkIns, today) => {
  const key = "loom.check-ins";
  // In-memory rows always carry string IDs. Only v5 snapshot bytes use levels.
  const painIds = ["None", "Mild", "Moderate", "Strong", "Severe"];

  function encode([day, row]) {
    if (!Object.hasOwn(row, "pain") || row.pain === null) return [day, row];
    const level = painIds.indexOf(row.pain) + 1;
    if (!level) throw new Error("Unsupported pain");
    return [day, { ...row, pain: level }];
  }

  function validateHistory(version, row, entry) {
    if (version === 5) return;
    if ((entry.pain !== null && !["None", "Mild", "Moderate", "Severe"].includes(entry.pain)) ||
      entry.moods.length > 2 || entry.moods.some(id => !["Calm", "Happy", "Low", "Tense", "Irritable", "Anxious"].includes(id)) ||
      entry.symptoms.some(id => !["Nausea", "Bloating", "Fatigue"].includes(id))) {
      throw new Error("Unsupported legacy record");
    }
    if (version < 4 && entry.firstDay) throw new Error("Unsupported first day");
    if (version === 1 && entry.potential) throw new Error("Unsupported v1 record");
    if (version < 3 && (Object.hasOwn(row, "symptoms") ||
      entry.moods.some(id => !["Calm", "Happy", "Low", "Tense"].includes(id)))) {
      throw new Error("Unsupported v1/v2 record");
    }
  }

  // Decode original bytes and proposed replacements alike. Only the read side of
  // a detached, fully validated snapshot is ever published to the UI.
  function decode(bytes) {
    const rows = new Map();
    const { get, canSave, plan, times, noticeTimes, moods, pains, symptoms, maxMoods } = checkIns(tabStore(rows), today);
    if (bytes !== null) {
      const data = JSON.parse(bytes);
      if (![1, 2, 3, 4, 5].includes(data.version) || !Array.isArray(data.rows) || Object.keys(data).length !== 2) {
        throw new Error("Unsupported snapshot");
      }
      for (const pair of data.rows) {
        if (!Array.isArray(pair) || pair.length !== 2 || rows.has(pair[0])) throw new Error("Unsupported row");
        const [day, row] = pair;
        if (data.version === 5 && Object.hasOwn(row, "pain") && row.pain !== null) {
          const level = row.pain;
          if (!Number.isInteger(level) || level < 1 || level > painIds.length) throw new Error("Unsupported pain");
          row.pain = painIds[level - 1];
        }
        rows.set(day, row);
        validateHistory(data.version, row, get(day)); // Validate even future dates after a clock rollback.
      }
    }
    const entries = Object.freeze({ get, canSave, plan, times, noticeTimes, moods, pains, symptoms, maxMoods });
    return { rows, entries };
  }

  let snapshot, current, locks;
  let issue = null;
  try {
    snapshot = host.localStorage.getItem(key);
    current = decode(snapshot);
  } catch {
    // An unreadable source blocks all writes. The empty view is for display only.
    issue = snapshot === undefined ? "unavailable" : "unsupported";
    current = decode(null);
  }
  try {
    if (host.navigator.locks?.request) locks = host.navigator.locks;
  } catch {
    locks = null;
  }
  const blocked = issue || (!locks && "locks");

  // A change must return true. A rejected change returns false; storage failures
  // return a warning key. onSaved runs at publication, before the lock settles.
  async function commit(change, active = () => true, onSaved) {
    if (blocked) return blocked;
    let awaitingLock = true;
    let saved = false;

    function publish(lock) {
      if (!awaitingLock || active() !== true || !lock) return "failed";
      awaitingLock = false;
      const storage = host.localStorage;
      if (storage.getItem(key) !== snapshot) return "stale";

      // tabStore replaces rows, never mutates them. Do not publish the staging
      // Map itself: the change callback can retain its writer after returning.
      const staged = new Map(current.rows);
      if (change(checkIns(tabStore(staged), today)) !== true) return false;
      const bytes = JSON.stringify({ version: tabStore.version, rows: [...staged].map(encode) });
      const next = decode(bytes);

      if (active() !== true) return "failed";
      if (storage.getItem(key) !== snapshot) return "stale";
      storage.setItem(key, bytes);
      snapshot = bytes;
      current = next;
      saved = true;
      onSaved?.();
      return true;
    }

    try {
      return await locks.request(key, { ifAvailable: true }, publish);
    } catch {
      // A denied lock, invalid snapshot or failed write must not report success.
      // Conversely, a late error cannot undo a write already made visible.
      return saved || "failed";
    } finally {
      awaitingLock = false;
    }
  }

  return { get entries() { return current.entries; }, issue, blocked, commit };
};

if (typeof module !== "undefined") {
  module.exports = tabStore;
  module.exports.localDiary = localDiary;
}
