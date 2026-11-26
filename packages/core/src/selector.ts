// The unique CSS selector of a picked element (P-DATA-4 in docs/product.md). It climbs to the
// nearest data-testid or stable id that is unique on the page, otherwise to the root element, and
// joins tag, one meaningful class and :nth-of-type with child combinators. That full path matches
// exactly one element; then every path step and every :nth-of-type that can go without losing
// uniqueness is dropped. A step keeps its tag and qualifier. The result is short, not proven
// shortest. State classes and generated ids and classes never appear.

import { escapeIdentifier } from "./escape-identifier.ts";
import { escapeString } from "./escape-string.ts";
import { isGeneratedToken } from "./generated-token.ts";
import { isStateClass } from "./state-class.ts";
import { isSafeIdentifier } from "./safe-identifier.ts";
import { withoutStatefulFlags } from "./without-stateful-flags.ts";

const TEST_ID_ATTRIBUTE = "data-testid";

/** Per-site additions to the built-in token filters (P-SET-3). */
export interface SelectorOptions {
  /** Classes that describe a state, such as `/^tab-selected$/`. */
  readonly stateClassPatterns?: readonly RegExp[];
  /** Ids and classes a framework or a build generates, such as `/^ui-\d+$/`. */
  readonly generatedTokenPatterns?: readonly RegExp[];
}

export type SelectorFailure =
  /** The element is not in its document's tree. */
  | "detached"
  /** The element lives inside a shadow root; selectors do not pierce shadow roots yet. */
  | "shadow-root"
  /** Even the full path from the root element matches more than this element. */
  | "not-unique";

export type SelectorResult =
  | { readonly ok: true; readonly selector: string }
  | { readonly ok: false; readonly reason: SelectorFailure };

interface Filters {
  readonly state: readonly RegExp[];
  readonly generated: readonly RegExp[];
}

interface Part {
  /** Tag with a qualifier, or an anchor such as `#checkout`. */
  readonly base: string;
  /** `:nth-of-type(n)` when siblings share the base, otherwise empty. */
  readonly nth: string;
}

interface Path {
  readonly parts: readonly Part[];
  /** Whether each part is in the selector. */
  readonly kept: readonly boolean[];
  /** Whether each kept part carries its `:nth-of-type`. */
  readonly withNth: readonly boolean[];
}

function stableId(element: Element, filters: Filters): string | undefined {
  const id = element.getAttribute("id");
  if (id === null || !isSafeIdentifier(id) || /\s/.test(id)) {
    return undefined;
  }

  return isGeneratedToken({ token: id, kind: "id", extraPatterns: filters.generated })
    ? undefined
    : id;
}

function meaningfulClass(element: Element, filters: Filters): string | undefined {
  return Array.from(element.classList).find(
    (token) =>
      isSafeIdentifier(token) &&
      !isStateClass(token, filters.state) &&
      !isGeneratedToken({ token, kind: "class", extraPatterns: filters.generated }),
  );
}

function testIdSelector(element: Element): string | undefined {
  const testId = element.getAttribute(TEST_ID_ATTRIBUTE);
  return testId === null || !isSafeIdentifier(testId)
    ? undefined
    : `[${TEST_ID_ATTRIBUTE}=${escapeString(testId)}]`;
}

function matchesOnly(element: Element, selector: string): boolean {
  const matches = element.ownerDocument.querySelectorAll(selector);
  return matches.length === 1 && matches[0] === element;
}

// A data-testid or a stable id that matches only this element on the page.
function anchorOf(element: Element, filters: Filters): string | undefined {
  const testId = testIdSelector(element);
  if (testId !== undefined && matchesOnly(element, testId)) {
    return testId;
  }

  const id = stableId(element, filters);
  if (id === undefined) {
    return undefined;
  }
  const idSelector = `#${escapeIdentifier(id)}`;
  return matchesOnly(element, idSelector) ? idSelector : undefined;
}

// A value escaping cannot reproduce (a NUL or a lone surrogate set by a script reads as U+FFFD)
// gives a qualifier the element does not match, so the first qualifier that matches wins.
function baseOf(element: Element, filters: Filters): string {
  const tag = escapeIdentifier(element.localName);
  const id = stableId(element, filters);
  const className = meaningfulClass(element, filters);
  const qualifiers = [
    testIdSelector(element),
    id === undefined ? undefined : `#${escapeIdentifier(id)}`,
    className === undefined ? undefined : `.${escapeIdentifier(className)}`,
  ];

  return (
    qualifiers
      .filter((qualifier) => qualifier !== undefined)
      .map((qualifier) => `${tag}${qualifier}`)
      .find((candidate) => element.matches(candidate)) ?? tag
  );
}

function partOf(element: Element, filters: Filters): Part {
  const base = baseOf(element, filters);
  const sameType = Array.from(element.parentElement?.children ?? []).filter(
    (sibling) =>
      sibling.localName === element.localName && sibling.namespaceURI === element.namespaceURI,
  );
  const ambiguous = sameType.some((sibling) => sibling !== element && sibling.matches(base));

  return { base, nth: ambiguous ? `:nth-of-type(${sameType.indexOf(element) + 1})` : "" };
}

// Adjacent kept parts are parent and child; a dropped part in between leaves a descendant
// combinator.
function join({ parts, kept, withNth }: Path): string {
  let selector = "";
  let previous = -1;
  parts.forEach((part, index) => {
    if (!kept[index]) {
      return;
    }

    if (previous !== -1) {
      selector += index === previous + 1 ? " > " : " ";
    }
    selector += withNth[index] ? `${part.base}${part.nth}` : part.base;
    previous = index;
  });
  return selector;
}

// Parts from the anchor or the root element down to the element itself.
function chainOf(element: Element, filters: Filters): readonly Part[] {
  const chain: Part[] = [];
  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    const anchor = anchorOf(node, filters);
    if (anchor !== undefined) {
      chain.push({ base: anchor, nth: "" });
      break;
    }
    chain.push(partOf(node, filters));
  }
  return chain.reverse();
}

/**
 * Builds a CSS selector that matches exactly `element` in its document. Never throws for page
 * data: odd ids and classes are escaped, and an element the selector cannot address is a failure.
 */
export function buildSelector(element: Element, options: SelectorOptions = {}): SelectorResult {
  const root = element.getRootNode();
  if (root !== element.ownerDocument) {
    // A shadow root is a document fragment with a host; instanceof would need the page's window.
    const inShadowRoot = root.nodeType === root.DOCUMENT_FRAGMENT_NODE && "host" in root;
    return { ok: false, reason: inShadowRoot ? "shadow-root" : "detached" };
  }

  const filters: Filters = {
    state: withoutStatefulFlags(options.stateClassPatterns),
    generated: withoutStatefulFlags(options.generatedTokenPatterns),
  };
  const parts = chainOf(element, filters);
  const kept = parts.map(() => true);
  const withNth = parts.map(() => true);
  const path: Path = { parts, kept, withNth };
  if (!matchesOnly(element, join(path))) {
    return { ok: false, reason: "not-unique" };
  }

  // The element's own part always stays; every other part and every :nth-of-type goes when the
  // selector stays unique without it.
  for (let index = 0; index < parts.length - 1; index += 1) {
    kept[index] = false;
    if (!matchesOnly(element, join(path))) {
      kept[index] = true;
    }
  }
  parts.forEach((part, index) => {
    if (!kept[index] || part.nth === "") {
      return;
    }

    withNth[index] = false;
    if (!matchesOnly(element, join(path))) {
      withNth[index] = true;
    }
  });

  return { ok: true, selector: join(path) };
}
