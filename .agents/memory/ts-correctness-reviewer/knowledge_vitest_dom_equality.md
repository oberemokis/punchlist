---
name: Vitest toEqual compares DOM nodes structurally
description: In Vitest 5.1.2, toEqual and toStrictEqual compare two DOM nodes with isEqualNode, so a structurally identical but different element passes.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

- Vitest 5.1.2's deep equality (`vitest/dist/chunks/index.*.js`, function `eq`)
  returns `a.isEqualNode(b)` when both values are DOM nodes, in happy-dom and
  in browser mode alike. `expect([x]).toEqual([y])` passes for two different
  elements with the same tag, attributes and children.
- `toBe` and `Object.is` compare identity.

## Why it matters

An assertion such as `toEqual([element])` on the result of
`querySelectorAll` does not prove the selector matches *this* element: on
pages with identical siblings (same tag, no attributes, or the same class), a
selector that picks the wrong sibling still passes. Code that is "proven" by
such a test may only be proven up to structural equality.

## How to apply

When a correctness claim rests on a test that compares elements, check
whether the assertion uses identity (`toBe`, `===` per item, length plus
`[0] === element`). If it uses `toEqual`, treat identical-sibling inputs as
unverified by that test and hand the oracle weakness to the test role.

Source: `node_modules/.bun/vitest@5.1.2+*/node_modules/vitest/dist/chunks/index.D5jWOaqm.js`
lines 990-991 and `isDomNode` at line 1060, read on 2026-11-26.
