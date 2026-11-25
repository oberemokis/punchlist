import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { escapeIdentifier } from "../src/escape-identifier.ts";
import { expectMatchesOnly, page, selectorOf, type Spec } from "./selector-fixtures.ts";

const TAGS = ["div", "span", "ul", "li", "button", "section", "p"] as const;
const MEANINGFUL_CLASSES = ["card", "row", "title", "btn", "card__title"] as const;
const FORBIDDEN_CLASSES = [
  "is-active",
  "selected",
  "btn--open",
  "css-1x2y3z",
  "v-enter-from",
  "ng-untouched",
];
const IDS = ["main", "nav", "row-12345", ":r2:", ":R1d:", "v-1"] as const;
const FORBIDDEN_IDS = ["row-12345", ":r2:", ":R1d:", "v-1"];
const NTH_OF_TYPE = /:nth-of-type\(\d+\)/g;
// happy-dom 21 rejects selectors with U+0080 to U+009F, which CSS allows unescaped.
const C1_CONTROL = /[\u0080-\u009f]/;

function specArbitrary(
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

function everyElement(doc: Document): Element[] {
  return [doc.documentElement, ...Array.from(doc.documentElement.querySelectorAll("*"))];
}

// Every :nth-of-type in the selector is needed: without any one of them it matches more.
function expectNoDroppableNth(element: Element, selector: string): void {
  for (const match of selector.matchAll(NTH_OF_TYPE)) {
    const start = match.index;
    const without = selector.slice(0, start) + selector.slice(start + match[0].length);
    expect(element.ownerDocument.querySelectorAll(without).length).toBeGreaterThan(1);
  }
}

describe("buildSelector on generated pages", () => {
  it("matches exactly the element and never uses state or generated tokens", () => {
    const classes = fc.constantFrom(...MEANINGFUL_CLASSES, ...FORBIDDEN_CLASSES);
    fc.assert(
      fc.property(specArbitrary(fc.constantFrom(...IDS), classes), (specs) => {
        const doc = page(...specs);
        for (const element of everyElement(doc)) {
          const selector = selectorOf(element);
          expectMatchesOnly(element, selector);
          expectNoDroppableNth(element, selector);
          for (const token of FORBIDDEN_CLASSES) {
            expect(selector).not.toContain(`.${escapeIdentifier(token)}`);
          }
          for (const token of FORBIDDEN_IDS) {
            expect(selector).not.toContain(`#${escapeIdentifier(token)}`);
          }
        }
      }),
    );
  });

  // Tokens that need escaping are left out: happy-dom 21 cannot parse most escapes, nor C1
  // controls. Escaped
  // selectors resolving in real engines is proven only by a one-off Chrome probe so far (see
  // .agents/memory/project/knowledge_happy_dom_selectors.md); Vitest browser mode will cover it.
  it("matches exactly the element whatever unescaped characters ids and classes hold", () => {
    const token = fc
      .string({ unit: "binary", minLength: 1, maxLength: 8 })
      .filter(
        (value) =>
          !/\s/.test(value) && !C1_CONTROL.test(value) && escapeIdentifier(value) === value,
      );
    fc.assert(
      fc.property(specArbitrary(token, token), (specs) => {
        const doc = page(...specs);
        for (const element of everyElement(doc)) {
          const selector = selectorOf(element);
          expectMatchesOnly(element, selector);
          expectNoDroppableNth(element, selector);
        }
      }),
    );
  });
});
