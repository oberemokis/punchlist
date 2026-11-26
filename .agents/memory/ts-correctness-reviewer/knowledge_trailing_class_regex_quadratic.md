---
name: A trailing `[set]+$` regex is quadratic on interior runs
description: In V8 (Node 24) and JavaScriptCore (Bun 1.3.5), a global regex with a `[chars]+$` alternative costs the square of each interior run of those characters; 40k interior spaces take about 2.5 s.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

- Probe 2026-11-26, Bun 1.3.5 and Node v24.22.2, on
  `/^[\s\u0085​-‍⁠]+|[\s\u0085​-‍⁠]+$/gu` used
  with `replace(…, "")` (`trimText` in `packages/core/src/blank-text.ts`, step
  D fix round): the input `"x" + " ".repeat(n) + "x"` took 150 ms at n = 10k,
  600 ms at 20k and 2.4–2.6 s at 40k, the same with `\n` runs. Neither engine
  optimizes the `+$` attempt that starts at every position inside a run and
  fails at the end.
- The leading `^[set]+` alternative alone is linear; the cost comes from the
  unanchored trailing alternative.

## Why it matters

A hand-written trim over a custom character set is a common fix when
`String.prototype.trim` misses characters (see the NEL note). Running it on
text the page controls, or on long user comments in a parser that runs on
every storage read, turns a long whitespace run into a freeze of the content
script or the background.

## How to apply

Flag `X+$` (or `\s+$`) regexes over unbounded input. Correct: strip the end
with an index loop that tests one character at a time, or anchor the
leading part with a regex and walk back from `length` for the trailing part.
Probe with `"x" + run + "x"` at 10k and 40k and compare the timings.

## Addendum (step C confirmation review, 2026-11-26)

- At n = 100k the same input took about 15 s in both engines (Bun 1.3.5 and Node).
- A length bound protects nothing if a trim runs before it. `isRequestId` in `reader-message.ts` called `isNonBlank` (which uses this trim) before checking `length <= 64`, so a page-forged reply with a 100k-character `requestId` blocked the thread for about 15 s. Put length bounds first in every guard over untrusted strings.
