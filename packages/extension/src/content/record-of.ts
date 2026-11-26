import type { ElementRecord } from "@punchlist/core";

import { describeElement, pageFactsOf } from "./describe-element.ts";

// The record of a live element as it is now, or null on a page whose address cannot be stored.
export function recordOf(document: Document, element: Element): ElementRecord | null {
  if (!element.isConnected || element.ownerDocument !== document) return null;

  const page = pageFactsOf(document);
  return page === null ? null : describeElement(element, page);
}
