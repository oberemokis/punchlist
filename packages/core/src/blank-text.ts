// Ends of a comment or a name that carry nothing a reader can see: white space, NEL (U+0085),
// which `String.prototype.trim` keeps, and the zero-width space, joiners and word joiner.
// Every such character is a single UTF-16 code unit.
const INVISIBLE = /^[\s\u0085\u200b-\u200d\u2060]$/u;

function isInvisible(value: string, index: number): boolean {
  return INVISIBLE.test(value.charAt(index));
}

/**
 * Removes invisible characters from both ends of `value`. Scans by index: a global `[set]+$`
 * pattern retries every run inside the text and takes quadratic time on long runs.
 */
export function trimText(value: string): string {
  let start = 0;
  while (start < value.length && isInvisible(value, start)) {
    start += 1;
  }

  let end = value.length;
  while (end > start && isInvisible(value, end - 1)) {
    end -= 1;
  }

  return value.slice(start, end);
}

/** True when `value` shows nothing: empty, or only white space and zero-width characters. */
export function isBlankText(value: string): boolean {
  return trimText(value) === "";
}
