// Breadcrumbs as the app shows them, part of the page name in the prompt (P-DATA-1 in
// docs/product.md). A per-site selector finds the container, otherwise the first <nav> whose
// aria-label mentions "breadcrumb"; hidden containers and items are skipped. The crumbs are the texts of its list items, or of its links
// when it has no list; separators and empty items are skipped.

import { visibleText, type VisibleTextOptions } from "./visible-text.ts";

export interface BreadcrumbOptions extends VisibleTextOptions {
  /** Per-site CSS selector of the breadcrumb container (P-SET-2). */
  readonly selector?: string | undefined;
}

export type BreadcrumbResult =
  | { readonly ok: true; readonly crumbs: readonly string[] }
  /** The per-site selector is not valid CSS. */
  | { readonly ok: false; readonly reason: "invalid-selector" };

const BREADCRUMB_WORD = "breadcrumb";
// A crumb names something; "›", "/" and "…" alone do not.
const MEANINGFUL = /[\p{L}\p{N}]/u;

// Pages often keep a second breadcrumb trail for another screen size and hide it.
function isShown(element: Element): boolean {
  return element.closest("[hidden]") === null;
}

function defaultContainer(root: ParentNode): Element | null {
  const navigations = Array.from(root.querySelectorAll("nav[aria-label]"));

  return (
    navigations.find(
      (nav) =>
        isShown(nav) &&
        (nav.getAttribute("aria-label") ?? "").toLowerCase().includes(BREADCRUMB_WORD),
    ) ?? null
  );
}

function siteContainer(root: ParentNode, selector: string): Element | null {
  return Array.from(root.querySelectorAll(selector)).find(isShown) ?? null;
}

function crumbsOf(container: Element, options: VisibleTextOptions): string[] {
  const items = Array.from(container.querySelectorAll("li"));
  const sources = items.length > 0 ? items : Array.from(container.querySelectorAll("a"));

  return sources
    .filter((item) => item.querySelector("li") === null && isShown(item))
    .map((item) => visibleText(item, options))
    .filter((text) => MEANINGFUL.test(text));
}

/** The breadcrumbs of the page, root first; an empty list when the page has none. */
export function findBreadcrumbs(
  root: ParentNode,
  options: BreadcrumbOptions = {},
): BreadcrumbResult {
  let container: Element | null;

  try {
    container =
      options.selector === undefined
        ? defaultContainer(root)
        : siteContainer(root, options.selector);
  } catch {
    // querySelector throws a SyntaxError only for an invalid selector.
    return { ok: false, reason: "invalid-selector" };
  }

  if (container === null) {
    return { ok: true, crumbs: [] };
  }

  return { ok: true, crumbs: crumbsOf(container, options) };
}
