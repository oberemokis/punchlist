---
name: JavaScriptCore regex gives up silently on very long matches
description: In JSC (Bun 1.3.5, the engine of Safari), a backtracking regex whose single match spans about 800k characters returns no match instead of throwing; V8 matches the same input.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

- Probe on 2026-11-26 with Bun 1.3.5 (JavaScriptCore) and Node 24.22.2 (V8):
  `/(?<![\w+])\d(?:[ -]?\d){12,}(?!\w)/gu` on `"4111 1111 1111 1111 ".repeat(n / 20)`
  finds one match of length n − 1 up to n = 700 000 in both engines. At
  n = 800 000 and above, JSC's `match` returns `null` and `replace` leaves the
  text unchanged, without an exception. V8 still matches at n = 2 000 000.
- The cutoff depends on the pattern and the input. Treat it as a resource
  limit, not as a fixed length.

## Why it matters

Safari runs JSC. A redaction or validation regex that relies on one long
match can report "nothing found" in Safari when Chromium and Firefox find a
match. That lets the raw text through, and Bun-based tests on short inputs
never show it.

## How to apply

When a redaction pattern can match an unbounded run (digits with separators,
long tokens), check that callers bound the input length, or that the code
tokenizes into bounded pieces before checking. Do not take a V8 or a short
JSC result as proof that the pattern covers long inputs. In a review, probe
inputs of about 1M characters under `bun` as well as `node`.
