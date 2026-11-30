// Whether the element holds focus in its own tree. The overlay lives in a shadow root, where the
// document's active element is only the host, so the root that holds the element is asked.
export function hasFocus(element: Element): boolean {
  const root = element.getRootNode();
  const isFocusRoot = root instanceof Document || root instanceof ShadowRoot;

  return isFocusRoot && root.activeElement === element;
}
