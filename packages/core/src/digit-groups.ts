// Cards and phones are found by scanning runs of digit groups by hand rather than with one regex
// over the whole run: the scan stays linear on any input, and JavaScriptCore (Safari) silently
// reports no match when a single regex match grows to hundreds of thousands of characters.

export const CARD_MAX_DIGITS = 19;
export const PHONE_MAX_DIGITS = 15;

// A space, a no-break space, a thin space and a narrow no-break space.
export const SPACES: readonly string[] = [" ", "\u00a0", "\u2009", "\u202f"];

// A hyphen-minus, then the hyphen, non-breaking hyphen, figure dash and en dash that typography
// tools put into numbers.
export const DASHES: readonly string[] = ["-", "\u2010", "\u2011", "\u2012", "\u2013"];

export interface Span {
  readonly start: number;
  readonly end: number;
}

/** A match over the first `count` groups of a window; `start` may sit before the first group. */
export interface GroupMatch {
  readonly count: number;
  readonly start: number;
}

export type GroupMatcher = (text: string, groups: readonly Span[]) => GroupMatch | undefined;

function isAsciiDigit(text: string, index: number): boolean {
  const code = text.charCodeAt(index);
  return code >= 0x30 && code <= 0x39;
}

/** Every maximal run of ASCII digits, in order. */
function digitGroups(text: string): readonly Span[] {
  const groups: Span[] = [];
  let start = -1;

  for (let index = 0; index <= text.length; index += 1) {
    const digit = index < text.length && isAsciiDigit(text, index);
    if (digit && start === -1) {
      start = index;
    } else if (!digit && start !== -1) {
      groups.push({ start, end: index });
      start = -1;
    }
  }

  return groups;
}

function replaceSpans(text: string, spans: readonly Span[], label: string): string {
  let result = "";
  let from = 0;

  for (const span of spans) {
    result += `${text.slice(from, span.start)}${label}`;
    from = span.end;
  }

  return `${result}${text.slice(from)}`;
}

// No match spans more groups than a card or a phone has digits.
const WINDOW_GROUPS = Math.max(CARD_MAX_DIGITS, PHONE_MAX_DIGITS);

/**
 * Masks the earliest, then longest, match that `matchFrom` finds, and so on after it. Each
 * attempt looks at a fixed number of groups, so the scan stays linear.
 */
export function maskSpans(text: string, label: string, matchFrom: GroupMatcher): string {
  const groups = digitGroups(text);
  const spans: Span[] = [];
  let first = 0;

  while (first < groups.length) {
    const window = groups.slice(first, first + WINDOW_GROUPS);
    const match = matchFrom(text, window);
    const end = match === undefined ? undefined : window[match.count - 1];

    if (match === undefined || end === undefined) {
      first += 1;
      continue;
    }

    spans.push({ start: match.start, end: end.end });
    first += match.count;
  }

  return replaceSpans(text, spans, label);
}
