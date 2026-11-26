import { afterEach, beforeEach, vi } from "vitest";

import { HOST_SELECTOR } from "../src/content/overlay-ui.ts";

const roots = new WeakMap<Element, ShadowRoot>();
const attachShadow = Element.prototype.attachShadow;
let restore: (() => void) | undefined;

beforeEach(() => {
  const spy = vi.spyOn(Element.prototype, "attachShadow").mockImplementation(function (
    this: Element,
    options,
  ) {
    const root = attachShadow.call(this, options);
    if (this.matches(HOST_SELECTOR)) roots.set(this, root);
    return root;
  });
  restore = () => spy.mockRestore();
});

afterEach(() => restore?.());

export function shadow(): ShadowRoot {
  const host = document.querySelector(HOST_SELECTOR);
  const root = host === null ? undefined : roots.get(host);
  if (root === undefined) throw new Error("The overlay is not mounted");
  return root;
}
