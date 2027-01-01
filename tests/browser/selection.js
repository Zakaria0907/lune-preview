runFixture(async ({ win, find, enter }) => {
  const doc = win.document;
  await enter();
  // A Tuesday Dec 31 and Wednesday Jan 1 share a row.
  doc.defaultView.Date = class extends Date {
    constructor(...args) { super(...(args.length ? args : [2025, 0, 22, 12])) }
  };
  find('#today').click();
  const day = n => find(`.day[data-day="${start + n - 1}"]`);
  const dates = selector => Array.from(doc.querySelectorAll(selector), el => Number(el.dataset.day) - start + 1).join();
  function pointer(type, n) {
    const { x, y, width, height } = day(n).getBoundingClientRect();
    day(n).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', isPrimary: true,
      clientX: x + width / 2, clientY: y + height / 2 }));
  }
  function actionRow(primary) {
    const a = find(primary).getBoundingClientRect(), b = find('#selectDays').getBoundingClientRect();
    assert(a.top === b.top && a.height === b.height && a.right < b.left, 'aligned action row');
    assert(Math.abs(a.left + b.right - doc.documentElement.clientWidth) < 1, 'centered actions');
    return a.top;
  }
  await doc.fonts.ready;
  find('#prev').click(); // All dates in the previous month are eligible.
  const start = Number(find(".day:not(.off)").dataset.day);
  day(10).click();
  find('#log').click();
  const details = ['Irritable', 'Anxious', 'Moderate', 'Nausea', 'Bloating', 'Fatigue'];
  for (const value of details) find(`[value="${value}"]`).click();
  await confirmWrite(find('[type=submit]'));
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
  find('#entry .close').click();
  day(10).click();
  find('#log').click();
  assert(details.every(value => find(`[value="${value}"]`).checked), 'existing details');
  find('#entry .close').click();
  find('#selectDays').click();
  day(10).click();
  day(11).click();
  await confirmWrite(find('#mark'));
  day(10).click();
  find('#log').click();
  assert(!find('#period').checked && details.every(value => find(`[value="${value}"]`).checked), 'unmark preserves all details');
  find('#entry .close').click();
  const wheel = find('#wheel');
  wheel.scrollTop += day(31).getBoundingClientRect().height;
  await new Promise(requestAnimationFrame);
  day(31).click();
  find('#log').click();
  const yearEnd = ['Low', 'Anxious', 'None', 'Nausea'];
  for (const value of yearEnd) find(`[value="${value}"]`).click();
  await confirmWrite(find('[type=submit]'));
  pointer('pointerdown', 31);
  await hold();
  pointer('pointerup', 32);
  assert(picks() === '31,32' && dates('.period') === '12', 'new year preview only');
  await confirmWrite(find('#mark'));
  assert(dates('.period') === '12,31,32', 'confirmed across years');
  day(31).click();
  find('#log').click();
  assert(find('#period').checked && yearEnd.every(value => find(`[value="${value}"]`).checked),
    'cross-year paint preserves two moods, explicit No pain and symptoms');
  find('#entry .close').click();
  pointer('pointerdown', 15);
  await hold();
  const box = wheel.getBoundingClientRect();
  const x = day(15).getBoundingClientRect().right - 12;
  const edge = { bubbles: true, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: box.bottom - 1 };
  const outside = { ...edge, clientY: box.bottom + 20 };
  day(15).dispatchEvent(new PointerEvent('pointermove', outside));
  const crossed = picks();
  day(15).dispatchEvent(new PointerEvent('pointermove', { ...outside, clientX: box.left + 15 }));
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  assert(picks() === crossed, 'moving below the wheel cannot paint untouched dates');
  day(15).dispatchEvent(new PointerEvent('pointermove', outside));
  day(15).dispatchEvent(new PointerEvent('pointermove', edge));
  const deadline = performance.now() + 3000;
  while (!day(50)?.matches('[aria-pressed=true]') && performance.now() < deadline) {
    await new Promise(requestAnimationFrame);
  }
  wheel.dispatchEvent(new PointerEvent('pointerup', edge));
  assert(picks().startsWith('15,22,29,36,43,50'), 'stationary edge paints one column across years');
  assert(find('#month').textContent === 'January 2025', 'heading tracks center week');
  assert(!find('.future').disabled, 'future can be selected for a potential mark');
  find('#selectDays').click();
  assert(!day(50).classList.contains('period'), 'edge drag can be cancelled');
  find('#next').click();
  const future = Number(find('.day:not(.off)').dataset.day) - start + 1;
  pointer('pointerdown', future + 4);
  await hold();
  pointer('pointerup', future + 11);
  assert(find('#mark').textContent === 'Mark potential' && !dates('.potential'), 'future hold previews only');
  await confirmWrite(find('#mark'));
  assert(dates('.potential') === [future + 4, future + 11].join() && !dates('.period.future'), 'future drag saves only touched potential dates');
});
