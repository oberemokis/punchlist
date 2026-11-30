# Clamping an anchor into the viewport pins badges of off-screen elements

Source: `packages/extension/src/content/item-elements.ts` (`isShown` accepts any non-empty
rect), `markers-session.ts` (redraws on every scroll frame), `markers-view.ts`; checked
2026-11-30 at staged diff 5b18c67f.

- `isShown` tests only `width > 0 || height > 0`, so elements scrolled above or beside the
  viewport, off-canvas drawers translated out of view and slides of a horizontal carousel all
  stay in the marker set with real, off-viewport rects.
- A plain `Math.max(rect.top, room)` or `Math.min(rect.right, viewportWidth - room)` moves the
  badge of every such element onto the viewport edge, where it floats over unrelated page
  content and, being a clickable button, takes clicks there.

Why it matters: the marker badge is a fixed-position, pointer-events-enabled button.

How to apply: clamp an overlay anchor only into the part of the element's own rect that
intersects the viewport (for example `Math.min(Math.max(rect.top, room), rect.bottom)` and
`Math.max(Math.min(rect.right, width - room), rect.left)`), and probe elements scrolled fully
past each edge.
