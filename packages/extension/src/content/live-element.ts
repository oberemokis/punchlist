import { elementText, fingerprintOf, type ElementRecord } from "@punchlist/core";

// The element a stored record points at, when its selector still matches exactly one element.
// An invalid, ambiguous or recycled selector leaves the record unresolved (P-MARK-2).
export function liveElementOf(document: Document, record: ElementRecord): Element | null {
  // A position can be reused by a different row with an indistinguishable label.
  if (/:nth-(?:child|of-type)\(/u.test(record.selector)) return null;

  try {
    const found = document.querySelectorAll(record.selector);
    const element = found.length === 1 ? found[0] : undefined;
    if (element === undefined || element.localName !== record.tag) return null;

    const fingerprint = fingerprintOf({
      tag: element.localName,
      text: elementText(element).text,
      components: [],
    });
    return fingerprint === record.fingerprint ? element : null;
  } catch {
    return null;
  }
}
