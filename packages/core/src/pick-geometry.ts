import type { Box } from "./box.ts";
import { PICK_LIMIT } from "./pick-limit.ts";

// A pointer that moves less than this many CSS pixels between press and release is a click
// (P-PICK-5).
export const DRAG_THRESHOLD = 8;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface MarqueeCandidate {
  readonly element: Element;
  readonly rect: Box;
}

// Compares the press with the release only: a pointer that goes out and comes back counts as a
// click. A caller that wants otherwise passes the farthest point instead of the release.
export function isDrag(start: Point, end: Point): boolean {
  return Math.hypot(end.x - start.x, end.y - start.y) >= DRAG_THRESHOLD;
}

// The rectangle between two pointer positions, whichever way the user dragged.
export function marqueeBox(start: Point, end: Point): Box {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

export function isInsideBox(inner: Box, outer: Box): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

// True when one of `picked` is the element itself or one of its ancestors: the brush skips such
// an element (P-PICK-4).
export function isWithinPicked(element: Element, picked: ReadonlySet<Element>): boolean {
  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    if (picked.has(node)) return true;
  }

  return false;
}

// Keeps the elements none of whose ancestors is in the list, once each, in the given order. Linear
// in the number of elements times the depth of the tree.
export function outermost(elements: readonly Element[]): Element[] {
  const all = new Set(elements);

  return [...all].filter((element) => {
    const parent = element.parentElement;

    return parent === null || !isWithinPicked(parent, all);
  });
}

// What a finished marquee picks: candidates with a non-zero size entirely inside it, only the
// outermost of nested ones, at most the pick limit, in the order of the candidates (P-PICK-4).
// The caller passes candidates in document order with their viewport rectangles, leaves out the
// ones the user cannot see (`visibility: hidden`, zero opacity, clipped away) and clips the
// marquee to the viewport; only the size is checked here.
export function marqueeTargets(candidates: readonly MarqueeCandidate[], marquee: Box): Element[] {
  const inside = candidates
    .filter(({ rect }) => rect.width > 0 && rect.height > 0 && isInsideBox(rect, marquee))
    .map(({ element }) => element);

  return outermost(inside).slice(0, PICK_LIMIT);
}
