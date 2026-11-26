# security-reviewer memory

- [Trusted events do not authenticate open-shadow state](knowledge_open_shadow_event_boundary.md) — Review the ownership, data provenance and lifetime of the controls behind `isTrusted`, particularly when the page can mutate or retain them.
- [Closed shadow roots still inherit host theme tokens](knowledge_shadow_host_theme_tokens.md) — Declare overlay tokens on private shadow descendants and use color-only properties for palette values.
