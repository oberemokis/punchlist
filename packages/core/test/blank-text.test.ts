import { describe, expect, it } from "vitest";

import { isBlankText, trimText } from "../src/blank-text.ts";

describe("trimText", () => {
  it.each([
    ["white space", " \t\nPay \n", "Pay"],
    ["NEL, which String.trim keeps", "\u0085Pay\u0085", "Pay"],
    ["zero-width characters", "\u200b\u200c\u200dPay\u2060", "Pay"],
    ["nothing inside the text", "Pay\u200b now", "Pay\u200b now"],
  ])("removes %s at the ends only", (_name, value, expected) => {
    expect(trimText(value)).toBe(expected);
  });

  it("takes linear time on long runs of white space inside the text", () => {
    // Small enough that a quadratic trim fails here instead of hanging the run.
    const value = `x${" \u0085\u200b".repeat(30_000)}x`;
    const started = performance.now();

    expect(trimText(value)).toBe(value);
    expect(trimText(` ${value} `)).toBe(value);
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("isBlankText", () => {
  it.each(["", " ", "\u0085", "\u200b\u2060", "\n\u00a0"])("is true for %j", (value) => {
    expect(isBlankText(value)).toBe(true);
  });

  it.each(["x", "\u200bx", "."])("is false for %j", (value) => {
    expect(isBlankText(value)).toBe(false);
  });
});
