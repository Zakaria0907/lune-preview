# Loon preview

- Removed time rings and blue date fills. A logged period keeps a pale red fill and one red border, thicker when selected. Time is still editable.
- Moved the light blue feelings summary onto its own row below the selected date so two moods and a long pain label fit on small screens.
- Allow up to two moods. Deselect one to swap it. Pain remains optional and independent; skipping it differs from choosing “No pain”. Entries remain fictional and reset on reload.
- Could not reproduce losing a period when adding a mood on the previous preview. Verified saving a period, editing feelings and time, reselecting the date, clearing choices, switching off the period, deleting, and opening sample entries and the guide in mobile Chromium and WebKit at 320–390 px.

## Calendar cache fix

- Reproduced a blank month and zero dates when the previous script expected a removed guide element. The HTML now requests the script and stylesheet with the first 12 characters of each file’s SHA-256. `./check` rejects stale versions.
- Simulated cached `139e467` assets in mobile WebKit and Chromium. Both bypassed the old URLs, showed 35 dates, and matched clean `b4279d7` screenshots. Verified navigation, sample entries, the guide and a check-in. No design or logging changes.
- Next: verify the published preview. Already cached HTML can still reference the old URLs until refreshed. Browser simulation does not replace testing on a physical iPhone.
