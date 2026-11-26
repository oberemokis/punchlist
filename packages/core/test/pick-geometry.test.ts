import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  DRAG_THRESHOLD,
  isDrag,
  isInsideBox,
  isWithinPicked,
  marqueeBox,
  marqueeTargets,
  outermost,
} from "../src/pick-geometry.ts";
import { PICK_LIMIT } from "../src/pick-limit.ts";
import { htmlPage, pick } from "./html.ts";

describe("isDrag", () => {
  it.each([
    [{ x: 0, y: 0 }, { x: 7, y: 0 }, false],
    [{ x: 0, y: 0 }, { x: 5, y: 5 }, false],
    [{ x: 0, y: 0 }, { x: DRAG_THRESHOLD, y: 0 }, true],
    [{ x: 10, y: 10 }, { x: 4, y: 3 }, true],
    [{ x: 0, y: 0 }, { x: 0, y: 0 }, false],
  ])("from %o to %o is a drag: %s (P-PICK-5)", (start, end, expected) => {
    expect(isDrag(start, end)).toBe(expected);
  });

  it("starts a drag at 8 pixels of movement, as the product says", () => {
    expect(DRAG_THRESHOLD).toBe(8);
    expect(isDrag({ x: 0, y: 0 }, { x: 8, y: 0 })).toBe(true);
    expect(isDrag({ x: 0, y: 0 }, { x: 6, y: 5 })).toBe(false);
  });
});

describe("marqueeBox and isInsideBox", () => {
  it("normalizes a marquee dragged in any direction", () => {
    const box = { x: 10, y: 20, width: 30, height: 40 };

    expect(marqueeBox({ x: 10, y: 20 }, { x: 40, y: 60 })).toEqual(box);
    expect(marqueeBox({ x: 40, y: 60 }, { x: 10, y: 20 })).toEqual(box);
    expect(marqueeBox({ x: 40, y: 20 }, { x: 10, y: 60 })).toEqual(box);
  });

  it("needs the whole rectangle inside, edges included", () => {
    const outer = { x: 0, y: 0, width: 100, height: 100 };

    expect(isInsideBox({ x: 0, y: 0, width: 100, height: 100 }, outer)).toBe(true);
    expect(isInsideBox({ x: 10, y: 10, width: 91, height: 10 }, outer)).toBe(false);
    expect(isInsideBox({ x: -1, y: 10, width: 10, height: 10 }, outer)).toBe(false);
    expect(isInsideBox({ x: 10, y: 95, width: 10, height: 6 }, outer)).toBe(false);
  });

  it("checks every edge on its own axis when the box is away from the origin", () => {
    const outer = { x: 5, y: 20, width: 100, height: 100 };

    expect(isInsideBox({ x: 10, y: 10, width: 10, height: 10 }, outer)).toBe(false);
    expect(isInsideBox({ x: 10, y: 30, width: 10, height: 10 }, outer)).toBe(true);
    expect(isInsideBox({ x: 10, y: 100, width: 10, height: 20 }, outer)).toBe(true);
    expect(isInsideBox({ x: 4, y: 30, width: 10, height: 10 }, outer)).toBe(false);
    expect(isInsideBox({ x: 10, y: 30, width: 96, height: 10 }, outer)).toBe(false);
    expect(isInsideBox({ x: 10, y: 30, width: 10, height: 91 }, outer)).toBe(false);
  });
});

function idsOf(elements: readonly Element[]): string[] {
  return elements.map((element) => element.id);
}

const NESTED = `
  <ul id="list">
    <li id="first"><a id="link" href="#">Один</a></li>
    <li id="second"><span id="label">Два</span></li>
  </ul>
  <p id="aside">Три</p>
`;

describe("outermost and isWithinPicked", () => {
  it("keeps only elements without a picked ancestor, once each, in order", () => {
    const doc = htmlPage(NESTED);
    const list = pick(doc, "#list");
    const first = pick(doc, "#first");
    const link = pick(doc, "#link");
    const aside = pick(doc, "#aside");

    expect(idsOf(outermost([link, first, aside, link]))).toEqual(["first", "aside"]);
    expect(idsOf(outermost([link, list, aside]))).toEqual(["list", "aside"]);
  });

  it("tells whether an element or its ancestor is picked (P-PICK-4)", () => {
    const doc = htmlPage(NESTED);
    const picked = new Set([pick(doc, "#first")]);

    expect(isWithinPicked(pick(doc, "#link"), picked)).toBe(true);
    expect(isWithinPicked(pick(doc, "#first"), picked)).toBe(true);
    expect(isWithinPicked(pick(doc, "#label"), picked)).toBe(false);
  });
});

describe("marqueeTargets", () => {
  it("picks visible outermost elements entirely inside the marquee (P-PICK-4)", () => {
    const doc = htmlPage(NESTED);
    const at = (selector: string, x: number, y: number, width: number, height: number) => ({
      element: pick(doc, selector),
      rect: { x, y, width, height },
    });
    const candidates = [
      at("#list", 0, 0, 200, 80),
      at("#first", 0, 0, 200, 40),
      at("#link", 10, 10, 50, 20),
      at("#second", 0, 40, 200, 40),
      at("#label", 10, 50, 50, 20),
      at("#aside", 0, 100, 0, 20),
    ];

    expect(idsOf(marqueeTargets(candidates, { x: 0, y: 0, width: 200, height: 70 }))).toEqual([
      "first",
      "label",
    ]);
    expect(idsOf(marqueeTargets(candidates, { x: 0, y: 0, width: 300, height: 300 }))).toEqual([
      "list",
    ]);
  });

  it("stops at the pick limit", () => {
    const markup = Array.from({ length: PICK_LIMIT + 10 }, (_, index) => `<i id="e${index}"></i>`);
    const doc = htmlPage(markup.join(""));
    const candidates = [...doc.querySelectorAll("i")].map((element, index) => ({
      element,
      rect: { x: index, y: 0, width: 1, height: 1 },
    }));
    const marquee = { x: 0, y: 0, width: 1000, height: 10 };
    const expected = Array.from({ length: PICK_LIMIT }, (_, index) => `e${index}`);

    expect(idsOf(marqueeTargets(candidates, marquee))).toEqual(expected);
  });

  it("picks nothing with a marquee of zero width or height", () => {
    const doc = htmlPage(NESTED);
    const candidates = [
      { element: pick(doc, "#link"), rect: { x: 10, y: 10, width: 5, height: 5 } },
    ];

    expect(marqueeTargets(candidates, { x: 0, y: 0, width: 100, height: 0 })).toEqual([]);
    expect(marqueeTargets(candidates, { x: 0, y: 0, width: 0, height: 100 })).toEqual([]);
  });

  it("drops nested elements before it cuts at the limit", () => {
    const markup = Array.from(
      { length: PICK_LIMIT + 5 },
      (_, index) => `<div id="outer${index}"><span id="inner${index}"></span></div>`,
    );
    const doc = htmlPage(markup.join(""));
    const candidates = [...doc.body.querySelectorAll("div, span")].map((element) => ({
      element,
      rect: { x: 1, y: 1, width: 1, height: 1 },
    }));
    const expected = Array.from({ length: PICK_LIMIT }, (_, index) => `outer${index}`);

    expect(idsOf(marqueeTargets(candidates, { x: 0, y: 0, width: 10, height: 10 }))).toEqual(
      expected,
    );
  });

  it("keeps exactly the outermost candidates of non-zero size inside the marquee", () => {
    const doc = htmlPage("<section><div><p><b></b></p></div><div><i></i></div></section>");
    const elements = [...doc.body.querySelectorAll("*")];
    const coordinate = fc.integer({ min: 0, max: 20 });
    const box = fc.record({ x: coordinate, y: coordinate, width: coordinate, height: coordinate });
    const candidate = fc.record({ element: fc.constantFrom(...elements), rect: box });

    fc.assert(
      fc.property(fc.array(candidate, { maxLength: 12 }), box, (candidates, marquee) => {
        const result = marqueeTargets(candidates, marquee);
        const eligible = candidates
          .filter(({ rect }) => rect.width > 0 && rect.height > 0 && isInsideBox(rect, marquee))
          .map(({ element }) => element);

        for (const element of result) {
          expect(eligible).toContain(element);
          expect(eligible.some((other) => other !== element && other.contains(element))).toBe(
            false,
          );
        }

        for (const element of eligible) {
          expect(result.some((kept) => kept.contains(element))).toBe(true);
        }
      }),
    );
  });

  it("never returns nested pairs, duplicates or more than the limit", () => {
    const doc = htmlPage("<section><div><p><b></b></p></div><div><i></i></div></section>");
    const elements = [...doc.body.querySelectorAll("*")];

    fc.assert(
      fc.property(fc.array(fc.constantFrom(...elements), { maxLength: 40 }), (chosen) => {
        const candidates = chosen.map((element) => ({
          element,
          rect: { x: 1, y: 1, width: 1, height: 1 },
        }));
        const result = marqueeTargets(candidates, { x: 0, y: 0, width: 10, height: 10 });

        expect(new Set(result).size).toBe(result.length);
        expect(result.length).toBeLessThanOrEqual(PICK_LIMIT);

        for (const element of result) {
          const others = result.filter((other) => other !== element);

          expect(others.some((other) => other.contains(element))).toBe(false);
        }

        for (const element of chosen) {
          expect(result.some((kept) => kept.contains(element))).toBe(true);
        }
      }),
    );
  });
});
