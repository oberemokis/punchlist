# ts-test-reviewer memory

- [fast-check string units and their blind spots](knowledge_fast_check_string_units.md) — default `fc.string()` in 4.11.0 is printable ASCII only (no line breaks, NEL, zero-width); `binary` never yields half surrogates; ask for explicit rows or a custom unit.
- [Per-site pattern tests need tokens the defaults accept](knowledge_token_filter_tests.md) — `ui-7` is already a generated id and `ticket` already a secret parameter, so per-site tests on them pass with the option ignored.
- [Mutation probes outside the checkout](knowledge_mutation_probe.md) — staged copy plus symlinked node_modules in scratch, Vitest from the repo binary; browser mode needs a `.mts` config with `server.fs.allow`; an equivalent mutant that fails hints at a seed-dependent property; a quadratic mutant hangs rather than fails; re-diff against the index before reporting.
- [toEqual on DOM nodes checks structure, not identity](knowledge_dom_toequal.md) — Vitest 5.1.2 uses isEqualNode, so `toEqual([element])` accepts an identical sibling; use length plus `toBe`.
- [Properties on a far cut must make the cut visible](knowledge_two_stage_cut_property.md) — filler before data cut at 1024 never reaches the 120-point output; prefix a JWT that masks short.
- [Geometry test blind spots](knowledge_geometry_test_blind_spots.md) — boxes at the origin hide axis swaps and a dropped top edge; boundaries written with the exported constant do not pin the product number.
- [Detached host tests must distinguish pass-through from disposal](knowledge_overlay_disposal_oracles.md) — an orphan can let events through and ignore `activate` while still running; assert a path that can change state and that old subscriptions actually stop.
