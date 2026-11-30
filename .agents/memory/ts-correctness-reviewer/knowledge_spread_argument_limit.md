---
name: V8 throws on a spread call with too many arguments
description: In V8 (Node 24.22.2) `Math.max(0, ...array)` throws RangeError once the array holds about 125k entries; JSC (Bun 1.3.5) still succeeds at 600k, so Bun tests never show it.
metadata:
  type: reference
  modified: 2026-11-30
---

## Confirmed fact

- Probe on 2026-11-30: `Math.max(0, ...Array.from(v.matchAll(/`+/gu), ([r]) => r.length))`
  with `v = "`a".repeat(n)`. Node 24.22.2 (V8) succeeds at n = 70 000 and throws
  `RangeError: Maximum call stack size exceeded` at n = 150 000. Bun 1.3.5 (JSC)
  succeeds up to n = 600 000.
- The threshold depends on the engine's stack size, so the exact count in a
  Chromium renderer is not the same as in Node; the limit exists there too.
  SpiderMonkey (Firefox) was not probed.

## Why it matters

Any spread or `apply` over an array whose length the page controls (runs or
tokens found in an attribute, text or selector, which have no length cap)
can throw in Chromium while the Bun-based unit tests pass. In core that turns
prompt rendering or redaction into an exception on a hostile page.

## How to apply

Flag `Math.max(...x)`, `Math.min(...x)`, `push(...x)` and `fn.apply(null, x)`
where `x` grows with page input; ask for a loop or `reduce`. Probe with Node,
not Bun.
