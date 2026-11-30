import type { Item } from "@punchlist/core";

import { liveElementOf } from "./live-element.ts";

// An element takes up room on the page. A hidden one (display: none, a closed menu) still
// resolves by its fingerprint but has an empty box, and a marker for it would sit at the top
// left corner of the viewport.
export function isShown(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0;
}

// The elements of a saved item that can be found and are shown on the page (P-MARK-2).
export function liveElementsOf(document: Document, item: Item): Element[] {
  return item.elements.flatMap((record) => {
    const element = liveElementOf(document, record);
    return element !== null && isShown(element) ? [element] : [];
  });
}
