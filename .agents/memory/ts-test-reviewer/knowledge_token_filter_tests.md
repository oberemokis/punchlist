---
name: Per-site pattern tests need tokens the defaults accept
description: A test that a per-site generated or state pattern is applied proves nothing when the built-in rules already reject its token.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

In `@punchlist/core`, `isGeneratedToken` rejects every id with an all-digit
part (`ui-7`, `mat-input-0`) and every token with a mixed letter-digit part of
five or more characters, before any per-site pattern runs. A `buildSelector`
test with id `ui-7` and `generatedTokenPatterns: [/^ui-\d+$/g]` kept passing
when the options were replaced by `[]` (mutation probe, 2026-11-26).

## Why

Such a test passes under the current default behavior whether or not the
per-site list (P-SET-3) reaches the filter, so a regression that drops the
option goes unnoticed.

## How to apply

For a per-site pattern test, check that the token survives the built-in rules
(assert the selector without options contains it, for example `#ui-main`),
then assert it is gone with the option. The same holds for state patterns.

The same trap holds for per-site secret parameters (`extraParameters` of
`UrlRedactionOptions`, P-SET-5): `isSecretParameter` already redacts `sid`,
`ticket`, `code`, `pin`, `key`, `auth` and more by default. A probe test with
`?ticket=abc123` and `extraParameters: ["ticket"]` kept passing when `pageKey`
stopped forwarding its redaction options; `voucher` killed the mutant.

Sources: staged review of `packages/core/test/selector.test.ts`, 2026-11-26;
probe on `pageKey` in the element-description review, 2026-11-26.
