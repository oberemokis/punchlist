# ts-correctness-reviewer memory

- [oxlint overrides replace rule options](knowledge_oxlint_overrides.md) — an override of a rule replaces its root options for matched files, and `no-restricted-globals` bans only listed names; a green lint proves only the configured bans.
- [React useId id formats](knowledge_react_useid_format.md) — client ids use lowercase `r`, hydrated SSR ids uppercase `R` with an `H` suffix, delimiters `:`/`«»`/`_` by version; generated-id filters must cover all without an arbitrary prefix.
- [Vitest toEqual compares DOM nodes structurally](knowledge_vitest_dom_equality.md) — `toEqual` on DOM nodes uses `isEqualNode`, so a wrong but identical sibling passes; only `toBe` proves identity.
- [JavaScriptCore regex gives up silently on very long matches](knowledge_jsc_regex_match_limit.md) — in JSC (Bun 1.3.5, Safari) a backtracking match spanning ~800k chars returns no match, no throw; V8 still matches; bound redaction inputs.
