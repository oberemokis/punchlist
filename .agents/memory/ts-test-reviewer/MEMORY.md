# ts-test-reviewer memory

- [fast-check string units skip lone surrogates](knowledge_fast_check_string_units.md) — `unit: "binary"` in fast-check 4.11.0 never yields half surrogates; ask for explicit rows or a custom unit.
- [Per-site pattern tests need tokens the defaults accept](knowledge_token_filter_tests.md) — `ui-7` is already a generated id, so a per-site pattern test on it passes with the option ignored.
- [Mutation probes outside the checkout](knowledge_mutation_probe.md) — staged copy plus symlinked node_modules in scratch, Vitest from the repo binary; browser mode needs a `.mts` config with `server.fs.allow`; an equivalent mutant that fails hints at a seed-dependent property; re-diff against the index before reporting.
- [toEqual on DOM nodes checks structure, not identity](knowledge_dom_toequal.md) — Vitest 5.1.2 uses isEqualNode, so `toEqual([element])` accepts an identical sibling; use length plus `toBe`.
