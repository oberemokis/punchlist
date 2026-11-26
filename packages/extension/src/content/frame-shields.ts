import type { Build } from "./build.ts";
import { placeOver } from "./place-over.ts";

// Transparent boxes of the overlay over every frame of the page while picking. A click inside a
// frame goes to the frame's own document and never reaches the listeners on this window, so the
// frame would act on it; a shield takes the pointer events instead, and picking asks the page
// which element lies under the pointer. While picking, the wheel does not scroll a frame.
//
// The shield stays attached to the same frame as it moves: a click whose press
// and release land on different shields would be lost.
export interface FrameShields {
  readonly root: HTMLElement;
  cover(document: Document): void;
  clear(): void;
  covers(target: EventTarget | undefined): boolean;
}

const FRAMES = "iframe, frame, object, embed";

// Looking for frames inside open shadow roots walks the whole page, so it happens at most this
// often; frames in the document itself are looked up on every call.
const SHADOW_SCAN_INTERVAL_MS = 500;

function shadowRootsIn(root: Document | ShadowRoot): readonly ShadowRoot[] {
  return [...root.querySelectorAll("*")].flatMap((element) =>
    element.shadowRoot === null ? [] : [element.shadowRoot, ...shadowRootsIn(element.shadowRoot)],
  );
}

export function createFrameShields(build: Build): FrameShields {
  const root = build("div", { className: "shields" });
  const shields = new Map<Element, HTMLElement>();
  let shadowRoots: readonly ShadowRoot[] = [];
  let scannedAt = Number.NEGATIVE_INFINITY;

  function framesOf(document: Document): readonly Element[] {
    const now = performance.now();
    if (now - scannedAt >= SHADOW_SCAN_INTERVAL_MS) {
      shadowRoots = shadowRootsIn(document).filter((shadow) => !shadow.contains(root));
      scannedAt = now;
    }

    return [document, ...shadowRoots.filter((scope) => scope.host.isConnected)].flatMap((scope) => [
      ...scope.querySelectorAll(FRAMES),
    ]);
  }

  function cover(document: Document): void {
    const shown = new Set(
      framesOf(document).filter((frame) => {
        const bounds = frame.getBoundingClientRect();
        return bounds.width > 0 && bounds.height > 0;
      }),
    );
    for (const [frame, shield] of shields) {
      if (shown.has(frame)) continue;
      shield.remove();
      shields.delete(frame);
    }
    for (const frame of shown) {
      let box = shields.get(frame);
      if (box === undefined) {
        box = build("div", { className: "shield" });
        shields.set(frame, box);
        root.append(box);
      }
      placeOver(box, frame);
    }
  }

  function clear(): void {
    root.replaceChildren();
    shields.clear();
    shadowRoots = [];
    scannedAt = Number.NEGATIVE_INFINITY;
  }

  return {
    root,
    cover,
    clear,
    covers: (target) => target instanceof Element && target.parentElement === root,
  };
}
