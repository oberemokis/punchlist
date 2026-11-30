import { isShown } from "./item-elements.ts";
import type { Marker, MarkersView } from "./markers-view.ts";

interface MarkersSetup {
  readonly window: Window;
  readonly host: Element;
  readonly view: MarkersView;
  // Resolves the saved items of the page to their live elements.
  readonly markers: () => readonly Marker[];
}

export interface MarkerFollower {
  // The items or the page changed: resolve the elements again.
  refresh(): void;
  stop(): void;
}

// A changed attribute of the overlay host, or the host itself coming and going, is no page change.
function concernsPage(record: MutationRecord, host: Element): boolean {
  if (record.target === host) return false;
  if (record.type !== "childList") return true;

  const changed = [...record.addedNodes, ...record.removedNodes];
  return changed.length === 0 || changed.some((node) => node !== host);
}

// Keeps the markers over their elements (P-MARK-3). Elements are resolved again after the page
// changes and once a second; positions follow scrolling, resizing and transitions. Work is
// coalesced to at most one pass per frame.
export function followMarkers({ window, host, view, markers }: MarkersSetup): MarkerFollower {
  const { document } = window;
  let resolved: readonly Marker[] = [];
  let resolve = true;
  let frame: number | null = null;

  function draw(): void {
    frame = null;
    if (resolve) {
      resolved = markers();
      resolve = false;
    }
    view.show(resolved.map((marker) => ({ ...marker, elements: connected(marker) })));
  }

  // Elements resolved earlier can be removed or hidden between two resolutions without a change
  // the observer sees (a :hover menu closing), so every frame drops the ones without a box.
  function connected(marker: Marker): readonly Element[] {
    return marker.elements.filter((element) => element.isConnected && isShown(element));
  }

  function relayout(): void {
    frame ??= window.requestAnimationFrame(draw);
  }

  function refresh(): void {
    resolve = true;
    relayout();
  }

  const observer = new MutationObserver((records) => {
    if (records.some((record) => concernsPage(record, host))) refresh();
  });
  observer.observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true,
  });
  const timer = window.setInterval(refresh, 1000);
  const listening = { capture: true, passive: true } as const;
  window.addEventListener("scroll", relayout, listening);
  window.addEventListener("resize", relayout, listening);
  window.addEventListener("transitionend", relayout, listening);
  draw();

  return {
    refresh,
    stop() {
      observer.disconnect();
      window.clearInterval(timer);
      window.removeEventListener("scroll", relayout, listening);
      window.removeEventListener("resize", relayout, listening);
      window.removeEventListener("transitionend", relayout, listening);
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = null;
      view.show([]);
    },
  };
}
