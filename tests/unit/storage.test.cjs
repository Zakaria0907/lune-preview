const { test } = require("node:test");
const assert = require("node:assert/strict");
const checkIns = require("../../docs/check-ins.js");
const { localDiary } = require("../../docs/tab-store.js");
const { jan1, empty, full, current, v1, v2, v3, fakeHost } = require("./fixtures.cjs");

test("only a successful commit publishes changes, even if the staged writer escapes", async () => {
  const host = fakeHost(v1), diary = localDiary(host, checkIns, () => jan1);
  const { entries } = diary;
  assert.throws(() => entries.remove(jan1 - 1), TypeError);
  assert.throws(() => entries.save(jan1 - 2, full), TypeError);
  assert.throws(() => entries.toggle([jan1]), TypeError);
  entries.get(jan1).moods.pop();
  let retained;
  assert.equal(await diary.commit(writer => {
    retained = writer;
    return writer.save(jan1, { ...full, time: "Morning" });
  }), true);
  retained.remove(jan1 - 1);
  assert.ok(retained.save(jan1 - 2, current));
  assert.deepEqual(diary.entries.get(jan1 - 1), { ...empty, period: true });
  assert.equal(diary.entries.get(jan1 - 2), undefined);
  assert.equal(await diary.commit(d => d.toggle([jan1 + 1])), true);
  const reopened = localDiary(host, checkIns, () => jan1);
  assert.deepEqual(reopened.entries.get(jan1 - 1), { ...empty, period: true });
  assert.deepEqual(reopened.entries.get(jan1), { ...full, time: "Morning" });
  assert.equal(reopened.entries.get(jan1 - 2), undefined);
});

test("invalid staged output cannot replace the last readable snapshot", async () => {
  const host = fakeHost(v1);
  // Simulate a writer producing a value this version cannot read back.
  const broken = (store, today) => ({ ...checkIns(store, today), save(day) {
    store.write(day, { ...full, pain: "Unknown" });
    return true;
  } });
  const diary = localDiary(host, broken, () => jan1);
  assert.equal(await diary.commit(d => d.save(jan1, full)), "failed");
  assert.equal(host.localStorage.writes, 0);
  assert.equal(host.localStorage.value, v1);
  assert.deepEqual(diary.entries.get(jan1), full);
});

test("missing, denied or revoked locks never publish a late change", async () => {
  const host = fakeHost(v1), locks = host.navigator.locks;
  const open = () => localDiary(host, checkIns, () => jan1);
  const mark = d => d.toggle([jan1]);
  let late;
  for (const request of [
    undefined,
    () => { throw new Error("denied"); },
    (key, options, grant) => grant(null),
    (key, options, grant) => {
      late = grant;
      return Promise.reject(new Error("revoked"));
    }
  ]) {
    locks.request = request;
    assert.equal(await open().commit(mark), request ? "failed" : "locks");
  }
  late({});
  const diary = open();
  locks.request = (key, options, grant) => new Promise(resolve => {
    late = () => resolve(grant({ name: key }));
  });
  let active = true;
  const pending = diary.commit(mark, () => active);
  active = false;
  late();
  assert.equal(await pending, "failed");
  assert.equal(host.localStorage.value, v1);
  assert.equal(host.localStorage.writes, 0);
  assert.deepEqual(diary.entries.get(jan1), full);
});

test("success is visible before the lock request settles", async () => {
  const host = fakeHost(v1);
  let release, visible;
  host.navigator.locks.request = (key, options, grant) => new Promise(resolve => {
    const result = grant({ name: key });
    release = () => resolve(result);
  });
  const diary = localDiary(host, checkIns, () => jan1);
  const pending = diary.commit(d => d.toggle([jan1 + 1]), () => true, () => {
    visible = diary.entries.get(jan1 + 1);
  });
  assert.equal(host.localStorage.writes, 1);
  assert.deepEqual(visible, { ...empty, potential: true });
  release();
  assert.equal(await pending, true);
});

test("recheck expiry and stale bytes immediately before publishing a staged edit", async () => {
  const host = fakeHost(v1), diary = localDiary(host, checkIns, () => jan1);
  let now = 0;
  assert.equal(await diary.commit(d => {
    const changed = d.remove(jan1 - 1);
    now = 300000;
    return changed;
  }, () => now < 300000), "failed");
  assert.equal(await diary.commit(d => {
    host.localStorage.value = v2;
    return d.toggle([jan1]);
  }), "stale");
  assert.equal(host.localStorage.writes, 0);
  assert.equal(host.localStorage.value, v2);
  assert.deepEqual(diary.entries.get(jan1 - 1), { ...empty, period: true });
  assert.deepEqual(diary.entries.get(jan1), full);
});

test("unsupported snapshots block the entire diary; other tabs cannot be overwritten", async () => {
  const row = { period: true, when: null, mood: [], pain: null };
  const snapshot = (version, patch) => JSON.stringify({ version, rows: [[jan1 + 1, { ...row, ...patch }]] });
  const invalidSnapshots = [
    snapshot(6, {}),
    ...[1, 2, 3, 4].flatMap(version => [
      { pain: 1 }, { pain: "Strong" }, { mood: ["Happy", "Tense", "Low"] },
      { mood: ["Sad"] }, { mood: ["Angry"] }, ...["Headache", "Cramps", "Dizziness"].map(id => ({ symptoms: [id] }))
    ].map(patch => snapshot(version, patch))),
    ...[undefined, "None", "Strong", "1", 0, -1, 6, 1.5, false, [], {}].map(pain => snapshot(5, { pain })),
    ...[{ mood: ["Sad", "Sad"] }, { symptoms: ["Dizzy"] }, { unknown: true }].map(patch => snapshot(5, patch)),
    "{", v1.replace('":1,', '":5,'), v1.replace('"period":true', '"potential":true'),
    ...[v1, v2].flatMap(raw => [raw.replace('"Calm"', '"Anxious"'), raw.replace('"Calm"', '"Irritable"'),
      raw.replace('"pain"', '"symptoms":[],"pain"'), raw.replace('"pain"', '"symptoms":["Fatigue"],"pain"')]),
    v3.replace('"Anxious"', '"Nausea"'), v3.replace('"Nausea"', '"Fatigue"'), v3.replace('"Nausea"', '"Low"'),
    v3.replace('["Fatigue"]', 'null'), v3.replace('["Fatigue"]', '"Fatigue"'),
    ...[{ period: true, symptoms: ["Nausea"] }, { potential: true, symptoms: [] }]
      .map(row => JSON.stringify({ version: 3, rows: [[jan1, row]] })),
    ...[{ firstDay: false }, { noticed: "Morning" }, { firstDay: true, noticed: "Late" }, { time: null }, { moods: [] }]
      .map(extra => JSON.stringify({ version: 4, rows: [[jan1, { period: true, when: null, mood: [], pain: null, ...extra }]] })),
    ...[{ potential: false }, { potential: true, period: true }, { potential: true, extra: 1 },
      { period: true, potential: true, when: null, mood: [], pain: null },
      { period: false, potential: false, when: null, mood: [], pain: "None" }]
      .map(row => JSON.stringify({ version: 2, rows: [[jan1, row]] })), v1.replace('{', '{"extra":1,'),
    v1.replace('20454', '20453'), v1.replace('20454', '1.5'), v1.replace('20454', '0,1'),
    v2.replace('"Calm"', '"Happy","Calm"'), v2.replace('"Tense"', '"Angry"'),
    v1.replace('"Evening"', '"Night"'), v1.replace('"pain"', '"extra":1,"pain"')
  ];
  for (const value of invalidSnapshots) {
    const host = fakeHost(v1);
    const old = localDiary(host, checkIns, () => jan1);
    host.localStorage.value = value;
    const blocked = localDiary(host, checkIns, () => jan1);
    assert.equal(blocked.issue, "unsupported");
    assert.equal(blocked.entries.get(jan1 - 1), undefined);
    assert.equal(blocked.entries.get(jan1), undefined);
    assert.equal(await blocked.commit(d => d.save(jan1, full)), "unsupported");
    assert.equal(await old.commit(d => d.remove(jan1)), "stale");
    host.localStorage.value = null;
    assert.equal(await old.commit(d => d.remove(jan1)), "stale");
    assert.equal(host.localStorage.writes, 0);
  }
});

test("failed multi-day writes publish nothing, including on first save", async () => {
  const host = fakeHost();
  const diary = localDiary(host, checkIns, () => jan1);
  const mark = d => d.toggle([jan1 - 1, jan1, jan1 + 1]);
  const storage = host.localStorage;
  const setItem = storage.setItem;
  storage.setItem = () => { throw new Error("quota"); };
  assert.equal(await diary.commit(mark), "failed");
  assert.equal(storage.value, null);
  assert.equal(diary.entries.get(jan1 - 1), undefined);
  assert.equal(diary.entries.get(jan1), undefined);
  assert.equal(diary.entries.get(jan1 + 1), undefined);
  storage.setItem = setItem;
  assert.equal(await diary.commit(mark), true);
  assert.equal(storage.writes, 1);
  assert.equal(diary.entries.get(jan1).period, true);
  assert.equal(diary.entries.get(jan1 + 1).potential, true);
  const stale = localDiary(host, checkIns, () => jan1);
  assert.equal(await diary.commit(mark), true);
  assert.equal(diary.entries.get(jan1), undefined);
  assert.equal(diary.entries.get(jan1 + 1), undefined);
  assert.equal(await stale.commit(mark), "stale");
  assert.equal(stale.entries.get(jan1 + 1).potential, true);
  assert.equal(storage.writes, 2);
  Object.defineProperty(host, "localStorage", { get() { throw new Error("denied"); } });
  assert.equal(await diary.commit(d => d.remove(jan1)), "failed");
  const blocked = localDiary(host, checkIns, () => jan1);
  assert.equal(blocked.issue, "unavailable");
  assert.equal(await blocked.commit(mark), "unavailable");
});
