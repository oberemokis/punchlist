---
name: ts-test-rules
description: >-
  Test review rules for the TypeScript code of Punchlist across the five
  test layers of D17 (Vitest 5 with happy-dom and fast-check, Vitest browser
  mode in Chromium, Firefox and WebKit, Playwright e2e in Chromium, manual
  passes): behavioral coverage of the diff, coverage of the edge cases found
  by correctness, test quality (assertions, timers, DOM and extension API
  fakes, mocks, focus and skip), which layer is the right evidence, and
  property tests.
---

# Test rules (TypeScript / browser extension, the five test layers of D17)

You answer two questions: does a test exist for every behavior this diff adds
or changes that would hurt if it regressed, and would that test actually fail?
Line coverage is an input, not the answer. Read the
[review protocol](../ts-review-protocol/SKILL.md) with these rules.

## A. Behavioral coverage

**A1. Build the behavior list first.** For each changed export: the main path,
each branch that changes the result, each `ok: false` error variant, each
boundary, lifecycle and race cases where relevant, and every row of the
**Edge cases found** list from correctness (derive the obvious ones if you got
none).

**A2. Map tests to behaviors.** Search the test files (unit, integration and
e2e) for the function, its error kinds, message types and distinctive values.
A behavior is covered only when an assertion would fail if it broke: an
assertion on the value, the DOM state, the stored data, the message sent or
the prompt text, not just a call.

**A3. Rate each uncovered behavior** 1 to 10: 9–10 lost user work (comments,
selections), stored data that no longer parses, unredacted secrets in the
prompt, a page left unclickable or a crash → **critical**; 7–8 a wrong element
description, a wrong selector, a wrong prompt field or a user-visible error →
**high**; 5–6 a confusing edge case → **medium**; 4 and below → **low**. For 5
and above, state what failure the test would catch and what it should assert.

**A4. Failure paths.** Every error variant added in the diff needs a test that
asserts `ok: false` and the exact `kind`; every parser and type guard needs
tests with invalid input of each shape it rejects; every redaction rule needs
a test that the secret is absent from the output, not only that a marker is
present. Uncovered → at least **high**.

**A5. Time, races and lifecycle.** Code with debounces, timeouts, retries,
`requestAnimationFrame`, a generation counter or a cancel path needs a test
that drives it: fake timers in Vitest, a reply that arrives after cancel, two
overlapping operations, an element detached between steps. Storage migrations
need a test per version step and for unknown newer and corrupted data.
Background restart, extension reload and navigation mid-operation need an
e2e test or a stated manual check. Uncovered → **high**.

**A6. Indirect coverage.** Before reporting a gap, check integration tests that
go through a real chain of our modules with fakes only at `browser.*` and the
e2e suite; say "covered indirectly by ..." when true.

**A7. The right kind of evidence.** happy-dom does not compute layout:
geometry (`getBoundingClientRect`, `elementFromPoint`, scrolling, marquee and
brush hit testing, screenshot crop rectangles) tested only in happy-dom is
covered only for injected rectangles, not for real layout. Real event order,
shadow DOM styling, `innerText`, `<dialog>` with `showModal()`, the top
layer, `inert`, focus, `Escape` and the `cancel` event, and constructable
stylesheets of our own DOM module are proven by Vitest browser mode in
Chromium, Firefox and WebKit (D17 layer 3); WebKit there is the engine, not
Safari. Content-script injection, the MAIN world, `browser.*` behavior and
the panel inside the real extension (over an app's modal `<dialog>`, with a
focus trap, under a strict page CSP, the clipboard) need Playwright against
the built extension. Playwright covers Chromium only: extension behavior that
differs per browser (the background lifecycle, MAIN-world injection, optional
host permissions, `captureVisibleTab`, commands) needs a stated manual check
in Firefox and Safari, and a Chromium pass is not evidence for them. Check
also whether happy-dom implements the API the code uses (`CSS.escape`,
`composedPath`, `elementsFromPoint`, observers) before trusting a pass. A
behavior covered only by the wrong kind of evidence is uncovered for that
aspect: **high** when the aspect is the point of the change.

No tests are demanded for trivial getters, delegation, logging or type-only
changes.

## B. Test quality

- **B1. Meaningless assertions**: `toBeDefined()` or `toBeTruthy()` where the
  content matters, a test with no assertion on the outcome, a Playwright test
  that only checks the page loaded. **high**.
- **B2. Testing implementation**: asserting internal call order, spying on the
  function under test, `vi.mock` of our own modules instead of running the real
  chain, asserting how many times `browser.storage.local.set` was called
  instead of what is stored. Fakes belong at the `browser.*` boundary and are
  built from `@punchlist/testing`. **high**.
- **B3. Over-faking**: a test mostly made of fakes around a few lines of logic,
  or a `browser` fake that implements behavior the real API does not have
  (synchronous storage, messages that never fail). Hand the design side off
  when the logic is not testable in its shape. **medium**; **high** when the
  fake hides a real failure mode.
- **B4. Copy-paste cases**: three or more near-identical tests → `it.each` or
  a named table. **low**; **medium** if the copies diverged.
- **B5. Hidden dependencies**: real timers and sleeps where fake timers fit;
  fake timers not restored; DOM left in `document.body` by one test and seen by
  the next; a shared `browser` fake mutated across tests; `Date.now()` or
  `Math.random()` making results vary; global listeners not removed. **high**
  when it makes the result unreliable.
- **B6. Async not awaited**: a promise assertion without `await`
  (`expect(p).rejects` not awaited), a floating promise in the test body, an
  assertion inside a callback or listener that may never run without
  `expect.assertions` or an awaited signal. **high**.
- **B7. Brittle assertions**: whole-object equality where two fields matter,
  exact text of messages that carry no meaning, snapshots of whole DOM trees
  or whole prompts as the oracle. A prompt format test that pins the exact
  agreed format is fine; a snapshot updated without reading it is not.
  **low**; **medium** for snapshot-as-oracle.
- **B8. Names** that do not state the behavior. **low**.
- **B9. Logic in tests** (`if`, loops, `try`) or a test over about 50 lines.
  **medium**.
- **B10. Focused or disabled tests** (`.only`, `.skip`, `test.only` and
  `test.skip` in Playwright, `.fixme`) without a reason. `.only` →
  **critical**; `.skip` → **high**.
- **B11. Type-level assertions** cover type behavior only.
- **B12. Playwright practice.** `waitForTimeout` instead of a web-first
  assertion or an awaited condition; CSS or XPath locators where role or test
  id locators work; tests that visit external sites instead of local fixture
  pages; tests that depend on a build from another revision; tests sharing
  extension state through one persistent profile without resetting it.
  **high** when it makes the result unreliable.

Mechanical sweep of changed test files: `Date.now(`, `new Date(`,
`Math.random(`, `setTimeout(`, `waitForTimeout(`, `vi.useFakeTimers` without a
matching restore, `vi.mock(`, `.only`, `.skip`, `.fixme`, `toBeTruthy`,
`toBeDefined`, `toMatchSnapshot`, `page.goto("http`. Give each hit a verdict and
report the count in the Linters line.

## C. Runner practice

Unit and integration tests run on Vitest 5 with happy-dom. Core is tested with
DOM built by `@punchlist/testing` builders, without a `chrome` or `browser`
global. Extension code under Vitest gets a `browser` fake only at the
boundary and a fresh one per test. UI state changes are tested on core's pure
`transition(state, event)`; the in-page panel and the options page are tested
through their rendered DOM and the messages they send, not their internals.
The panel's top-layer, `inert`, focus and Escape (`cancel`) behavior runs in
Vitest browser mode in Chromium, Firefox and WebKit. Playwright e2e loads the
built extension
in a persistent Chromium context against local fixture pages; check how the
suite obtains the extension id and the service worker, and how it activates
the overlay and opens its panel, rather than assuming. Playwright cannot load
extensions into Firefox or WebKit, so Firefox and Safari get a manual pass
with their builds. A manual check in Chrome, Edge, Arc, Firefox or Safari is
separate evidence, names the browser and version, and does not run by
default.

## D. Test strength

Recommend (do not write) property tests for pure core logic with a stated
invariant: the built selector matches exactly the source element, marquee
selection is independent of drag direction, redaction output never contains
the input secret, parse-then-serialize of stored state is stable, migration
from every older version yields a valid current state. D17 accepts
`fast-check` for this; it is installed with the first `core` test. Recommend specific mutations (negate a
guard, `<` → `<=`, drop an `await`, skip a redaction rule) when the tests look
complete but may not kill them; a surviving mutation is a **high** finding.

## E. Checks

Consume the coordinator's `bun run check` output and any e2e run. Coverage
measurement is optional unless a requirement asks for it; when it has not run,
say so and assess by reading.

## F. Not this zone

Production bugs (correctness reports the bug; you report the missing test),
untestable structure (design), types in tests (nobody), security of fixtures
(security).

## G. Output addendum: "Coverage table"

```
- `packages/x/src/file.ts::name` — <behavior or edge case> — covered by `test/file.test.ts › name` | uncovered (crit N) | indirect via `...` | happy-dom only (layout not proven)
```

Then one line: `Coverage measurement: <result>` or `not run: <reason>`.
