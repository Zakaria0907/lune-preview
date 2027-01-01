runFixture(async ({ win, find, pageMonth, closeEntry, enter }) => {
  const doc = win.document;
  await enter();
  let today = [2027, 1, 14, 12];
  doc.defaultView.Date = class extends Date {
    constructor(...args) { super(...(args.length ? args : today)) }
  };
  doc.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  const start = Date.UTC(2024, 11, 1) / 86400000;
  const day = n => find(`.day[data-day="${start + n - 1}"]`);
  const dates = selector => Array.from(doc.querySelectorAll(selector), el => Number(el.dataset.day) - start + 1).join();
  const rect = n => day(n).getBoundingClientRect();
  const centerX = n => rect(n).left + rect(n).width / 2;
  const centerY = n => rect(n).top + rect(n).height / 2;
  function point(type, clientX, clientY) {
    doc.elementFromPoint(clientX, clientY).dispatchEvent(new PointerEvent(type, {
      bubbles: true, pointerType: 'mouse', isPrimary: true, clientX, clientY }));
  }
  const pointer = (type, n) => point(type, centerX(n), centerY(n));
  function actionRow(primary) {
    const a = find(primary).getBoundingClientRect(), b = find('#selectDays').getBoundingClientRect();
    assert(a.top === b.top && a.height === b.height && a.right < b.left, 'aligned action row');
    assert(Math.abs(a.left + b.right - doc.documentElement.clientWidth) < 1, 'centered actions');
    return a.top;
  }
  async function logFeelings(choices, level) {
    find('#logFeelings').click();
    for (const value of choices) find(`[value="${value}"]`).click();
    find('#painLevel').value = level;
    find('#painLevel').dispatchEvent(new win.Event('input'));
    await confirmWrite(find('#applyFeelings'));
    await confirmWrite(find('#logForm [type=submit]'));
  }
  async function verifyFeelings(choices, pain) {
    find('#logFeelings').click();
    assert(choices.every(value => find(`[value="${value}"]`).checked) &&
      doc.querySelectorAll('#feelings input:checked').length === choices.length &&
      find('#painLevel').getAttribute('aria-valuetext') === pain, 'paint preserves exactly the feelings logged');
    await confirmWrite(find('#cancelFeelings'));
    await closeEntry();
  }
  await doc.fonts.ready;
  const wheel = find('#wheel');
  assert(find('.toolbar > #today:only-of-type'), 'Today is the only toolbar button');
  const bounds = wheel.getBoundingClientRect();
  const cell = date => find(`.day[aria-label*="${date}, 2027"]`).getBoundingClientRect();
  const sunday = cell('February 28'), monday = cell('March 1');
  assert(monday.top - sunday.bottom >= 14 && !doc.elementFromPoint(bounds.left + bounds.width / 2,
    (sunday.bottom + monday.top) / 2).closest('button'), 'visible empty gap even between complete weeks');
  // Four February rows, five March rows and the first row of April.
  assert(Math.abs(cell('February 1').top - bounds.top) < 1 && Math.abs(cell('April 1').bottom - bounds.bottom) < 1,
    'ten full rows at 390×844');

  today = [2025, 0, 22, 12];
  doc.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  pageMonth('PageUp'); // All dates in the previous month are eligible.
  const month = () => find('#month').textContent;
  assert(month() === 'December 2024', 'previous month');
  const gap = rect(32).top - rect(31).bottom;
  assert(gap > 0 && gap < rect(31).height, 'narrow gap between Tuesday Dec 31 and Wednesday Jan 1');
  assert(centerX(31) === centerX(24) && centerX(32) === centerX(25), 'split preserves weekday columns');
  assert(Math.abs(rect(1).top - wheel.getBoundingClientRect().top) < 1, 'December starts at top');
  day(10).click();
  find('#log').click();
  const details = ['Angry', 'Anxious', 'Nausea', 'Headache', 'Fatigue'];
  await logFeelings(details, 3);
  const editTop = actionRow('#log');
  const hold = () => new Promise(resolve => setTimeout(resolve, 310));
  const picks = () => dates('.day[aria-pressed=true]');
  pointer('pointerdown', 8);
  await hold();
  pointer('pointermove', 22);
  pointer('pointermove', 15);
  pointer('pointerup', 8);
  assert(picks() === '8,15,22', 'paint and retrace one column');
  assert(!dates('.period'), 'release must not save');
  assert(actionRow('#mark') === editTop, 'selection keeps actions in place');
  pointer('pointerdown', 10);
  await hold();
  pointer('pointerup', 17);
  assert(picks() === '8,10,15,17,22', 'second stroke adds dates');
  day(17).click();
  assert(picks() === '8,10,15,22', 'tap removes one day');
  find('#selectDays').click();
  assert(!dates('.period') && find('#mark').hidden, 'cancel');
  find('#selectDays').click();
  pointer('pointerdown', 8);
  doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  await hold();
  pointer('pointerup', 8);
  assert(find('#mark').hidden, 'Escape cancels pending hold');
  find('#selectDays').click();
  day(8).click();
  day(8).click();
  assert(find('#mark').disabled, 'empty selection');
  day(10).click();
  day(12).click();
  await confirmWrite(find('#mark'));
  assert(dates('.period') === '10,12', 'only confirmed days');
  find('#log').click();
  assert(!find('#choices input:checked'), 'no invented details');
  await verifyFeelings([], 'Not set');
  day(10).click();
  find('#log').click();
  await verifyFeelings(details, 'Moderate pain');
  find('#selectDays').click();
  day(10).click();
  day(11).click();
  await confirmWrite(find('#mark'));
  day(10).click();
  find('#log').click();
  assert(!find('#period').checked, 'unmark removes the period');
  await verifyFeelings(details, 'Moderate pain');
  day(31).click();
  find('#log').click();
  const yearEnd = ['Sad', 'Anxious', 'Nausea'];
  await logFeelings(yearEnd, 1);
  pointer('pointerdown', 31);
  await hold();
  // Cross the trailing Wednesday blank, the gap and the leading Tuesday blank.
  const middle = (rect(31).bottom + rect(32).top) / 2;
  for (const [x, y] of [[centerX(32), centerY(31)], [centerX(32), middle],
    [centerX(31), middle], [centerX(31), centerY(32)]]) {
    assert(!doc.elementFromPoint(x, y).closest('button'), 'month padding has no date button');
    point('pointermove', x, y);
    assert(picks() === '31', 'painting through empty space adds nothing');
  }
  pointer('pointerup', 32);
  assert(picks() === '31,32' && dates('.period') === '12', 'new year preview only');
  await confirmWrite(find('#mark'));
  assert(dates('.period') === '12,31,32', 'confirmed across years');
  day(31).click();
  find('#log').click();
  assert(find('#period').checked, 'cross-year paint marks the period');
  await verifyFeelings(yearEnd, 'No pain');
  // From Jan 19, hold at the top edge until Dec 15 scrolls under the pointer.
  pageMonth('PageDown');
  assert(month() === 'January 2025', 'January at top');
  pointer('pointerdown', 50);
  await hold();
  const box = wheel.getBoundingClientRect();
  const x = centerX(50), outside = box.top - 20, edge = box.top + 1;
  point('pointermove', x, outside);
  point('pointermove', box.left + 15, outside);
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  assert(picks() === '36,43,50', 'moving above the wheel cannot paint untouched dates');
  point('pointermove', x, outside);
  point('pointermove', x, edge);
  await waitFor(() => day(15)?.matches('[aria-pressed=true]'), 'edge scroll to Dec 15');
  point('pointerup', x, edge);
  assert(picks() === '15,22,29,36,43,50', 'stationary edge paints only Sundays across years');
  assert(month() === 'December 2024', 'heading tracks top row, not center week');
  find('#selectDays').click();
  assert(!day(15).matches('.period') && !day(50).matches('.period'), 'edge drag can be cancelled');
  pageMonth('PageDown');
  pageMonth('PageDown');
  assert(month() === 'February 2025', 'navigate from top month');
  const future = 63; // Feb 1
  assert(!day(future).disabled, 'future can be selected for a potential mark');
  pointer('pointerdown', future + 4);
  await hold();
  pointer('pointerup', future + 11);
  assert(find('#mark').textContent === 'Mark potential' && !dates('.potential'), 'future hold previews only');
  await confirmWrite(find('#mark'));
  assert(dates('.potential') === [future + 4, future + 11].join() && !dates('.period.future'), 'future drag saves only touched potential dates');

  // Start the return two rows before a rebase, with today beyond the track.
  function scrollTo(y) {
    wheel.scrollTop = y;
    wheel.dispatchEvent(new win.Event('scroll'));
  }
  scrollTo(wheel.scrollHeight);
  scrollTo(wheel.scrollHeight);
  scrollTo(102 * find('.day').offsetHeight);
  assert(!find('#today').inert, 'Today is available far in the future');
  let previous = Infinity;
  find('#today').click();
  await waitFor(() => {
    const first = Number(find('.day').dataset.day);
    assert(first <= previous, 'return from the future never jumps past today and rolls back');
    previous = first;
    return day(32) && Math.abs(rect(32).top - box.top) < 1 && find('#today').inert;
  }, 'January aligned after returning across a track rebase');

  // The browser can report fractional CSS pixels for a whole number of rows.
  // Keep the scrolled position, not a previously focused, now offscreen day.
  day(53).click();
  const step = rect(53).height;
  scrollTo(wheel.scrollTop + 4 * step);
  assert(!find('#today').inert, 'the focused row has scrolled away');
  wheel.style.height = `${8 * step - 0.02}px`;
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  assert(day(58) && day(93) && Math.abs(rect(58).top - wheel.getBoundingClientRect().top) < 1 &&
    Math.abs(rect(93).bottom - wheel.getBoundingClientRect().bottom) < 1,
    'eight full rows after fractional resize, starting on January 27');
  assert(!find('#today').inert, 'resizing does not jump to an old focus');
});
