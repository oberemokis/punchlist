import { OWN_NODE_ATTRIBUTE } from "@punchlist/core";

import { createBarView, type BarActions, type BarView } from "./bar-view.ts";
import { builder } from "./build.ts";
import { createFrameShields, type FrameShields } from "./frame-shields.ts";
import { createHighlightView, type HighlightView } from "./highlight-view.ts";
import { createMarkersView, type MarkerActions, type MarkersView } from "./markers-view.ts";
import type { PanelActions } from "./panel-model.ts";
import { createPanelView, type PanelView } from "./panel-view.ts";
import { OVERLAY_CSS } from "./overlay-styles.ts";
import { shortcutLabelsOf } from "./shortcut-labels.ts";

// The one host element of the overlay (docs/architecture.md, Content script): a built-in div
// marked with data-punchlist, so no picking, text or selector ever counts it, holding a closed
// shadow root with the frame shields, the item markers, the bar, the outlines and the panel.
export interface OverlayUi {
  readonly host: HTMLElement;
  readonly shadow: ShadowRoot;
  readonly shields: FrameShields;
  readonly markers: MarkersView;
  readonly bar: BarView;
  readonly highlight: HighlightView;
  readonly panel: PanelView;
  remove(): void;
}

export const HOST_SELECTOR = "div[data-punchlist-overlay]";

export type UiActions = BarActions & PanelActions & MarkerActions;

// Constructable stylesheets keep the styles out of page CSP checks for inline <style>. Where the
// content script cannot adopt one (Firefox Xray wrappers may refuse it), a <style> element is
// the fallback.
function applyStyles(shadow: ShadowRoot, document: Document): void {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(OVERLAY_CSS);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement("style");
    style.textContent = OVERLAY_CSS;
    shadow.append(style);
  }
}

export function mountOverlayUi(document: Document, actions: UiActions): OverlayUi {
  // A host left behind by an earlier copy of the content script is removed first.
  for (const stale of document.querySelectorAll(`${HOST_SELECTOR}, punchlist-overlay`))
    stale.remove();

  const host = document.createElement("div");
  host.setAttribute("data-punchlist-overlay", "");
  host.setAttribute(OWN_NODE_ATTRIBUTE, "");
  const shadow = host.attachShadow({ mode: "closed" });
  applyStyles(shadow, document);

  const build = builder(document);
  const keys = shortcutLabelsOf(document.defaultView?.navigator);
  const shields = createFrameShields(build);
  const markers = createMarkersView(build, actions);
  const bar = createBarView(build, { actions, keys });
  const highlight = createHighlightView(build);
  const panel = createPanelView(build, { actions, keys });
  shadow.append(shields.root, markers.root, highlight.root, bar.root, panel.root);
  document.documentElement.append(host);

  return {
    host,
    shadow,
    shields,
    markers,
    bar,
    highlight,
    panel,
    remove: () => host.remove(),
  };
}
