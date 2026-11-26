# ts-correctness-reviewer memory

- [oxlint overrides replace rule options](knowledge_oxlint_overrides.md) — an override of a rule replaces its root options for matched files, and `no-restricted-globals` bans only listed names; a green lint proves only the configured bans.
- [React useId id formats](knowledge_react_useid_format.md) — client ids use lowercase `r`, hydrated SSR ids uppercase `R` with an `H` suffix, delimiters `:`/`«»`/`_` by version; generated-id filters must cover all without an arbitrary prefix.
- [Vitest toEqual compares DOM nodes structurally](knowledge_vitest_dom_equality.md) — `toEqual` on DOM nodes uses `isEqualNode`, so a wrong but identical sibling passes; only `toBe` proves identity.
- [JavaScriptCore regex gives up silently on very long matches](knowledge_jsc_regex_match_limit.md) — in JSC (Bun 1.3.5, Safari) a backtracking match spanning ~800k chars returns no match, no throw; V8 still matches; bound redaction inputs.
- [A cut before masking can split a secret the mask then misses](knowledge_mask_before_cut.md) — a length cap applied before masking leaves partial JWTs, e-mails and cards unmatched; `[jwt]` has no fixed compression ratio; probe tokens crossing every pre-mask cap.
- [U+0085 is a line break but not JavaScript whitespace](knowledge_nel_not_whitespace.md) — `trim()` and `\s` keep NEL while Unicode line-break classes split on it; trim-based blank checks and such splitters disagree.
- [A trailing `[set]+$` regex is quadratic on interior runs](knowledge_trailing_class_regex_quadratic.md) — V8 and JSC both take ~2.5 s on 40k interior spaces; strip ends with an index loop.
- [Canonical origin round-trip](knowledge_url_origin_canonical.md) — `new URL(k).origin === k` rejects trailing slash, upper case, default port and Unicode hosts, accepts punycode and a trailing dot; site keys must come from `.origin`.
- [JSC misses u-regex matches after a lone surrogate](knowledge_jsc_lone_surrogate_u_regex.md) — `"\ud800\ufeff"` trailing-class match found in V8, not in JSC (Safari); probe lone surrogates in WebKit/Bun.
- [Async Clipboard in a content script requires a secure page](knowledge_content_script_clipboard_context.md) — `navigator.clipboard.writeText()` is unavailable on ordinary HTTP pages; a loopback fixture does not exercise that restriction.
- [Page CSS can override custom properties declared on the shadow host](knowledge_shadow_host_custom_properties.md) — normal outer author rules win on the host, and `all: initial` leaves custom properties alone; define private theme tokens inside the root.
- [Template drafts need their original conflict-check baseline](knowledge_template_draft_baselines.md) — an unrelated save refreshes the full options list; retain the draft's expected value or the lock can accept a stale edit.
