// The visible text of an element for the prompt (P-DATA-2 in docs/product.md). Text nodes are
// joined with whitespace collapsed. Scripts, styles, templates, form fields and their values,
// editable regions, hidden subtrees, content the browser never renders (a closed <details>
// beyond its summary, a closed <dialog> or popover, <datalist>, <iframe>, <object>, <canvas>) and
// Punchlist's own nodes contribute nothing; the value of a form field is never read (P-RED-1).
// The text is masked before it is cut, so a cut never leaves part of an e-mail, a JWT or a card
// number behind.

import { ALL_MASK_KINDS, type MaskKind, maskText } from "./mask-text.ts";

/** Longest text kept, in code points, including the ellipsis. */
export const TEXT_MAX_LENGTH = 120;

/** Marks the overlay's own nodes, which never count as page content. */
export const OWN_NODE_ATTRIBUTE = "data-punchlist";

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

// Elements whose content is never rendered as text, whatever the page's CSS. <output> shows a
// computed form value, which P-DATA-2 keeps out like any other field value.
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

const EDITABLE_SELECTOR = '[contenteditable]:not([contenteditable="false"])';

function isElement(node: Node): node is Element {
  return node.nodeType === node.ELEMENT_NODE;
}

// The browser hides a popover until it opens, whatever the page's CSS. An engine that cannot
// parse `:popover-open` does not support popovers either, so the element is treated as closed.
function isClosedPopover(element: Element): boolean {
  if (!element.hasAttribute("popover")) {
    return false;
  }

  try {
    return !element.matches(":popover-open");
  } catch {
    return true;
  }
}

function isSkipped(element: Element): boolean {
  return (
    SKIPPED_TAGS.has(element.localName) ||
    element.hasAttribute("hidden") ||
    (element.localName === "dialog" && !element.hasAttribute("open")) ||
    isClosedPopover(element) ||
    element.hasAttribute(OWN_NODE_ATTRIBUTE) ||
    element.matches(EDITABLE_SELECTOR)
  );
}

interface Collector {
  text: string;
  truncated: boolean;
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
function renderedChildren(node: Node): Node[] {
  if (isElement(node) && node.localName === "details" && !node.hasAttribute("open")) {
    const summary = Array.from(node.children).find((child) => child.localName === "summary");
    return summary === undefined ? [] : [summary];
  }

  return Array.from(node.childNodes);
}

function collect(node: Node, collector: Collector): void {
  for (const child of renderedChildren(node)) {
    if (collector.truncated) {
      return;
    }

    if (child.nodeType === child.TEXT_NODE) {
      append(collector, child.nodeValue ?? "");
      continue;
    }

    if (!isElement(child) || isSkipped(child)) {
      continue;
    }

    const breaks = BREAKING_TAGS.has(child.localName);
    if (breaks) {
      append(collector, " ");
    }
    collect(child, collector);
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
  if (isSkipped(element) || element.closest(EDITABLE_SELECTOR) !== null) {
    return "";
  }

  const collector: Collector = { text: "", truncated: false };
  collect(element, collector);

  return finish(collector, options);
}
