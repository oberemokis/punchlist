import type { Box, Viewport } from "./box.ts";

// Size and place of a picked element on screen (P-DATA-6), in CSS pixels relative to the
// viewport, rounded to whole pixels; the shape the element record stores.
export interface Place {
  readonly rect: Box;
  readonly viewport: Viewport;
}

// Where the element is now; the viewport excludes scroll bars. A page without a doctype runs
// in quirks mode, where <body>, not <html>, reports the viewport size (CSSOM View).
export function placeOf(element: Element): Place {
  const bounds = element.getBoundingClientRect();
  const document = element.ownerDocument;
  const root =
    document.compatMode === "BackCompat"
      ? (document.body ?? document.documentElement)
      : document.documentElement;

  return {
    rect: {
      x: Math.round(bounds.left),
      y: Math.round(bounds.top),
      width: Math.round(bounds.width),
      height: Math.round(bounds.height),
    },
    viewport: { width: root.clientWidth, height: root.clientHeight },
  };
}
