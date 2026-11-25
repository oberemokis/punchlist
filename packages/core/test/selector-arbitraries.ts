import fc from "fast-check";
import { expect } from "vitest";
import type { Spec } from "./selector-fixtures.ts";

const TAGS = ["div", "span", "ul", "li", "button", "section", "p"] as const;
const NTH_OF_TYPE = /:nth-of-type\(\d+\)/g;

/** Pages of up to four trees whose ids and classes come from the given arbitraries. */
export function specArbitrary(
  ids: fc.Arbitrary<string>,
  classes: fc.Arbitrary<string>,
): fc.Arbitrary<Spec[]> {
  const { tree } = fc.letrec<{ tree: Spec; leaf: Spec; node: Spec }>((tie) => {
    const fields = {
      tag: fc.constantFrom(...TAGS),
      id: fc.option(ids, { nil: undefined, freq: 4 }),
      testId: fc.option(fc.constantFrom("row", "pay", "cell"), { nil: undefined, freq: 4 }),
      classes: fc.uniqueArray(classes, { maxLength: 3 }),
    };
    return {
      tree: fc.oneof({ depthSize: "small", withCrossShrink: true }, tie("leaf"), tie("node")),
      leaf: fc.record(fields),
      node: fc.record({
        ...fields,
        children: fc.array(tie("tree"), { minLength: 1, maxLength: 4 }),
      }),
    };
  });
  return fc.array(tree, { minLength: 1, maxLength: 4 });
}

export function everyElement(doc: Document): Element[] {
  return [doc.documentElement, ...Array.from(doc.documentElement.querySelectorAll("*"))];
}

/** Every :nth-of-type in the selector is needed: without any one of them it matches more. */
export function expectNoDroppableNth(element: Element, selector: string): void {
  for (const match of selector.matchAll(NTH_OF_TYPE)) {
    const start = match.index;
    const without = selector.slice(0, start) + selector.slice(start + match[0].length);
    expect(element.ownerDocument.querySelectorAll(without).length).toBeGreaterThan(1);
  }
}
