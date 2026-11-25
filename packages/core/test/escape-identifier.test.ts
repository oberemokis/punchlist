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
  ])("serializes %j as %j", (value, expected) => {
    expect(escapeIdentifier(value)).toBe(expected);
  });

  // happy-dom 21 cannot parse many escapes (#\~, #\31 ), so the property compares with its
  // CSS.escape. Real Chrome resolves every escaped id; see .agents/memory/project/.
  it("agrees with CSS.escape on any string, lone surrogates included", () => {
    fc.assert(
      fc.property(withLoneSurrogates, (value) => {
        expect(escapeIdentifier(value)).toBe(CSS.escape(value));
      }),
    );
  });
});
