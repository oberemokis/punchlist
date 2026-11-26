---
name: fast-check string units and their blind spots
description: fast-check 4.11.0 default `fc.string()` is printable ASCII only, and no built-in unit yields lone surrogates, so properties over them miss line breaks, NEL, zero-width characters and half surrogates.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

- The default unit of `fc.string()` in fast-check 4.11.0 yields only printable
  ASCII, U+0020–U+007E: a 20 000-sample run had 95 distinct code units and no
  `\n`. So it never produces `\n`, `\r`, `\t`, `\v`, `\f`, NEL (U+0085),
  U+2028/U+2029 or zero-width characters.
- The `binary` unit is "any possible code point (except half surrogate pairs)"
  over U+0000–U+10FFFF; `binary-ascii` covers U+0000–U+00FF. No built-in unit
  yields a lone surrogate.

## Why

Prompt rendering and comment handling flatten line breaks and trim invisible
characters; a property such as "one heading line per item" or "no trailing
spaces" over default `fc.string()` fields can never fail on those, so it looks
like a guard while it is not one. Page data set by scripts can also hold lone
surrogates that `binary` never reaches.

## How to apply

When a property's invariant concerns line structure, whitespace or invisible
characters, check the arbitrary's unit; ask for explicit example rows or a
custom unit, e.g. `fc.string({ unit: fc.constantFrom("a", " ", "\n", "\r\n",
"\u0085", " ", " ", "​") })`. For lone surrogates, mix in
`fc.integer({ min: 0xd800, max: 0xdfff }).map((c) => String.fromCharCode(c))`.

Sources: `packages/core/node_modules/fast-check/lib/fast-check.d.ts` (string
constraints, `unit` docs), read on 2026-11-26; `fc.sample(fc.string(), 20000)`
probe during the prompt review, 2026-11-26, where mutants that stopped
flattening `testId` survived the prompt property test.
