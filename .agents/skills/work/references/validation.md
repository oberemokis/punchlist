# Validation and evidence

Choose checks for the actual change and the current checkout. Assess observable
outcomes, not just a successful tool invocation or a check's name.

## Commands

From the repository root:

```sh
bun run check      # the validation gate: lint, format check, type check, tests
git diff --check
```

`bun run check` is the agreed gate. Separate scripts (for example
`bun run typecheck`, `bun run build`, unit tests and the Playwright e2e suite)
may exist or be planned: inspect the scripts in `package.json` before invoking
anything else, and do not claim a planned command already exists. Run tool
binaries through `bun run` or `bun x`, not directly.
Read the exact exit code and output, not a compressed summary, before
reporting a pass.

## What a change needs

- Code: `bun run check`, plus tests that observe the changed behavior on the
  agreed seam. Do not add tests that only mirror internals.
- Import boundaries: oxlint enforces them. When a rule changes, prove it on a
  temporary file with a forbidden import, then remove the file.
- Type check: every package, the extension included, is checked by `tsc` on
  TypeScript 7.0.2. Adding a framework or a tool that needs the JavaScript
  compiler API (such as `vue-tsc`) would force an older TypeScript on the
  extension; that is a decision, not a validation fix (see
  `.agents/memory/project/`).
- Races, lifecycle and time (debounces, background restart, navigation in
  the middle of an operation, an element detached before it is described) need
  tests with observable consequences; use fake timers for debounces instead of
  real sleeps.
- DOM logic tested in happy-dom proves our code against happy-dom. Layout
  (`getBoundingClientRect`, hit testing, scrolling, zoom), real event dispatch
  order, shadow DOM styling, `browser.*` behavior, content-script injection,
  the MAIN world, the in-page panel (its modal `<dialog>` in the top layer
  over app dialogs and focus traps, the page made inert, under
  a strict page CSP, the clipboard) and `captureVisibleTab` are proven only in
  a real browser with the built extension loaded: Chromium through Playwright
  e2e or a manual check, Firefox and Safari through a manual check with their
  builds. Vitest browser mode in Chromium, Firefox and WebKit proves our DOM
  code in those engines (selector parsing, dialog, focus, `inert`, shadow DOM,
  layout), not the extension around it; WebKit is not Safari. Behavior that
  differs per browser is proven per browser; a Chromium pass says nothing
  about Firefox or Safari. A fake `browser` proves our code
  against our understanding of the API, not the API.
- Manifest or permission changes: build the extension for every target
  browser and read each generated `manifest.json`, not only the source
  configuration. A release build must not carry the `localhost` host
  permission of the end-to-end test build (D17).
- Documentation, skills and configuration: the lint and format check from
  `bun run check` (formatting of JSON), `git diff --check`, and a read of every
  changed link and path.
- New or untracked files: `git diff --check` does not cover them; inspect them.

## Reporting

State the command, its actual result and the revision (commit or base commit
plus uncommitted changes). A relevant edit invalidates earlier passes; rerun the
affected checks. A check that did not run cannot pass. Fakes, happy-dom tests,
documents, Playwright runs in Chromium and manual checks in Chrome, Edge, Arc,
Firefox or Safari are different kinds of evidence and do not replace each
other; a manual check names the browser and its version.
