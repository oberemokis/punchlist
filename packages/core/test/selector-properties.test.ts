import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { escapeIdentifier } from "../src/escape-identifier.ts";
import { everyElement, expectNoDroppableNth, specArbitrary } from "./selector-arbitraries.ts";
import { expectMatchesOnly, page, selectorOf } from "./selector-fixtures.ts";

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
// happy-dom 21 rejects selectors with U+0080 to U+009F, which CSS allows unescaped.
const C1_CONTROL = /[\u0080-\u009f]/;

describe("buildSelector on generated pages", () => {
  it("matches exactly the element and never uses state or generated tokens", () => {
    const classes = fc.constantFrom(...MEANINGFUL_CLASSES, ...FORBIDDEN_CLASSES);
    fc.assert(
      fc.property(specArbitrary({ ids: fc.constantFrom(...IDS), classes }), (specs) => {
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
  // controls (see .agents/memory/project/knowledge_happy_dom_selectors.md). Real engines check
  // escaped tokens in selector.browser.test.ts.
  it("matches exactly the element whatever unescaped characters ids and classes hold", () => {
    const token = fc
      .string({ unit: "binary", minLength: 1, maxLength: 8 })
      .filter(
        (value) =>
          !/\s/.test(value) && !C1_CONTROL.test(value) && escapeIdentifier(value) === value,
      );
    fc.assert(
      fc.property(specArbitrary({ ids: token, classes: token }), (specs) => {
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
