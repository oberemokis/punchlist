---
name: Toolchain facts for the Punchlist skeleton
description: Every package, the extension included, type-checks with TypeScript 7.0.2 via tsc; vue-tsc cannot run on TypeScript 7; WXT 0.21.5 builds on Vite 8; oxlint enforces boundaries with no-restricted-imports and no-restricted-globals; the lean-ctx shell allowlist blocks bare binaries.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

- Since 2026-11-26 `packages/extension` type-checks with TypeScript 7.0.2 from
  the catalog through `tsc -p tsconfig.json`, like every other package. A
  probe type error in the extension made the check fail, so the check covers
  its sources.
- `vue-tsc` 3.3.14 fails on TypeScript 7.0.2 with `ERR_PACKAGE_PATH_NOT_EXPORTED`
  for `typescript/lib/tsc`: TypeScript 7 is the native compiler and ships no
  JavaScript compiler API. While the extension used Vue, it therefore pinned
  TypeScript 6.0.3; that exception ended when Vue was removed (D15).
- WXT 0.21.5 declares `vite: ^6.3.4 || ^7.0.0 || ^8.0.0-0` and builds the
  skeleton on Vite 8.3.8 (verified on 2026-11-26 with the skeleton of that
  time: a service worker plus a Vue side panel, since replaced by D13).
  `wxt prepare` runs as the extension's `postinstall` and writes
  `.wxt/tsconfig.json`, which the package tsconfig extends after
  `tsconfig.base.json`.
- oxlint 1.95.0 supports `no-restricted-globals` with per-name messages. A probe
  file in `packages/core` importing `@punchlist/testing` and reading `document`
  produced both errors.
- In this environment the lean-ctx shell allowlist rejects a command that starts
  with `vue-tsc` or another binary not on the list; `bun x <bin>` and
  `bun run <script>` pass.

## Why

Reintroducing Vue with `vue-tsc`, or any other tool that needs the JavaScript
compiler API, would force the extension back onto TypeScript 6, and a direct
binary call fails with a permanent block that looks like a tool error.

## How to apply

Treat a tool that needs the JavaScript compiler API as part of the decision
to add it, not as a validation fix. Run tools through `bun run` or `bun x`.

Sources: `bun run check` and `bun run build` on 2026-11-26; `npm view wxt
peerDependencies`; the lean-ctx block message on 2026-11-26.
