import { monthStart, weekday } from "./dates.mjs?v=2841524e4e40";

// Index the native scroll track, not the DOM. Every date belongs to exactly
// one row, including the two partial rows either side of a month break.
export function monthRows(anchor, step, gap) {
  const rows = [], dates = [];
  const start = monthStart(anchor, -200);
  let top = 0;
  for (let offset = -200; offset <= 200; offset++) {
    const end = monthStart(anchor, offset + 1);
    for (let first = monthStart(anchor, offset); first < end;) {
      const until = Math.min(first + 7 - weekday(first), end);
      const row = { first, until, top, index: rows.length };
      rows.push(row);
      for (let day = first; day < until; day++) dates[day - start] = row;
      first = until;
      top += step;
    }
    top += gap;
  }

  function atOrBefore(y) {
    let low = 0, high = rows.length;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (rows[middle].top <= y) low = middle;
      else high = middle;
    }
    return rows[low];
  }

  return {
    height: top - gap,
    forDay: day => dates[day - start],
    offset: (row, count) => rows[row.index + count],
    nearest(y) {
      const row = atOrBefore(y), next = dates[row.until - start];
      return next && next.top - y <= y - row.top ? next : row;
    }
  };
}
