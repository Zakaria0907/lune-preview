runFixture(async ({ win, find, click, closeEntry, enter, reopen }) => {
  await enter();
  const save = '[type=submit]';
  const visible = selector => find(selector).getClientRects().length > 0;
  const title = () => find('#logTitle').textContent;
  const options = name => Array.from(win.document.querySelectorAll(`[name=${name}]`), input => input.value).join();
  // Change the local clock and timezone independently, including on existing instants.
  let now = '2026-04-01T03:59:40Z', offset = -4;
  const clock = win.Date = class extends Date {
    constructor(...args) { super(...(args.length ? args : [now])) }
    local() { return new Date(this.getTime() + offset * 3600000) }
    getFullYear() { return this.local().getUTCFullYear() }
    getMonth() { return this.local().getUTCMonth() }
    getDate() { return this.local().getUTCDate() }
  };

  await checkGrowingQuestions();
  await checkFullEditor();
  await checkTodayAnswers();
  await checkRollAndSelection();
  await checkHistoricalAnswers();

  async function finish(button, message = 'Thank you!') {
    await Promise.all([
      confirmWrite(find(button)),
      waitFor(() => find('#entry').open && title() === message, `confirmation before close: ${message}`)
    ]);
  }

  function syncClock() {
    win.document.body.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
  }

  function selectToday() {
    syncClock();
    click(find('#today').inert ? '.day[aria-current=date]' : '#today');
  }

  async function checkGrowingQuestions() {
    selectToday();
    assert(find('#dateTitle').textContent === 'Today, Mar 31', 'Toronto before midnight');
    click('.day[aria-label*="March 30, 2026"]');
    const boundary = find('.day[aria-current=date] .disc:has(small)');
    const dot = win.getComputedStyle(boundary, '::after');
    assert(dot.position === 'static' && parseFloat(dot.height) > 0, 'today dot reserves space below the stacked date');
    selectToday();
    click('#log');
    await Promise.all(find('#entry').getAnimations().map(a => a.finished));
    click('#entry .close');
    now = '2026-04-01T04:00:08Z';
    syncClock();
    await waitFor(() => !find('#entry').open, 'dismissal across midnight');
    assert(find('#dateTitle').textContent === 'Today, Apr 1', 'midnight during exit advances Today');
    click('#log');
    assert(find('#logDate').textContent === 'Wednesday, April 1, 2026', 'new month before next timer');
    const question = 'Do you have your period today?';
    const entry = find('#entry'), start = find('#startStep'), time = find('#timeStep');
    const top = entry.offsetTop, initial = entry.offsetHeight;
    assert(title() === question && visible('#yes') && visible('#no') && start.inert && time.inert &&
      visible('#logFeelings') && !visible('#period') && !visible('#feelings') && !visible(save), 'blank today asks about bleeding');
    click('#yes');
    await Promise.all(start.getAnimations().map(a => a.finished));
    const expanded = entry.offsetHeight;
    assert(title() === question && !start.inert && time.inert && visible('#back') && !visible('#logFeelings') &&
      find('#startTitle:focus')?.textContent === 'Is this the first day of your period?' &&
      find('#yes:disabled[aria-pressed=true]') && find('#no:disabled'), 'ask about first day below the locked answer');
    assert(entry.offsetTop === top && expanded > initial, 'first day grows the card down');
    click('#startYes');
    await Promise.all(time.getAnimations().map(a => a.finished));
    assert(title() === question && !start.inert && !time.inert && visible('#skip') && visible('#quickTimes button') &&
      find('#timeTitle:focus')?.textContent === 'When did you first notice your period?' &&
      find('#startYes:disabled[aria-pressed=true]') && find('#startNo:disabled'), 'ask about time below the locked answers');
    assert(entry.offsetTop === top && entry.offsetHeight > expanded, 'time grows the card down again');
    const locks = win.navigator.locks, request = locks.request;
    let attempts = 0;
    locks.request = async () => {
      attempts++;
      throw new DOMException('Blocked', 'SecurityError');
    };
    click('#skip');
    await new Promise(requestAnimationFrame);
    click('#no');
    click('#startNo');
    assert(find('#entry [data-warning]') && !find('#quick .answers button:enabled') && find('#skip:enabled') &&
      attempts === 1 && localStorage.getItem('loom.check-ins') === null, 'failed save leaves earlier answers locked and time retryable');
    locks.request = request;
    click('#back');
    assert(time.inert && !start.inert && find('#yes:disabled[aria-pressed=true]') &&
      find('#startYes:enabled:not([aria-pressed=true])') && find('#startNo:enabled'), 'back from time resets only first day');
    click('#back');
    assert(start.inert && time.inert && find('#yes:enabled:not([aria-pressed=true])') &&
      find('#no:enabled') && visible('#logFeelings'), 'back from first day resets bleeding');
    click('#yes');
    now = '2026-04-02T04:00:08Z';
    click('#startNo');
    assert(find('#startNo').disabled && find('#entry .sample').textContent && !start.inert && time.inert, 'today changed before answer');
    await closeEntry();
    now = '2026-04-01T04:00:08Z';
    selectToday();
    assert(localStorage.getItem('loom.check-ins') === null, 'back and close discard answers');
    click('#log');
    await finish('#no', 'Thank you! Nothing to log.');
    assert(localStorage.getItem('loom.check-ins') === null && find('#dateInfo').textContent === 'No entry', 'No writes nothing');
  }

  async function checkFullEditor() {
    click('.day[aria-label*="March 31, 2026"]');
    click('#log');
    assert(visible('#period') && find('#logDate').textContent === 'Tuesday, March 31, 2026', 'past day opens full editor');
    assert(!find('input:checked') && find(save).disabled, 'no default time or empty save');
    find('#logForm').requestSubmit();
    assert(find('#entry').open, 'empty submit blocked');
    assert(!find('#when') && find('#firstDayOption').hidden && find('#noticed').hidden, 'no daily time question');
    click('#period');
    assert(!find('#firstDayOption').hidden && !find('#firstDay').checked && find('#noticed').hidden && !find(save).disabled,
      'ordinary period save needs no first day or time');
    click('#firstDay');
    assert(!find('#noticed').hidden && !find('[name=noticed]:checked') && !find(save).disabled, 'first day without time');
    await win.document.fonts.ready;
    const buttons = [...win.document.querySelectorAll('#noticed .options span')];
    assert(buttons.map(b => b.textContent).join() === 'Morning (7:00),Afternoon (13:00),Evening (19:00),Night (1:00)',
      'first-notice labels include the clock examples');
    for (const button of buttons) {
      const text = win.document.createRange();
      text.selectNodeContents(button);
      assert(text.getClientRects().length === 1 && text.getBoundingClientRect().width < button.getBoundingClientRect().width,
        'first-notice label fits on one line at 320px');
    }
    click('[value=Morning]');
    click('[value=Night]');
    assert(!find('[value=Morning]').checked && find('[value=Night]').checked, 'one first-notice time');
    // Native submit bypasses all JS submit handlers. Target only a reserved invalid domain.
    const form = find('#logForm');
    const url = win.location.href;
    form.action = 'https://submit.invalid/';
    const violation = await new Promise(resolve => {
      win.document.addEventListener('securitypolicyviolation', resolve, { once: true });
      setTimeout(resolve, 1500);
      form.submit();
    });
    assert(violation?.effectiveDirective === 'form-action' && violation.disposition === 'enforce',
      'browser blocks an unhandled form submission');
    assert(win.location.href === url && find('#entry').open && find('[value=Night]').checked &&
      localStorage.getItem('loom.check-ins') === null, 'no navigation or write, draft still open');
    form.removeAttribute('action');
    now = '2026-04-02T04:00:08Z';
    win.dispatchEvent(new Event('focus'));
    await enter();
    await confirmWrite(find(save));
    const first = JSON.parse(localStorage.getItem('loom.check-ins')).rows[0][1];
    assert(win.location.href === url && find('#dateInfo').textContent === 'Period' && first.firstDay &&
      first.noticed === 'Night' && first.when === null,
      'handler saves the draft locally to the displayed day without navigating');
    selectToday();
    assert(find('#dateTitle').textContent === 'Today, Apr 2' && find('#dateInfo').textContent === 'No entry', 'new day blank');
    click('.day[aria-label*="March 31, 2026"]');
    click('#log');
    assert(find('#firstDay').checked && find('[value=Night]').checked && !find('#when'), 'saved first day');
    click('[value=Night]');
    await confirmWrite(find(save));
    click('#log');
    assert(find('#firstDay').checked && !find('[name=noticed]:checked'), 'cleared time keeps first day');
    click('[value=Afternoon]');
    click('#firstDay');
    assert(find('#noticed').hidden, 'no question on an ordinary day');
    await confirmWrite(find(save));
    click('#log');
    assert(find('#period').checked && !find('#firstDay').checked && !find('[name=noticed]:checked'), 'no hidden start saved');
    click('#firstDay');
    click('[value=Evening]');
    click('#period');
    click('[value=None]');
    await confirmWrite(find(save));
    const summary = find('#summary');
    assert(summary.textContent === 'No pain', 'explicit no pain');
    await Promise.all(summary.firstChild.getAnimations().map(a => a.finished));
    click('#selectDays');
    assert(!summary.textContent, 'selection clears the live summary immediately');
    const reduced = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    assert(reduced ? !summary.firstChild : summary.offsetHeight > 0, 'only the empty shape animates out');
    click('#selectDays');
    await Promise.all(summary.firstChild.getAnimations().map(a => a.finished));
    assert(summary.textContent === 'No pain' && summary.childElementCount === 1, 'rapid return keeps the restored summary');
    click('#log');
    assert(!find('#period').checked && !find('#firstDay').checked && !find('[name=noticed]:checked'), 'unmark clears start');
    click('[value=None]');
    assert(find(save).disabled, 'clearing final independent choice cannot save');
    click('#delete');
    assert(find('#entry').open, 'delete requires confirmation');
    await confirmWrite(find('#delete'));
    assert(find('#dateInfo').textContent === 'No entry', 'confirmed deletion');
    click('#log');
    assert(options('mood') === 'Irritable,Anxious,Low' && options('pain') === 'None,Moderate,Severe' &&
      options('symptom') === 'Nausea,Bloating,Fatigue',
      'only current choices offered for new entries');
    const painCells = Array.from(win.document.querySelectorAll('[name=pain]+span'), cell => cell.getBoundingClientRect());
    assert(painCells.every(cell => cell.top === painCells[0].top && Math.abs(cell.width - painCells[0].width) < 1 &&
      Math.abs(cell.height - find('[name=mood]+span').getBoundingClientRect().height) < 1), 'three equal pain choices in one row');
    click('[value=Nausea]');
    assert(!find(save).disabled, 'symptom alone is enough');
    click('[value=Nausea]');
    assert(find(save).disabled, 'tap again clears the last symptom');
    click('[value=Nausea]');
    await confirmWrite(find(save));
    assert(find('#summary').textContent === 'Nausea', 'no inferred mood or pain');
    click('#log');
    assert(find('[value=Nausea]').checked && !find('[name=pain]:checked') && !find('#period').checked, 'symptom-only edit');
    click('[value=Low]');
    click('[value=Anxious]');
    assert(find('[value=Irritable]').disabled, 'two moods at most');
    click('[value=Low]');
    click('[value=Irritable]');
    click('[value=None]');
    click('[value=Severe]');
    assert(!find('[value=None]').checked, 'severity replaces No pain');
    click('[value=Severe]');
    assert(!find('[name=pain]:checked'), 'tap again leaves pain unanswered');
    click('[value=Moderate]');
    click('[value=Bloating]');
    click('[value=Fatigue]');
    await confirmWrite(find(save));
    const maximum = ['Irritable', 'Anxious', 'Moderate pain', 'Nausea', 'Bloating', 'Fatigue'];
    assert(maximum.every(label => find('#summary').textContent.includes(label)), 'summary includes every saved answer');
    const viewBottom = find('.calendar-view').getBoundingClientRect().bottom;
    assert(find('#log').getBoundingClientRect().bottom + 6 <= viewBottom && find('#summary').getBoundingClientRect().top >= viewBottom,
      'compact view leaves room for the 3px keyboard outline and its 3px offset above the summary');
    // March's final row is at the top after editing March 31.
    click('#next');
    click('#prev');
    click('#selectDays');
    click('#next');
    assert(find('.day[tabindex="0"]')?.matches(':enabled[aria-current=date]'), 'Tab reaches today during selection');
    click('#selectDays');
  }

  async function checkTodayAnswers() {
    // Start each route on a fresh today, then reopen the saved day in the full editor.
    for (const [day, answer] of [[2, '#startNo'], [3, '#skip'], [4, '#quickTimes button[data-time=Morning]']]) {
      now = `2026-04-0${day}T12:00:00Z`;
      selectToday();
      click('#log');
      click('#yes');
      if (answer !== '#startNo') click('#startYes');
      await finish(answer);
      click('#log');
      assert(visible('#period') && find('#period').checked && find('#firstDay').checked === (answer !== '#startNo') &&
        find('[name=noticed]:checked')?.value === (day === 4 ? 'Morning' : undefined), 'saved period details for ' + answer);
      await closeEntry();
    }
    now = '2026-04-05T12:00:00Z';
    selectToday();
    click('#log');
    click('#logFeelings');
    assert(visible('#feelings') && !find('#period').getClientRects().length && find(save).disabled, 'feelings only');
    click('[value=Fatigue]');
    await confirmWrite(find(save));
    click('#log');
    assert(visible('#period') && !find('#period').checked && find('[value=Fatigue]').checked, 'feelings save without bleeding');
    await closeEntry();
  }

  async function checkRollAndSelection() {
    click('.day[aria-label*="April 1, 2026"]');
    const pill = find('#today');
    assert(pill.inert, 'choosing another day does not reveal Today while the dot is visible');
    async function rollToMay() {
      const wheel = find('#wheel');
      const top = () => find('.day[aria-label*="May 1, 2026"]').getBoundingClientRect().top -
        wheel.getBoundingClientRect().top;
      const start = top(), deadline = performance.now() + 1500;
      assert(start > 0 && find('#month').textContent === 'April 2026', 'starting in April');
      syncClock();
      assert(!pill.inert && pill.textContent === 'Click to go today', 'pill appears when today is outside the wheel');
      click('#today');
      if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        assert(Math.abs(top()) <= 1, 'Today aligns immediately with reduced motion');
      } else {
        let moved = false, aligned = 0;
        while (aligned < 2 && performance.now() < deadline) {
          await new Promise(requestAnimationFrame);
          const y = top();
          if (y > 1 && y < start - 1) moved = true;
          aligned = Math.abs(y) <= 1 ? aligned + 1 : 0;
        }
        assert(moved, 'Today rolls through an intermediate position');
        assert(aligned === 2, 'Today settles on the first row of May');
      }
      assert(pill.inert && find('#month').textContent === 'May 2026', 'Today shows May and withdraws the pill');
    }
    now = '2026-05-10T12:00:00Z';
    offset = 2;
    await rollToMay();
    assert(find('.day[aria-label*="May 10, 2026"][aria-current=date][aria-pressed=true]'), 'Today selects May 10');
    click('#selectDays');
    assert(!find('.demo').textContent && !find('#entry .sample').textContent, 'status slots start empty');
    click('.day[aria-label*="May 7, 2026"]');
    click('.day[aria-label*="May 9, 2026"]');
    click('#prev');
    await rollToMay();
    assert(find('.day[aria-label*="May 7, 2026"][aria-pressed=true]') &&
      find('.day[aria-label*="May 9, 2026"][aria-pressed=true]') &&
      find('.day[aria-current=date][aria-pressed=false]'), 'Today keeps both picks without adding today');
    assert(find('.day[aria-label*="May 11, 2026"]:enabled'), 'future days can be picked');
    await confirmWrite(find('#mark'));
    assert(find('#dateInfo').textContent === 'Period', 'no inferred cycle for logged day');
    selectToday();
    offset = 1;
    win.document.dispatchEvent(new Event('visibilitychange'));
    await enter();
    selectToday();
    assert(find('#dateInfo').textContent === 'No entry' && !find('[aria-current]').classList.contains('future'), 'Paris to London');
    click('#log');
    click('#logFeelings');
    click('[value=Nausea]');
    assert(!find(save).disabled, 'valid draft before clock rollback');
    now = '2026-05-09T20:00:00Z';
    win.dispatchEvent(new Event('pageshow'));
    await enter();
    assert(find(save).disabled, 'future form blocked');
    find('#logForm').requestSubmit();
    assert(find('#entry').open, 'future submit blocked');
    await closeEntry();
    selectToday();
    assert(find('#dateInfo').textContent === 'Period', 'stored day stable across clock changes');
    await reopen('next');
    win.Date = clock;
    await enter();
    selectToday();
    assert(find('#dateInfo').textContent === 'Period' && win.document.querySelectorAll('.day.period').length === 2,
      'reopen with a new URL version keeps exactly the two saved days');
    const may = n => `.day[aria-label*="May ${n}, 2026"]`;
    click('#selectDays');
    click(may(8));
    click(may(11));
    assert(find('#mark').textContent === 'Mark days' && find('#dateInfo').textContent === '1 period · 1 potential', 'mixed preview');
    await confirmWrite(find('#mark'));
    assert(find(may(8) + '.period') && find(may(11) + '.potential:not(.period)'), 'one save, separate marks');
    click('#selectDays');
    click(may(8));
    click(may(11));
    click(may(12));
    assert(find('#mark').textContent === 'Unmark all', 'any mark switches the action');
    await confirmWrite(find('#mark'));
    assert(!find(may(8) + '.period') && !find('.potential') && find(may(9) + '.period'), 'only selected marks cleared');
    click(may(10));
    click('#log');
    await waitFor(() => find(may(10) + '.potential'), 'single future mark');
    assert(!find('#entry').open && find('#log span').textContent === 'Clear potential', 'single future action');
    const before = localStorage.getItem('loom.check-ins');
    click('#selectDays');
    click(may(8));
    click(may(11));
    let grant;
    win.navigator.locks.request = (name, options, callback) => new Promise(resolve => { grant = () => resolve(callback({ name })) });
    click('#mark');
    now = '2026-05-11T00:01:00Z';
    grant();
    assert(!find('#mark').hidden && find('.day[aria-label*="May 8, 2026"][aria-pressed=true]') &&
      find('.demo[data-warning]') && localStorage.getItem('loom.check-ins') === before,
      'midnight while waiting to save keeps the selection and shows a warning');
    assert(find('#mark').textContent === 'Mark period' && find(may(10) + '.potential'), 'refresh the preview, never auto-confirm');
    click('#selectDays');
    click(may(10));
    click('#log');
    assert(visible('#period') && !find('#clearOption').hidden && !find('#period').checked, 'manual decision after the day passes');
    await Promise.all(find('#entry').getAnimations().map(a => a.finished));
    click('[value=None]');
    grant = null;
    click(save);
    assert(grant, 'save waiting for a lock before dismissal');
    click('#entry .close');
    grant(); // The queued write must already be canceled, even mid-exit.
    grant = null;
    if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      assert(!find('#entry').open, 'reduced motion closes immediately');
    } else {
      assert(find('#entry:modal'), 'entry stays modal during exit');
      find('#logForm').requestSubmit();
      click('#selectDays');
      assert(!grant && find('#mark').hidden, 'no new write or tap-through during exit');
      await waitFor(() => !find('#entry').open, 'entry exit');
    }
    assert(localStorage.getItem('loom.check-ins') === before, 'closing cancels the queued save');
    click('#log');
    assert(find('#entry:modal') && !find('[name=pain]:checked'), 'reopen without the discarded answer');
    await waitFor(() => win.getComputedStyle(find('#entry')).opacity === '1', 'reopened editor becomes visible');
    click('[value=None]');
    click(save);
    grant();
    win.dispatchEvent(new Event('pagehide'));
    assert(!find('#entry').open && !find('.demo[data-warning]'), 'switch immediately after write cannot undo success');
    await enter();
    assert(find(may(10) + '.potential') && find('#summary').textContent === 'No pain', 'unrelated check-in keeps pink');
    click('#log');
    click('#clearPotential');
    click('#period');
    assert(!find('#clearPotential').checked, 'confirm and clear are exclusive');
    click(save);
    grant();
    assert(find(may(10) + '.period:not(.potential)') && find('#summary').textContent === 'No pain', 'manual confirmation keeps details');
    await waitFor(() => !find('#entry').open, 'manual confirmation to close');
    click('#selectDays');
    click(may(12));
    const space = repeat => find('#mark').dispatchEvent(new win.KeyboardEvent('keydown', { key: ' ', bubbles: true, repeat }));
    grant = null;
    space(false);
    now = '2026-05-12T00:01:00Z';
    space(true);
    space(true);
    click('#mark');
    assert(!grant && find('#mark').textContent === 'Mark period', 'held Space cannot approve a different action after midnight');
  }

  async function checkHistoricalAnswers() {
    // A v1 record can predate today's checkbox order. Changing time alone must not rewrite answers.
    const v1 = '{"version":1,"rows":[[20453,{"period":true}],[20454,{"when":"Evening","period":false,"mood":["Calm","Low"],"pain":"Mild"}]]}';
    localStorage.setItem('loom.check-ins', v1);
    await reopen('historical');
    now = '2026-01-01T12:00:00Z';
    win.Date = clock;
    await enter();
    selectToday();
    click('#log');
    assert(find('#when [value=Evening]').checked && find('#when [value=Evening]+span').textContent === 'Evening' &&
      find('#noticed').hidden, 'previous time stays separate');
    click('#when [value=Morning]');
    assert(localStorage.getItem('loom.check-ins') === v1, 'no writes on open or draft');
    assert(new win.FormData(find('#logForm')).getAll('mood').join() === 'Low,Calm', 'form order differs');
    await confirmWrite(find(save));
    const edited = JSON.parse(localStorage.getItem('loom.check-ins')).rows[1][1];
    assert(edited.when === 'Morning' && edited.mood.join() === 'Calm,Low' && edited.pain === 'Mild', 'time edit preserves prior answers');
    click('#log');
    assert(find('[value=Mild]').checked, 'saved Mild still visible');
    click('[value=Mild]');
    assert(!find('[name=pain]:checked'), 'historical Mild can be cleared');
    assert(find('[value=Calm]').checked && !find('[value=Happy]') && find('[value=Irritable]').disabled,
      'only saved legacy moods appear, and count toward the limit');
    click('[value=Calm]');
    click('[value=Irritable]');
    await confirmWrite(find(save));
    click('#log');
    assert(!find('[value=Calm]') && find('[value=Irritable]').checked && find('[value=Low]').checked, 'intentional replacement only');
    assert(options('pain') === 'None,Moderate,Severe' && !find('[name=pain]:checked'), 'cleared Mild stays retired');
    click('#period');
    click('#firstDay');
    click('#noticed [value=Night]');
    await confirmWrite(find(save));
    click('#log');
    assert(find('#when [value=Morning]').checked && find('#noticed [value=Night]').checked, 'separate answers survive');
    await closeEntry();
    click('#selectDays');
    click('[data-day="20454"]');
    await confirmWrite(find('#mark'));
    click('#log');
    assert(!find('#firstDay').checked && !find('[name=noticed]:checked') && find('#when [value=Morning]').checked,
      'bulk unmark clears first notice but not previous time');
    await closeEntry();
    click('[data-day="20452"]');
    click('#log');
    for (const name of ['mood', 'pain', 'symptom']) {
      const [only, ...others] = win.document.querySelectorAll(`#choices [name=${name}]`);
      for (const input of others) input.remove();
      only.click();
      assert(!find(save).disabled, `single ${name} option can be selected`);
      only.click();
      assert(find(save).disabled, `single ${name} option can be cleared`);
    }
  }
});
