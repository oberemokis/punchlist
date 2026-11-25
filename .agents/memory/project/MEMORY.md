# Project memory

- [Toolchain facts for the Punchlist skeleton](knowledge_toolchain.md) — every package type-checks with TypeScript 7.0.2 via tsc (vue-tsc would force TypeScript 6), WXT 0.21.5 builds on Vite 8, oxlint boundary rules verified, run binaries through bun.
- [Agent host wiring for this repository](knowledge_agent_hosts.md) — OpenCode is the only host; how it finds project skills and roles, and the per-name skill allow list.
- [happy-dom cannot parse escaped CSS selectors](knowledge_happy_dom_selectors.md) — happy-dom 21.0.4 rejects `#\~`, mismatches `#\31 `; real engines resolve them; real parsing is tested in `*.browser.test.ts`.
- [Firefox from a terminal on macOS 27 needs its own app data](knowledge_macos_firefox_profile.md) — "Could not find profile folder"; set MOZ_APP_DATA and MOZ_LOCAL_APP_DATA, as vitest.config.ts does.
