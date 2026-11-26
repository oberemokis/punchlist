---
name: Geometry test blind spots
description: Origin-anchored boxes hide axis swaps, and boundaries written with the exported constant do not pin the product number.
metadata:
  type: reference
  modified: 2026-11-26
---

## Confirmed fact

In the step F review of `packages/core/src/pick-geometry.ts`, mutation probes
showed two patterns that let real bugs survive a green suite:

- Every containment test used an outer box at `x: 0, y: 0` (and the property
  test reused `isInsideBox` as its own oracle). Mutants that drop the top
  edge check or swap `outer.x` and `outer.y` survived; one row with an inner
  box above the outer one and an outer box at a non-zero, unequal `x`/`y`
  killed them all.
- Boundary rows built from `DRAG_THRESHOLD` (and every test using
  `PICK_LIMIT`) move with the constant, so `DRAG_THRESHOLD = 9` or `7.5`
  survived. A literal row (`8` px is a drag, a 7.81 px move is not) pinned
  the P-PICK-5 number.

## Why

Brush, marquee and screenshot-crop geometry will keep coming (core and the
extension overlay); these two shapes recur in such tests.

## How to apply

For any rectangle or hit-test code under review, check for a case where the
outer box is offset with `x != y` and for a failing case on each of the four
edges. For a constant that a product requirement fixes (thresholds, limits),
look for at least one assertion written with the literal number; a property
oracle that calls the function under test does not count for that function.

Source: mutation probe on the working-tree `pick-geometry.ts`, 2026-11-26.
