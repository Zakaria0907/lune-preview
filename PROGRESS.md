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
