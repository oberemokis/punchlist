# Hidden elements can resolve and then measure as a zero rect at the viewport origin

Source: `packages/extension/src/content/live-element.ts`, `packages/core/src/element-text.ts`
and `visible-text.ts`; CSSOM View `getBoundingClientRect()` (an element without a layout box,
for example `display: none`, returns a DOMRect with x, y, width and height 0), 2026-11-30.

- `liveElementOf` checks selector uniqueness, tag and fingerprint, not visibility.
- `visibleText` drops hidden subtrees, so a hidden element whose stored text came from visible
  text stops matching; one whose fingerprint text came from `aria-label`, `title`, `placeholder`
  or was empty (icon buttons, inputs, images, empty containers) still resolves while hidden.
- An overlay box or badge anchored to such an element lands at (0, 0) of the viewport. Elements
  clipped by an `overflow` ancestor (carousels, scrolled lists) keep a real rect outside the
  clip, so a fixed-position anchor floats over unrelated content.

- `markers-session.ts` resolves elements only on mutation, on `refresh()` and once a second;
  scroll, resize and `transitionend` redraw the cached elements. A visibility filter applied
  only at resolve time misses an element hidden without a DOM mutation (CSS `:hover` menus) for
  up to a second (checked 2026-11-30 at staged diff c26f34d1).

How to apply: any fixed-position overlay drawn over resolved elements (markers, spotlight,
picked boxes) must skip zero-size or invisible elements (`checkVisibility()` or an empty rect)
and, if it should match what the user sees, elements outside their clipping ancestors.
