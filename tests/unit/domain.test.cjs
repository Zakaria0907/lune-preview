const { test } = require("node:test");
const assert = require("node:assert/strict");
const checkIns = require("../../docs/check-ins.js");
const tabStore = require("../../docs/tab-store.js");
const { jan1, empty, full, current, symptomOnly } = require("./fixtures.cjs");

test("one summary per civil day, independent of labels, DOM and Map", () => {
  const rows = {};
  let today = jan1;
  const diary = checkIns({
    read: day => rows[day],
    write: (day, entry) => rows[day] = entry,
    remove: day => delete rows[day]
  }, () => today);
  const draft = structuredClone(current);
  assert.ok(diary.save(jan1, draft));
  draft.moods.pop();
  draft.symptoms.pop();
  diary.get(jan1).moods.reverse();
  diary.get(jan1).symptoms.reverse();
  assert.deepEqual(rows[jan1], current);
  assert.equal(diary.save(jan1, { ...empty, pain: "No pain" }), false);
  assert.ok(diary.save(jan1, { ...empty, pain: "None" }));
  assert.deepEqual(rows[jan1], { ...empty, pain: "None" });
  today--;
  assert.equal(diary.remove(jan1), false);
  assert.equal(diary.save(jan1, current), false);
  assert.equal(diary.get(jan1).pain, "None");
  today++;
  assert.ok(diary.remove(jan1));
  assert.equal(diary.get(jan1), undefined);
});

test("each nonempty combination of moods, symptoms and pain can stand alone", () => {
  for (const moods of [[], current.moods]) {
    for (const symptoms of [[], current.symptoms]) {
      for (const pain of [null, "None"]) {
        const diary = checkIns(tabStore(), () => jan1);
        const draft = { ...empty, moods, symptoms, pain };
        const answered = !!(moods.length || symptoms.length || pain);
        assert.equal(diary.save(jan1, draft), answered);
        assert.deepEqual(diary.get(jan1), answered ? draft : undefined);
      }
    }
  }
});

test("invalid edits and invalid selections cannot erase or partially write", () => {
  const diary = checkIns(tabStore(), () => jan1);
  assert.ok(diary.save(jan1, current));
  assert.equal(diary.save(jan1, { period: true, time: null, moods: [], pain: null }), false);
  for (const patch of [null, empty, { period: 1 }, { time: "Night" }, { pain: ["None"] }, { pain: "High" }, { pain: 1 },
    { moods: "Low" }, { moods: ["Happy", "Happy"] }, { moods: ["Low", "Irritable", "Anxious"] },
    { symptoms: "Fatigue" }, { symptoms: null }, { symptoms: ["Low"] }, { symptoms: ["Nausea", "Nausea"] },
    { symptoms: Array(1) }, { symptoms: [...current.symptoms, "Fatigue"] },
    { moods: ["Mild"] }, { moods: Array(1) }, { extra: true }, { potential: true }]) {
    assert.equal(diary.save(jan1, patch && { ...current, ...patch }), false);
  }
  for (const day of [jan1 + 1, "1", null, NaN, 0.5, -100000001]) {
    assert.equal(diary.save(day, current), false);
    if (day !== jan1 + 1) assert.equal(diary.toggle([jan1 - 1, day]), false);
    assert.equal(diary.remove(day), false);
  }
  assert.equal(diary.get(jan1 - 1), undefined);
  assert.deepEqual(diary.get(jan1), current);
});

test("published Map shapes round-trip; exact period dates can cross years", () => {
  const details = { when: "Evening", period: false, mood: ["Low", "Calm"], pain: "None" };
  const rows = new Map([
    [jan1 - 3, { period: true }], [jan1 - 2, details],
    [jan1, { when: null, period: true, mood: [], pain: null }],
    [jan1 + 1, { when: "Morning", period: false, mood: [], pain: "Severe" }]
  ]);
  const original = structuredClone(rows);
  const diary = checkIns(tabStore(rows), () => jan1 + 2);
  assert.deepEqual(diary.get(jan1 - 2), full);
  assert.deepEqual(diary.get(jan1 - 3), { ...empty, period: true });
  for (const day of rows.keys()) assert.ok(diary.save(day, diary.get(day)));
  assert.deepEqual(rows, original);
  assert.ok(diary.toggle(new Set([jan1 + 2, jan1 - 2])));
  assert.deepEqual(rows.get(jan1 + 2), { period: true });
  assert.deepEqual(rows.get(jan1 - 2), { ...details, period: true });
  assert.deepEqual(rows.get(jan1), original.get(jan1));
  assert.equal(diary.get(jan1 - 1), undefined);
  assert.deepEqual(rows.get(jan1 + 1), original.get(jan1 + 1));
});

test("unknown records block replacement, deletion and the entire selection", () => {
  const row = { when: null, period: false, mood: [], pain: "Mild" };
  for (const bad of [null, undefined, { period: false }, { ...row, extra: true },
    { ...row, when: "Night" }, { ...row, mood: "Calm" }, { ...row, pain: "Unknown" }]) {
    const rows = new Map([[jan1, bad]]);
    const original = structuredClone(rows);
    const diary = checkIns(tabStore(rows), () => jan1);
    assert.throws(() => diary.get(jan1), /Unsupported/);
    assert.throws(() => diary.save(jan1, full), /Unsupported/);
    assert.throws(() => diary.toggle([jan1 - 1, jan1]), /Unsupported/);
    assert.throws(() => diary.remove(jan1), /Unsupported/);
    assert.deepEqual(rows, original);
  }
});

test("mixed toggles clear only selected marks, preserving details and explicit No pain", () => {
  const diary = checkIns(tabStore(), () => jan1);
  const none = { ...empty, pain: "None" };
  diary.save(jan1, none);
  diary.save(jan1 - 1, symptomOnly);
  diary.save(jan1 - 2, current);
  const days = [jan1 - 1, jan1, jan1, jan1 + 1, jan1 + 3];
  assert.equal(diary.plan([]), null);
  assert.equal(diary.plan([jan1, NaN]), null);
  assert.deepEqual(diary.plan(days), { unmark: false, period: 2, potential: 2 });
  assert.ok(diary.toggle(days));
  assert.deepEqual(diary.get(jan1), { ...none, period: true });
  assert.deepEqual(diary.get(jan1 - 1), { ...symptomOnly, period: true });
  const selected = [jan1 - 2, jan1 - 1, jan1, jan1 + 1, jan1 + 2];
  assert.deepEqual(diary.plan(selected), { unmark: true, period: 2, potential: 1 });
  assert.ok(diary.toggle(selected));
  assert.deepEqual(diary.get(jan1 - 2), current);
  assert.deepEqual(diary.get(jan1 - 1), symptomOnly);
  assert.deepEqual(diary.get(jan1), none);
  assert.equal(diary.save(jan1 - 1, empty), false);
  assert.equal(diary.get(jan1 + 1), undefined);
  assert.equal(diary.get(jan1 + 2), undefined);
  assert.deepEqual(diary.get(jan1 + 3), { ...empty, potential: true });
  assert.ok(diary.toggle([jan1 + 3]));
  assert.equal(diary.get(jan1 + 3), undefined);
});

test("rollback protects logged future data, even alongside a potential", () => {
  let today = jan1 - 1;
  const diary = checkIns(tabStore(), () => today);
  diary.toggle([jan1, jan1 + 1]);
  today = jan1 + 2;
  diary.save(jan1, symptomOnly);
  diary.save(jan1 + 2, { ...empty, period: true });
  today = jan1 - 1;
  for (const day of [jan1, jan1 + 2]) {
    const days = [jan1 + 1, day];
    assert.equal(diary.plan(days), null);
    assert.equal(diary.toggle(days), false);
    assert.deepEqual(diary.get(jan1 + 1), { ...empty, potential: true });
  }
  assert.deepEqual(diary.get(jan1), { ...symptomOnly, potential: true });
  assert.deepEqual(diary.get(jan1 + 2), { ...empty, period: true });
});
