// Code point helpers shared by the CSSOM serializers in escape-identifier.ts and escape-string.ts.

export const REPLACEMENT_CHARACTER = "�";

const DELETE = 0x7f;
const LAST_C0_CONTROL = 0x1f;
const NEXT_LINE = 0x85;
const LINE_SEPARATOR = 0x2028;
const PARAGRAPH_SEPARATOR = 0x2029;
const DIGIT_ZERO = 0x30;
const DIGIT_NINE = 0x39;

/** `\` and the hexadecimal code point with the trailing space that ends the escape. */
export function codePointEscape(codePoint: number): string {
  return `\\${codePoint.toString(16)} `;
}

/** U+0001 to U+001F and U+007F; U+0000 is handled apart because it becomes U+FFFD. */
export function isControl(codePoint: number): boolean {
  return (codePoint >= 1 && codePoint <= LAST_C0_CONTROL) || codePoint === DELETE;
}

/**
 * U+0085, U+2028 and U+2029 are valid inside identifiers and strings, but they break a printed
 * line, and the prompt prints the selector on one line (P-PROMPT-2). They are escaped too, a
 * deliberate step beyond the CSSOM rules that still parses back to the same value.
 */
export function isLineSeparator(codePoint: number): boolean {
  return (
    codePoint === NEXT_LINE || codePoint === LINE_SEPARATOR || codePoint === PARAGRAPH_SEPARATOR
  );
}

export function isDigit(codePoint: number): boolean {
  return codePoint >= DIGIT_ZERO && codePoint <= DIGIT_NINE;
}
