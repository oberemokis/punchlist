// Serialization of a CSS string by the CSSOM rules, for attribute values in selectors. There is no
// built-in for strings.

import {
  codePointEscape,
  isControl,
  isLineSeparator,
  REPLACEMENT_CHARACTER,
} from "./code-point.ts";

/**
 * Serializes `value` as a double-quoted CSS string (https://drafts.csswg.org/cssom/#serialize-a-string),
 * with line separators escaped as well (see isLineSeparator).
 */
export function escapeString(value: string): string {
  let result = '"';
  for (const character of value) {
    const codePoint = character.codePointAt(0) ?? 0;
    if (codePoint === 0) {
      result += REPLACEMENT_CHARACTER;
    } else if (isControl(codePoint) || isLineSeparator(codePoint)) {
      result += codePointEscape(codePoint);
    } else if (character === '"' || character === "\\") {
      result += `\\${character}`;
    } else {
      result += character;
    }
  }
  return `${result}"`;
}
