import type { Build } from "./build.ts";
import { hueClassOf } from "./marker-hues.ts";
import { placeOver } from "./place-over.ts";

// Markers of the saved items of this page (P-MARK-1): an outline over every element that still
// resolves and is shown, and a round numbered badge on the first one. The badge opens the item for editing.
export interface MarkerActions {
  openItem(id: string): void;
}

export interface Marker {
  readonly id: string;
  readonly number: number;
  readonly elements: readonly Element[];
}

export interface MarkersView {
  readonly root: HTMLElement;
  show(markers: readonly Marker[]): void;
}

// Half the badge with its ring, so a badge centered on a corner at the viewport edge stays visible.
const BADGE_ROOM = 12;

interface Drawn {
  readonly badge: HTMLButtonElement;
  readonly outlines: HTMLElement;
}

export function createMarkersView(build: Build, actions: MarkerActions): MarkersView {
  const root = build("div", { className: "markers" });
  const drawn = new Map<string, Drawn>();

  function drawnOf(marker: Marker): Drawn {
    const existing = drawn.get(marker.id);
    if (existing !== undefined) return existing;

    const badge = build("button", {
      className: "marker-badge",
      attributes: { type: "button" },
      onClick: () => actions.openItem(marker.id),
    });
    const outlines = build("div");
    const created = { badge, outlines };
    drawn.set(marker.id, created);
    root.append(outlines, badge);
    return created;
  }

  function show(markers: readonly Marker[]): void {
    const shown = new Set<string>();

    for (const marker of markers) {
      const [first] = marker.elements;
      if (first === undefined) continue;

      shown.add(marker.id);
      const { badge, outlines } = drawnOf(marker);
      const hue = hueClassOf(marker.number);
      badge.className = `marker-badge ${hue}`;
      badge.textContent = String(marker.number);
      badge.setAttribute("aria-label", `Открыть комментарий ${marker.number}`);
      // The top right corner, like the check mark of a picked element, where it covers less of the
      // element's own text. It is pulled inside the viewport so a full-width element keeps its
      // badge, but never past the element itself: one scrolled out of view takes its badge along
      // instead of pinning it over the page.
      const bounds = first.getBoundingClientRect();
      const viewportWidth = root.ownerDocument.documentElement.clientWidth;
      const left = Math.max(Math.min(bounds.right, viewportWidth - BADGE_ROOM), bounds.left);
      const top = Math.min(Math.max(bounds.top, BADGE_ROOM), bounds.bottom);
      badge.style.left = `${left}px`;
      badge.style.top = `${top}px`;

      const boxes = marker.elements.map((element) => {
        const box = build("div", { className: `box marker ${hue}` });
        placeOver(box, element);
        return box;
      });
      outlines.replaceChildren(...boxes);
    }

    for (const [id, { badge, outlines }] of drawn) {
      if (shown.has(id)) continue;

      badge.remove();
      outlines.remove();
      drawn.delete(id);
    }
  }

  return { root, show };
}
