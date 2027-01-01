const { test } = require("node:test");
const assert = require("node:assert/strict");
const checkIns = require("../../docs/check-ins.js");
const { localDiary } = require("../../docs/tab-store.js");
const { jan1, empty, full, current, historical, symptomOnly, v1, v2, v3, v4, fakeHost } = require("./fixtures.cjs");

test("a first day needs confirmed bleeding but not a time; no inference across dates", async () => {
  const host = fakeHost(), open = () => localDiary(host, checkIns, () => jan1 + 1);
  const diary = open(), period = { ...empty, period: true }, start = { ...period, firstDay: true };
  assert.deepEqual(diary.entries.noticeTimes, ["Morning", "Afternoon", "Evening", "Night"]);
  for (const bad of [{ ...empty, firstDay: true }, { ...start, firstDay: false }, { ...period, noticed: "Night" },
    { ...start, noticed: null }, { ...start, noticed: "Unknown" }, { ...start, time: "Night" }]) {
    assert.equal(diary.entries.canSave(jan1, bad), false);
  }
  assert.equal(await diary.commit(d => d.save(jan1 + 1, period)), true);
  assert.equal(await diary.commit(d => d.save(jan1, start)), true);
  assert.deepEqual(open().entries.get(jan1), start);
  assert.deepEqual(open().entries.get(jan1 + 1), period);
  assert.equal(open().entries.get(jan1 - 1), undefined);
  for (const noticed of diary.entries.noticeTimes) {
    assert.equal(await diary.commit(d => d.save(jan1, { ...start, noticed })), true);
    assert.deepEqual(open().entries.get(jan1), { ...start, noticed });
  }
  assert.equal(await diary.commit(d => d.save(jan1, empty)), true);
  assert.equal(open().entries.get(jan1), undefined);
  assert.deepEqual(open().entries.get(jan1 + 1), period);
});

test("first notice is separate from v1–v3 time; unmark never removes independent answers", async () => {
  for (const raw of [v1, v2, v3]) {
    const host = fakeHost(raw), open = () => localDiary(host, checkIns, () => jan1 + 2);
    const diary = open(), original = diary.entries.get(jan1);
    const marked = { ...original, period: true, firstDay: true, noticed: "Night" };
    assert.equal(await diary.commit(d => d.save(jan1, marked)), true);
    assert.deepEqual(open().entries.get(jan1), marked);
    const saved = JSON.parse(host.localStorage.value);
    assert.equal(saved.version, 5);
    const version = JSON.parse(raw).version;
    const older = fakeHost(JSON.stringify({ ...saved, version }).replace('"pain":1', '"pain":"None"'));
    assert.equal(localDiary(older, checkIns, () => jan1).issue, "unsupported");
    assert.equal(await diary.commit(d => d.save(jan1, original)), true);
    assert.deepEqual(open().entries.get(jan1), original);
    assert.equal(await diary.commit(d => d.save(jan1, marked)), true);
    assert.equal(await diary.commit(d => d.save(jan1 - 3, { ...empty, period: true, firstDay: true })), true);
    assert.equal(await diary.commit(d => d.toggle([jan1 - 3, jan1])), true);
    assert.equal(open().entries.get(jan1 - 3), undefined);
    assert.deepEqual(open().entries.get(jan1), original);
  }
});

test("v3 choices are independent; tighter inputs preserve saved order in both groups", async () => {
  const host = fakeHost(v3);
  const open = () => localDiary(host, checkIns, () => jan1 + 1);
  const { entries } = open();
  assert.deepEqual(entries.moods, ["Happy", "Calm", "Sad", "Angry", "Anxious"]);
  assert.deepEqual(entries.symptoms, ["Fatigue", "Nausea", "Headache", "Cramps", "Dizziness"]);
  assert.equal(entries.maxMoods, 8);
  assert.throws(() => entries.moods.push("Calm"), TypeError);
  assert.throws(() => entries.symptoms.pop(), TypeError);
  assert.deepEqual(entries.get(jan1), historical);
  assert.deepEqual(entries.get(jan1 + 1), symptomOnly);
  const edit = entries.get(jan1);
  edit.time = "Morning";
  edit.moods.reverse();
  edit.symptoms.reverse();
  assert.deepEqual(entries.get(jan1), historical);
  const tighter = (store, today) => checkIns(store, today, { maxMoods: 1, moods: ["Low"], symptoms: ["Nausea"] });
  const diary = localDiary(host, tighter, () => jan1 + 1);
  assert.equal(diary.entries.canSave(jan1 - 1, symptomOnly), false);
  assert.equal(host.localStorage.writes, 0);
  assert.equal(await diary.commit(d => d.save(jan1, edit)), true);
  assert.deepEqual(open().entries.get(jan1), { ...historical, time: "Morning" });
  assert.deepEqual(open().entries.get(jan1 + 1), symptomOnly);
});

test("v5 levels round-trip through string IDs, distinct from unanswered pain", async () => {
  const host = fakeHost();
  const open = () => localDiary(host, checkIns, () => jan1);
  const pains = ["None", "Mild", "Moderate", "Strong", "Severe"];
  assert.deepEqual(open().entries.pains, pains);
  for (const [level, pain] of [null, ...pains].entries()) {
    const draft = { ...symptomOnly, pain };
    assert.equal(await open().commit(d => d.save(jan1, draft)), true);
    const saved = JSON.parse(host.localStorage.value);
    assert.equal(saved.version, 5);
    assert.equal(saved.rows[0][1].pain, level || null);
    assert.deepEqual(open().entries.get(jan1), draft);
  }
});

test("v3 historical choices coexist with every new answer only until removed", async () => {
  const host = fakeHost(v3);
  const open = () => localDiary(host, checkIns, () => jan1);
  const { moods, symptoms } = open().entries;
  const edit = { ...historical, moods: ["Irritable", ...moods], symptoms: ["Bloating", ...symptoms] };
  assert.equal(open().entries.canSave(jan1 - 1, edit), false);
  assert.equal(await open().commit(d => d.save(jan1, edit)), true);
  assert.deepEqual(open().entries.get(jan1), edit);
  assert.equal(await open().commit(d => d.save(jan1, { ...edit, moods, symptoms })), true);
  assert.equal(open().entries.canSave(jan1, { ...edit, moods }), false);
  assert.equal(open().entries.canSave(jan1, { ...edit, symptoms }), false);
});

test("retired moods can only be kept on their original day, never added back", async () => {
  const host = fakeHost(v2);
  const open = () => localDiary(host, checkIns, () => jan1 + 2);
  const diary = open();
  for (const id of ["Low", "Irritable", "Tense"]) {
    assert.equal(diary.entries.canSave(jan1 - 2, { ...empty, moods: [id] }), false);
  }
  assert.equal(diary.entries.canSave(jan1, { ...empty, moods: ["Tense"] }), false);
  const edit = { ...symptomOnly, moods: ["Tense", "Happy"], pain: "None" };
  assert.equal(await diary.commit(d => d.save(jan1 + 2, edit)), true);
  assert.deepEqual(open().entries.get(jan1 + 2), { ...edit, moods: ["Happy", "Tense"], potential: true });
  assert.equal(await diary.commit(d => d.save(jan1 + 2, { ...edit, moods: ["Happy", "Sad"] })), true);
  assert.equal(open().entries.canSave(jan1 + 2, edit), false);
});

test("stricter new answers never reinterpret v1/v2 history", async () => {
  const stricter = (store, today) => checkIns(store, today, { maxMoods: 1, times: ["Morning"], moods: ["Happy", "Calm"], pains: ["Mild"] });
  for (const raw of [v1, v2]) {
    const host = fakeHost(raw);
    const open = () => localDiary(host, stricter, () => jan1 + 2);
    const diary = open();
    assert.equal(diary.issue, null);
    assert.equal(diary.entries.maxMoods, 1);
    assert.throws(() => diary.entries.moods.push("Low"), TypeError);
    assert.deepEqual(diary.entries.get(jan1), full);
    assert.deepEqual(diary.entries.get(jan1 - 1), { ...empty, period: true });
    for (const patch of [{ moods: ["Calm", "Happy"] }, { moods: ["Low"] }, { time: "Evening" }, { pain: "None" }]) {
      assert.equal(await diary.commit(d => d.save(jan1 - 2, { ...empty, ...patch })), false);
    }
    assert.equal(host.localStorage.writes, 0);
    assert.equal(await diary.commit(d => d.toggle([jan1 - 2])), true);
    assert.equal(JSON.parse(host.localStorage.value).version, 5);
    assert.deepEqual(JSON.parse(host.localStorage.value).rows.slice(0, -1), JSON.parse(raw.replace('"pain":"None"', '"pain":1')).rows);
    assert.equal(await diary.commit(d => d.save(jan1, { ...full, moods: ["Calm", "Low"], time: "Morning" })), true);
    assert.deepEqual(open().entries.get(jan1), { ...full, time: "Morning" });
    if (raw === v2) {
      assert.deepEqual(open().entries.get(jan1 + 1), { ...empty, potential: true });
      assert.deepEqual(open().entries.get(jan1 + 2), { ...empty, potential: true, time: "Afternoon", moods: ["Happy", "Tense"] });
    }
  }
});

test("frozen v1 snapshot survives clock rollback, edits, reopen and deletion", async () => {
  const host = fakeHost(v1);
  const past = localDiary(host, checkIns, () => jan1 - 1);
  assert.deepEqual(past.entries.get(jan1 - 1), { ...empty, period: true });
  assert.deepEqual(past.entries.get(jan1), full);
  assert.equal(await past.commit(d => d.remove(jan1)), false);
  assert.equal(past.entries.plan([jan1 - 2, jan1]), null);
  assert.equal(await past.commit(d => d.toggle([jan1 - 2, jan1])), false);
  assert.equal(host.localStorage.writes, 0);
  const open = () => localDiary(host, checkIns, () => jan1);
  const diary = open();
  assert.equal(await diary.commit(d => d.toggle([jan1, jan1 - 2, jan1 + 1])), true);
  assert.equal(JSON.parse(host.localStorage.value).version, 5);
  assert.deepEqual(open().entries.get(jan1 - 1), { ...empty, period: true });
  assert.deepEqual(open().entries.get(jan1 + 1), { ...empty, potential: true });
  assert.deepEqual(open().entries.get(jan1), { ...full, period: true });
  assert.equal(await diary.commit(d => d.save(jan1 - 2, current)), true);
  assert.deepEqual(open().entries.get(jan1 - 2), current);
  assert.equal(await diary.commit(d => d.remove(jan1 - 2)), true);
  assert.equal(open().entries.get(jan1 - 2), undefined);
  assert.equal(host.localStorage.writes, 3);
});

test("potential survives time and unrelated edits until explicitly confirmed or cleared", async () => {
  const host = fakeHost();
  let today = jan1 - 1;
  const open = () => localDiary(host, checkIns, () => today);
  const diary = open();
  assert.ok(await diary.commit(d => d.toggle([jan1, jan1 + 1, jan1 + 2])));
  assert.equal(diary.entries.canSave(jan1, empty, true), false);
  assert.equal(await diary.commit(d => d.save(jan1, { ...empty, period: true })), false);
  assert.equal(await diary.commit(d => d.remove(jan1)), false);
  today += 10000;
  assert.deepEqual(open().entries.plan([jan1]), { unmark: true, period: 0, potential: 1 });
  assert.equal(diary.entries.canSave(jan1, empty), false);
  assert.ok(await diary.commit(d => d.save(jan1, { ...empty, pain: "None" })));
  assert.ok(await diary.commit(d => d.save(jan1, empty)), "deselect the last detail without removing pink");
  assert.deepEqual(open().entries.get(jan1), { ...empty, potential: true });
  assert.equal(diary.entries.canSave(jan1, empty, true), true);
  assert.ok(await diary.commit(d => d.save(jan1, empty, true)));
  assert.equal(open().entries.get(jan1), undefined);
  assert.equal(diary.entries.canSave(jan1, empty, true), false);
  for (const day of [jan1 + 1, jan1 + 2]) {
    assert.ok(await diary.commit(d => d.save(day, symptomOnly)));
    assert.deepEqual(open().entries.get(day), { ...symptomOnly, potential: true });
    assert.equal(diary.entries.canSave(day, empty, true), false);
  }
  assert.ok(await diary.commit(d => d.save(jan1 + 1, symptomOnly, true)));
  assert.deepEqual(open().entries.get(jan1 + 1), symptomOnly);
  assert.ok(await diary.commit(d => d.save(jan1 + 2, { ...symptomOnly, period: true })));
  assert.deepEqual(open().entries.get(jan1 + 2), { ...symptomOnly, period: true });
});

test("a frozen v4 diary retains previous time, first notice and retired choices on an unrelated write", async () => {
  const host = fakeHost(v4);
  const open = () => localDiary(host, checkIns, () => jan1);
  const diary = open();
  const expected = {
    period: true, firstDay: true, noticed: "Night", time: "Evening",
    moods: ["Calm", "Low"], pain: "Mild", symptoms: ["Fatigue"]
  };
  assert.deepEqual(diary.entries.get(jan1), expected);
  assert.equal(host.localStorage.value, v4);
  assert.equal(host.localStorage.writes, 0);
  assert.equal(await diary.commit(writer => writer.toggle([jan1 - 1])), true);
  const reopened = open().entries;
  assert.deepEqual(reopened.get(jan1), expected);
  assert.deepEqual(reopened.get(jan1 + 1), { ...empty, potential: true });
  assert.deepEqual(reopened.get(jan1 - 1), { ...empty, period: true });
  assert.equal(host.localStorage.writes, 1);
});
