// The text that names a picked element in the prompt (P-DATA-2 in docs/product.md): its visible
// text, or with none its aria-label, the text of its <label>, its title, then its placeholder.
// Every source is cleaned the same way: whitespace collapsed, personal data masked, length cut.

import { cleanText, visibleText, type VisibleTextOptions } from "./visible-text.ts";

export type ElementTextSource = "text" | "aria-label" | "label" | "title" | "placeholder";

export type ElementText =
  | { readonly source: ElementTextSource; readonly text: string }
  | { readonly source: "none"; readonly text: "" };

// Elements a <label> can name (HTML, labelable elements); hidden inputs are not among them.
const LABELABLE_TAGS = new Set([
  "button",
  "input",
  "meter",
  "output",
  "progress",
  "select",
  "textarea",
]);

function isLabelable(element: Element): boolean {
  if (!LABELABLE_TAGS.has(element.localName)) {
    return false;
  }

  return element.localName !== "input" || element.getAttribute("type")?.toLowerCase() !== "hidden";
}

function labelsOf(element: Element): Element[] {
  if (!isLabelable(element)) {
    return [];
  }

  const labels: Element[] = [];
  const wrapping = element.closest("label");
  if (wrapping !== null) {
    labels.push(wrapping);
  }

  const id = element.getAttribute("id");
  if (id !== null && id !== "") {
    // Comparing the attribute avoids building a selector from a page-controlled id.
    const pointing = Array.from(element.ownerDocument.querySelectorAll("label[for]")).filter(
      (label) => label.getAttribute("for") === id && label !== wrapping,
    );
    labels.push(...pointing);
  }

  return labels;
}

function labelText(element: Element, options: VisibleTextOptions): string {
  return labelsOf(element)
    .map((label) => visibleText(label, options))
    .filter((text) => text !== "")
    .join(" ");
}

function attributeText(element: Element, name: string, options: VisibleTextOptions): string {
  return cleanText(element.getAttribute(name) ?? "", options);
}

/** The first non-empty text that names the element, and where it came from. */
export function elementText(element: Element, options: VisibleTextOptions = {}): ElementText {
  const sources: readonly [ElementTextSource, () => string][] = [
    ["text", () => visibleText(element, options)],
    ["aria-label", () => attributeText(element, "aria-label", options)],
    ["label", () => cleanText(labelText(element, options), options)],
    ["title", () => attributeText(element, "title", options)],
    ["placeholder", () => attributeText(element, "placeholder", options)],
  ];

  for (const [source, read] of sources) {
    const text = read();
    if (text !== "") {
      return { source, text };
    }
  }

  return { source: "none", text: "" };
}
