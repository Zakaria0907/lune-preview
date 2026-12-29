# Loon preview

- Renamed the preview to Loon. Period entries now use full red rings with a light fill. Other check-ins keep their animated time rings.
- Added one selected-day bubble for optional mood and pain. Entries remain fictional and reset on reload.
- Verified editing, deletion, date navigation and layouts at 320–390 px in mobile Chromium and WebKit. Used full Chromium because the separate headless shell was unavailable. Shorter spacing fixed a partially visible bubble at 320 × 568.
- Combined mood and pain under one optional “How are you feeling?” question. Each choice can change or clear independently. Skipping pain stays distinct from choosing “No pain”.
- The longer pain labels needed another row. Reduced spacing on short screens to avoid 11 px of scrolling at 320 × 568.
- Verified saving, reopening, changing and clearing both choices in mobile Chromium and WebKit at 320, 360, 375 and 390 px. Period and time controls, rings, cancel and delete also passed.
- Next: review the local preview before publishing any changes to `docs/`.
