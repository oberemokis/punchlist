import type { OverlayUi } from "./overlay-ui.ts";
import { startPicking, type PickingHandlers } from "./picking.ts";

interface PickingSession {
  readonly window: Window;
  readonly mounted: OverlayUi;
  readonly picked: () => readonly Element[];
  readonly handlers: Omit<PickingHandlers, "hover" | "layout">;
}

export function openPickingSession({
  window,
  mounted,
  picked,
  handlers,
}: PickingSession): () => void {
  let hovered: Element | null = null;
  let frame: number | null = null;
  const { document } = window;
  const { host, shadow, shields, highlight } = mounted;

  function draw(): void {
    frame = null;
    if (hovered?.isConnected !== true) hovered = null;
    shields.cover(document);
    highlight.show(hovered, picked());
  }

  function schedule(): void {
    if (frame === null) frame = window.requestAnimationFrame(draw);
  }

  let active = true;
  draw();
  const observer = new MutationObserver(schedule);
  observer.observe(document, { childList: true, subtree: true, attributes: true });
  // A frame inside an open shadow root can move without a document mutation.
  const timer = window.setInterval(schedule, 500);
  const stop = startPicking({
    window,
    host,
    covers: (event) =>
      event.target === host &&
      event instanceof MouseEvent &&
      shields.covers(shadow.elementFromPoint?.(event.clientX, event.clientY) ?? undefined),
    handlers: {
      ...handlers,
      pick: (element, adding) => {
        const picked = handlers.pick(element, adding);
        if (active) schedule();
        return picked;
      },
      hover: (element) => {
        hovered = element;
        schedule();
      },
      layout: schedule,
    },
  });

  return () => {
    active = false;
    stop();
    observer.disconnect();
    window.clearInterval(timer);
    if (frame !== null) window.cancelAnimationFrame(frame);
    shields.clear();
    highlight.show(null, []);
  };
}
