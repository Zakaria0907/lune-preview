runFixture(async ({ win, find, pageMonth, closeEntry, enter }) => {
  const cover = find('#cover');
  let now = win.Date.now();
  win.Date.now = () => now;
  // Synthetic keydowns need an explicit button activation unless canceled.
  function pressEnter(repeat = false) {
    const button = win.document.activeElement;
    const event = new win.KeyboardEvent('keydown', { key: 'Enter', repeat, bubbles: true, cancelable: true });
    if (button.dispatchEvent(event)) button.click();
  }
  assert(cover.matches(':modal'), 'covered on launch');
  const ribbon = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  ribbon.drawImage(find('#reveal img'), 0, 0, 100, 100);
  const alpha = (x, y) => ribbon.getImageData(x, y, 1, 1).data[3];
  assert(!alpha(5, 5) && !alpha(50, 50) && !alpha(95, 95), 'transparent ribbon exterior and opening without blending');
  assert(alpha(80, 7) && alpha(17, 90), 'both ends of the ribbon visible');
  assert(find(".day[aria-current=date]") && !find("#month").textContent.includes("Invalid"), "wheel initialized under cover");
  // Before user activation, Escape can issue a non-cancelable close request.
  assert(!('closedBy' in cover) || cover.closedBy === 'none', 'native dismissal disabled');
  assert(!cover.dispatchEvent(new Event('cancel', { cancelable: true })), 'cancel blocked');
  if (!win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const reveal = find('#reveal');
    reveal.dispatchEvent(new win.PointerEvent('pointerdown', { clientX: 8, clientY: 16, bubbles: true }));
    reveal.dispatchEvent(new win.MouseEvent('click', { clientX: 8, clientY: 16, detail: 1, bubbles: true }));
    const style = win.getComputedStyle(cover);
    assert(style.getPropertyValue('--x') === '8px' && style.getPropertyValue('--y') === '16px', 'circle starts at tap');
    const [wipe] = cover.getAnimations();
    wipe.currentTime = 0;
    assert(style.maskImage.endsWith(' 100%)'), 'mask has a full-size outer stop at zero radius');
    const blocks = ['.branding', '#calendar', '.details', '#log', '#selectDays'].map(s => find(s).getAnimations()[0]);
    const delays = blocks.map(a => a.effect.getTiming().delay);
    assert(delays.every((t, i) => !i || t > delays[i - 1]), 'blocks enter in order');
    assert(blocks.every(a => a.effect.getTiming().easing === 'ease-out' && win.getComputedStyle(a.effect.target).opacity === '0'), 'no early flash');
    for (const a of [wipe, ...blocks]) a.currentTime = wipe.effect.getTiming().duration * .8;
    const radius = parseFloat(style.getPropertyValue('--radius'));
    assert(radius > 0 && radius < 108, 'circle expands continuously instead of switching in one step');
    assert(Number(win.getComputedStyle(find('#calendar')).opacity) > .9, 'calendar visible before the circle clears');
    find('#log').click();
    assert(cover.matches(':modal') && !find('#entry').open, 'no tap-through during entrances');
    win.dispatchEvent(new Event('pagehide'));
    assert(style.maskImage === 'none' && [wipe, ...blocks].every(a => a.playState === 'idle'), 'hide cancels wipe and entrances');
  }
  await enter();
  assert(win.getComputedStyle(find('#calendar')).transform === 'none', 'wheel has no lingering transform');
  find('#guide').focus();
  pressEnter();
  await Promise.all(find('#about').getAnimations().map(a => a.finished));
  find('#about .close').focus();
  pressEnter();
  await waitFor(() => !find('#about').open, 'guide to close');
  assert(find('#guide:focus'), 'guide restores keyboard focus');
  pressEnter(true);
  assert(!find('#about').open, 'held Enter cannot reopen the guide');
  find('#log').click();
  let stamp = 0;
  function tap(selector) {
    const event = new win.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
    Object.defineProperty(event, 'timeStamp', { value: stamp += 200 });
    find(selector).dispatchEvent(event);
  }
  const askingFirstDay = () => find('#entry').open && !find('#startStep').inert && find('#timeStep').inert && find('#startNo:enabled');
  tap('#yes');
  tap('#startYes');
  tap('#startYes');
  find('#startYes').focus();
  assert(find('#startYes:focus'), 'keyboard reaches the active answer');
  pressEnter(true);
  assert(askingFirstDay(), 'repeated taps and held Enter stop on the next question');
  const locks = win.navigator.locks, request = locks.request;
  let grant;
  const delay = (key, options, callback) => new Promise(resolve => { grant = () => resolve(callback({ name: key })) });
  locks.request = delay;
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    win.dispatchEvent(new Event('pagehide'));
    stamp += 500;
    find('#reveal').dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
    tap('#reveal');
    tap('#startNo');
    assert(!cover.open && !grant, 'double tap to reveal cannot save the answer underneath');
  }
  find('#startNo').focus();
  pressEnter();
  assert(grant && askingFirstDay(), 'no thanks before a successful write');
  win.dispatchEvent(new Event('pagehide'));
  grant();
  await enter();
  assert(find('#entry [data-warning]') && askingFirstDay() &&
    localStorage.getItem('loom.check-ins') === null, 'a pending Yes then No cannot save under the cover');
  await closeEntry();
  find('#log').click();
  stamp += 500;
  tap('#logFeelings');
  for (const [type, elapsed] of [['pointerdown', 200], ['touchstart', 200], ['pointerup', 200],
    ['pointerdown', 400], ['pointerup', 820], ['click', 820]]) {
    const event = new win.PointerEvent(type, { bubbles: true, cancelable: true, detail: type === 'click' ? 1 : 0 });
    Object.defineProperty(event, 'timeStamp', { value: stamp + elapsed });
    assert(!find('#painLevel').dispatchEvent(event), 'repeated taps over the slider blocked before ' + type);
  }
  stamp += 820;
  assert(find('#painValue').textContent === 'Not set', 'opening the sheet cannot select a pain level');
  find('#painLevel').focus();
  pressEnter();
  find('#clearPain').focus();
  pressEnter();
  pressEnter(true);
  assert(find('#applyFeelings').disabled && find('#painValue').textContent === 'Not set',
    'held Enter on Clear cannot set No pain after returning focus to the slider');
  find('[value=Happy]').click();
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    grant = null;
    win.dispatchEvent(new Event('pagehide'));
    find('#reveal').dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
    tap('#reveal');
    tap('#applyFeelings');
    assert(!cover.open && !grant, 'double tap on cover cannot submit standalone feelings');
  }
  grant = null;
  find('#applyFeelings').click();
  assert(grant && find('#applyFeelings[aria-busy=true]'), 'standalone Save shows the pending write');
  await confirmWrite(find('#cancelFeelings'));
  grant();
  assert(!find('#applyFeelings[aria-busy]') && localStorage.getItem('loom.check-ins') === null,
    'canceling the sheet clears the pending write before the lock arrives');
  await closeEntry();
  locks.request = request;
  pageMonth('PageUp'); // A blank past day opens the full editor.
  find('#log').click();
  find('#period').click();
  find('#firstDay').click();
  find('[value=Morning]').click();
  find('#logFeelings').click();
  find('[value=Nausea]').click();
  const apply = find('#applyFeelings');
  apply.focus();
  win.dispatchEvent(new Event('pagehide'));
  assert(cover.matches(':modal') && find('#entry:modal') && find('#feelings:modal'), 'cover over both drafts');
  const shield = win.getComputedStyle(cover);
  assert(shield.opacity === '1' && shield.borderRadius === '0px' && shield.backgroundColor.startsWith('rgb('),
    'return cover is immediately opaque to its corners');
  find('#reveal').click();
  win.dispatchEvent(new Event('pagehide'));
  assert(cover.open && !cover.classList.contains('opening') && !cover.getAnimations().length, 'hide interrupts reveal');
  await enter();
  assert(win.document.activeElement === apply && find('[value=Morning]').checked && find('[value=Nausea]').checked,
    'reveal restores focus to the top sheet and preserves both drafts');
  find('#painLevel').focus();
  apply.focus();
  assert(!cover.open, 'focus inside the sheet keeps it visible');
  // Simulate each signal alone: an iPhone may not deliver the matching hide.
  for (const type of ['focus', 'visibilitychange', 'pageshow', 'blur']) {
    (type === 'visibilitychange' ? win.document : win).dispatchEvent(new Event(type));
    assert(cover.matches(':modal'), 'covered on ' + type);
    await enter();
  }
  // Advance wall time without running timers, as if the page were suspended.
  now += 299000;
  find('[value=Sad]').click();
  now += 299000;
  find('[value=Anxious]').click();
  assert(!cover.open && find('[value=Anxious]').checked, 'interaction renews five minutes');
  now += 300000;
  apply.click();
  assert(cover.matches(':modal') && find('#feelings:modal'), 'expired click cannot apply feelings');
  await enter(pressEnter);
  pressEnter(true);
  assert(find('#feelings:modal') && ['Morning', 'Sad', 'Anxious', 'Nausea'].every(v => find(`[value=${v}]`).checked),
    'idle preserves both drafts and held Enter cannot apply feelings');
  stamp += 500;
  tap('#applyFeelings');
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    tap('#entry');
    assert(find('#entry:modal'), 'a second tap after Done cannot dismiss the parent draft');
  }
  await waitFor(() => !find('#feelings').open, 'Done returns to the draft');
  const save = find('#logForm [type=submit]');
  save.focus();
  now += 300000;
  save.click();
  assert(cover.matches(':modal') && find('#entry').open, 'expired click cannot save');
  await enter(pressEnter);
  pressEnter(true);
  assert(find('#entry').open && localStorage.getItem('loom.check-ins') === null, 'held Enter cannot save');
  await confirmWrite(save);
  find('#log').click();
  find('#delete').focus();
  win.dispatchEvent(new Event('pagehide'));
  await enter(pressEnter);
  assert(win.document.activeElement === find('#delete'), 'focus restored to Delete');
  pressEnter(true);
  pressEnter(true);
  assert(find('#entry').open && find('#delete').textContent === 'Delete', 'held Enter cannot confirm or delete');
  pressEnter();
  assert(find('#delete').textContent === 'Confirm delete', 'fresh Enter works without keyup');
  // A browser can deny a write or grant its lock after the cover has returned.
  const before = localStorage.getItem('loom.check-ins');
  locks.request = () => { throw new DOMException('Blocked', 'SecurityError') };
  find('#delete').click();
  await new Promise(requestAnimationFrame);
  assert(find('#entry [data-warning]') && find('#entry').open, 'denied write keeps the draft visible');
  locks.request = delay;
  find('#delete').click();
  win.dispatchEvent(new Event('pagehide'));
  grant();
  assert(cover.open && find('#entry').open && localStorage.getItem('loom.check-ins') === before,
    'a delayed delete cannot run under the cover');
});
