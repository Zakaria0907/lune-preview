# Loom

A static cycle calendar. GitHub Pages serves `main:/docs` at [Loom](https://zakaria0907.github.io/lune-preview/). No installation or build step.

**Use fictional records only.** Entries live in this browser’s origin, where other pages can read them. Clearing browser data loses entries; Safari and Home Screen storage can differ. The welcome cover is for visual privacy, not authentication.

## Run and check

```sh
./check                                      # Node.js 20+ and GNU sha256sum
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open `http://127.0.0.1:8000/` in a fresh browser profile. Use HTTP, not `file://`: the page imports native modules. Saving needs local storage and Web Locks.

CI runs the same `./check` as local development. It runs `tests/unit/` (domain, dates, historical snapshots and storage failures), parses browser scripts, and checks the published tree. To exercise the actual browser flows, serve the committed app and fixtures together on a separate local origin:

```sh
site=$(mktemp -d)
git archive HEAD docs tests/browser | tar -x -C "$site"
python3 -m http.server 8001 --bind 127.0.0.1 --directory "$site"
```

Open each page below in its **own fresh browser context** and check for `PASS`. They write fictional data and refuse a nonempty diary. Test WebKit and Chromium with both regular and reduced motion.

- `/tests/browser/check-ins.html` — questions, editing, history, form protection, date changes and delayed writes.
- `/tests/browser/selection.html` — hold, paint, edge scrolling and selection across a year boundary.
- `/tests/browser/cover.html` — launch, return, idle, draft recovery and repeated input.

## Where changes belong

See [DESIGN.md](DESIGN.md) for shared styles, component examples and UI verification.

| Under `docs/` | Responsibility |
| --- | --- |
| `index.html` | Accessible shell, form policy, guide, dialogs and inline Tabler icons with their MIT notice. |
| `calendar.js` | Classic entry: connect the clock, diary and UI; gate pending writes and coordinate launch. |
| `check-ins.js` | Model using an injected day clock and read/write/remove store. Stored IDs are independent of display text and current choices. |
| `tab-store.js` | Row conversion and `loom.check-ins` snapshots. Read v1–v5; only an explicit, validated change under a lock writes v5. Pain levels 1–5 map to None, Mild, Moderate, Strong and Severe; null means unanswered. |
| `ui/week-calendar.mjs`, `ui/month-rows.mjs`, `ui/gestures.mjs` | Wheel, month layout, navigation and selection; native input, hold and edge painting. |
| `ui/editor.mjs`, `ui/cover.mjs` | Draft and quick questions; privacy, idle handling and reveal animation. |
| `ui/feelings.mjs`, `ui/feeling-controls.mjs` | Nested sheet, handle, optional slider and shared choice chips. Save logs just feelings on blank today; Done stages changes for the current draft. |
| `meowmoji/` | Local artwork. See [sources and unverified redistribution terms](ARTWORK.md). |
| `ui/dates.mjs`, `ui/day-display.mjs`, `ui/check-in-labels.mjs` | Civil-day arithmetic, calendar rendering and labels. |
| `styles.css`, `styles/` | Ordered base, calendar, dialogs, responsive overrides, feelings sheet and cover rules. |
| `*.png`, `pearl.webp`, `Inter.woff2`, `Inter-license.txt` | Published artwork, font and license. Keep existing public paths for cached pages. |

## Changing a published file

`checks/site.sha256` is the reviewed inventory, not a generated build. Add or remove paths deliberately. For a changed script, stylesheet or welcome image, use the first 12 characters of its SHA-256 in every referring `?v=` URL. Work from imported files back to the entry and HTML. Update full hashes for each changed file, including `index.html`, then run `./check`.

```sh
(cd docs && sha256sum ui/editor.mjs calendar.js index.html)  # example dependency chain
```

Old HTML can request fresh copies of the three deferred scripts, and a cached script can see new markup. Preserve the entry paths, classic syntax, DOM hooks and storage contract. Verify both cold and mixed-cache loads before release. `PROGRESS.md` records previous releases and regression history.
