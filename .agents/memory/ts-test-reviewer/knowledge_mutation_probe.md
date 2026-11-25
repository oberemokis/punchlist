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

## Why

The review protocol forbids writes into the checkout; surviving mutations are
findings under the test rules (section D), and a probe beats guessing.

## How to apply

Use it only when the assignment permits extra runs. Treat a mutant that is
equivalent for the current tests but still "killed" as a sign of a
seed-dependent property failure or a timeout, and rerun before trusting it.
fast-check picks a new seed each run.

Source: probe on the staged `buildSelector` diff, 2026-11-26.
