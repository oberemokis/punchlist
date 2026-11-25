---
name: Firefox from a terminal on macOS 27 needs its own app data
description: On macOS 27 Playwright's Firefox exits with "Could not find profile folder"; MOZ_APP_DATA and MOZ_LOCAL_APP_DATA pointing at writable folders fix it.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

- macOS 27 protects `~/Library/Application Support/Firefox`. A Firefox started
  from a terminal or an agent host cannot read it and exits at launch with
  "Could not find profile folder" (Mozilla bug 2069536, microsoft/playwright
  issue 42768). Observed on macOS 27.2 with Playwright 1.65.1 and its Firefox
  159; Chromium and WebKit start normally.
- Setting `MOZ_APP_DATA` and `MOZ_LOCAL_APP_DATA` in the launch environment to
  existing writable folders lets it start. `CFFIXED_USER_HOME`, reported to
  work elsewhere, did not on this machine.
- `vitest.config.ts` passes them through the Firefox instance's own
  `playwright({ launchOptions: { env } })` provider, with folders under
  `node_modules/.cache/firefox-app-data`.

## Why

Without it the Firefox side of the Vitest browser project fails before any
test runs, and the failure looks like a broken install.

## How to apply

Keep the environment in `vitest.config.ts`. When end-to-end tests or `web-ext
run` start Firefox, give them the same variables. Granting the terminal Full
Disk Access also works but is a per-machine setting, not a repository one.

Sources: Playwright 1.65.1 launch probes and `bun x vitest run` on macOS 27.2,
2026-11-26.
