import type { Build } from "./build.ts";
import { placeOver } from "./place-over.ts";

// Outlines over the page: the element under the pointer with a short label (P-PICK-1), the
// elements picked so far, and the elements of the panel row under the pointer. The boxes ignore
// the pointer, so picking sees the page underneath.
export interface HighlightView {
  readonly root: HTMLElement;
  show(hovered: Element | null, picked: readonly Element[]): void;
  spotlight(elements: readonly Element[]): void;
}

const NAME_LIMIT = 32;
// Below this distance from the top of the viewport the label goes under the element.
const LABEL_ROOM = 22;

function shortened(text: string): string {
  return text.length > NAME_LIMIT ? `${text.slice(0, NAME_LIMIT)}…` : text;
}

// The tag with the most telling name the element has: a test id, an id or its first class.
export function labelOf(element: Element, bounds: DOMRectReadOnly): string {
  const testId = element.getAttribute("data-testid");
  // The attribute, not the property: a form's `id` can be shadowed by a control named "id".
  const id = element.getAttribute("id") ?? "";
  const [firstClass] = element.classList;
  const name =
    testId !== null && testId !== ""
      ? `[data-testid=${shortened(testId)}]`
      : id !== ""
        ? `#${shortened(id)}`
        : firstClass === undefined
          ? ""
          : `.${shortened(firstClass)}`;
  return `${element.localName}${name} · ${Math.round(bounds.width)}×${Math.round(bounds.height)}`;
}

export function createHighlightView(build: Build): HighlightView {
  const label = build("span", { className: "label" });
  const hover = build("div", { className: "box hover", children: [label] });
  const pickedLayer = build("div");
  const spotLayer = build("div");
  const root = build("div", { className: "highlight", children: [spotLayer, pickedLayer, hover] });

  function boxesOver(elements: readonly Element[], className: string): HTMLElement[] {
    return elements.map((element) => {
      const box = build("div", { className });
      placeOver(box, element);
      return box;
    });
  }

  function show(hovered: Element | null, picked: readonly Element[]): void {
    hover.hidden = hovered === null;

    if (hovered !== null) {
      placeOver(hover, hovered);
      const bounds = hovered.getBoundingClientRect();
      label.textContent = labelOf(hovered, bounds);
      label.classList.toggle("below", bounds.top < LABEL_ROOM);
    }

    pickedLayer.replaceChildren(...boxesOver(picked, "box picked"));
  }

  function spotlight(elements: readonly Element[]): void {
    spotLayer.replaceChildren(...boxesOver(elements, "box spot"));
  }

  return { root, show, spotlight };
}
