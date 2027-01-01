# Loon preview

- Removed time rings and blue date fills. A logged period keeps a pale red fill and one red border, thicker when selected. Time is still editable.
- Moved the light blue feelings summary onto its own row below the selected date so two moods and a long pain label fit on small screens.
- Allow up to two moods. Deselect one to swap it. Pain remains optional and independent; skipping it differs from choosing “No pain”. Entries remain fictional and reset on reload.
- Could not reproduce losing a period when adding a mood on the previous preview. Verified saving a period, editing feelings and time, reselecting the date, clearing choices, switching off the period, deleting, and opening sample entries and the guide in mobile Chromium and WebKit at 320–390 px.

## Calendar cache fix

- Reproduced a blank month and zero dates when the previous script expected a removed guide element. The HTML now requests the script and stylesheet with the first 12 characters of each file’s SHA-256. `./check` rejects stale versions.
- Simulated cached `139e467` assets in mobile WebKit and Chromium. Both bypassed the old URLs, showed 35 dates, and matched clean `b4279d7` screenshots. Verified navigation, sample entries, the guide and a check-in. No design or logging changes.

## Floating feelings

- Moved the blue feelings summary to the bottom left of the screen. It updates on date selection, clears on empty days and respects reduced motion. The log button keeps the same width across labels.
- The old summary row moved the button by about 17 px on phones. Keeping the status outside the card and reserving space below the scrollable calendar prevents that shift and keeps controls clear on short screens.
- Checked mobile Chromium and WebKit, including two moods with moderate pain, switching to dates without feelings and reduced motion. Logging and sample data are unchanged.
- Kept the cache fix when integrating the preview: both URLs and file checksums now match the approved assets.
- Next: verify the published preview with earlier asset URLs cached. Already cached HTML may need a refresh. Browser simulation does not replace testing on a physical iPhone.

## Empty calendar and stable check-in actions

- Removed the example diary. The preview starts empty with today selected. Check-ins stay in the tab until refresh, as explained in the guide.
- Reproduced Save shifting by 60 px on confirmation at 390 px and wrapping at 320 px because Delete grew with its label. Delete now takes 45% of the action row. Save fills the remaining space or the full row for a new entry.
- Verified five empty months on load and reload, manual logging and editing, cancellation, and two-step deletion in Chromium and WebKit at 320, 375, 390 and 1280 px. Both buttons and the dialog kept identical bounds through confirmation. The first WebKit desktop measurement stopped on a canceled animation; reran using settled animations.
- Next: review the local preview before publishing.

## Select period days

- Hold a day for 400 ms and drag in either direction, or use Select days and pick both ends. Dashed red rings preview the inclusive range. Only Mark period saves; Cancel and Escape discard it. Selection stays within the visible month through today.
- Range marking keeps existing times, moods and pain. Previously empty days get only a period mark, without a guessed time. Nothing persists across refresh. The guide and cache versions are updated.
- Serve the repository root locally and open `/tests/period-range.html` to run the browser regression test. It passed in Chromium and WebKit. Mobile emulation at 320, 375 and 390 px covered drag, tap and keyboard selection, editing and reload. The first button check measured the pressed scale; settled Delete, Confirm delete and Save bounds matched.
- Chromium touch emulation covered scrolling, month swipe, reversing across weeks, touch cancellation and a second finger. WebKit touch movement was synthetic. Next: review locally and try the gestures on a physical iPhone before publishing.

## Select individual period days

- Replaced the two-endpoint range with a set of dates. Hold and drag to add dates under the stroke; retracing leaves them selected. Release pauses selection. Tap to toggle, Cancel to discard, or Mark period to save only those dates. Escape now clears a pending hold so it cannot reopen selection.
- Made Select days a 44 px frosted button with a stacked check icon. Cancel and the selection count keep the calendar and actions in place. Updated the guide and cache versions.
- The browser fixture and mobile Chromium and WebKit checks passed at 320, 375 and 390 px, including a vertical 8 → 15 → 22 stroke, multiple strokes, taps, keyboard, existing check-ins, cancellation and month swipe. Chromium used emulated touch and verified scrolling; WebKit touch movement was synthetic. Reviewed screenshots directly in the browser because no image montage utility was available.
- Next: review the local preview and try dragging on a physical iPhone before publishing.

## Local dates and check-ins

- Calendar state and stored dates use local calendar-day numbers rather than instants. Today refreshes at midnight, on resume and before actions. An open form stays on its displayed day; saving is blocked if that date becomes future.
- Time starts blank and tapping it again clears it. Save requires an explicit choice (including No pain); clearing the last choice never deletes an entry. Delete still requires confirmation. Removed cycle-day inference and kept a fixed “Demo · resets on refresh” notice during selection.
- Serve the repository root locally and open `/tests/check-ins.html` and `/tests/period-range.html`. Both passed in WebKit and Chromium. Mobile checks passed at 320, 375 and 390 px, including Toronto midnight, reload and selection. Tightened compact spacing after the notice clipped the actions at 320 × 568. The first live timezone test conflicted with Playwright’s timezone override; using a single Chromium CDP session for both Paris and London passed.
- Next: review the local phone preview and try gestures on a physical phone before publishing. No storage or publication changes.

## Tabler interface icons

- Replaced nine inline icons with [Tabler Icons v3.34.1 outline paths](https://github.com/tabler/tabler-icons/tree/v3.34.1/icons/outline): `info-circle`, `chevron-left`, `chevron-right`, `copy-check`, `x` (three uses), `plus` and `pencil`. The full MIT notice is in `index.html`. Kept the existing CSS, button labels, brand mark and period indicators. No extra files or requests.
- `./check` and both browser fixtures passed in headless mobile WebKit and Chromium at 320 and 390 px. Reviewed the calendar, guide, selection, check-in and edit states. At 320 × 568 the guide needs scrolling to see Got it; the top close button remains visible.
- Next: review locally before publishing. No physical device test.

## Full-screen glass calendar

- Replaced the card with a full-screen frosted ribbon and two hairlines around the date grid. Cropped the same artwork beside Loon. Paired the date with the period key and centered both actions below them. No calendar logic changed.
- Added action alignment and stability assertions to the period fixture. Both browser fixtures and a 12-month layout sweep passed in WebKit and Chromium at 320, 375, 390 and 1366 px. The first layout probe measured the hidden feelings summary during selection; corrected the probe to ignore its empty rectangle.
- Next: local screenshot review. No publication or physical device test. The compact guide still scrolls.

## Tap to Loon

- Added an opaque launch and return cover using original locally rendered pearl.webp and Inter. A full-screen native button reveals the calendar; reduced motion skips the drift and fade. The modal stacks above open sheets without clearing drafts. Visual discretion only, not authentication or guaranteed app-switcher masking.
- The first preview showed a focus ring from modal autofocus. Kept the ring for keyboard navigation instead. Updated the asset list, hashes and browser fixtures.
- ./check and all three fixtures passed in Chromium and WebKit at 320, 375 and 390 px. Simulated lifecycle, tap and keyboard checks also passed at 1366 px. Chromium 390 px calendar screenshot matched the previous one byte for byte. No physical device test.
- Next: review locally and try switching apps on an iPhone before release. Nothing published.

## Held Enter on the cover

- Before the fix, the cover fixture failed and native Enter repeats erased the fictional Morning entry after focus returned to Delete. Reproduced in Playwright WebKit and Chromium, with normal and reduced motion.
- Block Enter repeats on the cover and after a cover press restores focus. A fresh Enter resets the guard even if keyup was missed. Updated the script version and integrity hashes.
- `./check` and the cover fixture passed. In all four browser/motion combinations, native repeats left Delete unarmed, did not save, and did not reveal after another pagehide. Fresh Enter still worked.
- Next: independent review and release checks. No publication or physical device test.

## Warm returns and idle privacy

- The old cover stayed off on focus, visible or pageshow alone. Conceal synchronously on either side of a window, visibility or page switch. Focus between controls stays inside the draft. Switching to browser controls can also cover the page.
- Cover after five idle minutes, renewing on interaction. Check elapsed time before actions too: a delayed timer must not let a tap save or delete. Keep the sheet, interrupt reveals and cancel active drags. Leave passive touchstart and wheel defaults alone; attempting to cancel touchstart produced a Chromium warning.
- Native Escape before any interaction bypassed the cancel handler in both engines because the event was not cancelable. Disabled native dismissal on the cover only; sheets still support Escape.
- `./check` and all three fixtures passed at 320, 375 and 390 px in WebKit and Chromium. Simulated switches and clock checks covered 4:59, activity reset, 5:00 and delayed inputs. Native input checks covered draft safety, held Enter and drag interruption. Escape dismissals on launch went from 24/24 to 0/24 per engine.
- Next: try short Home and app switches on an iPhone, including during reveal and over a draft. A web page cannot guarantee the switcher snapshot or react to an unreported switch. Nothing published.

## Loom with return and idle cover

- Renamed the calendar wordmark, tab title and cover (“tap to loom”) and the cover fixture title. Kept the privacy script, native dismissal setting, artwork and URL unchanged. Setup documentation stays separate.
- `./check` and all three fixtures passed in mobile WebKit and Chromium at 320, 375 and 390 px. Verified the cover, tap, empty calendar and simulated focus return. At 390 px the simulated idle timer kept the calendar visible at 4:59 and covered it at 5:00.
- The first probe requested a missing Chromium headless shell and shared a simulated clock with the WebKit gesture test, which failed its hold check. Using the installed Chromium channel and isolating the idle clock fixed the probe without changing the app or fixtures.
- Next: review the local previews and test real iPhone returns and switcher snapshots. Nothing published.

## Welcome to Loom

- Replaced the old launch copy and opacity-only reveal with a 600 ms animation carrying the existing ribbon into the header. Keep the same modal guard and instant reduced-motion path. No video or extra assets.
- Inspected WebKit 390 px initial and in-flight frames. `./check` passed on the staged site. Next: integrated calendar, privacy and gesture verification.

## Continuous calendar and faster painting

- A five-week native scroll window now follows the center week, with month labels on both sides of the boundary, one button per civil day, and up/down month shortcuts. Rebase before the ends of the scroll track. A 240 ms hold wins only while still. Paint only crossed cells, including those passing under a stationary edge drag. Release previews; only Mark period writes. Keep the existing in-memory Map and record shape, including all earlier check-in details. No storage or release changes.
- Fixed four issues found in browser checks: fractional CSS grid rows accumulated up to 12.5 px error (round the step); a queued programmatic scroll cancelled a new hold (check actual displacement); cold WebKit could measure a zero-height wheel and show Invalid Date (initialize at load); rounding back after edge release hid the newest painted week (keep it visible). The cross-year fixture scrolls to expose the sixth row of December 2024 before dragging.
- `./check` and all three fixtures passed in WebKit and Chromium. Isolated 320/375/390 and desktop probes covered both motions, interrupted opening, draft and held Enter safety, fictional records before and after cross-year confirmation, future blocking, stationary edge scrolling, origin rebasing and keyboard navigation. Chromium touch simulation distinguished flick from hold. No existing browser or records accessed.
- Next: review locally and test physical iPhone scrolling, hold threshold, switches and snapshots before considering publication. The preview still resets on refresh.

## Keep edge painting inside the calendar

- Review found that dragging below the calendar and moving sideways could paint dates in the new column. WebKit reproduced three crossed dates becoming five because the outside pointer was clamped onto the grid. Stop edge movement outside the viewport and sample only the actual pointer position. Added the regression to the period fixture.
- `./check` passed. The same off-grid pause kept exactly the original three dates in WebKit and Chromium. Next: physical iPhone review before any publication.

## Calendar and check-in model integration

- The wheel now passes absolute civil days directly to the check-in model. Stable choice IDs are separate from display labels. The tab adapter preserves sparse period marks and full records, refuses unsupported records and adds no persistence. The welcome screen keeps the named full-screen button and 600 ms ribbon travel without the visible prompt.
- Added a Dec 31 → Jan 1 browser regression preserving time, two moods and explicit No pain after confirmation. Independent review found no blockers. `./check` passed (4 tests, 10 assets), as did all three fixtures in WebKit and Chromium. Inspected 320/375/390 and desktop renders; checked keyboard, edge painting, interruption, idle and Chromium touch emulation. A temporary probe first compared JSON keys in the wrong order; corrected its expectation and reran both engines successfully.
- Next: physical iPhone gesture and switch checks before considering publication. Only fictional records in isolated sessions were tested. Nothing published.

## Local continuity for the fictional trial

- The previous demo used only a tab Map. Future confirmed entries now use `loom.check-ins` on this browser origin. Keep the key and v1 reader independent of release URLs and display labels. The frozen v1 test covers bare periods and full check-ins; retain that fixture and add an explicit reader when the schema changes. There is no older persistent format to migrate.
- Commit one validated snapshot per action under a Web Lock. Stale, unreadable or newer data is never replaced. Warn instead of pretending a blocked save succeeded. Cancel pending changes on further edits or the privacy cover. A synchronous lock denial initially left the page hidden or the draft without a warning; both access and requests are now guarded.
- Fictional entries only. Pages on the same origin can read this storage. Clearing or losing browser data loses entries; Safari and Home Screen storage can differ. No backend or publication. Review origin isolation before real use.
- Run each browser fixture in its own fresh context. A parent-frame lock raced the app in Chromium; wait for visible completion instead. On WebKit, wait until the new frame's first animation frame so pageshow doesn't interrupt the test reveal.
- `./check` passed (7 tests, 10 assets). All three fixtures passed in isolated WebKit and Chromium at 320, 375 and 390 px. Verified reload, reopen with changed script URLs, two tabs, failed writes and retries, blocked storage, missing locks, delayed actions and phone layouts. Next: review the local trial before any release. Physical iPhone not tested.
- Independent review caught a pending multi-day save losing its selection without warning at midnight. Reproduced in WebKit and Chromium, added a failing clock/lock regression, then interrupted pending saves on date change without dropping the unsaved selection. Both engines showed “Not saved” and a retry saved exactly the original day. `./check` passed (7 tests, 10 assets). Local only.

## Keyboard access after changing months

- With today fixed at April 2, 2026, selecting days in March and returning with Next left the only calendar tab stop on disabled April 16. Tab skipped to Cancel in WebKit and Chromium. The new check-in fixture assertion failed in both engines before the fix.
- During selection, use today when a future fallback would skip visible eligible dates. Do not move focus on month changes or enable future dates. Updated the calendar cache URL and hashes.
- `./check` passed (4 tests, 10 assets) and all three browser fixtures passed in both engines. Actual Tab reached April 2; checked the focus ring, arrow keys, Escape, PageDown, normal future browsing and emulated touch selection across month changes. Next: independent review before any release. Local only; no physical device test.

## Browser saving and keyboard release

- Combined local continuity (including the midnight guard) and the calendar tab stop. The keyboard fixture patch overlapped the new asynchronous deletion check; kept the awaited deletion and placed the tab stop assertion immediately after it. Updated the combined calendar URL and checksums.
- `./check` passed (7 tests, 10 assets). Next: independent release review, CI and live verification with fictional data. No local browser rerun or physical phone test. The shared-origin warning still applies.

## Reveal from the tap

- Replaced the ribbon flight with a 450 ms feathered circle through the whole welcome cover. Pointer activation uses the tap; keyboard activation starts at the center. The header, calendar, details and actions then enter from different directions with staggered ease-out timing. Open sheets resume in place instead. Reduced motion skips both phases.
- Kept the cover modal until completion. Re-cover cancels the mask and all entrances together. Updated the cover fixture for tap origin, ordering, interruption, click blocking and wheel cleanup. Artwork, calendar logic and stored entries are unchanged.
- `./check` passed (7 tests, 10 assets). Next: independent review, CI and live mobile WebKit and Chromium checks with fictional entries. No local browser round or physical phone test.

## Today marker and calendar roll

- Reproduced the dot touching stacked month-end and first-day numbers on the live site in isolated WebKit and Chromium sessions. Give the marker a separate grid row, including inside a period ring. Keep the date buttons the same size. Switching screen sizes during one capture caught WebKit mid-resize; verified each width in a separate context instead.
- The Today button now rolls to the same week as before. Use the existing scroller, skipping middle weeks on long journeys and allowing fresh input to interrupt. Keep date changes on load, clock changes and reduced motion immediate. During selection, Today moves the view without adding or removing picks.
- Replayed on the tap-origin reveal release and regenerated the combined asset hashes. Extended the check-in fixture for marker space, intermediate travel, final alignment, preserved picks and future guards. Next: independent review, release checks and production verification using fictional dates. No local browser preview or physical phone test.
- Review caught two compact layout and interruption edges. On a 320px viewport the old keyboard outline already extended past the wheel by about 0.7px. A 213ms press between weeks left a 17–18px offset when the alignment timer fired under the finger. Tightened the boundary marker's outline offset and deferred snapping until the press resolves.

## Manual potential days and bulk unmarking

- Use solid red for confirmed bleeding and dotted pink for manually marked possible days. A touched-only selection with any mark clears just the selected marks. Otherwise one save splits the selection into logged days through today and potential days after today. Show the counts first. No predictions, expiry or automatic confirmation. A past or current potential day can be confirmed, cleared or left dotted while logging other details. Reminder cards are deferred.
- Keep the same storage key, validated v1 reads and locked snapshot writes. New saves use v2. Protect logged records after clock rollback; if the day changes during a pending toggle, require a fresh action. Updated the action controls and guide, keeping warning slots and the shared-origin caveat inside the guide. Use fictional entries only.
- The first partial check stopped at the old check-ins.js cache tag. Refreshed cache URLs and hashes after integration; `./check` passed (10 tests and 10 assets), as did `git diff --check`. Updated the browser fixtures for mixed dates, unmarking, manual decisions, future dragging and the midnight guard. Next: independent review, CI, and verification on the published site. No local preview or physical device test.
- Review caught two edges: deselecting the only pain answer disabled Save even though a tentative mark remained, and repeated Space keydowns lost the press date. The domain regression and an isolated event probe both failed before the fixes (9/10 tests, held click not blocked). Keep the dotted record without the detail, and remember the original press date through repeats. Added browser coverage; event probe now blocks the stale click and `./check` passes (10 tests, 10 assets).

## Loom browser tab icon

- Replaced the old crossing ellipses with a transparent 64 × 64 PNG cropped from the header’s `ribbon.png`, using the same 1.4 saturation. A new filename avoids reusing the cached SVG. Updated the three browser fixture icon links and checksums. No app, storage or Home Screen changes.
- The first cutout left a pale block below the ribbon because the artwork touches both sides. Removed the lower background separately and checked the full loop at 16 and 32 px on light and dark backgrounds. Next: independent review, CI and live favicon verification.

## Historical answers and guarded saves

- Reproduced both risks with fictional entries: a one-mood input policy hid the whole v1 diary, and a removal on the read handle slipped into the next unrelated save. Keep the v1/v2 dictionaries and two-mood bound independent of future input rules. A time-only edit previously reordered stored moods to checkbox order; preserve unchanged answers in their original order. No change to current choices, layout, key or wire format.
- The read view no longer exposes save, toggle or removal. Require the Web Lock inside commit. Check the action and source bytes before staging and again before persistence. Decode the proposed snapshot before writing, then publish that detached view only after success. A retained writer can no longer change live entries. Keep the existing cover, date and stale-tab protections.
- Before the guard, two new tests failed (direct removal succeeded; a missing lock permitted a write). `./check` now passes 15 tests and 10 assets. Added a browser fixture for the time-only edit and updated delayed-lock tests for asynchronous commits. Next: independent review, CI and verification on the published site with fictional entries. Shared-origin limitations still apply; no physical device test.
- Review exposed a timing window: switching away after a successful write but before the lock promise settled showed a false failure and left the previous calendar visible. A one-choice form could also throw because a named form element is not always a list. Reproduced both with synthetic controls. Apply success at publication and always iterate input lists; added timing and single-choice regressions. `./check` passes 16 tests and 10 assets. Next: re-review and release checks.

## Transparent welcome ribbon

- Disabling multiply on the published cover exposed the white rectangle in mobile WebKit and Chromium. The original artwork was opaque even inside the loop. Use a 348 × 528 transparent crop of `ribbon.png` for the welcome screen only, with the color treatment in the PNG instead of a filter or blend mode. Keep the same 29:44 framing and size. Version the new image and stylesheet.
- Removed the upper and lower backgrounds and the opening separately. The first cut left pale pixels where the ribbon meets the frame; corrected the edge transparency and checked against pearl and dark backgrounds. Added a cover fixture assertion for transparent pixels and visible ribbon ends; the old production image failed it in both engines.
- `./check` passed (16 tests and 11 assets). Next: independent review, CI and production verification of the ribbon, reveal and return. No physical iPhone test.

## Block browser form submissions

- Local saves already cancel the browser's default GET. Added an early `form-action 'none'` policy so a missing handler cannot turn answers into a navigation. No changes to the save handler, storage, artwork or other resource policies. This is preventive; no observed leak.
- With the handler deliberately removed, the old page failed the new check-in regression in mobile WebKit and Chromium. Intercepted the fictional submission to a reserved `.invalid` host before it reached the network. A synthetic `about:blank` target bypassed the policy in Chromium, so the test uses HTTPS and checks an enforced violation, an intact draft, then a normal local save.
- The new `./check` guard rejected the old HTML. `./check` passed after the fix (16 tests and 11 assets). Next: independent review, CI and live checks with isolated fictional entries. No physical device test.

## Mood, pain and symptoms

- Offer Irritable, Anxious and Low (up to two); Mild, Moderate or Severe pain; and any combination of Nausea, Bloating and Fatigue. A symptom alone is enough. No pain remains an explicit answer, not the default. Time is separate. The guide explains clearing choices, and the blue summary splits before symptoms for long answers. The first compact layout wrapped “Moderate pain” across two lines; grouping the longest answers keeps it together.
- Keep `loom.check-ins` and the existing lock, stale-tab and cover safeguards. Read v1/v2 unchanged, rejecting new IDs and fields there. Only an explicit successful change writes v3. The optional `symptoms` array on full rows is independent of pain and bleeding. Retain old answers and their order on unrelated edits; show retired moods only on days that have them. Marking, clearing and confirming periods preserve symptoms too.
- The new check-in fixture failed on the old four-mood editor in both engines. `./check` passed (19 tests, 11 assets). A two-tab probe initially installed its clock twice in WebKit and tried to seed Chromium’s blank page; fixed the probe to set one clock per context and seed only the test origin. All three browser fixtures passed in both engines, as did old-tab protection, v1/v2 edits, v3 reopen, keyboard, drafts and all seven nonempty symptom subsets. Checked 320, 375 and 390 px layouts. Isolated fictional data only; the shared-origin warning still applies. No physical device test.
- Review caught a clipped keyboard outline above the summary at 320 × 568. In both engines the ring reached 499.9 px but the calendar stopped at 498 px. Added a compact regression and 6 px of bottom padding; Shift+Tab now shows the whole outline at 496.9 px. `./check` passed (19 tests, 11 assets). Next: re-review, CI and live verification.

## One pain row

- Replace the separate No pain control and Mild option with one row: No pain, Moderate, Severe. As before, tap again to clear; skipping pain is not an explicit No pain. Keep saved Mild answers on their original dates until deliberately cleared or changed. No changes to the storage key or v1/v2/v3 readers.
- The new regression failed on the previous four-choice policy. `./check` now passes 20 tests and 11 assets. Added browser assertions for the row and historical edits. Next: independent review, CI and live mobile browser checks with fictional entries.

## First day of a period

- Keep a single period mark per date. Turn on **First day of this period** to optionally record when it was first noticed: Morning, Afternoon, Evening or Night. No guesses from missing or adjacent dates. An ordinary period day needs no timing. Unmarking removes the linked start and notice time only; switching off a bare mark can now be saved.
- Keep the storage key, validation and locked saves. Write v4 after an explicit change. Read v1–v3 without reinterpreting old times, and show the old time editor only on dates with a previous answer. Updated the guide, versioned assets and all three browser fixtures.
- Before implementation four checks failed: two new first-day cases and two assertions expecting the new version. `./check` now passes (22 tests, 11 assets), as do browser fixture syntax and `git diff --check`. Next: independent review, CI and live mobile browser verification with fictional entries. No local preview or physical device test.
- Follow-up before release: add 7:00, 13:00, 19:00 and 1:00 in parentheses to just the four first-notice choices. No change to IDs, history, typography or selection logic. Added a compact label-fit assertion. Next: review the final range and check live mobile widths.

## Log today, one question at a time

- On a blank today, ask about bleeding and then the first day. No to the first question saves nothing. No to the second saves an ordinary period day. A time or Skip saves the first day. Keep the date visible and allow Back or closing before the final choice. Log feelings opens the same optional controls independently. Edits, pink days and past days still use the full editor.
- Reuse the v4 diary, locked writes and privacy cover. Wait for publication before thanking someone for a save. Reject repeated taps, held Enter and a change of date mid-question. The initial checksum refresh command had a shell quoting error; corrected it and verified the resulting asset versions and hashes.
- `./check` passed (22 tests and 11 assets), as did `git diff --check` and all three browser fixtures in isolated mobile WebKit and Chromium. Next: independent review, CI, then check the published files and live phone layouts with fictional entries. No physical device test.
- Review caught two tap-through risks: double tapping the reduced-motion cover over No, and three taps 200 ms apart where Yes becomes Morning. Both requested a save in both engines. Remember the reveal and each suppressed tap. The same probes now request zero writes. Added fixture regressions and verified all three fixtures in both engines with normal and reduced motion. Next: re-review, CI and published checks.

## Growing Log today card

- On a blank today, keep each Yes highlighted and the corresponding No muted. Lock both until Back, including after a failed save. Reveal the next question and then the existing times below without moving the top. Keep 32px faces inside 44px buttons, allow compact scrolling and honor reduced motion. No changes to saving, history, labels or the full editor.
- `./check`: 22 tests passed, 11 assets OK. All three fixtures passed in mobile WebKit and Chromium with normal and reduced motion. Automated growth checks at 320×568 and 390×844 kept the top fixed through both transitions. Verified scrolling at 375×390, interrupted growth, keyboard focus and cover recovery. No failing app checks. Next: independent review, CI and live phone-layout verification with fictional entries. No physical device test.

## Repository organization — behavior-preserving cleanup

- Baseline `1cf5e54`: `./check` passed (22 tests, 11 site files). All three browser fixtures passed in isolated WebKit and Chromium, normal and reduced motion. Captured 96 reference states at 320×568 and 390×844 with fictional records.
- Moved the 22 unchanged test bodies into domain, storage and history suites under `tests/unit/`; standalone HTML fixtures now live in `tests/browser/`. The first split omitted `assert` in the mock host, causing 15 failures with blocked reads. Restored the import; `./check` passed again.
- After the move all 12 browser runs passed. Next: strengthen fixture boundaries and the site check before separating browser responsibilities.
- Expanded dense unit cases and added a frozen v4 snapshot alongside v1–v3. Verified an unrelated write preserves first notice, previous time, retired answers and a potential mark. `./check`: 23 passed, 11 assets OK.
- Browser fixtures now check visible choices, focus, inert controls and native form protection instead of private step values or replacing the submit handler. Shared launch checks, bounded UI waits and failure reporting run from each HTML fixture; `./check` parses their scripts. All 12 browser runs passed against the unchanged app.
- Replaced the flat count with a recursive exact inventory: `checks/site.sha256` lists every published path and digest. `./check` verifies links from the HTML, versions, classic script order and syntax, module syntax, the early form policy and full hashes. CI still runs `./check` with read-only access. Twelve isolated mutations (including symlinks, a hidden file, invalid classic syntax, stale versions and weakened CSP) were rejected. Next: separate browser responsibilities without retiring public URLs.
- Scoped stored IDs and domain helpers to the model, named stored-vs-draft validation and separated toggle branches. The public factory and injected store/clock stay unchanged. Compared 5,000 deterministic actions against `1cf5e54` from blank and v1–v4 diaries: eligibility, previews, writes, notifications, serialized bytes and reads matched.
- Isolated historical checks from row conversion and named the locked publication path. A read failure still blocks all writes; detached validation, both stale checks and success-before-lock-settlement ordering remain. `./check`, the 5,000-action comparison and all 12 browser runs passed.
- Kept `calendar.js` a classic deferred entry. Its private startup loads native modules and waits for both those imports and page load, in either order. Moved civil-day formatting and shared display labels into `docs/ui/`. `./check`: 24 tests, 13 files. Dates passed under Toronto and Kiritimati timezones. All 12 browser fixtures, 24 warm-cache/mixed-version/slow-asset cases and 15 negative check mutations passed.
- `ui/editor.mjs` owns the displayed day, quick questions, full draft, historical controls, delete confirmation, dismiss timer and burst guard. The coordinator still decides whether a delayed write may publish. All 12 browser fixtures passed. A visual probe initially compared in-memory undefined to serialized null; comparing like-for-like JSON gave matching layout, focus and storage in all 96 states. 95 PNGs matched exactly; one Chromium frame differed at 64 pixels by one channel level.
- `ui/cover.mjs` now owns idle expiry, interrupted reveal cleanup, keyboard protection and lifecycle signals. Privacy still intercepts input before date checks. `./check` and 12 browser runs passed. A second capture of the unmodified baseline reproduced the same 64-pixel variation observed in Chromium.
- `ui/gestures.mjs` owns the current press, stationary hold, pointer/touch suppression and edge animation. It reports touched dates to the calendar without owning the selection or writing records. `./check` and all 12 browser runs passed, including off-grid motion and Dec–Jan painting.
- Moved labelled date buttons, summaries, action captions and selection counts into `ui/day-display.mjs`. All 96 layout, focus and stored-value captures matched the reference; PNGs matched the repeated reference set.
- `ui/week-calendar.mjs` owns the five-week viewport, rolling/rebasing, keyboard focus and draft set of touched dates. The classic entry coordinates the clock, pending writes and component lifetimes. `./check`: 24 tests, 18 files. All 12 browser runs and 96/96 reference PNG, layout, focus and saved-value comparisons passed.
- `styles.css` now imports five ordered sections. All existing font, image and license paths and bytes remain in place for cached pages. Both engines matched all 160 normalized CSS rules in order, geometry at 12 sizes and 96 UI/state comparisons. Two Chromium captures varied by one channel level at 9 and 64 pixels. All 16 negative check mutations, including stale nested CSS and JS imports, were rejected.
- Grouped and indented the existing HTML without changing element order or hooks. The markup probe initially included indentation in textContent; comparing rendered labels instead (and correcting an innerText call on a test text node) confirmed the same DOM, SVG paths, 160 ordered CSS rules and all responsive measurements. All 12 fixtures and 20 mobile history/failure comparisons passed.
- Added a repository map, setup and cache-maintenance notes. Verified the documented local site and clean-export fixture commands on loopback; the selection fixture returned PASS. Both motion modes in WebKit and Chromium also matched the old app for native keyboard actions, a 950-week rebase, hold/cancel, double-tap over a covered answer and held-Enter/idle deletion guards. Chromium touch was emulated; WebKit touch movement was synthetic. Next: full-range review, final checks and release verification. No physical phone check.
- Self-reviewed the complete change from `1cf5e54`, including the classic launch path, privacy and interruption order, model and locked publication, fixtures, site inventory and unchanged CI. Final automated comparison: 96/96 identical PNGs with matching layout, focus and storage, 160 ordered CSS rules and 12 responsive sizes in each engine, 12 browser runs, 20 history/failure cases, both input matrices and 24 warm/mixed-cache or slow-load cases passed. All 5,000 modeled actions matched; all 16 negative inventory and reference checks rejected the bad trees. No product regression found. `./check`: 24 tests passed and 23 assets OK. Next: pinned release, CI, verify the deployed tree, module types and live mobile flows.

## Reversible dismissals

- Verified on `2d24078`: dismissing the guide or editor removed it immediately. The feelings pill also disappeared abruptly. Back already shrank the quick questions but with the opening easing.
- Reverse the existing 240 ms sheet and status entrances, fading the backdrop with the sheet. Back uses the reverse easing for 280 ms. Clear day-specific labels immediately; only the empty pill travels back. A rapid return continues from its current progress. Preserve the 1.1 s confirmation, immediate privacy cover, reduced motion, and all record and navigation behavior.
- Discard pending editor writes at dismissal, keep the sheet modal and inert during exit, and finish it before stacking the cover. Reproduced and fixed WebKit retaining the transparent, unfocusable sheet on same-frame reopening, held Enter reopening the guide, and a cached entry missing the new editor callback. Added browser checks for immediate reopening, held Enter, delayed saves, blocked actions and rapid summary restoration. Verified the cached entry separately.
- `./check`: 24 tests passed, 23 site assets OK. Mobile WebKit and Chromium showed intermediate reversed opacity, translation and scale, synchronized backdrop, interrupted exits, focus restoration and instant reduced motion. Initial WebKit measurement of a very short interruption missed intermediate frames on a cold render; measured repeated openings and later interruptions. No physical phone test. Next: independent review, repeat checks and verify production.
- Independent review caught Today staying on yesterday if midnight landed during the exit. Reproduced on both engines: the modal still counted as an active draft. Exclude dismissed drafts from date pinning and cover the boundary in the check-in fixture.

## Privacy reveal without the pale gap

- On `c1616e3`, a tap on the loaded welcome screen revealed only the pale ribbon before the calendar began at 525 ms. Settled screenshots missed this interval. The new mid-reveal assertion failed in WebKit and Chromium before the fix.
- Start the header at 75 ms and calendar at 150 ms, moving the stagger 375 ms earlier under the same 450 ms circle. Keep the cover modal until the last entrance finishes at 635 ms. Existing sheets still resume in place; reduced motion remains instant.
- At 375 ms the calendar went from transparent to 99% opacity in both engines. Verified rendered frames, blocked repeated input at 570 ms, immediate interruption, draft and focus restoration, and all 12 browser fixture runs. `./check`: 24 passed, 23 assets OK. No physical phone test. Next: independent review, repeat checks, CI and live verification.

## Taller calendar and floating Today

- Kept the native wheel and split partial weeks at month boundaries with an empty gap and real weekday columns. The heading and arrows follow the top aligned row. Whole rows borrow the space for a second gap from the existing bottom margin, without moving details or controls. Tapping the dot still selects today. Only when the entire cell leaves the wheel does “Click to go today” slide into the toolbar. Its return trip preserves picks and honors reduced motion.
- The old wheel failed the new Dec–Jan gap assertion. The first pass clipped the bottom row at two gaps and could lose 4px of action focus clearance on short screens. Accounted for actual gaps and tightened short-screen spacing. An older fixture assumed a midpoint heading; navigate by the top month instead. The one-pixel probe initially raced WebKit’s delayed scroll events; sample the actual cell and scroll offset together.
- `./check`: 25 tests passed, 24 site files OK. All three fixtures passed in isolated mobile WebKit and Chromium with both motion settings. Checked mixed caches, both roll directions, edge painting, keyboard, resizing, long-distance rebases and 40 viewport sizes. January 2027 showed 59 dates at 390×844, 52 with simulated 47/34px safe insets, and 31 at 320×568. No physical phone test. Next: independent review, release checks and published verification.
- A long return begun two rows before a rebase jumped past today in Chromium: the first half kept using the old pixel origin. Resolve both ends by date on the current track. The same trip now goes straight from January 2045 back to January 2027. Added the fixture regression and verified it in both engines and motion modes.
- Independent review found a launch error at fractional display scaling and a jump back to an offscreen focused date on resize. Reproduced the undefined row at 110% and 120%, missing space at 262.5%, and the January 18 → January 1 jump in both engines. Round measured CSS to whole rows, tolerate subpixel alignment, and restore only focus that was in view. The probe now launches at all five scales and keeps January 18 on top. Added a fractional-height resize regression; its first synthetic focus raced the last animation frame, so use a date click as in the real interaction.
- Reapplied on the updated privacy reveal. Kept the cover and its fixture unchanged; mobile Chromium and WebKit at 320px and 390px measured 99% calendar opacity at 375 ms and blocked input at 570 ms. Next: fresh independent review and published checks.

## WebKit cover mask at zero radius

- The white flash was still reported on iPhone after the stagger change. Compared loaded taps on `1cf5e54`, `2d24078` and `9e7f327`. Both test engines interpolated the radius through the imported CSS. Removing registration in a control made it jump from 0% to 108%. No refactor-specific cause or physical-device result established.
- The first mask had stops at −8% and 0%. [WebKit’s radial gradient normalization](https://github.com/WebKit/WebKit/blob/0f8c6795eafb755b6c7480d2a57305315fd40ae4/Source/WebCore/style/values/images/StyleGradient.cpp#L239-L281) divides by the final offset in this case. Extend the opaque region explicitly to 100% so that offset stays positive. CSS stop ordering still lets the feather reach 108%. No timing or dialog changes.
- The new first-frame assertion failed on the old mask in WebKit and Chromium. The corrected mask matched all 15 sampled frames per engine. All 12 browser fixtures and six mixed-cache checks passed. An older input probe counted the floating Today transition as the wipe; selecting the reveal animations confirmed interruption, held input and draft safety. `./check`: 25 passed, 24 files OK. Next: independent review, CI, live bytes and motion. This is a compatibility correction, not confirmation that the iPhone flash is gone.

## Daily feelings sheet

- Keep `loom.check-ins` and validated, locked publication. V5 stores pain as an integer from 1 (explicit No pain) through 5, or null. Convert v1–4 IDs by meaning only on a successful write; retain their original validation and two-mood limit when reading. Preserve earlier mood/symptom IDs and order without offering retired answers on other dates. The current choices all fit together.
- Checked the upgrade with fictional diaries and mixed classic scripts. A cached v4 storage script needs the old limits to avoid writing a malformed v4 diary; keep that boundary in the model. Unit tests passed.
- The light grey card belongs inside the daily log, not on the calendar. Keep it at the bottom through both Yes steps and the time question. On untouched today, Save records only feelings. In an open draft, Done returns to the same step without saving; the existing final action commits the draft. Cancel, backdrop, Escape and handle dismissal discard only the sheet. Confirm removal before clearing the last answer on a feelings-only date. The summary wraps and scrolls for long entries.
- Added ten local transparent WebPs from the four Meowmoji community sets. See ARTWORK.md for source URLs and unresolved permissions. The official Blob Emoji license was not verified for these images.
- Caught a swipe moving the sheet back up before exit and a held Enter confirming removal. Reverse from the release position and require fresh activation. Both engines preserved a fictional row on repeat and moved continuously downward after a swipe. A first implementation used a new dismissal callback that a cached entry ignored, leaving the old editor open after Save. Native close notification fixed that in both engines. Forced mixed caches can still show older choices, missing labels or partial styling until refresh; all 24 combinations tested saved the selected symptom and closed.
- Replaced grid assertions in all three browser fixtures. The initial selection run still clicked retired IDs directly; exercise the sheet around painting instead. All 12 isolated mobile WebKit and Chromium fixture runs passed across both motion modes. Verified all slider stops, first-tap No pain, rapid changes, pinned actions, compact and landscape layouts and simulated insets. `./check`: 26 passed, 37 site assets OK. No physical phone test.
- Independent review reproduced four missed activation paths in both engines. Held Enter on Period could implicitly submit twice and erase an entire date, or turn Clear into No pain. Suppress repeat activation before either default. Reduced-motion double taps could go through the cover to Save or through Done to the parent backdrop. Apply the existing tap guard across both dialogs. Added regressions; both engines now retain the record, show Not set, make zero reveal writes and keep the parent open. Verified interrupted locks, edits while pending, stale storage and write errors leave the saved state untouched. A compact maximum summary showed a partial line below the scroll region; wrap up to three lines without exposing text in the padding. All 12 browser fixture runs and `./check` passed. Next: verify the reviewed release on Pages.
- A second review found native input before click: double tapping the card or cover could set pain to Moderate at 375×812 with reduced motion. Both engines saved 3 on a fictional Happy-only date. Guard the slider from pointer down through release, including touchstart, and add a regression. Mouse double-click checks now save null.
- Rebased onto the cover correction (#30), retaining both the mask and its four added fixture lines. The last WebKit selection fixture was served across the checkout change and failed with duplicate classic declarations; rerun the matrix on a stable tree. Shared neutral action fills now distinguish Cancel from Save or Done without near-black fills. Checked dark text and 44px minimum targets on both engines at 320px and 390px. Next: final review, CI and Pages checks.
- All 12 browser fixtures passed on the integrated #30 tree. Double-tap tests saved null on touch as well. Re-review found triple taps could select Severe and a held mouse release could select No pain: blocked presses did not advance the burst clock. Remember suppressed press and release timestamps, including when no click fires. Extended the regression. Triple taps and a 420ms hold now both saved null in WebKit and Chromium. Next: review the correction and verify the pinned release.

## Lightweight design system

- Baseline `4b0161f`: inspected the monthly calendar and current privacy reveal. Captured desktop and phone states in isolated Chromium and WebKit. Retain the Today pill, slim Yes/No faces and branded cover. The new action standard is 44px, with trailing icons and unboxed icon-only controls.
- Expose the pending write on its initiating control without disabling editing or changing the lock guard. Added browser assertions for interruption, replacement, dismissal, failure and publication. Reapplied after the mask and feelings releases. Include standalone feelings Save and confirmed last-answer removal; Done only modifies the parent draft. Next: visual states and component consolidation.
- Centralized the shared styles and 44px targets. Replaced dark action fills and selection states with light neutrals and dark ink; primary, secondary, hover and pressed contrast is 10.48:1, 12.28:1, 9.48:1 and 8.56:1. Confirmations use danger text (at least 4.93:1). Kept semantic red/pink calendar marks, mint/rose answers, mood and symptom colors. Removed only the small bottom-right legend. Updated the Guide to match selection rings. Preserved wheel geometry, the corrected first mask frame, and 75/150ms reveal offsets.
- Initial visual tests caught an invalid switch gradient and undersized icon-only targets. Corrected thumb positioning and target specificity. Review on the earlier base caught dimmed busy focus, lost date cues, unreadable confirmations, invalid wheel sizes and a transparent privacy cover when only one nested stylesheet refreshed. Reproduced those in both engines. Underline pending actions rather than fading them, honor cached hooks and keep state-critical defaults and immediate cover resets. A fresh sheet module with cached base CSS collapsed footer buttons to 16px; retaining the original neutral hook restores 44px targets.
- Integrated the #31 draggable sheet, pinned launch action, Save/Done, Cancel, Clear, five-stop slider and shared cat-first chips. Kept draft, drag, repeat-input and historical entry behavior. A probe initially released Save over the backdrop, canceling the sheet; actual Save and keyboard Tab verified its pending focus ring. Inspected mobile and desktop screens and exercised both engines: all 12 normal/reduced-motion fixtures passed, and touch save/reopen passed at 320×568, 390×844 and 375×390. No physical phone test. `./check`: 26 passed, 37 assets OK. Next: final combined review and published checks.
- Documented shared primitives, tokens, approved exceptions, reuse and extension rules in DESIGN.md and AGENTS.md. Next: independent review of the combined diff, CI and live verification.

## Taller wheel without month arrows

- A Sunday month-end followed by a Monday start left two complete rows only 8px apart. Increased the break to 14px and reserved room for up to two breaks without moving the actions. Reclaimed space around the calendar, put the year inline and raised the ceiling to ten rows. Kept at least 44px per date even at 320px wide.
- Removed the arrow buttons and guide row; retained Page Up / Page Down, scrolling, painting and the floating Today control. Removing both element IDs outright left the page hidden with an earlier cached module. Two non-rendering templates preserve those startup hooks. No changes to storage or date eligibility.
- At 390×844 starting February 2027, the wheel grew from 440px (59 dates) to 508px (63). At 375×667 it gained a week; 320×568 retains five whole rows. Mobile WebKit and Chromium checked all 1,096 dates and 35 internal boundaries in 2026–28, gaps and blank weekdays, simulated safe insets, both return directions, reduced motion, resizing and mixed caches. No physical phone test.
- A WebKit fixture tried to scroll while focus was still moving to May 9; let that frame finish before the next input. A separate edge-scroll timeout did not recur in repeated selection runs. Reapplied on the updated feelings sheet and neutral design system. All 12 browser fixtures and 12 mixed-cache cases passed. Verified maximum summaries, guide, 44px actions and saved dates in 2025 and 2029 across a new write. The three-year window is for inspection, not a cutoff. `./check`: 26 passed and 37 assets OK. Next: independent review, repeat checks, CI and live verification.
- An additional mixed-cache check found the wheel reaching 5px past the lower rule at 320×568 with only the prior responsive stylesheet. Keep one break in the existing wheel margin and reserve the second in the calendar padding. With that cached stylesheet the wheel now ends 9px above the bottom edge; the current sheets retain the same geometry. All 12 single-sheet cases launched and 132 size changes per engine showed no clipping or outer overflow.
