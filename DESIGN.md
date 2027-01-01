# Loom design system

Use native HTML and the ordered styles in `docs/styles.css`. No build, component runtime, or remote assets. Look in `docs/index.html` **and** `docs/ui/` for existing markup before adding a control.

## Tokens

`docs/styles/base.css` owns shared custom properties. `responsive.css` adjusts the tokens for all consumers together. Names below omit `--`.

| Role | Tokens and approved defaults |
| --- | --- |
| Surfaces and type | `canvas` #f8faff, `white` #fff, `ink` #262939, `body-ink` #51576c, `muted` #63677c |
| Actions and selection | `action` #d9dce2, `mist` #ebedf1, `hover` #cdd2da, `pressed` #c2c8d2, `selection-ring` #636d7e. Use dark `ink` on these light surfaces. |
| State | `red` #c8233c confirmed, `pink` #c02c74 potential, `potential-bg` #fff5fa, `danger` #94203d, `warning` #903d2d, `focus` #457fc1 |
| Status and lines | `summary-bg` #c4e4ff, `summary-ink` #213954, `rule` #646c8c36 |
| Type | Inherit local Inter. `text-tiny/xs/sm/md` = 12/13/14/15px in rem. `weight-body/label/medium/action/title/strong` = 400/470/510/560/590/650. Use `tracking`, `tracking-label` or `tracking-field`. Brand and fluid headings retain their own scale. |
| Space | `space-1` through `space-6` = 4/8/12/16/20/24px; `gap` 6px between label and icon, `gutter` 10px between controls, `sheet-pad` 30/24/21/16px. Layout owns safe-area insets. |
| Controls | `tap` 44px, `icon` 20px, `radius-button` 10px, `pill` fully rounded. `thin` 1px, `ring` 2px, `focus-width` 3px with equal offset. `disabled` .5 opacity. |
| Motion and layers | `interaction` 200ms, `enter` 240ms, `expand` 280ms, `ease-out`. Keep times in ms: `ui/cover.mjs` also reads entrance timing. `art-layer` −1, `header-layer` 1; native modal top layer. |

Component palettes live with their consumers. `dialogs.css` defines `choice` (frosted white), `choice-ring`, `choice-shadow`, `choice-radius`, `choice-text`, `switch-off`, `yes`/`yes-ink` (mint), `no`/`no-ink` (rose), `answered`/`answered-ring` and `locked`. Use the `sheet-*` width, radius, surface and shadow and backdrop `frost` there. `calendar.css` owns `disc`, `disc-shadow`, `disc-hover`, `disc-transition` (300ms) and the measured wheel geometry.

## Actions

```html
<button type="submit" class="button wide">Save check-in</button>
<button type="button" class="button secondary">
  Select days
  <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#selectIcon"/></svg>
</button>
<button type="button" class="button icon-only" aria-label="Close">
  <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#closeIcon"/></svg>
</button>
```

- Exactly one of: text, text then one visible icon, or one named icon-only action. Never empty. Reuse the inline Tabler paths and keep their license.
- `.button` is primary. Add `secondary` for an alternate action, `quiet` for low emphasis, or `danger` for deletion. `icon-only` is a bare glyph in a transparent 44px square, not a floating overlay. Do not combine it with another variant.
- Text actions are 44px tall at normal text sizes, centered, with `gutter` padding and `button-text` (15/14/13.36px). Width follows content; `wide` fills its parent slot. Size the row, not its individual buttons. No per-screen appearance overrides.
- Use the same light neutral fills and dark labels for actions and selections, including the Today pill, time tiles and feelings actions. Keep selected tiles and dates distinguishable by a ring. Keep period red and potential dots pink. Delete and Confirm removal use danger text on a light face.
- Enabled controls have hover and press feedback. Keep keyboard focus visible. Use native `disabled` for unavailable actions. Pass the initiating button to `writes.persist` for `aria-busy` while saving; do not replace labels, move focus or block cancellation.

## Reuse and extension

- Use `dialog` + `.sheet`, `.dialog-header` and the shared Close action for Guide and Editor. Keep the backdrop, reversible entrance, Escape and focus restoration. The full-screen privacy cover is separate.
- Use `editor.mjs`'s `options()` for times. Native checkboxes share one `.options` tile and selection treatment. Keep historical answers and explicit deselection. Quick time tiles commit directly. `.answers` keeps a slim 32px face in a 44px target; `.period-toggle` is the checkbox switch.
- Reuse `feelings.mjs` for a draggable `.bottom-sheet`: `paper` surface, shared `sheet-radius`, dim backdrop, `rise` (420ms), `.sheet-handle`, `.sheet-scroll` and `.sheet-footer`. Only the handle drags. Keep the launcher inside the daily log. Save publishes standalone feelings; Done only stages the parent draft.
- Use `feeling-controls.mjs` for the optional native five-stop `.slider` with Clear and for `.chip` checkboxes. Not set differs from No pain. Mood and Symptom share 44px targets, a leading decorative cat where available, selection rings and motion. Their `tint` / `selected` / `edge` variants are lavender (#f1edff / #ded4ff / #8065c1) and mint (#e3f6ee / #bef0d9 / #378363). These are multi-select fields, not action buttons. Keep previously logged choices available.
- Use `dayButton()` for date cells. Scroll the wheel or use Page Up / Page Down on a date. The `.toolbar` pairs the month and year with `.today-btn`, visible only when today is offscreen. Fit up to ten whole rows with a 14px month break so even consecutive full weeks read as separate months. Reuse the date treatments for guide examples. Use `.demo` / `.sample` with `showWarning()` for errors and `#summary` for the live feelings summary.
- Extend the shared component only for a real new role. Document the reason and update this file. Keep calculated positions and one-off artwork geometry local. Respect reduced motion, interrupted exits and the separate input/privacy timers.
- Follow `README.md` for hashes, `./check` and browser fixtures. Check compact and desktop layouts, long labels, dynamic states, focus and both motion modes in WebKit and Chromium.
