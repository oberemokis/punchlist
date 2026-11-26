import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { escapeString } from "../src/escape-string.ts";

describe("escapeString", () => {
  it.each([
    ["pay", '"pay"'],
    ['say "hi"', '"say \\"hi\\""'],
    ["back\\slash", '"back\\\\slash"'],
    ["line\nbreak", '"line\\a break"'],
    ["a\u0000b", '"a�b"'],
    ["a\uD800", '"a\uD800"'],
    ["a\u2028b\u0085", '"a\\2028 b\\85 "'],
    ["a\u2029", '"a\\2029 "'],
  ])("serializes %j as %j", (value, expected) => {
    expect(escapeString(value)).toBe(expected);
  });

  // happy-dom 21 rejects \" inside a quoted string, so quotes are covered by the examples above.
  it("lets any attribute value without NUL or quote be found by its escaped selector", () => {
    const value = fc
      .string({ unit: "binary" })
      .filter((candidate) => !candidate.includes("\u0000") && !candidate.includes('"'));
    fc.assert(
      fc.property(value, (testId) => {
        const doc = document.implementation.createHTMLDocument("escape");
        const element = doc.createElement("div");
        element.setAttribute("data-testid", testId);
        doc.body.append(element);

        const matches = doc.querySelectorAll(`[data-testid=${escapeString(testId)}]`);
        expect(Array.from(matches)).toEqual([element]);
      }),
    );
  });
});
