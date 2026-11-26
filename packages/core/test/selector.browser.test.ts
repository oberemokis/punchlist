// Selectors with escaped tokens, run only in Chromium, Firefox and WebKit: happy-dom 21 cannot
// parse most escapes (see .agents/memory/project/knowledge_happy_dom_selectors.md).

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildSelector } from "../src/selector.ts";
import { everyElement, expectNoDroppableNth, specArbitrary } from "./selector-arbitraries.ts";
import { expectMatchesOnly, freshDocument, page, selectorOf } from "./selector-fixtures.ts";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const FIRST_SURROGATE = 0xd800;
const LAST_SURROGATE = 0xdfff;
const FIRST_C1_CONTROL = 0x80;
const LAST_C1_CONTROL = 0x9f;
// classList splits on ASCII whitespace and throws for tokens that contain it.
const ASCII_WHITESPACE = /[\t\n\f\r ]/;

function codeUnitIn(first: number, last: number): fc.Arbitrary<string> {
  return fc.integer({ min: first, max: last }).map((code) => String.fromCharCode(code));
}

// Characters that need escaping or that escaping cannot reproduce, mixed with ordinary ones.
const hardCharacter = fc.oneof(
  fc.string({ unit: "binary", minLength: 1, maxLength: 1 }),
  codeUnitIn(FIRST_SURROGATE, LAST_SURROGATE),
  codeUnitIn(FIRST_C1_CONTROL, LAST_C1_CONTROL),
  fc.constantFrom(
    "\u0000",
    "-",
    "0",
    "9",
    "\\",
    '"',
    "#",
    ".",
    ":",
    "[",
    " ",
    "\t",
    "\u2028",
    "\u2029",
  ),
);
const hardToken = fc.string({ unit: hardCharacter, maxLength: 6 });

describe("buildSelector in real engines", () => {
  it("matches exactly the element whatever its ids, classes and test ids hold", () => {
    const classes = hardToken.filter((value) => value !== "" && !ASCII_WHITESPACE.test(value));
    // Mixed with common values so that hard test ids also repeat and need :nth-of-type.
    const testIds = fc.oneof(hardToken, fc.constantFrom("row", "pay"));
    fc.assert(
      fc.property(specArbitrary({ ids: hardToken, classes, testIds }), (specs) => {
        const doc = page(...specs);
        for (const element of everyElement(doc)) {
          const selector = selectorOf(element);
          expectMatchesOnly(element, selector);
          expectNoDroppableNth(element, selector);
        }
      }),
    );
  });

  it("escapes tag names that hold selector syntax", () => {
    const doc = freshDocument();
    const prefixed = doc.createElement("x:card");
    const dotted = doc.createElement("x.card");
    doc.body.append(doc.createElement("x"), prefixed, dotted);

    expect(selectorOf(prefixed)).toBe("x\\:card");
    expect(selectorOf(dotted)).toBe("x\\.card");
  });

  it("falls back to the tag when a class escaping cannot reproduce", () => {
    const doc = freshDocument();
    const first = doc.createElement("p");
    const second = doc.createElement("p");
    first.className = "\uD800";
    second.className = "\uD800";
    doc.body.append(first, second);

    expect(selectorOf(second)).toBe("p:nth-of-type(2)");
  });

  it("keeps the selector on one line when an id or test id holds a line separator", () => {
    const doc = freshDocument();
    const tagged = doc.createElement("button");
    const anchored = doc.createElement("section");
    tagged.setAttribute("data-testid", "pay\u2028now");
    anchored.id = "main\u0085";
    doc.body.append(tagged, anchored);

    expect(selectorOf(tagged)).toBe('[data-testid="pay\\2028 now"]');
    expect(selectorOf(anchored)).toBe("#main\\85 ");
    expectMatchesOnly(tagged, selectorOf(tagged));
    expectMatchesOnly(anchored, selectorOf(anchored));
  });

  it("skips an id with a NUL as an anchor", () => {
    const doc = freshDocument();
    const section = doc.createElement("section");
    section.id = "a\u0000b";
    doc.body.append(section, doc.createElement("div"));

    expect(selectorOf(section)).toBe("section");
  });

  it("counts :nth-of-type among siblings of the same namespace", () => {
    const doc = freshDocument();
    const list = doc.createElement("div");
    const first = doc.createElement("a");
    const icon = doc.createElementNS(SVG_NAMESPACE, "a");
    const second = doc.createElement("a");
    list.append(first, icon, second);
    doc.body.append(list);

    expect(selectorOf(second)).toBe("a:nth-of-type(2)");
    // Both are the first `a` of their namespace, and a type selector cannot tell namespaces
    // apart without @namespace, which querySelector does not accept.
    expect(buildSelector(first)).toEqual({ ok: false, reason: "not-unique" });
    expect(buildSelector(icon)).toEqual({ ok: false, reason: "not-unique" });
  });
});
