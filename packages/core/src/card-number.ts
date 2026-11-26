import { CARD_MAX_DIGITS, DASHES, SPACES, type GroupMatch, type Span } from "./digit-groups.ts";

const CARD_MIN_DIGITS = 13;
const CARD_GROUP_MIN_DIGITS = 3;
const LUHN_MODULUS = 10;
const LUHN_DOUBLE_LIMIT = 9;
const PREFIX_DIGITS = 4;

// The first four digits of the networks a card can belong to: Mir, Mastercard, Diners Club,
// American Express and JCB, then Visa, Mastercard, Maestro, Discover and UnionPay, UnionPay and
// RuPay again, Uzcard and Humo. Ids and timestamps start with 1 and dates with 19 or 20, so they
// are not taken for cards.
const CARD_PREFIX_RANGES: readonly (readonly [number, number])[] = [
  [2200, 2204],
  [2221, 2720],
  [3000, 3059],
  [3400, 3999],
  [4000, 6999],
  [8100, 8299],
  [8600, 8600],
  [9860, 9860],
];
const CARD_SEPARATORS: ReadonlySet<string> = new Set([...SPACES, ...DASHES]);

function passesLuhn(digits: string): boolean {
  let sum = 0;

  for (let index = 0; index < digits.length; index += 1) {
    const digit = Number(digits[digits.length - 1 - index]);
    const doubled = index % 2 === 1 ? digit * 2 : digit;
    sum += doubled > LUHN_DOUBLE_LIMIT ? doubled - LUHN_DOUBLE_LIMIT : doubled;
  }

  return sum % LUHN_MODULUS === 0;
}

function isCard(digits: string): boolean {
  const prefix = Number(digits.slice(0, PREFIX_DIGITS));
  return (
    digits.length >= CARD_MIN_DIGITS &&
    digits.length <= CARD_MAX_DIGITS &&
    CARD_PREFIX_RANGES.some(([low, high]) => prefix >= low && prefix <= high) &&
    passesLuhn(digits)
  );
}

/**
 * The longest card from the first group, or undefined. The groups are written together or split
 * by single spaces or hyphens into groups of at least three digits, so a run of small numbers or
 * a list of dates is not taken for a card. A `+` in front means a phone.
 */
export function longestCard(text: string, groups: readonly Span[]): GroupMatch | undefined {
  const first = groups[0];
  if (first === undefined || text[first.start - 1] === "+") {
    return undefined;
  }

  let digits = "";
  let longest = 0;

  for (const [index, group] of groups.entries()) {
    const previous = groups[index - 1];
    if (previous !== undefined) {
      const gap = text.slice(previous.end, group.start);
      const grouped = [previous, group].every(
        (part) => part.end - part.start >= CARD_GROUP_MIN_DIGITS,
      );
      if (!CARD_SEPARATORS.has(gap) || !grouped) {
        break;
      }
    }

    digits += text.slice(group.start, group.end);
    if (digits.length > CARD_MAX_DIGITS) {
      break;
    }

    if (isCard(digits)) {
      longest = index + 1;
    }
  }

  return longest === 0 ? undefined : { count: longest, start: first.start };
}
