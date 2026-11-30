import type { Item, OverlayEffect, OverlayEvent } from "@punchlist/core";

import type { OverlayPorts } from "./overlay-ports.ts";
import { saveRequest } from "./save-request.ts";
import type { Targets } from "./targets.ts";

export interface EffectRun {
  readonly effect: OverlayEffect;
  readonly document: Document;
  readonly targets: Targets;
  readonly ports: OverlayPorts;
  // The page key the request is filed under (see the overlay).
  readonly page: string | null;
  readonly expected: Item | null;
  // Feeds the answer to a save back into the overlay state.
  readonly answer: (event: OverlayEvent) => void;
  readonly onDeleteFailed: () => void;
  // The background removed the item; it can still be restored from this snapshot.
  readonly onDeleted: (deleted: { readonly item: Item; readonly pageKey: string }) => void;
}

// Carries out an effect of the overlay state through the background.
export function runEffect({
  effect,
  document,
  targets,
  ports,
  page,
  expected,
  answer,
  onDeleteFailed,
  onDeleted,
}: EffectRun): void {
  switch (effect.type) {
    case "save-item": {
      const request = saveRequest({ document, effect, targets, page, expected });
      const sent = request === null ? Promise.resolve(false) : ports.send(request);
      void sent.then((saved) =>
        answer({ type: saved ? "save:done" : "save:failed", requestId: effect.requestId }),
      );
      return;
    }
    case "delete-item":
      if (expected === null || page === null) {
        onDeleteFailed();
        return;
      }
      void ports
        .send({ type: "item:delete", pageKey: page, id: effect.itemId, expected })
        .then((deleted) => {
          if (deleted) onDeleted({ item: expected, pageKey: page });
          else onDeleteFailed();
        }, onDeleteFailed);
      return;
  }
}
