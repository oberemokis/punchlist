import { isBlankText } from "./blank-text.ts";
import { maskText } from "./mask-text.ts";

const PERCENT_ESCAPE = /%[\da-f]{2}/iu;
const MAX_DECODINGS = 3;

// Identifiers go into selectors verbatim. Discard the whole token when it
// contains masked data or its percent-encoded spelling cannot be checked.
export function isSafeIdentifier(token: string): boolean {
  if (isBlankText(token)) return false;

  let decoded = token;
  for (let depth = 0; depth <= MAX_DECODINGS; depth += 1) {
    if (maskText(decoded) !== decoded) return false;
    if (!PERCENT_ESCAPE.test(decoded)) return true;

    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      return false;
    }
  }
  return false;
}
