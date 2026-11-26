import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { escapeIdentifier } from "../src/escape-identifier.ts";

// fast-check's binary unit never yields half surrogates, which scripts can put into ids.
const withLoneSurrogates = fc.string({
  unit: fc.oneof(
    fc.string({ unit: "binary", minLength: 1, maxLength: 1 }),
    fc.integer({ min: 0xd800, max: 0xdfff }).map((codeUnit) => String.fromCharCode(codeUnit)),
  ),
});

describe("escapeIdentifier", () => {
  it.each([
    ["checkout", "checkout"],
    ["1st", "\\31 st"],
    ["-1", "-\\31 "],
    ["-", "\\-"],
    ["a:b.c", "a\\:b\\.c"],
    ["имя", "имя"],
    ["tab\u0001", "tab\\1 "],
    ["a\u0000b", "a�b"],
    ["a\uD800", "a\uD800"],
    ["\uDC00b", "\uDC00b"],
    ["a\u0085b", "a\\85 b"],
    ["a\u2028b\u2029", "a\\2028 b\\2029 "],
  ])("serializes %j as %j", (value, expected) => {
    expect(escapeIdentifier(value)).toBe(expected);
  });

  // happy-dom 21 cannot parse many escapes (#\~, #\31 ), so the property compares with its
  // CSS.escape. Real Chrome resolves every escaped id; see .agents/memory/project/. CSS.escape
  // leaves line separators as they are; escapeIdentifier escapes them on purpose.
  it("agrees with CSS.escape on any string except for line separators", () => {
    fc.assert(
      fc.property(withLoneSurrogates, (value) => {
        const expected = CSS.escape(value).replace(
          /[\u0085\u2028\u2029]/gu,
          (separator) => `\\${(separator.codePointAt(0) ?? 0).toString(16)} `,
        );
        expect(escapeIdentifier(value)).toBe(expected);
      }),
    );
  });
});
