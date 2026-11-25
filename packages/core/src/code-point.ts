// Code point helpers shared by the CSSOM serializers in escape-identifier.ts and escape-string.ts.

export const REPLACEMENT_CHARACTER = "�";

const DELETE = 0x7f;
const LAST_C0_CONTROL = 0x1f;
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

export function isDigit(codePoint: number): boolean {
  return codePoint >= DIGIT_ZERO && codePoint <= DIGIT_NINE;
}
