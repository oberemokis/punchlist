# A live region hidden while empty may not announce its first message

Source: MDN "ARIA live regions" (last modified 2026-09-11), checked 2026-11-30 while
reviewing the bar hint (`role="status"`, `.hint:empty { display: none; }` in
`packages/extension/src/content/overlay-styles.ts`). Screen readers were not run.

Fact: assistive technologies announce only dynamic changes in a live region that is
already exposed to them. MDN advises establishing the region empty and letting it be
exposed before updating its content. An element with `display: none` is not in the
accessibility tree, so if the text arrives as the `:empty` rule stops matching, the
region and its content are exposed at the same moment. Support varies by browser and
screen reader. `role="alert"` has special handling and is usually announced even when
it is inserted together with its content.

Why it matters: the overlay and the theme hide empty status lines with `:empty
{ display: none }` (`.hint`, `.notice`). That is safe only while the region is never
empty. When a change adds an empty state, failure and status messages can go silent for
screen reader users.

How to apply: when a `role="status"` or `aria-live` element can become empty, check
whether its empty style removes it from the accessibility tree. Prefer collapsing it
visually (no padding, no border, zero height) over `display: none`, or keep a wrapper
that is always rendered. Mark the claim unverified until it is tested with a screen
reader in each target browser.
