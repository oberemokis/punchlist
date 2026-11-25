---
name: happy-dom cannot parse escaped CSS selectors
description: happy-dom 21.0.4 rejects or mismatches selectors with CSS escapes that real Chrome resolves; test escaping against CSS.escape and real selector parsing in a real browser.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

- happy-dom 21.0.4's `querySelector` throws "is not a valid selector" for
  escaped punctuation (`#\~`, `#\.`, `#\(`, `#\[`, `#\#`, `#\'`, `#\+`) and
  for `\"` inside a quoted attribute value, and returns the wrong result
  (no match) for code-point escapes such as `#\31 ` (an id starting with a
  digit) and escaped control characters. Its `CSS.escape` agrees with the
  CSSOM serialization.
- Headless Chrome 158 resolved all 778,216 probes (every code point up to
  U+2FFFF alone and next to other characters, as an id through
  `escapeIdentifier` and as an attribute value through `escapeString`), and
  `escapeIdentifier` from `@punchlist/core` equals Chrome's `CSS.escape` on all
  of them.
- happy-dom 21.0.4 also throws "is not a valid selector" for an unescaped C1
  control character (U+0080 to U+009F) in an identifier, such as `div.\u0085`,
  which CSS allows and Chrome resolves; every other non-whitespace,
  non-surrogate code point from U+0080 up to U+2FFFF parses there.
- An id or class holding a lone surrogate (U+D800–U+DFFF, set by a script) is
  not matched in Chrome by `#`/`.` plus its `CSS.escape` form, the same as
  one holding NUL, while a quoted attribute selector with the lone surrogate
  does match. happy-dom 21.0.4 matches the escaped class, so a test of the
  fallback for such values passes or fails differently there than in Chrome.
- Without Playwright installed, a quick real-browser probe is a script bundled
  with `bun build` and run through
  `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless
  --user-data-dir=<scratch> --dump-dom file://<page>.html`, with the result
  written into the page text.
- Vitest browser mode with Playwright 1.65.1 (Chromium 159, Firefox 159,
  WebKit 27.2) passes `packages/core/test/selector.browser.test.ts`: escaped
  ids, classes and tag names resolve, lone-surrogate and NUL values fall back
  in all three engines the same way as in Chrome above, and `:nth-of-type`
  counts siblings of the same namespace only.

## Why

A test that feeds escaped selectors to happy-dom fails on correct code, and
dropping escaping to satisfy happy-dom would break real pages.

## How to apply

In happy-dom tests compare escaping with `CSS.escape` and keep generated
tokens to characters that need no escaping. Prove real selector parsing in
`*.browser.test.ts` files, which run only in the Vitest browser project in
Chromium, Firefox and WebKit (D17).

Sources: probes in Vitest 5.1.2 with happy-dom 21.0.4 and in headless Chrome
158, and the browser project of `vitest.config.ts`, on 2026-11-26.
