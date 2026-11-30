import type { Item } from "@punchlist/core";

import type { OverlayPorts } from "./overlay-ports.ts";
import { createUndoDelete } from "./undo-delete.ts";

// Commands next to the state machine: copying the prompt of the items on the page with the
// chosen template in one click from the list, and restoring an item that was just
// deleted (P-ACT-5, P-PROMPT-1).
export interface BarCommands {
  // Every item of the page, or only the given ones.
  copyPrompt(ids?: readonly string[]): Promise<boolean>;
  undoDelete(): void;
  offerUndo(deleted: { readonly item: Item; readonly pageKey: string }): void;
  undoAvailable(): boolean;
  restoreFailed(): boolean;
  // The page changed or Punchlist turned off: nothing from before can be restored any more.
  reset(): void;
}

export interface BarCommandSetup {
  readonly ports: OverlayPorts;
  // The items of the shown page, or null when the overlay cannot act right now.
  readonly actionableItems: () => readonly Item[] | null;
  // The browser refused the clipboard: show the prompt of the same items to copy it by hand.
  readonly onCopyRefused: (ids?: readonly string[]) => void;
  // The prompt of the given items, made with the chosen template.
  readonly promptOf: (items: readonly Item[]) => string;
  readonly render: () => void;
}

export function createBarCommands({
  ports,
  actionableItems,
  onCopyRefused,
  promptOf,
  render,
}: BarCommandSetup): BarCommands {
  const undo = createUndoDelete(render);
  let failed = false;
  // Bumped by reset, so an answer about a restore from before it is ignored.
  let generation = 0;

  async function copyPrompt(ids?: readonly string[]): Promise<boolean> {
    const actionable = actionableItems();
    if (actionable === null) return false;

    const items =
      ids === undefined ? actionable : actionable.filter((item) => ids.includes(item.id));
    if (items.length === 0) return false;

    const copied = await ports.copy(promptOf(items));
    if (!copied && actionableItems() !== null) onCopyRefused(ids);
    return copied;
  }

  function undoDelete(): void {
    const request = undo.take();
    failed = false;
    if (request === null || actionableItems() === null) {
      render();
      return;
    }

    render();
    const started = generation;

    function fail(): void {
      if (started !== generation) return;
      failed = true;
      render();
    }

    ports.send(request).then(
      (saved) => {
        if (!saved) fail();
      },
      (error: unknown) => {
        console.warn("Punchlist: could not restore the item", error);
        fail();
      },
    );
  }

  function offerUndo(deleted: { readonly item: Item; readonly pageKey: string }): void {
    failed = false;
    undo.offer(deleted);
  }

  function reset(): void {
    generation += 1;
    undo.clear();
    failed = false;
  }

  return {
    copyPrompt,
    undoDelete,
    offerUndo,
    undoAvailable: () => undo.available(),
    restoreFailed: () => failed,
    reset,
  };
}
