// Serialization of a CSS identifier by the CSSOM rules, so a selector built from page data parses
// back to the same value. CSS.escape does the same, but core never reaches for the global window
// (see AGENTS.md).

import {
  codePointEscape,
  isControl,
  isLineSeparator,
  isDigit,
  REPLACEMENT_CHARACTER,
} from "./code-point.ts";

const HYPHEN = 0x2d;
const LOW_LINE = 0x5f;
const FIRST_NON_ASCII = 0x80;
const UPPER_A = 0x41;
const UPPER_Z = 0x5a;
const LOWER_A = 0x61;
const LOWER_Z = 0x7a;

function isIdentifierCharacter(codePoint: number): boolean {
  return (
    codePoint >= FIRST_NON_ASCII ||
    codePoint === HYPHEN ||
    codePoint === LOW_LINE ||
    isDigit(codePoint) ||
    (codePoint >= UPPER_A && codePoint <= UPPER_Z) ||
    (codePoint >= LOWER_A && codePoint <= LOWER_Z)
  );
}

/**
 * Serializes `value` as a CSS identifier (https://drafts.csswg.org/cssom/#serialize-an-identifier),
 * with line separators escaped as well (see isLineSeparator).
 */
export function escapeIdentifier(value: string): string {
  const codePoints = Array.from(value, (character) => character.codePointAt(0) ?? 0);
  const first = codePoints[0];

  let result = "";
  codePoints.forEach((codePoint, index) => {
    const character = String.fromCodePoint(codePoint);
    const startsWithDigit = index === 0 && isDigit(codePoint);
    const digitAfterHyphen = index === 1 && isDigit(codePoint) && first === HYPHEN;
    const loneHyphen = index === 0 && codePoint === HYPHEN && codePoints.length === 1;

    if (codePoint === 0) {
      result += REPLACEMENT_CHARACTER;
    } else if (
      isControl(codePoint) ||
      isLineSeparator(codePoint) ||
      startsWithDigit ||
      digitAfterHyphen
    ) {
      result += codePointEscape(codePoint);
    } else if (loneHyphen) {
      result += `\\${character}`;
    } else if (isIdentifierCharacter(codePoint)) {
      result += character;
    } else {
      result += `\\${character}`;
    }
  });
  return result;
}
