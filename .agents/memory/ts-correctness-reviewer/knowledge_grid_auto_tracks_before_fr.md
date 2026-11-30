# Grid `auto` tracks grow to max-content before `fr` tracks get any space

Source: CSS Grid Level 2, §12.6 Maximize Tracks and §12.7 Expand Flexible Tracks
(https://www.w3.org/TR/css-grid-2/), 2026-11-30.

- A `minmax(0, 1fr)` track has base size 0. §12.6 distributes free space to every
  non-flexible track up to its growth limit (max-content for `auto`) first; §12.7 gives the
  flexible track only what is left, possibly zero.
- So in `auto minmax(0, 1fr) auto` the `auto` columns keep their full max-content width and the
  `fr` column is the one squeezed. `text-overflow: ellipsis` inside an `auto` column never
  triggers while an `fr` sibling still has width to give.
- Flex children squeezed this way shrink to their min-content; with `overflow-wrap: anywhere`
  (the theme sets it on every `button`) that is about one character, so labels wrap onto extra
  lines instead of overflowing.
- `white-space: nowrap` on those buttons raises their min-content to the full label, so a
  non-wrapping flex row in a `minmax(0, 1fr)` column overflows its track and paints over the
  next column instead of wrapping (checked 2026-11-30 on the bar's ≤600 px layout, staged diff
  a34ef650).

Why it matters: the bar's column template decides which part gives way when the row is full.

How to apply: when a grid row must stay on one line, put the part meant to truncate in the
`minmax(0, 1fr)` column and keep controls in `auto` columns; check the widest state (every
optional button visible, longest label) rather than the default one, at every media
breakpoint, since a rule added for the wide layout also applies to the narrow ones.
