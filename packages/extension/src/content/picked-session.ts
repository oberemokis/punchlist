import { concernsPage } from "./concerns-page.ts";
import type { HighlightView } from "./highlight-view.ts";
import { isShown } from "./item-elements.ts";

interface PickedSetup {
  readonly window: Window;
  readonly host: Element;
  readonly view: HighlightView;
  // The live elements whose outlines are shown.
  readonly picked: () => readonly Element[];
}

// Keeps the outlines of the picked elements over them while the form is open and picking is not
// running: the page behind the modal dialog can still scroll, resize or change. Work is coalesced
// to at most one pass per frame.
export function followPicked({ window, host, view, picked }: PickedSetup): () => void {
  const { document } = window;
  let frame: number | null = null;

  function draw(): void {
    frame = null;
    // A picked element can be hidden by the page while the form is open; an outline for it would
    // be an empty box with its badge in the corner of the viewport.
    view.show(null, picked().filter(isShown));
  }

  function relayout(): void {
    frame ??= window.requestAnimationFrame(draw);
  }

  const observer = new MutationObserver((records) => {
    if (records.some((record) => concernsPage(record, host))) relayout();
  });
  observer.observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true,
  });
  const timer = window.setInterval(relayout, 500);
  const listening = { capture: true, passive: true } as const;
  window.addEventListener("scroll", relayout, listening);
  window.addEventListener("resize", relayout, listening);
  window.addEventListener("transitionend", relayout, listening);

  return () => {
    observer.disconnect();
    window.clearInterval(timer);
    window.removeEventListener("scroll", relayout, listening);
    window.removeEventListener("resize", relayout, listening);
    window.removeEventListener("transitionend", relayout, listening);
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
  };
}
