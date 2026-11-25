---
name: fast-check string units skip lone surrogates
description: fast-check 4.11.0 `fc.string({ unit: "binary" })` never produces half surrogates, so properties over it do not cover lone surrogates.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

In fast-check 4.11.0 the `binary` unit is "any possible code point (except
half surrogate pairs)" over U+0000–U+10FFFF; `binary-ascii` covers
U+0000–U+00FF. No built-in unit yields a lone surrogate.

## Why

Page data set by scripts can hold lone surrogates (ids, classes, attribute
values). A property over `unit: "binary"` looks exhaustive but never reaches
them, so escaping and selector fallbacks for lone surrogates stay untested.

## How to apply

When code must handle lone surrogates, ask for explicit example rows
(`"a\uD800"`, `"\uDC00b"`) or a custom unit such as
`fc.integer({ min: 0xd800, max: 0xdfff }).map((c) => String.fromCharCode(c))`
mixed into the string arbitrary.

Source: `packages/core/node_modules/fast-check/lib/fast-check.d.ts` (string
constraints, `unit` docs), read on 2026-11-26.
