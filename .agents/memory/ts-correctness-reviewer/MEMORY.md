# ts-correctness-reviewer memory

- [oxlint overrides replace rule options](knowledge_oxlint_overrides.md) — an override of a rule replaces its root options for matched files, and `no-restricted-globals` bans only listed names; a green lint proves only the configured bans.
- [React useId id formats](knowledge_react_useid_format.md) — client ids use lowercase `r`, hydrated SSR ids uppercase `R` with an `H` suffix, delimiters `:`/`«»`/`_` by version; generated-id filters must cover all without an arbitrary prefix.
