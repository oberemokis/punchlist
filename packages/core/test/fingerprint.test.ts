import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { fingerprintOf } from "../src/fingerprint.ts";

describe("fingerprintOf", () => {
  it("is equal for equal parts and ignores the case of the tag", () => {
    expect(fingerprintOf({ tag: "BUTTON", text: "Pay", components: ["Cart"] })).toBe(
      fingerprintOf({ tag: "button", text: "Pay", components: ["Cart"] }),
    );
  });

  it("tells apart parts that join into the same text", () => {
    expect(fingerprintOf({ tag: "p", text: "a", components: ["b", "c"] })).not.toBe(
      fingerprintOf({ tag: "p", text: "a,b", components: ["c"] }),
    );
  });

  it("differs whenever a part differs", () => {
    const parts = fc.record({
      tag: fc.constantFrom("p", "a", "div"),
      text: fc.string(),
      components: fc.array(fc.string(), { maxLength: 3 }),
    });
    fc.assert(
      fc.property(parts, parts, (left, right) => {
        const same =
          left.tag === right.tag &&
          left.text === right.text &&
          JSON.stringify(left.components) === JSON.stringify(right.components);

        expect(fingerprintOf(left) === fingerprintOf(right)).toBe(same);
      }),
    );
  });
});
