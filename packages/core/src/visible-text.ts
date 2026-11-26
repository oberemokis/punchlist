// The visible text of an element for the prompt (P-DATA-2 in docs/product.md). Text nodes are
// joined with whitespace collapsed. Scripts, styles, templates, form fields and their values,
// editable regions, hidden subtrees, content the browser never renders (a closed <details>
// beyond its summary, a closed <dialog> or popover, <datalist>, <iframe>, <object>, <canvas>) and
// Punchlist's own nodes contribute nothing; the value of a form field is never read (P-RED-1).
// The text is masked before it is cut, so a cut never leaves part of an e-mail, a JWT or a card
// number behind.

import { ALL_MASK_KINDS, type MaskKind, maskText } from "./mask-text.ts";
import { canRenderContents, firstSummary, textVisibility } from "./rendered-visibility.ts";
export { OWN_NODE_ATTRIBUTE } from "./rendered-visibility.ts";

/** Longest text kept, in code points, including the ellipsis. */
export const TEXT_MAX_LENGTH = 120;

export interface VisibleTextOptions {
  /** Kinds of personal data to mask; an empty list turns masking off (P-SET-6). */
  readonly maskKinds?: readonly MaskKind[];
}

const ELLIPSIS = "…";

// Collecting stops at this many characters of collapsed text. The last word may then be cut
// in the middle of a token no mask matches any more, so it is dropped, together with any run of
// digits and separators before it (the start of a grouped card or phone number).
const COLLECTED_MAX_LENGTH = 1024;

// Digits and the separators of grouped card and phone numbers at the end of collapsed text.
const TRAILING_NUMBER = /[\d ()+.\-\u2010-\u2013]+$/u;

// Elements whose boundaries separate words even when the markup has no whitespace between them.
const BREAKING_TAGS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "br",
  "dd",
  "details",
  "div",
  "dl",
  "dt",
  "figcaption",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "li",
  "main",
  "nav",
  "ol",
  "p",
  "section",
  "summary",
  "table",
  "td",
  "th",
  "tr",
  "ul",
]);

function isElement(node: Node): node is Element {
  return node.nodeType === node.ELEMENT_NODE;
}

interface Collector {
  text: string;
  truncated: boolean;
  readonly range?: Range;
}

// Appends text with whitespace collapsed; only characters that survive the collapse count
// against COLLECTED_MAX_LENGTH.
function append(collector: Collector, piece: string): void {
  const collapsed = piece.replace(/\s+/gu, " ");
  const joined =
    collector.text === "" || collector.text.endsWith(" ")
      ? collapsed.replace(/^ /u, "")
      : collapsed;
  const room = COLLECTED_MAX_LENGTH - collector.text.length;

  if (joined.length > room) {
    collector.text += joined.slice(0, room);
    collector.truncated = true;
    return;
  }

  collector.text += joined;
}

// A closed <details> shows only its first <summary>.
function renderedChildren(node: Element): Node[] {
  if (node.localName === "details" && !node.hasAttribute("open")) {
    const summary = firstSummary(node);
    return summary === undefined ? [] : [summary];
  }

  const children = Array.from(node.childNodes);
  if (node.shadowRoot === null) return children;

  return children.filter((child) => "assignedSlot" in child && child.assignedSlot !== null);
}

function hasTextLayout(node: Node, range: Range | undefined): boolean {
  if (range === undefined) return true;

  range.selectNodeContents(node);
  return range.getClientRects().length > 0;
}

function collect(node: Element, collector: Collector, visibility = textVisibility(node)): void {
  if (visibility === "hidden-subtree") return;

  for (const child of renderedChildren(node)) {
    if (collector.truncated) {
      return;
    }

    if (child.nodeType === child.TEXT_NODE) {
      if (visibility === "visible" && hasTextLayout(child, collector.range))
        append(collector, child.nodeValue ?? "");
      continue;
    }

    if (!isElement(child)) {
      continue;
    }

    const childVisibility = textVisibility(child);
    if (childVisibility === "hidden-subtree") continue;

    const breaks = BREAKING_TAGS.has(child.localName);
    if (breaks) {
      append(collector, " ");
    }
    collect(child, collector, childVisibility);
    if (breaks) {
      append(collector, " ");
    }
  }
}

function withoutCutTail(text: string): string {
  const lastSpace = text.lastIndexOf(" ");
  const kept = lastSpace === -1 ? "" : text.slice(0, lastSpace);

  return kept.replace(TRAILING_NUMBER, "");
}

// Masks the collected text and cuts it to TEXT_MAX_LENGTH; text cut while collecting always
// ends with the ellipsis, so it never looks complete. When the cut leaves nothing (one huge
// token), there is no text, so the caller falls back to the element's label.
function finish(collector: Collector, options: VisibleTextOptions): string {
  const kept = collector.truncated ? withoutCutTail(collector.text).trim() : collector.text;
  if (collector.truncated && kept === "") {
    return "";
  }

  const masked = maskText(kept.trim(), options.maskKinds ?? ALL_MASK_KINDS);
  const codePoints = Array.from(masked);

  if (!collector.truncated && codePoints.length <= TEXT_MAX_LENGTH) {
    return masked;
  }

  return (
    codePoints
      .slice(0, TEXT_MAX_LENGTH - 1)
      .join("")
      .trimEnd() + ELLIPSIS
  );
}

/** Collapses whitespace, masks personal data and cuts the result to TEXT_MAX_LENGTH. */
export function cleanText(text: string, options: VisibleTextOptions = {}): string {
  const collector: Collector = { text: "", truncated: false };
  append(collector, text);

  return finish(collector, options);
}

/** The element's own text as the user sees it, or an empty string. */
export function visibleText(element: Element, options: VisibleTextOptions = {}): string {
  if (!canRenderContents(element)) {
    return "";
  }

  // Unassigned text in a closed shadow host may have visible computed styles on its
  // parent even though the text itself has no layout. Documents without a viewport
  // have no layout to consult, so use the structural checks alone there.
  const document = element.ownerDocument;
  const { clientWidth = 0, clientHeight = 0 } = document.documentElement ?? {};
  const collector: Collector =
    clientWidth > 0 || clientHeight > 0
      ? { text: "", truncated: false, range: document.createRange() }
      : { text: "", truncated: false };
  collect(element, collector);

  return finish(collector, options);
}
