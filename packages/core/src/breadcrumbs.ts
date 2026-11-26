// Breadcrumbs as the app shows them, part of the page name in the prompt (P-DATA-1 in
// docs/product.md). A per-site selector finds the container, otherwise the first <nav> whose
// aria-label mentions "breadcrumb"; hidden containers and items are skipped. The crumbs are the
// texts of its list items, or of its links when it has no list; separators and empty items are skipped.

import { visibleText, type VisibleTextOptions } from "./visible-text.ts";
import { canRenderContents, textVisibility } from "./rendered-visibility.ts";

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

function canShowCrumbs(container: Element): boolean {
  return textVisibility(container) !== "hidden-subtree" && canRenderContents(container);
}

function crumbsOf(container: Element, options: VisibleTextOptions): string[] {
  const items = Array.from(container.querySelectorAll("li"));
  const sources = items.length > 0 ? items : Array.from(container.querySelectorAll("a"));

  return sources
    .filter((item) => item.querySelector("li") === null)
    .map((item) => visibleText(item, options))
    .filter((text) => MEANINGFUL.test(text));
}

/** The breadcrumbs of the page, root first; an empty list when the page has none. */
export function findBreadcrumbs(
  root: ParentNode,
  options: BreadcrumbOptions = {},
): BreadcrumbResult {
  let candidates: NodeListOf<Element>;

  try {
    candidates = root.querySelectorAll(options.selector ?? "nav[aria-label]");
  } catch {
    // querySelector throws a SyntaxError only for an invalid selector.
    return { ok: false, reason: "invalid-selector" };
  }

  for (const container of candidates) {
    if (
      options.selector === undefined &&
      !(container.getAttribute("aria-label") ?? "").toLowerCase().includes(BREADCRUMB_WORD)
    )
      continue;

    if (!canShowCrumbs(container)) continue;

    const crumbs = crumbsOf(container, options);
    if (crumbs.length > 0) return { ok: true, crumbs };
  }

  return { ok: true, crumbs: [] };
}
