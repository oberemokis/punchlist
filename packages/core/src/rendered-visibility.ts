/** Marks the overlay's own nodes, which never count as page content. */
export const OWN_NODE_ATTRIBUTE = "data-punchlist";

// Skip fields and fallback content even when traversal begins inside one of these elements.
const SKIPPED_TAGS = new Set([
  "canvas",
  "datalist",
  "iframe",
  "noscript",
  "object",
  "output",
  "script",
  "select",
  "style",
  "template",
  "textarea",
]);

const EDITABLE_SELECTOR = '[contenteditable]:not([contenteditable="false"])';

export function firstSummary(details: Element): Element | undefined {
  return Array.from(details.children).find((child) => child.localName === "summary");
}

function isClosedPopover(element: Element): boolean {
  if (!element.hasAttribute("popover")) return false;

  try {
    return !element.matches(":popover-open");
  } catch {
    return true;
  }
}

export function textVisibility(element: Element): "visible" | "hidden" | "hidden-subtree" {
  if (
    SKIPPED_TAGS.has(element.localName) ||
    element.hasAttribute(OWN_NODE_ATTRIBUTE) ||
    element.matches(EDITABLE_SELECTOR) ||
    element.hasAttribute("hidden") ||
    (element.localName === "dialog" && !element.hasAttribute("open")) ||
    isClosedPopover(element)
  )
    return "hidden-subtree";

  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (style === undefined) return "visible";
  if (
    style.display === "" ||
    style.display === "none" ||
    style.opacity === "0" ||
    style.contentVisibility === "hidden"
  )
    return "hidden-subtree";

  // Descendants can override inherited visibility without making this element's text visible.
  return style.visibility === "hidden" || style.visibility === "collapse" ? "hidden" : "visible";
}

export function canRenderContents(element: Element): boolean {
  let child = element;
  for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
    if (textVisibility(parent) === "hidden-subtree") return false;
    if (parent.shadowRoot !== null && child.assignedSlot === null) return false;
    if (
      parent.localName === "details" &&
      !parent.hasAttribute("open") &&
      firstSummary(parent) !== child
    )
      return false;

    child = parent;
  }
  return true;
}
