// Open each fixture on a fresh, disposable origin. Never replace an existing diary.
function runFixture(test) {
  window.addEventListener('load', async () => {
    const result = document.querySelector('output');
    const frame = document.querySelector('iframe');
    const win = frame.contentWindow;
    const find = selector => win.document.querySelector(selector);
    const click = selector => find(selector).click();

    function pageMonth(key) {
      const day = find('.day[tabindex="0"]');
      day.focus({ preventScroll: true });
      const event = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      assert(!day.dispatchEvent(event) && find('.day:focus[aria-pressed=true]'), `${key} selects and focuses a day`);
    }

    async function closeEntry() {
      click('#entry .close');
      await waitFor(() => !find('#entry').open, 'entry to close');
    }

    async function ready() {
      // Let pageshow re-cover first. Loading native modules can also outlast load.
      await new Promise(requestAnimationFrame);
      await waitFor(() => find('#cover:modal') && find('[aria-current=date]'), 'calendar under cover');
    }

    async function reopen(version) {
      await new Promise(resolve => {
        frame.addEventListener('load', resolve, { once: true });
        frame.src = `../../docs/?v=${version}`;
      });
      await ready();
    }

    async function enter(activate = () => click('#reveal')) {
      activate();
      await waitFor(() => !find('#cover').open, 'cover to close');
    }

    try {
      assert(localStorage.getItem('loom.check-ins') === null, 'Use a fresh browser context for each fixture.');
      await ready();
      await test({ win, find, click, pageMonth, closeEntry, enter, reopen });
      result.textContent = 'PASS';
    } catch (error) {
      result.textContent = `FAIL: ${error.message}`;
      throw error;
    }
  });
}

function assert(ok, message) {
  if (!ok) throw new Error(message);
}

async function waitFor(condition, description) {
  const deadline = performance.now() + 5000;
  while (!condition()) {
    assert(performance.now() < deadline, `Timed out waiting for ${description}`);
    await new Promise(requestAnimationFrame);
  }
}

// Wait for visible completion, not a competing lock in the parent frame.
async function confirmWrite(button) {
  const doc = button.ownerDocument;
  const sheet = button.closest('dialog');
  button.click();
  await waitFor(() => {
    if (sheet ? !sheet.open : button.hidden) return true;
    const warning = doc.querySelector(sheet ? '#entry [data-warning]' : '.demo[data-warning]');
    if (warning) throw new Error(warning.textContent);
    return false;
  }, 'save or dismissal');
}
