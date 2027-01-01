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
