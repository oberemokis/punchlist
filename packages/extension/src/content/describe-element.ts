import {
  buildSelector,
  cleanText,
  elementText,
  findBreadcrumbs,
  fingerprintOf,
  isSafeIdentifier,
  placeOf,
  redactUrl,
  type ElementRecord,
} from "@punchlist/core";

// What every element picked on one page shares: the redacted address, the title and the
// breadcrumbs (P-DATA-1, P-RED-2).
export interface PageFacts {
  readonly url: string;
  readonly pageTitle: string;
  readonly breadcrumbs: readonly string[];
}

const TEST_ID_ATTRIBUTE = "data-testid";

export function pageFactsOf(document: Document): PageFacts | null {
  const redacted = redactUrl(document.URL);
  if (!redacted.ok) return null;

  const crumbs = findBreadcrumbs(document);

  return {
    url: redacted.url,
    pageTitle: cleanText(document.title),
    breadcrumbs: crumbs.ok ? crumbs.crumbs : [],
  };
}

// An element inside a shadow root cannot be addressed by a document selector, so the record
// describes the outermost host that lives in the document instead.
function inDocument(element: Element): Element {
  let current = element;
  let root = current.getRootNode();

  while (root instanceof ShadowRoot) {
    current = root.host;
    root = current.getRootNode();
  }

  return current;
}

// Namespace collisions can make a tag-based path ambiguous. Child positions are
// independent of namespaces and contain no page-provided identifier.
function positionalSelector(element: Element): string {
  const steps: string[] = [];
  for (let node = element; node.parentElement !== null; node = node.parentElement) {
    const index = Array.from(node.parentElement.children).indexOf(node) + 1;
    steps.push(`:nth-child(${index})`);
  }
  return [":root", ...steps.reverse()].join(" > ");
}

// Describes a live element with the pure helpers of core (P-DATA-1 to P-DATA-6). The component
// chain stays empty until the MAIN-world reader exists.
export function describeElement(picked: Element, page: PageFacts): ElementRecord | null {
  const element = inDocument(picked);
  if (element.getRootNode() !== picked.ownerDocument) return null;

  const built = buildSelector(element);
  if (!built.ok && built.reason !== "not-unique") return null;

  const selector = built.ok ? built.selector : positionalSelector(element);
  if (!built.ok) {
    const matches = element.ownerDocument.querySelectorAll(selector);
    if (matches.length !== 1 || matches[0] !== element) return null;
  }

  const tag = element.localName;
  const text = elementText(element).text;
  const components: readonly string[] = [];
  const testId = element.getAttribute(TEST_ID_ATTRIBUTE);
  const place = placeOf(element);

  return {
    ...page,
    tag,
    text,
    components,
    selector,
    ...(testId !== null && isSafeIdentifier(testId) ? { testId } : {}),
    rect: place.rect,
    viewport: place.viewport,
    fingerprint: fingerprintOf({ tag, text, components }),
  };
}
