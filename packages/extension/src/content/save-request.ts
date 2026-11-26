import type { BackgroundRequest, Item, OverlayEffect } from "@punchlist/core";

import { pageOf } from "./page-items.ts";
import type { Targets } from "./targets.ts";

type SaveEffect = Extract<OverlayEffect, { type: "save-item" }>;

export interface SaveRequestSource {
  readonly document: Document;
  readonly effect: SaveEffect;
  readonly targets: Targets;
  readonly page: string | null;
  readonly expected: Item | null;
}

// Save the snapshots shown in the form. An app may reuse a live node to display a different
// element by the time the user saves. Null means the page or the snapshots cannot be saved.
export function saveRequest({
  document,
  effect,
  targets,
  page: owner,
  expected,
}: SaveRequestSource): BackgroundRequest | null {
  const { key } = pageOf(document.URL);
  if (key === null || key !== owner) return null;

  const elements = effect.targets.flatMap((id) => targets.get(id)?.record ?? []);
  if (elements.length === 0) return null;

  return {
    type: "item:save",
    pageKey: key,
    item: { id: effect.itemId, comment: effect.comment, elements },
    ...(expected === null ? {} : { expected }),
  };
}
