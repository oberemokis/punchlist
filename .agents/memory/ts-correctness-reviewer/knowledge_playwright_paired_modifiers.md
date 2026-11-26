# Playwright collapses paired keyboard modifiers

Source: installed Playwright Core 1.65.1, `lib/coreBundle.js` sections for
`packages/playwright-core/src/server/input.ts` and the US keyboard layout
(2026-11-26).

`Keyboard` tracks pressed keys by `description.code` but active modifiers by
`description.key`. `ShiftLeft` and `ShiftRight` have different codes and the
same logical key, `Shift`. The first `up()` removes `Shift` from the modifier
set passed to the browser, even with the other side still held in the code set.

Why it matters: a Playwright test pressing both Shift keys does not prove that
a browser reports physical modifier state until the last key is released.

How to apply: test the handler against explicit Shift keyup modifier values,
use browser automation for the single-key path, and check the physical paired
keys manually when their behavior matters.
