import type { Build } from "./build.ts";
import { placeOver } from "./place-over.ts";

// Outlines over the page: the element under the pointer with its tag (P-PICK-1) and the elements
// picked so far. The boxes ignore the pointer, so picking sees the page underneath.
export interface HighlightView {
  readonly root: HTMLElement;
  show(hovered: Element | null, picked: readonly Element[]): void;
}

export function createHighlightView(build: Build): HighlightView {
  const label = build("span", { className: "label" });
  const hover = build("div", { className: "box hover", children: [label] });
  const pickedLayer = build("div");
  const root = build("div", { className: "highlight", children: [pickedLayer, hover] });

  function show(hovered: Element | null, picked: readonly Element[]): void {
    hover.hidden = hovered === null;

    if (hovered !== null) {
      placeOver(hover, hovered);
      label.textContent = hovered.localName;
    }

    const boxes = picked.map((element) => {
      const box = build("div", { className: "box picked" });
      placeOver(box, element);
      return box;
    });
    pickedLayer.replaceChildren(...boxes);
  }

  return { root, show };
}
