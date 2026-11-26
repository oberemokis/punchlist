# JavaScriptCore misses a `u`-flag match right after a lone high surrogate

Source: probe in Bun 1.3.5 (JSC) and Node (V8), 2026-11-26, step C confirmation review (comparing the old regex `trimText` with the index scan in `packages/core/src/blank-text.ts`).

Fact: `"\ud800﻿".replace(/^[\s…]+|[\s…]+$/gu, "")` returns the input unchanged in JSC, but returns `"\ud800"` in V8. The trailing match that starts right after an unpaired high surrogate is not found in JSC. A per-code-unit test (`charAt` plus a one-character regex) gives the V8 result in both engines.

Why it matters: Safari runs JSC. A `u`-flag regex used for redaction or cleaning can miss a match next to a lone surrogate in Safari only, and a pass in Chromium or Node hides this.

How to apply: for `u`-flag regexes over page text that must match, include lone surrogates in the probes and run them in Bun or WebKit as well as V8. Prefer index scans for trims.
