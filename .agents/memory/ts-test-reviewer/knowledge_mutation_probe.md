---
name: Mutation probes outside the checkout
description: How to run quick mutation probes on staged core code without writing into the checkout.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

A scratch copy works: `git show :<file>` for every file from
`git diff --cached --name-only -- packages/core/src packages/core/test` into
`<scratch>/core/` (the list catches split modules and shared test fixtures), symlink the repository
`node_modules` to `<scratch>/node_modules` and `packages/core/node_modules`
(fast-check lives there, not hoisted) to `<scratch>/core/node_modules`, add a
`vitest.config.ts` with `include: ["core/test/**/*.test.ts"]` and
`environment: "happy-dom"`, then run `<repo>/node_modules/.bin/vitest run`
from the scratch directory. A Bun script can apply one string replacement per
mutant, run Vitest and restore the file.

Browser-mode probes (`*.browser.test.ts`) work from the same scratch copy with
a `vitest.config.mts` (a `.ts` config there loads as CommonJS and fails) that
sets `server.fs.allow` to the repository root and the scratch directory (the
symlinked `node_modules` resolve into the repository), the `playwright()`
provider with chromium, firefox and webkit instances, and for Firefox on macOS
27 the `MOZ_APP_DATA`/`MOZ_LOCAL_APP_DATA` env from the repository
`vitest.config.ts`. One run of a 15-test file in three engines takes ~3 s.

A mutant that makes a linear scan quadratic on a 300k-character input does
not fail: the synchronous test never yields, so Vitest's test timeout cannot
fire and the run hangs (killed after 200 s). Run such mutants under the shell
tool's timeout and kill the leftover Vitest workers (`pgrep -fl vitest`), then
restore the mutated scratch file by hand.

## Why

The review protocol forbids writes into the checkout; surviving mutations are
findings under the test rules (section D), and a probe beats guessing.

## How to apply

Use it only when the assignment permits extra runs. Treat a mutant that is
equivalent for the current tests but still "killed" as a sign of a
seed-dependent property failure or a timeout, and rerun before trusting it.
fast-check picks a new seed each run.

The author may restage while the review runs. Before reporting, diff every
scratch file against `git show :<file>`; when they differ, refresh the copy and
rerun the mutants that touch the changed files. To confirm a gap, put the
candidate killing rows in an extra scratch test file, check they pass on the
staged code, then rerun the surviving mutants against it.

Sources: restaged `redact-url.ts` during the redaction review, 2026-11-26; probe on the staged `buildSelector` diff, 2026-11-26; browser-mode
probe of `selector.browser.test.ts` with Vitest 5.1.2 and
`@vitest/browser-playwright` 5.1.2, 2026-11-26; regex-trim mutant of
`trimText` in the step C review (unstaged working tree), 2026-11-26.
