---
name: oxlint overrides replace rule options
description: In oxlint 1.95.0 an override that configures a rule replaces the root options of that rule for the matched files; nothing is merged.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

- With oxlint 1.95.0 and this repository's `.oxlintrc.json`, an `overrides`
  entry that sets `no-restricted-imports` for `packages/vite-plugin/**` or
  `packages/testing/**` drops the root `paths` (zod, valibot, effect) for
  those files: a probe importing `effect` and `zod` there produced no error,
  while the same probe in `packages/core` and `packages/extension/src`, whose
  overrides repeat the paths, produced both errors.
- `no-restricted-globals` bans only the names listed, and only as bare
  identifiers: before they were added to the lists, `chrome` was reported in
  core but not in the extension and `setTimeout` was not reported in core;
  `globalThis.document` is not reported in core even though `document` is
  listed.

## Why

A green lint run is evidence only for the bans actually configured on the
file in question. "Lint passed" does not prove that a package cannot import a
banned library or reach a global through `globalThis`.

## How to apply

When a correctness claim depends on a lint ban (no timers in core, no
`chrome` in the extension, no schema library anywhere), read the override that
matches the file and check that the rule lists the name; otherwise verify by
reading the code.

Source: a probe run of `oxlint -c .oxlintrc.json` on copies in the session
scratchpad, outside the checkout, on 2026-11-26.
