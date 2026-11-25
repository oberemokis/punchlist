---
name: ts-contract-rules
description: >-
  Contract review rules for the TypeScript code of Punchlist: exported
  signatures and their result and error types, the cross-context message
  protocol, the stored-state schema and its migrations, the prompt text
  format, the data-component attribute, manifest shape, breaking changes,
  documentation and comments, and the design of new types and their
  invariants.
---

# Contract rules (TypeScript / browser extension)

The contract of a function or module is its exported signature (names, types,
optionality, the result and its error variants), what its documentation
promises, and the invariants of the types it exposes. In this project the
contract also covers the boundaries between independently running pieces: the
messages between the MAIN world, the content script and the background; the
`browser.storage` schema, its versions and the single writer of each key; the
manifest of each browser build; the prompt text that Claude Code consumes; and
the `data-component` attribute that `@punchlist/vite-plugin` writes and core
reads. You check that each contract is stated, precise and true. Bodies belong
to correctness; you only check whether they agree with the contract. Read the
[review protocol](../ts-review-protocol/SKILL.md) with these rules.

"Exported" means exported from a package's entry points and reachable from its
`exports`, or a type shared between extension contexts. Internal helpers get
one level lower severity unless their shape is non-obvious.

## A. Exported signatures and types

**A1. The result type is the contract.** For an exported function that can
fail in an expected way, check:
- the success value is what callers need, not an accidental `unknown`, `void`
  or a wide object;
- the error side is a discriminated union of the failures callers can act on
  (`{ kind: "no-unique-selector" } | { kind: "detached" }`), not a `string`,
  `Error` or `unknown`;
- expected failures are not thrown, and thrown programmer errors are not
  modeled as results;
- a function that touches the DOM states whether it takes interfaces passed in
  (core) or reaches for globals (extension only).
Missing explicit types on exports whose inferred type contains `any` or an
unintended union: **high**; otherwise **medium**.

**A2. `any` in an exported signature**, including `Promise<any>` and
`Record<string, any>`. Correct: a concrete type, or `unknown` narrowed by a
type guard at the boundary. **high** when it crosses into logic.

**A3. Strings and records where a named type belongs.** A selection mode,
message type, error kind, stored version or other closed set typed as
`string`; a tab id, group id or element id typed as a bare `number` or
`string` where ids of different kinds can be mixed; a fixed-key object typed
as a `Record`. Correct: a literal union for closed sets, a branded type (a
plain intersection brand, erasable syntax only) for ids that must not be
mixed, a named type for repeated shapes. **medium**; **high** when part of a
message, the stored schema or a package API.

**A4. Return depends on an argument** but the signature returns a union every
caller must narrow. **medium**.

**A5. Assertions compensating for a loose upstream type**: `as`, `as unknown
as`, `!`, `@ts-expect-error` without a reason, `@ts-ignore` (never acceptable
in new code). Fix the source type or parse with a type guard. **medium**;
**high** if it hides a real case.

**A6. Erasing generics**: `Function`, `{}`, `object`, `Array<any>`. **medium**.

**A7. Optionality.** `x?: T` versus `x: T | undefined` matters under
`exactOptionalPropertyTypes`; in stored data and messages, a missing key
versus `null` versus `undefined` (which does not survive JSON-style
serialization). **medium**; **high** when it changes stored or wire data.

**A8. Mutability of exposed data.** Exported arrays and records not
`readonly`; a module returning its internal state for callers to mutate.
**medium**; **high** when mutation corrupts shared state.

**A9. Breaking changes.** A renamed or removed export, a changed result or
error union (a new error variant breaks exhaustive callers), a changed
package `exports`. Within `@punchlist/extension`, contexts are built together
but do not restart together, and stored data outlives every update: check how
an update meets already running contexts (content scripts and the MAIN-world
script in open tabs, open extension pages) and data written by the previous
version, instead of assuming both sides of a boundary change at once.
**high**; **critical** if a caller outside the diff still uses the old form
or existing stored data can no longer be parsed.

## B. Cross-context contracts

**B1. Message protocol.** Every message between contexts is a member of one
discriminated union per channel with a literal `type` and a protocol version.
Check that:
- the sender and the receiver import the same type definition, not two copies;
- each message type has a parser used on receipt, and the parser and the type
  agree field by field;
- a request that expects a reply has a declared reply type, including the
  failure reply;
- MAIN-world messages carry an identifying marker and a version and are
  declared untrusted in their type or documentation;
- an unknown `type` or version is rejected explicitly, not ignored silently
  or treated as the latest;
- the channels match `docs/architecture.md`: background ↔ content script
  (commands, item saves, deletions, clears, screenshot requests) and content
  script ↔ MAIN world; there is no side panel and no other extension page
  in the item flow.
**high**; **critical** for a MAIN-world message accepted without validation.

**B2. Storage schema and migrations.** The stored state has one versioned
type, one parser and one migration chain. Check that a schema change bumps the
version, adds a migration from the previous version, keeps every older
migration, and has a stated behavior for a newer unknown version and for
corrupted data. Each key has exactly one writing context
(`docs/architecture.md`): the background writes `punchlist:items` and
screenshots, the options page writes site settings, the content script writes
nothing and asks the background by message. A new writer of an owned key is
**high**. A change that makes existing stored data unparsable is
**critical**; a missing migration test is handed to test.

**B3. Prompt text format.** The prompt is consumed by Claude Code and by
people reading it; its field labels, order, delimiters and truncation rules
are a contract. Check that a change to the format is intentional and
documented in `docs/product.md` or `docs/decisions.md`, that every field
listed there (URL, title or breadcrumbs, tag, visible text up to 120
characters, component chain, selector, `data-testid`, size and position,
comment) is still rendered, and that user and page text cannot change the
structure. **high**; **critical** when fields silently disappear.

**B4. The `data-component` attribute.** The attribute name and value format
written by `@punchlist/vite-plugin` and read by core are one contract defined
in one place per package and documented. Check that a change on one side is
matched on the other or called out, and that staging-only behavior is part of
the plugin's documented options. **high**.

**B5. Manifest shape.** Permissions, host permissions, entry points
(background, options page, content scripts, MAIN-world script) and their
`run_at`/world settings are part of the contract with each browser. WXT emits
one manifest per browser: a service worker background in Chromium and Safari,
a background script in Firefox, `browser_specific_settings.gecko` with the id
and `strict_min_version` in Firefox. Check the generated manifest of every
build, that a code change that needs a new permission or entry point also
changes the configuration, that a removed use removes the permission, and
that a key or API one target browser lacks is handled. Permission scope
itself is reviewed by the security pass. **high**.

## C. Documentation

**C1. Presence.** An exported function, message type or stored type with
non-obvious behavior, side effects or failure modes has no doc comment. Types
do not state ordering, idempotency, which context may call a function, or
what happens when the element is detached. **medium**; **high** at a package
entry point or a message definition.

**C2. Accuracy.** A doc comment that disagrees with the code (names, defaults,
behavior, failures, ordering, mutation, redaction coverage). **high**;
**critical** when the lie concerns redaction, failures or data loss.

**C3. Completeness for non-trivial contracts.** Failures are in the error
union; document what types cannot say: preconditions, the context the code
must run in, exceptions it can throw, what it redacts and what it does not.
Only what is missing and true. **medium**.

**C4. Owning documents.** A change to agreed behavior, the prompt format, the
message protocol or the storage schema without the matching update to
`docs/product.md`, `docs/architecture.md` or `docs/decisions.md`. **medium**;
**high** when the document now states the opposite.

## D. Comments

Comments explain why, not what. Flag a comment that is wrong (**high**), that
restates the code (**low**), a non-obvious decision without its reason (a
magic number, a deliberate empty `catch`, a disabled lint rule, a workaround
for a browser or WXT behavior) (**medium**), a TODO without a reason
(**low**), commented-out code (**low**).

## E. Type design (new or substantially changed)

For each such type, list its invariants and rate encapsulation, invariant
expression, usefulness and enforcement from 1 to 10; report only types scoring
5 or less on any dimension, otherwise "type design OK".

- Closed sets as literal unions, not free strings.
- Ids that must not be mixed branded with an erasable intersection type.
- Mutually exclusive states as a discriminated union handled exhaustively, not
  a bag of optional fields; selection mode, operation state and result errors
  especially.
- Errors as discriminated variants with the fields callers need, not strings.
- Invariants enforced at construction: external data enters only through a
  parser or type guard; no path builds a stored or message value with a cast.
- One source of truth: the type guard is written against the type and checked
  by the compiler (for example by returning the narrowed type), not maintained
  next to it by hand without a link.

**medium** by default; **high** when an invalid value can reach stored state, a
cross-context message or the prompt.

## F. Naming as contract

A name that promises something the code does not do: `getSelection` that
mutates, `isVisible` that measures layout and scrolls, `redact` that only
masks some fields, `data` or `result` for a domain concept crossing a context
boundary. **medium**.

## G. Checks for this zone

Use `bun run check` output and the TypeScript configuration. Inspect callers of
a changed export, and the sender and receiver of a changed message, with a
search when no rule covers it. A pinned-compiler probe may settle a type claim
when execution is authorized.

## H. Output addendum: "Contract table"

```
- `packages/x/src/file.ts::name` — result: ok | <gap> — errors: ok | <gap> — context: ok | <gap> — docs: ok | missing | stale — notes
- `packages/x/src/messages.ts::MessageName` — sender: <context> — receiver: <context> — parser: ok | <gap> — version: ok | <gap>
- `packages/x/src/file.ts::TypeName` — design enc/expr/use/enf = n/n/n/n — invariants: <list or none>
```
