runFixture(async ({ win, find, click, pageMonth, closeEntry, enter, reopen }) => {
  await enter();
  const save = '#logForm [type=submit]';
  const visible = selector => find(selector).getClientRects().length > 0;
  const title = () => find('#logTitle').textContent;
  const options = name => Array.from(win.document.querySelectorAll(`[name=${name}]`), input => input.value).join();
  const pain = () => find('#painLevel').getAttribute('aria-valuetext');
  const snapshot = () => localStorage.getItem('loom.check-ins');

  function openFeelings(action = 'Done') {
    assert(visible('#logFeelings'), 'daily editor offers feelings');
    click('#logFeelings');
    assert(find('#entry:modal') && find('#feelings:modal') && find('#feelingsDate').textContent === find('#logDate').textContent &&
      find('#applyFeelings').textContent === action, `feelings sheet for the same day offers ${action}`);
  }

  function setPain(level) {
    const slider = find('#painLevel');
    slider.value = level;
    slider.dispatchEvent(new win.Event('input', { bubbles: true }));
  }

  async function done() {
    const before = snapshot();
    click('#applyFeelings');
    await waitFor(() => !find('#feelings').open, 'Done closes the feelings sheet');
    assert(find('#entry:modal') && snapshot() === before, 'Done updates only the daily draft');
  }

  async function cancelFeelings(method = 'Cancel') {
    if (method === 'Escape') {
      find('#painLevel').dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    } else click(method === 'backdrop' ? '#feelings' : '#cancelFeelings');
    await waitFor(() => !find('#feelings').open, method + ' closes the subdraft');
    assert(find('#entry:modal'), 'cancel keeps daily editor open');
  }

  // Change the local clock and timezone independently, including on existing instants.
  let now = '2026-04-01T03:59:40Z', offset = -4;
  const clock = win.Date = class extends Date {
    constructor(...args) { super(...(args.length ? args : [now])) }
    local() { return new Date(this.getTime() + offset * 3600000) }
    getFullYear() { return this.local().getUTCFullYear() }
    getMonth() { return this.local().getUTCMonth() }
    getDate() { return this.local().getUTCDate() }
  };

  await win.document.fonts.ready;
  click('#guide');
  checkActions();
  click('#done');
  await waitFor(() => !find('#about').open, 'guide to close');
  await checkGrowingQuestions();
  await checkFullEditor();
  await checkTodayAnswers();
  await checkRollAndSelection();
  await checkHistoricalAnswers();

  function checkNeutral(element, danger = false) {
    const style = win.getComputedStyle(element);
    const channels = style.backgroundColor.match(/\d+/g).map(Number);
    assert(channels.length === 3 && Math.min(...channels) >= 190 && Math.max(...channels) - Math.min(...channels) <= 20 &&
      style.color === (danger ? 'rgb(148, 32, 61)' : win.getComputedStyle(win.document.body).color), `light neutral fill and dark text: ${element.textContent}`);
  }

  function checkActions() {
    const reference = win.getComputedStyle(find('#log'));
    checkNeutral(find('#today'));
    for (const button of win.document.querySelectorAll('button:not(.day, #today, #reveal)')) {
      if (!button.offsetHeight || button.closest('[inert]')) continue;
      const label = button.textContent.trim();
      const icons = [...button.querySelectorAll('svg')].filter(icon => icon.getClientRects().length);
      const name = label || button.getAttribute('aria-label');
      const style = win.getComputedStyle(button);
      assert(name && button.offsetHeight === 44, `44px named target: ${name}`);
      if (!label) {
        assert(icons.length === 1 && button.offsetWidth === 44 && style.backgroundColor === 'rgba(0, 0, 0, 0)' &&
          style.borderWidth === '0px' && style.boxShadow === 'none', `free-standing icon: ${name}`);
      } else if (icons.length) {
        const range = win.document.createRange();
        range.selectNodeContents(button);
        range.setEndBefore(icons[0]);
        assert(icons.length === 1 && range.toString().trim() === label, `text before icon: ${name}`);
      }
      if (label && !button.closest('.answers, #quickTimes')) {
        if (!button.matches('.quiet')) checkNeutral(button, button.matches('.danger'));
        for (const key of ['fontSize', 'fontWeight', 'padding', 'gap', 'borderRadius']) {
          assert(style[key] === reference[key], `consistent ${key}: ${name}`);
        }
      }
    }
  }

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
    assert(!visible('#logFeelings'), 'no feelings card on the calendar');
    click('#log');
    await Promise.all(find('#entry').getAnimations().map(a => a.finished));
    click('#entry .close');
    now = '2026-04-01T04:00:08Z';
    syncClock();
    await waitFor(() => !find('#entry').open, 'dismissal across midnight');
    assert(find('#dateTitle').textContent === 'Today, Apr 1', 'midnight during exit advances Today');
    click('#log');
    assert(find('#logDate').textContent === 'Wednesday, April 1, 2026', 'new month before next timer');
    checkNeutral(find('.day[aria-pressed=true] .disc'));
    const question = 'Do you have your period today?';
    const entry = find('#entry'), start = find('#startStep'), time = find('#timeStep');
    const top = entry.offsetTop, initial = entry.offsetHeight;
    assert(title() === question && visible('#yes') && visible('#no') && start.inert && time.inert &&
      visible('#logFeelings') && !visible('#period') && !visible('#feelings') && !visible(save), 'blank today asks about bleeding');
    click('#yes');
    await Promise.all(start.getAnimations().map(a => a.finished));
    const expanded = entry.offsetHeight;
    assert(title() === question && !start.inert && time.inert && visible('#back') && visible('#logFeelings') &&
      find('#startTitle:focus')?.textContent === 'Is this the first day of your period?' &&
      find('#yes:disabled[aria-pressed=true]') && find('#no:disabled'), 'ask about first day below the locked answer');
    assert(entry.offsetTop === top && expanded > initial, 'first day grows the card down');
    click('#startYes');
    await Promise.all(time.getAnimations().map(a => a.finished));
    assert(title() === question && !start.inert && !time.inert && visible('#logFeelings') && visible('#skip') && visible('#quickTimes button') &&
      find('#timeTitle:focus')?.textContent === 'When did you first notice your period?' &&
      find('#startYes:disabled[aria-pressed=true]') && find('#startNo:disabled'), 'ask about time below the locked answers');
    assert(entry.offsetTop === top && entry.offsetHeight > expanded, 'time grows the card down again');
    const sheet = find('#logForm > .sheet');
    const card = find('#logFeelings');
    const pinned = card.getBoundingClientRect().top;
    sheet.scrollTop = sheet.scrollHeight;
    assert(card.getBoundingClientRect().top === pinned && card.getBoundingClientRect().bottom <= win.innerHeight &&
      pinned >= sheet.getBoundingClientRect().bottom - 1, 'feelings card stays below the scrolling questions');
    checkActions();
    assert(find('#yes span').offsetHeight === 32, 'slim face inside the full answer target');
    const locks = win.navigator.locks, request = locks.request;
    let attempts = 0;
    locks.request = async () => {
      attempts++;
      throw new DOMException('Blocked', 'SecurityError');
    };
    click('#skip');
    assert(find('#skip[aria-busy=true]'), 'Skip is busy while requesting the lock');
    await new Promise(requestAnimationFrame);
    assert(!find('#skip[aria-busy]'), 'failed save clears Skip busy state');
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
    assert(!find('#logForm input:checked') && find(save).disabled, 'no default time or empty save');
    find('#logForm').requestSubmit();
    assert(find('#entry').open, 'empty submit blocked');
    assert(!find('#when') && find('#firstDayOption').hidden && find('#noticed').hidden, 'no daily time question');
    const track = () => win.getComputedStyle(find('#period + span'), '::after');
    const off = track().backgroundImage;
    click('#period');
    assert(off !== 'none' && track().backgroundImage !== 'none' && track().backgroundImage !== off,
      'period switch shows the thumb in both positions');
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
    const selectedTime = find('[value=Night] + span');
    await Promise.all(selectedTime.getAnimations().map(a => a.finished));
    checkNeutral(selectedTime);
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
    openFeelings();
    setPain(1);
    await done();
    await confirmWrite(find(save));
    const summary = find('#summary');
    assert(summary.textContent === 'No pain', 'explicit no pain');
    await Promise.all(summary.firstChild.getAnimations().map(a => a.finished));
    click('#selectDays');
    checkActions();
    assert(!summary.textContent, 'selection clears the live summary immediately');
    const reduced = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    assert(reduced ? !summary.firstChild : summary.offsetHeight > 0, 'only the empty shape animates out');
    click('#selectDays');
    await Promise.all(summary.firstChild.getAnimations().map(a => a.finished));
    assert(summary.textContent === 'No pain' && summary.childElementCount === 1, 'rapid return keeps the restored summary');
    click('#log');
    assert(!find('#period').checked && !find('#firstDay').checked && !find('[name=noticed]:checked'), 'unmark clears start');
    openFeelings();
    assert(pain() === 'No pain', 'explicit level one reopens');
    checkActions();
    assert(find('.chip span').offsetHeight === 44 && find('.slider').offsetHeight === 44, 'chip and slider keep full touch targets');
    click('#clearPain');
    await done();
    const before = snapshot();
    const saveLeft = find(save).offsetLeft;
    click(save);
    await Promise.all(find(save).getAnimations().map(a => a.finished));
    checkActions();
    assert(find(save).classList.contains('danger') && find(save).offsetLeft === saveLeft, 'confirmation does not move Save');
    assert(find(save).textContent === 'Confirm removal' && snapshot() === before, 'emptying a check-in needs confirmation');
    const repeat = new win.KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
    for (const selector of [save, '#period']) {
      assert(!find(selector).dispatchEvent(repeat), 'held Enter cannot confirm removal even by implicit submission');
    }
    await confirmWrite(find(save));
    assert(find('#dateInfo').textContent === 'No entry' && !JSON.parse(snapshot()).rows.length, 'confirmation removes the row');
    click('#log');
    openFeelings();
    const moods = ['Happy', 'Calm', 'Sad', 'Angry', 'Anxious'];
    const symptoms = ['Fatigue', 'Nausea', 'Headache', 'Cramps', 'Dizziness'];
    assert(options('mood') === moods.join() && options('symptom') === symptoms.join(), 'only current choices for new entries');
    assert(find('#painLevel[type=range][min="1"][max="5"]') && pain() === 'Not set', 'no default pain');
    click('[value=Nausea]');
    await done();
    assert(!find(save).disabled, 'symptom alone is enough');
    for (const method of ['Cancel', 'Escape', 'backdrop']) {
      openFeelings();
      assert(find('[value=Nausea]').checked && pain() === 'Not set', 'last applied draft survives dismissal');
      click('[value=Nausea]');
      setPain(3);
      await cancelFeelings(method);
    }
    openFeelings();
    assert(find('[value=Nausea]').checked && pain() === 'Not set', 'backdrop discards changes');
    click('[value=Nausea]');
    await done();
    assert(find(save).disabled, 'tap again clears the last symptom');
    openFeelings();
    click('[value=Nausea]');
    await done();
    await confirmWrite(find(save));
    assert(summary.textContent === 'Nausea' && JSON.parse(snapshot()).rows[0][1].pain === null, 'no inferred mood or pain');
    const choices = [...moods, ...symptoms];
    for (const [index, label] of ['No pain', 'Mild pain', 'Moderate pain', 'Strong pain', 'Severe pain'].entries()) {
      click('#log');
      assert(!find('#period').checked, 'feelings-only edit');
      openFeelings();
      assert(find('[value=Nausea]').checked && (index ? find('#painLevel').valueAsNumber === index : pain() === 'Not set'),
        'previous answers reopened before ' + label);
      setPain(index + 1);
      assert(pain() === label, 'slider announces ' + label);
      if (index === 4) for (const id of choices) {
        if (id !== 'Nausea') click(`[value=${id}]`);
      }
      await done();
      await confirmWrite(find(save));
      const record = JSON.parse(snapshot());
      assert(record.version === 5 && record.rows[0][1].pain === index + 1 && summary.textContent.includes(label),
        'saved and displayed ' + label);
    }
    assert(choices.every(label => summary.textContent.includes(label)), 'summary includes every saved chip');
    const pill = summary.firstElementChild;
    if (pill.scrollHeight > pill.clientHeight) {
      const style = win.getComputedStyle(pill);
      assert(['auto', 'scroll'].includes(style.overflowY) && style.pointerEvents !== 'none', 'long summary allows scrolling');
      pill.scrollTop = pill.scrollHeight;
      assert(pill.scrollTop + pill.clientHeight >= pill.scrollHeight - 1, 'even the last summary line is reachable');
    }
    const viewBottom = find('.calendar-view').getBoundingClientRect().bottom;
    assert(find('#log').getBoundingClientRect().bottom + 6 <= viewBottom && find('#summary').getBoundingClientRect().top >= viewBottom,
      'compact view leaves room for the 3px keyboard outline and its 3px offset above the summary');
    click('.day[aria-label*="April 1, 2026"]');
    click('#log');
    openFeelings();
    assert(!find('#feelings input:checked') && pain() === 'Not set', 'next date starts empty');
    click('[value=Calm]');
    await done();
    await confirmWrite(find(save));
    click('.day[aria-label*="March 31, 2026"]');
    click('#log');
    openFeelings();
    assert(choices.every(id => find(`[value=${id}]:checked`)) && pain() === 'Severe pain', 'all eleven answers reopen');
    for (const id of choices) click(`[value=${id}]`);
    setPain(2);
    await done();
    await confirmWrite(find(save));
    assert(summary.textContent === 'Mild pain', 'all chips can be deselected independently of pain');
    click('#log');
    click('#delete');
    assert(find('#entry').open, 'delete requires confirmation');
    await confirmWrite(find('#delete'));
    assert(find('#dateInfo').textContent === 'No entry', 'confirmed deletion');
    // March's final row is at the top after editing March 31.
    pageMonth('PageDown');
    pageMonth('PageUp');
    click('#selectDays');
    const wheel = find('#wheel');
    wheel.scrollTop += find('.day[aria-label*="April 1, 2026"]').getBoundingClientRect().top - wheel.getBoundingClientRect().top;
    await waitFor(() => find('#month').textContent === 'April 2026', 'April at top while picking');
    assert(find('.day[tabindex="0"]')?.matches(':enabled[aria-current=date]'), 'Tab reaches today during selection');
    click('#selectDays');
  }

  async function checkTodayAnswers() {
    // Start each route on a fresh today, then reopen the saved day in the full editor.
    for (const [day, answer, feeling] of [
      [2, '#startNo', 'Happy'], [3, '#skip', ''], [4, '#quickTimes button[data-time=Morning]', 'Cramps']
    ]) {
      now = `2026-04-0${day}T12:00:00Z`;
      selectToday();
      click('#log');
      click('#yes');
      if (answer !== '#startNo') click('#startYes');
      if (feeling) {
        openFeelings();
        click(`[value=${feeling}]`);
        await done();
      }
      await finish(answer);
      assert(find('#summary').textContent === feeling, 'saved feelings for ' + answer);
      click('#log');
      assert(visible('#period') && find('#period').checked && find('#firstDay').checked === (answer !== '#startNo') &&
        find('[name=noticed]:checked')?.value === (day === 4 ? 'Morning' : undefined), 'saved period details for ' + answer);
      openFeelings();
      assert(pain() === 'Not set' && (find('#feelings input:checked')?.value || '') === feeling,
        'period and optional feelings saved independently for ' + answer);
      await cancelFeelings();
      await closeEntry();
    }
    now = '2026-04-05T12:00:00Z';
    selectToday();
    click('#log');
    openFeelings('Save');
    assert(!visible('#period') && find('#applyFeelings').disabled, 'empty feelings-only save blocked');
    click('[value=Fatigue]');
    await confirmWrite(find('#applyFeelings'));
    await waitFor(() => !find('#entry').open, 'feelings save closes both dialogs');
    click('#log');
    assert(visible('#period') && !find('#period').checked, 'feelings save without bleeding');
    openFeelings();
    assert(find('[value=Fatigue]').checked && pain() === 'Not set', 'symptom saved without pain');
    await cancelFeelings();
    await closeEntry();
  }

  async function checkRollAndSelection() {
    click('.day[aria-label*="April 1, 2026"]');
    assert(find('#summary').textContent === 'Calm', 'editing and deleting March 31 leaves April 1 intact');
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
    // Let WebKit finish scrolling the newly focused day before the next input.
    await new Promise(requestAnimationFrame);
    // Scroll back from May to April's last row and four more weeks.
    const wheel = find('#wheel');
    const april = find('.day[aria-label*="April 30, 2026"]').getBoundingClientRect();
    wheel.scrollTop += april.top - wheel.getBoundingClientRect().top - 4 * april.height;
    await waitFor(() => find('#month').textContent === 'April 2026', 'scroll back to April with picks');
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
    openFeelings('Save');
    click('[value=Nausea]');
    assert(!find('#applyFeelings').disabled, 'valid draft before clock rollback');
    now = '2026-05-09T20:00:00Z';
    win.dispatchEvent(new Event('pageshow'));
    await enter();
    assert(find('#applyFeelings').disabled, 'future form blocked');
    find('#feelingsForm').requestSubmit();
    assert(find('#feelings:modal'), 'future submit blocked');
    await cancelFeelings();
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
    assert(win.getComputedStyle(find(may(11) + ' .disc')).borderStyle === 'dotted', 'potential mark stays visible');
    click('#selectDays');
    click(may(8));
    click(may(11));
    click(may(12));
    assert(find('#mark').textContent === 'Unmark all', 'any mark switches the action');
    assert(win.getComputedStyle(find(may(8) + ' .disc')).boxShadow !== 'none', 'selected period has a rim');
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
    assert(find('#mark:enabled[aria-busy=true]'), 'Mark is busy while waiting for a lock');
    now = '2026-05-11T00:01:00Z';
    grant();
    assert(!find('#mark[aria-busy]'), 'midnight interrupts the pending mark');
    assert(!find('#mark').hidden && find('.day[aria-label*="May 8, 2026"][aria-pressed=true]') &&
      find('.demo[data-warning]') && localStorage.getItem('loom.check-ins') === before,
      'midnight while waiting to save keeps the selection and shows a warning');
    assert(find('#mark').textContent === 'Mark period' && find(may(10) + '.potential'), 'refresh the preview, never auto-confirm');
    click('#selectDays');
    click(may(10));
    click('#log');
    assert(visible('#period') && !find('#clearOption').hidden && !find('#period').checked, 'manual decision after the day passes');
    await Promise.all(find('#entry').getAnimations().map(a => a.finished));
    openFeelings();
    setPain(1);
    await done();
    grant = null;
    find(save).focus();
    click(save);
    assert(find(save + ':focus') && win.getComputedStyle(find(save)).opacity === '1', 'pending Save retains full-contrast focus');
    assert(grant && visible(save) && find(save + ':enabled[aria-busy=true]'), 'Save is busy while waiting for a lock');
    click('#entry .close');
    assert(!find(save + '[aria-busy]'), 'dismissal clears Save busy state before the lock arrives');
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
    assert(find('#entry:modal'), 'reopen editor');
    await waitFor(() => win.getComputedStyle(find('#entry')).opacity === '1', 'reopened editor becomes visible');
    openFeelings();
    assert(pain() === 'Not set', 'reopen without the discarded answer');
    setPain(1);
    await done();
    find('#logForm').requestSubmit();
    assert(find(save + '[aria-busy=true]'), 'submit without a submitter marks Save busy');
    const interrupted = grant;
    click('#period');
    assert(!find(save + '[aria-busy]'), 'changing the draft interrupts Save');
    click('#period');
    click(save);
    interrupted();
    await new Promise(requestAnimationFrame);
    assert(find(save + '[aria-busy=true]') && localStorage.getItem('loom.check-ins') === before,
      'late lock cannot publish or clear the replacement save');
    grant();
    assert(!find(save + '[aria-busy]'), 'publication clears Save before the lock settles');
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
    const v1 = '{"version":1,"rows":[[20453,{"period":true}],[20454,{"when":"Evening","period":false,"mood":["Low","Calm"],"pain":"Mild"}]]}';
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
    openFeelings();
    assert(new win.FormData(find('#feelingsForm')).getAll('mood').join() === 'Calm,Low', 'form order differs');
    await done();
    await confirmWrite(find(save));
    const edited = JSON.parse(snapshot()).rows[1][1];
    assert(edited.when === 'Morning' && edited.mood.join() === 'Low,Calm' && edited.pain === 2, 'time edit preserves prior answers');
    click('#log');
    openFeelings();
    assert(pain() === 'Mild pain', 'saved Mild still visible');
    click('#clearPain');
    assert(pain() === 'Not set', 'historical Mild can be cleared');
    assert(find('[value=Calm]').checked && find('[value=Low]').checked && !find('[value=Irritable]'), 'only saved legacy moods appear');
    click('[value=Low]');
    click('[value=Happy]');
    await done();
    await confirmWrite(find(save));
    click('#log');
    openFeelings();
    assert(!find('[value=Low]') && find('[value=Happy]').checked && find('[value=Calm]').checked, 'intentional replacement only');
    assert(pain() === 'Not set', 'cleared Mild stays cleared');
    await done();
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
    for (const name of ['mood', 'symptom']) {
      openFeelings();
      const [only, ...others] = win.document.querySelectorAll(`#feelings [name=${name}]`);
      for (const input of others) input.remove();
      only.click();
      assert(only.checked, `single ${name} can be selected`);
      only.click();
      await done();
      assert(find(save).disabled, `single ${name} can be cleared`);
    }
  }
});
