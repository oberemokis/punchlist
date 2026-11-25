---
name: React useId id formats
description: React useId emits lowercase-r ids on the client and uppercase-R ids with an H local suffix when hydrating server HTML; generated-id filters must cover both.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

`mountId` in React's `ReactFiberHooks` builds ids as follows (`P` is the root's
`identifierPrefix`, empty by default; `T` is the base-32 tree id; `L` the base-32
index of the hook within the fiber, appended only when it is above 0):

| React | Client render | Hydration (SSR, Next.js, Remix) |
| --- | --- | --- |
| 18.x | `:` P `r` n `:` | `:` P `R` T [`H` L] `:` |
| 19.0–19.1 | `«` P `r` n `»` | `«` P `R` T [`H` L] `»` |
| 19.2+ | `_` P `r_` n `_` | `_` P `R_` T [`H` L] `_` |

The 18.x and 19.2+ rows were read from source; the 19.0–19.1 row follows the
same code with `«»` delimiters and was not re-read. Libraries embed them in longer ids (Radix: `radix-:R2l6:`), so the id is not
always the whole token.

## Why

A filter for generated ids that matches only the lowercase client form, or
anchors the pattern to the whole token, treats every id of a server-rendered
React page as stable.

## How to apply

When reviewing generated-id heuristics (P-DATA-4 selector), check both `r` and
`R`, the `H` suffix and ids embedded inside a longer token. Do not accept an
arbitrary prefix in the built-in pattern: `:[^:]*r…:` and `_[^_]*r_…_` also
match Tailwind stacked variants (`md:hover:underline`), colon ids
(`form:username:input`) and snake_case (`nav_bar_menu_link`) (node probe,
2026-11-26). Leave a non-empty `identifierPrefix` to per-site patterns.

Source: facebook/react `packages/react-reconciler/src/ReactFiberHooks.js` on
main and `ReactFiberHooks.new.js` at v18.3.1, read 2026-11-26.
