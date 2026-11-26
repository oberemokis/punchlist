---
name: U+0085 is a line break but not JavaScript whitespace
description: String.prototype.trim and the regex class \s skip U+0085 (NEL), while they treat U+2028, U+2029, \v and \f as whitespace; Unicode line-break splitters that include NEL disagree with trim-based blank checks.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

- Bun 1.3.5 probe (2026-11-26): `"\u0085".trim()` is `"\u0085"`, and
  `/\s/u.test("\u0085")` is `false`. `" ".trim()`, `"\u000b".trim()` and
  `" ".trim()` are `""`. This follows ECMAScript: WhiteSpace is TAB, VT,
  FF, ZWNBSP and category Zs; LineTerminator is LF, CR, U+2028 and U+2029.
  NEL (U+0085) is category Cc and is in neither set.
- U+0085 is a mandatory line break in Unicode (UAX #14 class NL), so splitters
  written as `[\n\v\f\r\u0085  ]` treat it as a break.
- The C0 separators `\x1c`–`\x1e` are not trimmed either; Python's
  `str.splitlines` breaks on them, JavaScript and Unicode line breaking do not.

## Why it matters

A value that passes a `trim() !== ""` blank check can still be blank once it
is split at Unicode line breaks, and `trim()` before such a split leaves a
leading or trailing empty line. In Punchlist this hit the comment of the
prompt (step D, `commentLines` in `packages/core/src/prompt.ts`): a comment
`"\u0085"` passes `isNonBlank` and renders as an empty "Что сделать:".

## How to apply

Where code both trims or blank-checks with `trim()`/`\s` and splits or
flattens with an explicit line-break class, check that the two sets agree;
probe with `\u0085` at the start, at the end and alone.
