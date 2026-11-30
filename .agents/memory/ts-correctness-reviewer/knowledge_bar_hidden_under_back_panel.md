# The bar is unreachable while the panel returns to its back view

Source: code reading of `packages/core/src/overlay-transition.ts` (`whileIdle` `item:open`,
`remove`, `cancelPicking`) and `packages/extension/src/content/overlay-styles.ts`
(`.bar:has(+ .panel[open]) { opacity: 0; }`), 2026-11-30.

- An item opened from the list records `back: "list"`; delete, discard, save and picking cancel
  all return to `idle(state.back)`, so the list dialog reopens with `showModal()`.
- While any panel view is open the bar has opacity 0 and, being outside the modal dialog, is
  inert. Anything the bar offers right after a form action (a timed "Restore", a status hint)
  is invisible and unclickable until the user closes the list.
- happy-dom ignores both `inert` and opacity, so `button.click()` in a unit test does not prove
  the control is reachable.

How to apply: for a new bar control or hint triggered by a form action, trace the `back` panel
of every entry path (list row, marker badge, picking) and check that the control is reachable in
the resulting state, or that its timer starts only once the panel is closed.
