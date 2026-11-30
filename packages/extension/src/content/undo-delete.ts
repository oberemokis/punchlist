import type { BackgroundRequest, Item } from "@punchlist/core";

// A deleted item stays restorable for a few seconds: the bar offers "Restore", which saves the
// item again as a new one under the same id. The restored item gets the next free number.
export interface UndoDelete {
  offer(deleted: { readonly item: Item; readonly pageKey: string }): void;
  available(): boolean;
  // The save request that restores the item, once; null when nothing can be restored.
  take(): BackgroundRequest | null;
  clear(): void;
}

const UNDO_MS = 6000;

export function createUndoDelete(onChange: () => void): UndoDelete {
  let pending: BackgroundRequest | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function clear(): void {
    clearTimeout(timer);
    pending = null;
  }

  function offer({ item, pageKey }: { readonly item: Item; readonly pageKey: string }): void {
    clear();
    pending = {
      type: "item:save",
      pageKey,
      item: { id: item.id, comment: item.comment, elements: item.elements },
    };
    timer = setTimeout(() => {
      pending = null;
      onChange();
    }, UNDO_MS);
  }

  function take(): BackgroundRequest | null {
    const request = pending;
    clear();
    return request;
  }

  return { offer, available: () => pending !== null, take, clear };
}
