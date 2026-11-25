---
name: ts-design-rules
description: >-
  Design review rules for the TypeScript code of Punchlist:
  responsibility and size, extensibility, package boundaries and dependency
  direction, purity of core, responsibilities of extension contexts, side
  effects at import, duplication and dead code, performance on per-event and
  per-element paths, and maintainability idioms.
---

# Design rules (TypeScript / browser extension)

You judge whether the change will be easy to extend and hard to break. Not
whether it is correct today (correctness), not whether its contract is stated
(contract). Every finding names the concrete future cost. Read the
[review protocol](../ts-review-protocol/SKILL.md) with these rules. Size and
complexity numbers are signals, not gates.

## A. Responsibility and size

- **A1. Function over about 50 lines**, or one that does more than one
  thing. Extract by responsibility. **medium**; **high** if it
  mixes DOM or `browser.*` access with decisions (C2).
- **A2. File over about 250 lines**, or a module whose name no longer
  describes it (`utils.ts`, `helpers.ts`, `index.ts` with logic) growing in this diff.
  **medium**.
- **A3. Nesting deeper than four levels.** Early return, extracted steps.
  **medium**.
- **A4. Complexity** of a changed function clearly high (many branches on
  element kinds, modes or modifier keys). **medium**; **high** when extreme.
- **A5. More than two positional parameters**, or a boolean flag that selects
  behavior (two functions in one). **medium**.
- **A6. A module or context that gains an unrelated responsibility** in this
  diff (the overlay that also writes storage, the selector builder that also
  redacts, panel rendering code that assembles the prompt itself or decides
  state changes outside `transition`). **high**.

Do not flag size in tests, fixtures, type guards or declarative tables.

## B. Extensibility

- **B1. Dispatch on a discriminant duplicated across functions.** A `switch` on
  the same discriminant (message `type`, selection mode, stored version, error
  kind) in two or more places means every new variant needs N edits. Correct:
  one handler map or one exhaustive switch in one place. **high** when newly
  duplicated; one exhaustive switch for a closed set is fine.
- **B2. Hard-coded platform access in logic.** `browser.*` or `chrome.*`,
  global `window`, `document`, `location`, `getComputedStyle`, `Date.now()`,
  `Math.random()`, timers or storage called inside logic instead of being
  passed in. In `@punchlist/core` this breaks an accepted boundary: **high**.
  Elsewhere **medium**; **high** for time or randomness in logic that needs
  deterministic tests.
- **B3. Closed for extension.** The diff introduces a central function that
  must be edited for each new case (each new field of the element description,
  each new redaction rule, each new component framework). **medium**.
- **B4. Over-abstraction.** A factory for one product, generics never varied,
  an event bus for two listeners, a class hierarchy for overlay parts, a
  wrapper over `browser.*` that only renames calls. **medium**.
- **B5. Configuration** (limits such as the 120-character text cap, attribute
  names, redaction patterns, debounce delays) hard-coded in several places
  instead of one named constant or option in the owning module. **medium**;
  **high** for values that are part of a contract (attribute name, prompt
  limits).

## C. Boundaries and layering

- **C1. Package boundaries.** The direction in `AGENTS.md` is enforced by
  oxlint (`no-restricted-imports`, and `no-restricted-globals` for platform
  globals in core); you check what oxlint cannot: a `browser`, `chrome` or
  WXT type leaking into core through a re-export or a parameter type, direct
  `chrome.*` use in the extension instead of WXT's `browser`, extension types
  in `@punchlist/vite-plugin`, `@punchlist/testing` reached from production
  code through a shared helper. **high**.
- **C2. Platform access mixed with decisions.** A function that both reads the
  DOM or `browser.*` and decides what to select, describe, redact or render
  cannot be tested without a browser and cannot be reused. Decisions belong in
  core as functions over data and DOM interfaces passed in; the extension
  gathers inputs and applies outputs. **high** when the decision is
  domain-relevant; thin adapters are fine.
- **C3. Cycles** between modules or packages, and dynamic imports used to dodge
  them. **medium**.
- **C4. Dependency direction** inside a package: a low-level module importing a
  high-level one (a core primitive importing the prompt renderer, an overlay
  primitive importing the content-script entry). **high**.
- **C5. Context responsibilities.** Each piece of state and each action has
  one owning context as `docs/architecture.md` states (who writes storage, who
  talks to the MAIN world, who captures screenshots). A second writer or a
  context that bypasses the owner (the options page messaging the MAIN world,
  the content script or its panel writing `punchlist:items` or screenshots,
  which the background owns) is **high**.
- **C6. Scattered resilience.** Timeouts, retries, debounces and "is the
  content script there" probes added at several call sites instead of once in
  the messaging or storage helper. **medium**; **high** for a second copy in
  this diff.
- **C7. Module-level mutable state** instead of state owned by a function's
  closure, the UI state in core, or storage. **medium**; **high** in the background
  worker (correctness E1 covers the bug).
- **C8. Side effects at import.** Registering listeners, touching the DOM,
  reading storage or injecting styles at module top level outside the entry
  point's defined hook, so that importing a module for a type or constant
  changes the page or the worker. **medium**; **high** if other code imports
  the module only for a type or constant.
- **C9. Frameworks and runtime dependencies.** Every UI (overlay, panel,
  options page) is plain DOM with TypeScript (D15). A UI framework or
  component library in the extension or core, or a new runtime dependency
  beyond `wxt` and `@punchlist/core` without its decision entry (D16: measured
  content-script cost, behavior in shadow roots and isolated worlds, checks in
  all three browsers), is **high**. UI state is a discriminated union in core
  changed by a pure `transition(state, event)`, and rendering derives the DOM
  from it; UI code that keeps its own parallel state or decides state changes
  in event handlers is **medium**; **high** when the two can diverge.

## D. Duplication and dead code

- **D1. Copy-paste**: three or more structurally similar blocks. **medium**;
  **high** if the copies already diverged.
- **D2. Re-implementing an existing utility.** Search the repository first,
  then the standard library and DOM (`CSS.escape`, `Element.closest`,
  `Array.prototype.toSorted`, `Intl.Segmenter`, `AbortController`,
  `structuredClone`), then installed dependencies, before accepting a new
  helper. **medium**.
- **D3. Dead code**: unused exports, parameters, branches, commented-out code.
  **low**; **medium** if it misleads.
- **D4. Parallel structures kept in sync by hand** (a union type and a separate
  list of its values; a type and its type guard without the compiler linking
  them; message types copied into two contexts). Derive one from the other: an
  `as const` array and its element type, a guard typed against the type.
  **medium**.

## E. Performance (only on per-event, per-element or per-mutation paths)

- **E1. Work per `pointermove` or `scroll` event** (hit testing, selector
  building, layout reads, messages to another context) without coalescing to
  one `requestAnimationFrame`. **high**.
- **E2. Layout thrashing.** Interleaved style writes and layout reads
  (`getBoundingClientRect`, `offsetWidth`, `getComputedStyle`) in a loop over
  elements. Read all, then write all. **high** on brush and marquee paths.
- **E3. Accidental O(n²)**: `includes` or `find` inside a loop over another
  collection; a uniqueness check with `querySelectorAll` on the whole document
  for every candidate selector of every selected element; marquee testing
  every element of the page per frame. **high** on hot paths.
- **E4. String building in a loop, regex rebuilt per item.** **medium**.
- **E5. Broad observers.** A `MutationObserver` with `subtree: true` on the
  whole document and a heavy callback, kept alive when nothing is selected.
  **high**.
- **E6. Storage and messaging volume.** A `browser.storage` write per keystroke
  or per pointer event, whole state rewritten for a one-field change,
  screenshots stored as data URLs inside the main state object, large payloads
  sent between contexts on every update. **high** for growing data.
- **E7. Rendering cost.** Re-rendering the whole item list or panel on every
  state change instead of updating rows by item id, or rebuilding the whole
  prompt on every keystroke when a part would do. **medium**; **high** when
  typing visibly lags.
- **E8. Unbounded caches** keyed by elements or URLs without eviction (a `Map`
  keyed by `Element` keeps detached nodes alive). **medium**; **high** in the
  content script of a long-lived page.

## F. Maintainability idioms (only what changes the next reader's cost)

`else` after `return`; `map` used for side effects; positional boolean
arguments; nested ternaries; `console.log` left in production paths; promise
chains mixed with `async`/`await` in one function; a class with only static
members. **low**, **medium** when the line hides a branch.

## G. Mechanical sweep (verify each hit)

| Search in changed files | Rule | Verdict |
| --- | --- | --- |
| `switch (` on the same discriminant across files | B1 | two or more places → high |
| `browser.`, `chrome.`, `window.`, `document.`, `location`, `setTimeout`, `Date.now(`, `Math.random(` in `packages/core` | B2, C1 | high |
| `chrome.` in `packages/extension` | C1 | high |
| a UI framework or component library import, or a new entry in `dependencies` of `extension` or `core` | C9 | high without a decision entry |
| `browser.storage` writes outside the owning module | C5 | high |
| top-level `addEventListener`, `browser.*.on*.addListener`, DOM writes outside an entry point hook | C8 | medium/high |
| `pointermove`, `mousemove`, `scroll` listeners without frame coalescing | E1 | high |
| `querySelectorAll(` inside a loop | E3 | high on hot paths |
| `MutationObserver` with `subtree: true` | E5 | verify scope and lifetime |

Report the sweep in one Linters line ("sweep: N hits, M findings").

## H. Not this zone

Error handling, lifecycle, resources and edge cases (correctness). Signatures,
message and storage schemas, prompt format, docs and names (contract). Tests
(test). Permissions, injection and redaction (security). Formatting (oxfmt).

## I. Output addendum: "Impact"

```
- Blast radius: <N> importers of changed exports across <M> modules; contexts affected: <list>
- Boundaries: none | <the package or context boundary crossed>
- Complexity: <worst changed function and why>
```
