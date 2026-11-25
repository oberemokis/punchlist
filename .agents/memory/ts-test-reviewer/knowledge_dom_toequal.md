---
name: toEqual on DOM nodes checks structure, not identity
description: Vitest 5.1.2 compares DOM nodes in toEqual with isEqualNode, so an oracle like toEqual([element]) accepts an identical sibling.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

Vitest 5.1.2's `equals` (used by `toEqual` and `toStrictEqual`) returns
`a.isEqualNode(b)` when both values are DOM nodes
(`vitest/dist/chunks/index.D5jWOaqm.js`, `isDomNode` branch). Two siblings
with the same tag, attributes and children are equal, so
`expect(Array.from(doc.querySelectorAll(s))).toEqual([element])` passes when
`s` matches only a different but identical sibling.

## Why

Selector properties run on generated pages full of identical siblings; an
oracle built on `toEqual` cannot tell "matches the element" from "matches its
twin". `buildSelector`'s own identity check masks this today, so the weakness
shows only when production code and oracle regress together.

## How to apply

For "matches exactly this element" demand `length` 1 plus `toBe(element)` (or
`toBe` per index). Flag `toEqual`/`toContain` with DOM nodes wherever identity
is the point.

Source: Vitest 5.1.2 dist, read during the layer-3 browser-mode review,
2026-11-26.
