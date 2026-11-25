---
name: ts-correctness-rules
description: >-
  Correctness review rules for the TypeScript code of the Punchlist
  extension: promises and races, error handling and silent failures, nullish
  and index handling, JavaScript traps, extension contexts and lifecycle, DOM,
  shadow DOM, events and observers, plain-DOM rendering from state and the
  panel dialog, message and storage boundaries, and edge cases.
---

# Correctness rules (TypeScript / browser extension)

Each rule: what to look for, why it is a bug, what correct looks like, when not
to flag. Severities are defaults; adjust with evidence per the
[review protocol](../ts-review-protocol/SKILL.md). Before citing a `browser.*`
(WXT's extension API namespace), WXT or DOM API detail, check it in the
installed typings or the primary documentation for every target browser
(Chromium, Firefox, Safari); where a rule below says "check", the behavior
depends on a platform detail the reviewer must confirm rather than assume. A
Chromium behavior does not hold in Firefox or Safari without evidence (MDN
browser-compat-data or the vendor's documentation).

## A. Promises, async and races

**A1. Is the promise awaited or owned?** A promise-returning call
(`browser.storage.local.set`, `browser.tabs.sendMessage`, `navigator.clipboard
.writeText`, an async helper) whose result is neither awaited, returned nor
given a `.catch` that reports: a rejection becomes an unhandled rejection and
the caller proceeds as if it succeeded. **critical** when the lost call writes
state, sends a message the other side waits for, or copies the prompt;
**high** otherwise.

**A2. Async callbacks to APIs that ignore the promise.** `array.forEach(async
...)`, `addEventListener("x", async ...)` whose rejection nobody sees, an
`async` listener passed to `browser.runtime.onMessage` (check how each target
browser and WXT treat a returned promise versus `return true` with
`sendResponse`; a listener that answers asynchronously without keeping the
channel open makes the sender receive `undefined`). Correct: `for...of` with
`await`, `Promise.all` or `Promise.allSettled` with an explicit strategy, a
listener that handles its own rejection. **critical** on message handlers,
**high** otherwise.

**A3. Is the failure strategy of a batch explicit?** `Promise.all` rejects on
the first failure and leaves the other operations running with nobody
listening; partial side effects stay done. Correct: all-or-nothing only when
the operations are idempotent; otherwise `Promise.allSettled` and a report of
both successes and failures. `Promise.race` with a timeout leaves the loser
running: flag a loser that holds a listener, observer or port. **high**.

**A4. Callback-style extension API calls.** Promise-based `browser.*` is the
default. A call that still uses a callback-style API must read
`runtime.lastError` inside that callback, or the browser logs an unchecked
error and the callback sees an empty result. Mixing callback and promise forms
for one call, or a hand-written wrapper that can resolve twice or never, is
the same defect. Check which form the code uses and that the error reaches the
caller. **high**.

**A5. Stale results after an await.** Code that captures a tab id, a URL, an
element or a selection, awaits, and then acts on the captured value without
rechecking: the user may have navigated, switched tabs, closed the panel,
cancelled the selection or started a second operation in the meantime. Correct:
a generation counter or `AbortController` per operation, recheck of the tab's
URL and the element's `isConnected` after the await, the latest request wins
explicitly. **critical** when the stale result is written to another page's
state or into the prompt; **high** otherwise.

**A6. Timeouts and cancellation.** A wait on another context (a reply from the
MAIN world, a content script that may not be injected, the background) without
a deadline hangs the operation forever when the other side is absent. Correct:
one deadline at the messaging helper and an observable failure result. A
`setTimeout` or `requestAnimationFrame` loop without a stop condition on
teardown. **high**; **critical** on a path the user waits on with no other
way out.

## B. Error handling and silent failures

**B1. Expected failures are results.** In core, an expected failure (no unique
selector, element without box, unknown stored version, unparsable message)
must be `{ ok: false, error }` with a discriminated `error` the caller can
switch on. Throwing for it, returning `null` with several meanings, or
returning a string message loses the distinction. Throwing is right for a
programmer error (an impossible state, a violated precondition). **high**.

**B2. Is the `ok: false` branch handled?** A caller that reads `.value`
without checking `.ok`, or that narrows once and then reuses the result on a
path the check did not cover. **high**; **critical** when the unchecked value
reaches storage or the prompt.

**B3. Silent-failure patterns**, all **critical** unless the code proves the
fallback is intended and safe:
- an empty `catch {}` or `.catch(() => {})` on work whose failure matters;
- a `catch` that returns an empty value or default that callers then treat as
  real data (an empty selection, a selector `""`, an empty redaction list);
- a redaction or validation step whose failure lets the raw input through;
- `console.error` as the only handling of a failure the user needed to know
  about (a prompt that did not copy, a save that did not persist);
- a retry that exhausts and then reports success;
- `try` around a whole block where only one call is expected to fail.
An acceptable fallback needs all three: the caller or the user is told, the
value is safe for every downstream use, and a comment states why. Missing one
is **high**.

**B4. Causes are kept.** Mapping an exception or error to a new one without
keeping the original (`{ cause }` on `Error`, the original in the error
variant). An error without the operation, the tab or element identity, or the
value is **medium**.

**B5. Global handlers.** `self.addEventListener("unhandledrejection")`,
`window.onerror` or similar installed to hide errors. In the content script and
the MAIN world, a global handler also sees the page's errors; never install
one that swallows or alters them. **critical** for a handler that suppresses
and continues.

## C. Nullish and indexing

- **C1. Index access without a check** (`arr[i].x`, `record[key].y`,
  `rects[0]`); the compiler types it `T | undefined` under
  `noUncheckedIndexedAccess`, so check the narrowing. **high**; **critical**
  if the value feeds storage, a message or the prompt.
- **C2. Optional chaining that hides a required value.** `group?.elements`
  where the group must exist turns a bug into a silent `undefined`. Return a
  result or throw a programmer error where absence is a bug. **high**.
- **C3. `||` where `??` is meant** on legitimately falsy input (`0`, `""`,
  a zero width, scroll position 0). **high**.
- **C4. Truthiness on `0`, `""` or `NaN`.** **high**.
- **C5. Non-null assertions (`!`) in a body** that silence a real absence,
  especially on `querySelector`, `shadowRoot`, `closest`, `tab.id` and
  `tab.url`. **high**.
- **C6. `in`, `hasOwnProperty`, `Object.keys` and `for...in` semantics**, and
  property lookups on objects parsed from untrusted data (`__proto__`,
  `constructor`). **medium**; **high** on untrusted input.
- **C7. Exhaustiveness.** A `switch` or `if` chain on a discriminant (message
  `type`, error kind, selection mode, stored version) without a `never`
  default: a new variant falls through. **high**.
- **C8. External data used as a typed value.** `JSON.parse(text) as T`, a cast
  on `event.data`, on a `browser.runtime.onMessage` payload or on the result of
  `browser.storage.local.get`. Correct: a type guard or parser at the boundary
  that returns a result naming the failing field. **high** on external input;
  **critical** for MAIN-world or page messages.

## D. JavaScript and DOM traps

- **D1.** `==` and `!=` except `== null`. **medium**.
- **D2.** `NaN` comparisons, `Number("")` is `0`, `parseInt` without a radix,
  `parseFloat` of a CSS value with units, `Math.max()` of an empty array.
  **high** where used arithmetically (geometry, crop rectangles).
- **D3.** Default `sort()` is lexicographic and mutates; use `toSorted` with a
  comparator. **critical** if the order drives marker numbering or the
  prompt's element order.
- **D4.** Closures over a mutated loop variable. **high**.
- **D5.** `this` lost when a method is passed as a callback, and a listener
  added with an inline arrow that `removeEventListener` can never remove.
  **high**.
- **D6.** Module-level mutable state in a context that outlives one tab or one
  selection session (the background worker, a reused content script); state
  from one tab reaching another. **high**; **critical** if one tab's data can
  reach another tab's prompt.
- **D7.** Shallow copy assumed deep. **high** when the original is reused.
- **D8.** Mutating an array while iterating it, and iterating a live
  `HTMLCollection` or `NodeList` from `children`/`getElementsBy*` while the
  DOM changes. **critical**.
- **D9.** String length counts UTF-16 code units: truncating visible text to
  120 characters with `slice` can split a surrogate pair or a grapheme.
  **high** where the text reaches the prompt.
- **D10.** `Date.now()`, `new Date()` or `Math.random()` in core logic that
  needs determinism or tests. Pass time and ids in. **high**.
- **D11.** Object keys are strings; `Map` and `Set` compare objects by
  reference, and a `WeakMap` keyed by an element forgets nothing the page
  still holds. **medium**.
- **D12.** `innerText` depends on layout and CSS (and is costly), `textContent`
  includes hidden text, `<script>` and `<style>` content; check which one the
  description promises. **high** when hidden or script text reaches the
  prompt.
- **D13.** Class names, ids and attribute values used in a CSS selector
  without `CSS.escape`; ids that start with a digit or contain `:`. **high**.

## E. Extension contexts and lifecycle

- **E1. State only in background memory.** The background (a service worker
  in Chromium and Safari, a non-persistent event page in Firefox) can be
  terminated whenever it is idle and restarted on the next event; a
  module-level variable, an in-memory queue or a pending timer is then gone.
  Anything that must survive lives in `browser.storage` (or session storage
  where the decision allows) and is reloaded on wake. **critical** when user
  work (comments, selections) can be lost.
- **E2. Listeners registered late.** Event listeners in the background that
  are added after an `await` or inside a callback may miss the event that woke
  it; check that they are registered synchronously at top level of the
  background entry. **high**.
- **E3. Listeners registered twice.** A content script injected again into the
  same page (on demand after an earlier injection, after an extension reload,
  after a SPA route change) adds a second set of listeners, a second overlay
  host and duplicate markers. Correct: an idempotent guard keyed on a marker
  the old instance leaves, with teardown of the old instance. **high**.
- **E4. Orphaned content scripts.** After the extension is updated or reloaded,
  an already injected content script keeps running but its `browser.runtime`
  calls fail (check the exact error and how `browser.runtime.id` behaves in
  each target browser). Its listeners and overlay remain in the page. Correct:
  detect the invalidated context, tear down the overlay and listeners, and stop.
  **high**.
- **E5. The receiving end may not exist.** `browser.tabs.sendMessage` to a tab
  without the content script, a tab that navigated, a restricted page
  (`chrome://`, `about:`, the browsers' extension stores, PDF viewer, other
  extensions' pages) or a discarded tab fails. Check that the failure is a
  handled result with a user-visible state, not an unhandled rejection.
  **high**.
- **E6. Ports and connections.** A `browser.runtime.Port` disconnects on
  navigation, on bfcache entry and on background termination. Check
  `onDisconnect` handling and that no code posts to a dead port. **high**.
- **E7. Frames.** The content script may run in iframes, or the selection may
  hit an iframe it cannot see into. Check that coordinates from a frame are
  translated, cross-origin frames are reported as such, and the top frame
  does not assume it owns every element. **high** when the description of an
  element in a frame is wrong.
- **E8. Context-specific globals.** `window`, `document`, `localStorage` and
  DOM APIs in the background; service-worker-only globals (`self.registration`,
  `clients`, `skipWaiting`) in the background, which is an event page in
  Firefox; `browser.*` APIs in the MAIN world; an API available only to some
  contexts or some target browsers called where it is missing. **critical**
  when it throws on the main path.

## F. DOM, overlay, events and observers

- **F1. Detached or replaced elements.** A selected element can be removed or
  replaced by the page (SPA re-render, virtual lists) between selection and
  prompt assembly. Check `isConnected` before measuring or describing, and that
  the description uses a snapshot taken at selection time when that is the
  promise. **high**.
- **F2. Hit testing hits the overlay.** `elementFromPoint` and
  `elementsFromPoint` return the overlay host unless the overlay is
  transparent to hit testing at that moment, and return the shadow host, not
  inner nodes, for the page's own shadow roots. Check how the code skips the
  overlay and whether it descends into open shadow roots. **high**.
- **F3. Event retargeting and composed paths.** Listeners outside a shadow root
  see `event.target` retargeted to the host; use `composedPath()` where the
  real target matters. **high**.
- **F4. Suppressing page interaction.** During selection, page handlers must
  not act on the user's clicks and drags. Suppressing only `click` still lets
  `pointerdown`, `mousedown`, `pointerup`, `mouseup`, `contextmenu`,
  `dragstart`, `selectstart`, focus and keyboard handlers fire (menus open,
  drags start, links navigate on `auxclick`). Page listeners registered on
  `window` in the capture phase before ours still run. Check which events are
  captured, that suppression is removed exactly when selection mode ends, and
  that modifier state (Shift) is read from the event, not from a stale flag.
  **critical** when leaving selection mode leaves the page unclickable; **high**
  otherwise.
- **F5. Observer feedback loops.** A `MutationObserver` that reacts to DOM
  changes the overlay itself makes (markers, highlight boxes, attributes on
  page elements) re-triggers itself. A `ResizeObserver` callback that changes
  observed sizes loops (check the browser's loop-limit error). Correct: ignore
  own nodes, observe the narrowest target, batch in one
  `requestAnimationFrame`. **critical** when it freezes the page.
- **F6. Cleanup on every path.** Event listeners, `MutationObserver`,
  `ResizeObserver`, `IntersectionObserver`, timers, animation frames, the
  overlay host and `browser.*` event listeners are released on cancel, on
  completion, on navigation, on reinjection and on extension context loss.
  Prefer one `AbortController` whose signal every `addEventListener` uses.
  **high**; **critical** for leaks that persist after selection ends.
- **F7. Geometry.** `getBoundingClientRect` is relative to the viewport: page
  scroll, nested scroll containers, CSS transforms, zoom and
  `devicePixelRatio` change the mapping to page coordinates and to the pixels
  of a `captureVisibleTab` image. Check each conversion explicitly (screenshot
  crop rectangles especially) and the behavior for elements partly or fully
  outside the viewport and with zero size. **high**.
- **F8. Overlay stacking and isolation.** The overlay can be hidden by page
  elements in the top layer (modal `<dialog>`, popovers, fullscreen) regardless
  of `z-index`, and inherited CSS properties cross the shadow boundary. An
  app's modal `<dialog>` makes the overlay inert while the panel is closed;
  the panel enters the top layer above it only through `showModal()` (G6).
  Check that the code does not assume the overlay is always visible,
  interactive, focused or styled as written. **medium**; **high** when the user cannot see what they select or
  cannot type a comment.
- **F9. Shadow root lifetime.** Code that keeps a reference to a shadow root or
  an element in it after the host is removed, or that attaches a second shadow
  root to the same host (which throws). **high**.

## G. Plain-DOM UI: rendering from state, the panel dialog, the options page

- **G1. Render from state, not ad-hoc mutations.** The UI state is a
  discriminated union in core changed only by `transition(state, event)`; an
  event handler that mutates the DOM or a local copy of state directly leaves
  the screen and the state disagreeing after the next render. **high** when
  the user sees or submits something other than the state.
- **G2. Keyed updates.** List rows (items, groups, markers) are created,
  updated and removed by item id. Matching rows by index, or rebuilding a row
  that holds focus, a caret or an unsaved input, attaches a comment to the
  wrong item or loses what was typed. **high**; **critical** when a comment
  ends up on another item.
- **G3. Drafts survive re-render.** A render triggered by a storage change, a
  new selection or a reply from the background must not reset a form field
  the user is editing: the draft lives in state or the field is left
  untouched. **critical** when typed text is lost.
- **G4. Text, not markup.** Page-derived and user text reaches the DOM through
  `textContent` or attributes set by name; oxlint bans the markup sinks, so
  check workarounds (a template element, `DOMParser`). Hand injection itself
  to the security pass. **high**.
- **G5. Teardown.** Listeners, observers and timers a view installs are
  removed when the view or the overlay goes away (F6); a re-render must not
  add a second listener to a kept node. **high**.
- **G6. The panel `<dialog>`.** It opens with `showModal()`, not `show()` or
  the `open` attribute, or it does not enter the top layer and the page is not
  inert. Escape fires `cancel`, and a browser may close the dialog even when
  the handler calls `preventDefault()` (check the close-watcher rules for
  repeated Escape without user activation in each target browser), so the
  draft must already be in state when the dialog closes, not only in the
  form. Code that runs on close listens to `close`, which also follows
  `cancel` and `form method="dialog"`; `showModal()` throws on a disconnected
  dialog or one opened with `show()`. Picking runs with
  the panel closed, so check that a pick started from the panel closes it
  first and reopens it with the draft. **critical** when Escape or a pick
  drops a draft; **high** otherwise.
- **G7. Storage sync loops.** A render that writes to `browser.storage` and a
  `storage.onChanged` listener that writes back into the same state, or two
  open extension pages (the options page in two tabs) overwriting each
  other's edits. **critical** when an edit is lost.

## H. Boundaries: messages and storage

- **H1. Validate at the boundary, trust inside.** Every message received from
  another context and every value read from `browser.storage` goes through its
  parser before use, which returns a result naming the field. MAIN-world and
  page messages are validated on every receipt, including `event.source` and
  the expected version. **high**; **critical** for MAIN-world messages.
- **H2. Read-modify-write races on storage.** Two contexts (or two quick
  actions in one) that `get`, modify and `set` the same key lose one update.
  Check who owns writes to each key and that concurrent edits are serialized
  or merged. **critical** when a comment or selection is lost.
- **H3. Migration.** A stored value with an older version is migrated through
  every step in order; an unknown newer version is not overwritten with
  defaults; a failed migration keeps the original data. **critical** for data
  loss.
- **H4. Quota and size.** Screenshots and long lists can exceed
  `browser.storage.local` quotas (check the documented limit in each target
  browser and whether the manifest grants more); a rejected `set` must
  surface, not vanish. **high**.
- **H5. Non-idempotent retry** of an operation that already had a side effect
  (a prompt copied twice, a group duplicated). **high**.

## I. Types as correctness (bodies only; exported signatures belong to contract)

- **I1.** `T | undefined` used as `T` via a cast, `!` or a missing check. **high**.
- **I2.** `@ts-ignore`, `@ts-expect-error`, `as any` or `as unknown as X` added to
  silence the checker. **medium**; **high** if it hides a real case.
- **I3.** Narrowing on the wrong branch or a union handled partially. **high**.
- **I4.** `any` or an unchecked `unknown` reaching a decision. **high**.
- **I5.** A type guard whose checks do not cover every field of the type it
  asserts. **high**; **critical** on MAIN-world input.

## J. Edge cases to run against every changed function

| Input class | Cases |
| --- | --- |
| collections | empty; one element; duplicates; very large (hundreds of selected elements, a brush over a long list) |
| strings | `""`; whitespace-only; unicode, emoji and RTL; very long; multi-line comments; text with Markdown fences or headings |
| numbers | `0`; negative; `NaN`; `Infinity`; fractional pixels |
| nullish | `null` vs `undefined`; missing vs present-but-null stored field |
| objects | extra keys; missing keys; `__proto__` keys; class instance vs plain object |
| DOM | element detached; element replaced by the page; inside an open or closed shadow root; inside an iframe; SVG elements; zero-size or `display: none`; off-screen; under a sticky header or a top-layer dialog; no id, duplicate ids, generated class names |
| selection | click, Shift+click, brush and marquee on the same element; marquee from right to left or bottom to top; drag that ends outside the viewport; selection while the page scrolls |
| pages | `chrome://`, `about:` and extension store pages; PDF viewer; `file://`; `about:blank`; pages with a strict CSP; pages that override `window.postMessage` or prototypes; SPA route changes |
| lifecycle | background (service worker or Firefox event page) restarted between two steps; extension reloaded with content scripts in open tabs; tab navigated, closed or discarded mid-operation; in-page panel closed mid-operation; content script injected twice |
| concurrency | the same action twice quickly; two tabs saving items at once; two options pages editing the same state; a reply arriving after the user cancelled |
| panel | app modal `<dialog>` open (overlay inert); app focus trap active; page CSP blocking inline styles; page listeners reading keystrokes typed in the form; clipboard denied by page focus or Permissions-Policy |
| storage | first run (empty); older version; newer unknown version; corrupted value; quota exceeded |

**critical** if reachable from page content or user action with wrong data,
lost work or a broken page; **high** if reachable from internal callers;
**medium** if only theoretical.

## K. Checks for this zone

Use the coordinator's `bun run check` output and any e2e run. oxlint may not
have type-aware promise rules configured; check its configuration and inspect
floating promises by reading rather than inventing a green result. A focused
isolated probe may confirm a specific language or DOM behavior; layout and
`browser.*` behavior need a real browser (our DOM module through Vitest
browser mode in Chromium, Firefox and WebKit; the extension through Playwright
e2e in Chromium and a manual pass in Firefox and Safari; see D17), so mark
such candidates unverified
for each target browser without evidence. Do not assume a Chromium result
holds in Firefox or Safari without MDN browser-compat-data or the vendor's
documentation.

## L. Output addendum: "Edge cases found"

After Findings, list every edge case you identified, including handled ones:

```
- `packages/x/src/file.ts::name` — <case> — handled | unhandled (finding above)
```

The test reviewer receives this list; keep it complete and terse.
