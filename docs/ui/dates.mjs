// Civil days are whole day numbers, not instants. Only the clock reads local
// fields; all arithmetic and display use UTC so DST never shifts a stored date.
const millisecondsPerDay = 86400000;

export function localDay(now = new Date()) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / millisecondsPerDay;
}

export function monthStart(day, offset = 0) {
  const date = new Date(day * millisecondsPerDay);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1) / millisecondsPerDay;
}

export function yearOf(day) {
  return new Date(day * millisecondsPerDay).getUTCFullYear();
}

export function weekday(day) {
  return (new Date(day * millisecondsPerDay).getUTCDay() + 6) % 7; // Monday is column zero.
}

export function formatDay(day, options) {
  return new Date(day * millisecondsPerDay).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
}

export function fullDate(day) {
  return formatDay(day, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}
