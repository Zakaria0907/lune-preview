const { test } = require("node:test");
const assert = require("node:assert/strict");

test("local civil days and their labels survive leap day and year boundaries", async () => {
  const { localDay, monthStart, weekday, yearOf, fullDate } = await import("../../docs/ui/dates.mjs");
  const leapDay = localDay(new Date(2024, 1, 29, 23, 59));
  assert.equal(fullDate(leapDay), "Thursday, February 29, 2024");
  assert.equal(weekday(leapDay), 3);
  assert.equal(monthStart(leapDay, 1), leapDay + 1);

  const monday = localDay(new Date(2024, 0, 1, 0, 1));
  assert.equal(weekday(monday), 0);
  assert.equal(yearOf(monday - 1), 2023);
  assert.equal(monthStart(monday - 1, 1), monday);
  assert.equal(fullDate(monthStart(monday, -1)), "Friday, December 1, 2023");
});

test("each date stays in its own month and weekday across gaps and a track rebase", async () => {
  const { monthRows } = await import("../../docs/ui/month-rows.mjs");
  const day = Date.UTC(2024, 1, 29) / 86400000;
  const track = monthRows(day, 44, 8);
  const leap = track.forDay(day), march = track.forDay(day + 1);
  assert.equal(leap.first, day - 3); // Monday, February 26
  assert.equal(leap.until, march.first);
  assert.equal(march.first, day + 1);
  assert.equal(march.until, day + 4); // Friday–Sunday
  assert.equal(march.top - leap.top, 52);
  assert.equal(track.nearest(leap.top + 25), leap);
  assert.equal(track.nearest(leap.top + 26), march);

  const far = track.offset(leap, 950);
  const rebased = monthRows(far.first, 44, 8);
  for (let i = -65; i <= 65; i++) {
    const before = track.forDay(far.first + i), after = rebased.forDay(far.first + i);
    assert.equal(before.first, after.first);
    assert.equal(before.top - far.top, after.top - rebased.forDay(far.first).top);
  }
});
