---
name: A cut before masking can split a secret the mask then misses
description: Redaction patterns need the whole token; any length cap applied before masking can leave a partial e-mail, card or JWT that no pattern matches.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

- Probe on 2026-11-26 (Bun 1.3.5, happy-dom 21.0.4) against core `visibleText`
  and `cleanText`, which cap collected text at 1024 UTF-16 units, then mask,
  then cut to 120 code points:
  - a 2048-character JWT (header plus payload longer than 1024) loses its second
    dot to the cap, `JWT_PATTERN` no longer matches, and the output is the JWT
    header and the start of the payload; the payload decodes to an e-mail;
  - `[jwt]` is a constant 5 characters, so a long JWT before the cap shrinks
    the masked prefix to almost nothing and the cut tail (`ann.lee@`,
    `4111 1111 1111`) lands in the output unmasked;
  - whitespace-only text nodes are charged against the cap before collapse,
    so about 1000 of them (formatted markup, inline SVG) move the cut into the
    first 120 visible characters.
- No mask has a fixed compression ratio: any mask that replaces an unbounded
  run with a constant token breaks a "masked output is at least a third of the
  input" argument.

## Why it matters

P-RED-3 promises that e-mails, cards and JWTs never reach the prompt.
Short-input tests (the cut at 120 after masking) pass while the pre-mask cap
leaks.

## How to apply

For every length cap on page text, check whether it runs before masking. If
it does, probe a token that crosses the cap (a JWT longer than the cap, an
e-mail or spaced card right at the boundary) and a prefix that masks or
collapses to almost nothing. A cap is safe only if a cut-off tail is dropped
before masking or provably lands after the final cut.
