import { expect } from "vitest";
import { buildSelector } from "../src/selector.ts";

/** An element with its id, data-testid, classes and children, for building test pages. */
export interface Spec {
  readonly tag: string;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly classes?: readonly string[];
  readonly children?: readonly Spec[];
}

export function freshDocument(): Document {
  return document.implementation.createHTMLDocument("selector");
}

function build(doc: Document, spec: Spec): Element {
  const element = doc.createElement(spec.tag);
  if (spec.id !== undefined) {
    element.setAttribute("id", spec.id);
  }
  if (spec.testId !== undefined) {
    element.setAttribute("data-testid", spec.testId);
  }
  element.classList.add(...(spec.classes ?? []));
  element.append(...(spec.children ?? []).map((child) => build(doc, child)));
  return element;
}

/** A fresh document whose body holds the given elements. */
export function page(...specs: readonly Spec[]): Document {
  const doc = freshDocument();
  doc.body.append(...specs.map((spec) => build(doc, spec)));
  return doc;
}

/** The selector of `element`; a failure result fails the test. */
export function selectorOf(element: Element): string {
  const result = buildSelector(element);
  if (!result.ok) {
    throw new Error(`no selector: ${result.reason}`);
  }
  return result.selector;
}

/** The element at `index` among the matches of `selector`; a missing one fails the test. */
export function nth(doc: Document, selector: string, index = 0): Element {
  const element = doc.querySelectorAll(selector)[index];
  if (element === undefined) {
    throw new Error(`fixture has no ${selector} at ${index}`);
  }
  return element;
}

// toEqual compares DOM nodes with isEqualNode, so an identical sibling would pass; check identity.
export function expectMatchesOnly(element: Element, selector: string): void {
  const matches = element.ownerDocument.querySelectorAll(selector);
  expect(matches.length).toBe(1);
  expect(matches[0]).toBe(element);
}
