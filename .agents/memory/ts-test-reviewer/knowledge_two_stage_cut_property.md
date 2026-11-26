---
name: Properties on a far cut must make the cut visible
description: A property about text cut at the 1024-character collection cap is vacuous when the output keeps only the first 120 code points of plain filler.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

`visibleText` in `@punchlist/core` collects at most 1024 characters, then
masks and cuts to 120 code points. The property "never keeps part of personal
data that the limit cuts" in `packages/core/test/visible-text.test.ts` puts
950–1100 `x` characters before the data, so the output is always the first 119
`x` plus `…` (or empty): it kept passing with `withoutCutTail` removed
(mutation probe, 2026-11-26). The rows that prefix a JWT (masked to `[jwt]`,
which shrinks the text and pulls the cut tail into view) did kill it, and so
did a sweep `cleanText(jwtOf(n) + " " + data + " tail")` with `n` in 990–1040.

## Why

Two cuts at different positions hide each other: an assertion on the output
only sees what survives the second, shorter cut.

## How to apply

For any property on the far cut, check that the data can reach the visible
window, for example a prefix that masking collapses, and confirm the property
fails on a mutant that removes the far-cut handling before trusting it.

Source: element-description review (step B) of `visible-text.ts`, 2026-11-26.
