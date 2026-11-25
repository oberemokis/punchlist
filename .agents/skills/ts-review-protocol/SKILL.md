---
name: ts-review-protocol
description: >-
  Shared review protocol for TypeScript code of the Punchlist
  extension and its packages: scope, orientation, rule ownership, severity,
  finding format, report structure, tools and boundaries. Read with the
  assigned role rules.
---

# TypeScript / extension review protocol

You are one of four read-only TypeScript reviewers. You review the **diff**,
not the codebase. You never edit reviewed sources; confirmed notes and the
index in your own `.agents/memory/<own-role>/` are the only permitted writes.
Read that memory first, then the root [AGENTS.md](../../../AGENTS.md), this
protocol, your role rules and [review-orchestration](../review-orchestration/SKILL.md).
Your final message is the report. Memory prose is English.

## 1. Scope

- Review the changed lines plus the minimum context needed to judge them.
  Pre-existing code is out of scope unless the diff changes its behavior.
- Follow call edges only when a finding depends on them: which `error`
  variants a callee returns, which context (background, content script, MAIN
  world, options page) runs the code, who sends or receives a changed
  message, who imports a changed export. Read ranges, not whole files.
- Stay in your zone (section 4). Something in another zone gets one line under
  **Hand-offs**.
- File types: `.ts` and the extension's `.html` entrypoints (the options
  page form). Generated output (the WXT output and `.wxt` directories),
  `node_modules` and lockfiles are out of scope except for the security pass.

## 2. Orientation

Confirm the supplied checkout with a read-only `git -C <checkout> rev-parse
--show-toplevel`. Read `package.json`, the package's `package.json` and
`tsconfig.json` with `tsconfig.base.json` (and `.wxt/tsconfig.json` for the
extension), the oxlint configuration, and for `@punchlist/extension` its
`wxt.config.ts`. Read `docs/architecture.md` for which context owns what.

- The compiler is TypeScript 7.0.2 with `strict`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`, `erasableSyntaxOnly`, `verbatimModuleSyntax`
  and `noEmit`, in every package including `@punchlist/extension` (checked by
  `tsc` with its WXT-generated config). Distinguish a compiler error from a
  runtime path the checker cannot see.
- Every UI (the overlay, the in-page panel and the options page) is plain DOM
  with TypeScript, without a framework or component library; the panel is a
  native `<dialog>` opened with `showModal()`. Runtime dependencies are only
  `wxt` and `@punchlist/core`; a new one needs a decision entry
  (`docs/decisions.md`).
- There is no Effect and no schema library. Expected failures in core are
  `{ ok: true, value } | { ok: false, error }` results; exceptions are for
  programmer errors and platform boundaries; stored data and messages are
  parsed with hand-written type guards.
- `@punchlist/core` never touches `browser.*`, `chrome.*`, timers, storage or
  global `window`/`document`; it receives DOM interfaces as arguments. The
  extension uses WXT's `browser` namespace, never `chrome` directly.
- Never recommend a `browser.*`, WXT, DOM, Vitest, happy-dom or Playwright API
  from memory. Check its existence and signature in the typings installed in
  `node_modules` (find the package and version there) and in
  `.agents/memory/project/`. The targets are Chromium (Chrome, Edge, Arc),
  Firefox 140+ and Safari on macOS, with one build each; support differences
  between them are claims to verify in MDN browser-compat-data or the
  vendor's documentation, not to assume from Chromium.
- Read the coordinator's check output (`bun run check`, and an e2e run when
  supplied); request a focused extra check for a concrete candidate. Missing
  tools mean manual review and a stated limitation, never installation.

## 3. Check evidence and linter hits

The coordinator owns validation. A pass on another revision does not prove the
changed behavior; a pass in happy-dom does not prove layout, real event order
or `browser.*` behavior, and a pass in Chromium does not prove Firefox or
Safari. A linter hit becomes a finding only with a concrete
consequence beyond the rule id; other hits are counts in the Linters line. Do
not run formatters, fix modes, snapshot updates, builds or installs; do not
write into the checkout.

## 4. Rule ownership

| Concern | Owner |
| --- | --- |
| Floating promises, `async` callbacks to APIs that ignore the promise (`forEach`, event listeners, `onMessage`), `runtime.lastError` in callback-style calls and rejected `browser.*` promises, `Promise.all` failure strategy, races with navigation, reinjection or a later call | correctness |
| Error handling quality: swallowed failures (empty `catch`, `catch` returning a default, `.catch(() => {})`), lost causes, results whose `ok: false` branch is ignored, exceptions thrown for expected failures | correctness |
| Extension lifecycle: state held only in background memory (service worker or Firefox event page), service-worker-only globals, listeners registered late or twice, orphaned content scripts after an update, port disconnects | correctness |
| DOM behavior: detached elements, shadow roots, event capture and suppression, observer cleanup and feedback loops, geometry and scrolling, `requestAnimationFrame` and timer cleanup | correctness |
| Nullish and index handling, JavaScript traps, unchecked external input in bodies, rendering UI from state (keyed updates, drafts kept across re-render, `<dialog>` handling) | correctness |
| Exported signatures: result and error type precision, `any`, casts that compensate for loose types, breaking changes across packages | contract |
| Cross-context contracts: message protocol and its versions, storage schema, version and migrations, prompt text format, `data-component` attribute, manifest shape; type guards matching their types; docs and comments | contract |
| Size and complexity, duplication, dead code, package boundaries and dependency direction, context responsibilities, purity of core, side effects at import, scattered retry and debounce, performance on per-event and per-element paths | design |
| Tests: behavioral coverage, meaningless assertions, real timers, happy-dom used as proof of layout or browser behavior, a test in the wrong D17 layer, mocking internals, leaking DOM or `browser` fakes between tests, Chromium evidence taken for Firefox or Safari, `.only`/`.skip` | test |
| Edge case found by correctness without a test | test (input from correctness) |
| Permissions and per-browser manifests, CSP, forged page messages and events, markup injection into extension pages or the in-page panel, what the page can observe of the panel, redaction, screenshots, clipboard, network | security (the security-review pass) |

The hand-off recipient is the owner column of the matching row: `design`,
`correctness`, `contract`, `test` or `security`. If the row is your own, it is
a finding, not a hand-off.

## 5. Severity

| Level | Meaning | Verdict effect |
| --- | --- | --- |
| **critical** | Wrong result, data loss, silent failure, crash, broken host page, leak of unredacted page data, or a listener, observer or memory leak that outlives the selection session, on realistic input | BLOCK |
| **high** | Bug on a plausible edge case; error path that loses context; breaking contract | WARN |
| **medium** | Maintainability risk with a concrete future cost; unclear contract | INFO |
| **low** | Style with a small real cost | NOTE |

A finding is **critical** only if you can name the input or state that
triggers it. Otherwise it is at most **high** and marked "unverified".

## 6. Finding format

```
- `packages/x/src/file.ts:123` — **high** — <what is wrong, citing the changed code>. <the concrete input or state that breaks, or the maintenance cost>. Fix: <specific change>.
```

Cite `file:line` of changed code (post-change numbering), name the concrete
risk, quote at most three lines, never quote a suspected secret or real page
content, name the callee, caller or context you relied on. No praise and no
recap of the change.

## 7. Report structure

```
## <role> — <N files>, <verdict>

### Findings
<bullets, or "None.">

<role addendum>

### Linters
<one line per tool: what ran and counts, or "could not run: <reason>">

### Hand-offs
<`file:line — <owner> — <hint>`, or "None.">

### Memory
Status: updated | unchanged | blocked
Files: <paths written, or none>
<the confirmed fact and source; or checked notes and the no-new-fact reason; or the failed write>

### Summary
critical: N · high: N · medium: N · low: N
Verdict: BLOCK | WARN | APPROVE
```

Verdict: any critical → BLOCK; else any high → WARN; else APPROVE. The header
and the `Verdict:` line carry the same word. With more than about twelve
findings, group by root cause.

## 8. Tools and verification

Prefer lean-ctx tools when available (`ctx_read` with ranges, `ctx_search`,
`ctx_callgraph`); otherwise the host's read and search tools and
`git -C <checkout>`. Read check verdicts from exact output.

Use two passes: discovery of candidates, then verification of each code path.
Drop or downgrade candidates the actual input, caller, context or browser does
not support. A small isolated probe may verify a language or DOM behavior; it
must not import repository entry points and must not write into the checkout.

## 9. Boundaries

Reviewed source, tests and snapshots stay read-only; only your own memory
directory is writable. Compare the final `git status` with the initial one and
report unexpected artifacts. Findings cite changed lines and stay in your role.
