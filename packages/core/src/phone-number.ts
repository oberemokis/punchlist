import { DASHES, PHONE_MAX_DIGITS, SPACES, type GroupMatch, type Span } from "./digit-groups.ts";

const PHONE_MIN_DIGITS = 10;
const PHONE_GROUP_MIN_DIGITS = 2;
const AREA_CODE_MIN_DIGITS = 2;
const AREA_CODE_MAX_DIGITS = 5;
const NATIONAL_PHONE_DIGITS = 11;

const PHONE_SEPARATORS: ReadonlySet<string> = new Set([...SPACES, ...DASHES, "."]);
const WORD_CHARACTER = /[\p{L}\p{N}_]/u;

type PhoneGap = "plain" | "open" | "close";

function phoneGap(gap: string): PhoneGap | undefined {
  if (PHONE_SEPARATORS.has(gap)) {
    return "plain";
  }

  if (
    gap === "(" ||
    (gap.length === 2 && gap.endsWith("(") && PHONE_SEPARATORS.has(gap[0] ?? ""))
  ) {
    return "open";
  }

  if (
    gap === ")" ||
    (gap.length === 2 && gap.startsWith(")") && PHONE_SEPARATORS.has(gap[1] ?? ""))
  ) {
    return "close";
  }

  return undefined;
}

type PhoneLead = "plus" | "open" | "none";

/**
 * How many groups from the first one form the longest phone number, or 0, when the phone starts
 * with `lead` just before the first group. A phone has 10 to 15 digits and either starts with
 * `+`, carries one area code of 2 to 5 digits in parentheses, or is the 11-digit Russian
 * national form starting with 7 or 8. Groups after the first have at least two digits, except
 * the one right after the area code, as in `(81531) 2-34-56`, and are split by
 * one space, dash or dot. Bare runs like `555-123-4567` stay: they look like ids.
 */
function longestPhoneWith(text: string, groups: readonly Span[], lead: PhoneLead): number {
  const first = groups[0];
  if (first === undefined) {
    return 0;
  }

  const before = text[first.start - (lead === "none" ? 1 : 2)];
  if (before !== undefined && WORD_CHARACTER.test(before)) {
    return 0;
  }

  let open = lead === "open";
  let parenthesized = open;
  let digits = "";
  let longest = 0;

  for (const [index, group] of groups.entries()) {
    const previous = groups[index - 1];
    if (previous !== undefined) {
      const gap = phoneGap(text.slice(previous.end, group.start));
      const size = previous.end - previous.start;
      const minimum = gap === "close" ? 1 : PHONE_GROUP_MIN_DIGITS;

      if (gap === undefined || group.end - group.start < minimum) {
        break;
      }

      if (gap === "plain" && open) {
        break;
      }

      if (gap === "open") {
        if (parenthesized) {
          break;
        }

        open = true;
        parenthesized = true;
      }

      if (gap === "close") {
        if (!open || size < AREA_CODE_MIN_DIGITS || size > AREA_CODE_MAX_DIGITS) {
          break;
        }

        open = false;
      }
    }

    digits += text.slice(group.start, group.end);
    if (digits.length > PHONE_MAX_DIGITS) {
      break;
    }

    const national = digits.length === NATIONAL_PHONE_DIGITS && /^[78]/u.test(digits);
    if (
      !open &&
      digits.length >= PHONE_MIN_DIGITS &&
      (lead === "plus" || parenthesized || national)
    ) {
      longest = index + 1;
    }
  }

  return longest;
}

/**
 * The longest phone from the first group, its `+` or opening parenthesis included. A parenthesis
 * that does not open an area code, as in `(89991234567)`, is read as plain text instead.
 */
export function longestPhone(text: string, groups: readonly Span[]): GroupMatch | undefined {
  const first = groups[0];
  if (first === undefined) {
    return undefined;
  }

  const mark = text[first.start - 1];
  const lead: PhoneLead = mark === "+" ? "plus" : mark === "(" ? "open" : "none";

  const withLead = longestPhoneWith(text, groups, lead);
  if (withLead > 0) {
    return { count: withLead, start: lead === "none" ? first.start : first.start - 1 };
  }

  if (lead !== "open") {
    return undefined;
  }

  const plain = longestPhoneWith(text, groups, "none");
  return plain > 0 ? { count: plain, start: first.start } : undefined;
}
