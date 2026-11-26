// The capture-phase listeners of picking (P-PICK-1 to P-PICK-3, P-PICK-7). They are added on the
// window, so they run before listeners further down the event path. Events that start in the
// overlay itself pass untouched, and
// events that page script dispatches pick and cancel nothing (see isSynthetic). An event on a frame
// shield of the overlay counts as an event on the frame under it. Once the host has left the page,
// because another copy of the content script took over, the listeners let every event through.
import { isSynthetic } from "./synthetic-event.ts";

export interface PickingHandlers {
  hover(element: Element | null): void;
  pick(element: Element, adding: boolean): void;
  cancel(): void;
  finish(): boolean;
  release(): void;
  layout(): void;
  lost(): void;
  routeChanged(): boolean;
}

export interface PickingSetup {
  readonly window: Window;
  readonly host: Element;
  // Whether the event hit one of the overlay's frame shields.
  covers(event: Event): boolean;
  readonly handlers: PickingHandlers;
}

const SWALLOWED = [
  "pointerdown",
  "pointerup",
  "mousedown",
  "mouseup",
  "dblclick",
  "auxclick",
  "contextmenu",
  "dragstart",
  "selectstart",
] as const;

function swallow(event: Event): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}

// Starts picking and returns the function that stops it and removes every listener.
export function startPicking({ window, host, covers, handlers }: PickingSetup): () => void {
  const controller = new AbortController();
  const capture = { capture: true, signal: controller.signal };
  const passive = { capture: true, passive: true, signal: controller.signal };

  function inactive(): boolean {
    if (!host.isConnected) {
      handlers.lost();
      return true;
    }
    return handlers.routeChanged();
  }

  function shielded(event: Event): boolean {
    return covers(event);
  }

  function fromOverlay(event: Event): boolean {
    return event.composedPath().includes(host) && !shielded(event);
  }

  // A listener on the window sees the target retargeted to the outermost shadow host in the
  // document, which is what a selector can address, so a click inside a web component picks the
  // component. Under a shield the page tells which element, the frame, lies below the pointer.
  function targetElement(event: Event): Element | null {
    if (shielded(event)) {
      if (!(event instanceof MouseEvent)) return null;

      const below = window.document.elementsFromPoint(event.clientX, event.clientY);
      return below.find((element) => element !== host) ?? null;
    }

    return event.target instanceof Element ? event.target : null;
  }

  window.addEventListener(
    "pointermove",
    (event) => {
      if (!inactive()) handlers.hover(fromOverlay(event) ? null : targetElement(event));
    },
    passive,
  );

  for (const type of SWALLOWED) {
    window.addEventListener(
      type,
      (event) => {
        if (!inactive() && !fromOverlay(event)) swallow(event);
      },
      capture,
    );
  }

  window.addEventListener(
    "click",
    (event) => {
      if (inactive() || fromOverlay(event)) return;

      swallow(event);
      if (isSynthetic(event)) return;

      const element = targetElement(event);
      if (element !== null) handlers.pick(element, event.shiftKey);
    },
    capture,
  );

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" && event.key !== "Enter") return;
      if (isSynthetic(event) || inactive()) return;

      if (event.key === "Escape") {
        swallow(event);
        handlers.cancel();
      } else if (
        !event.repeat &&
        !event.isComposing &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        !fromOverlay(event) &&
        handlers.finish()
      ) {
        swallow(event);
      }
    },
    capture,
  );

  window.addEventListener(
    "keyup",
    (event) => {
      if (event.key === "Shift" && !isSynthetic(event) && !inactive()) handlers.release();
    },
    capture,
  );

  window.addEventListener("scroll", () => handlers.layout(), passive);
  window.addEventListener("resize", () => handlers.layout(), passive);

  return () => controller.abort();
}
