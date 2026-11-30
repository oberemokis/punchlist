import { renderPrompt, type Item } from "@punchlist/core";

import type { OverlayPorts } from "./overlay-ports.ts";
import { createUndoDelete } from "./undo-delete.ts";

// The bar's own commands next to the state machine: copying the prompt of every item on the page
// with the standard template, and restoring an item that was just deleted (P-ACT-5).
export interface BarCommands {
  copyAll(): Promise<boolean>;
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
  // The browser refused the clipboard: show the prompt so the user can copy it by hand.
  readonly onCopyRefused: () => void;
  readonly render: () => void;
}

export function createBarCommands({
  ports,
  actionableItems,
  onCopyRefused,
  render,
}: BarCommandSetup): BarCommands {
  const undo = createUndoDelete(render);
  let failed = false;
  // Bumped by reset, so an answer about a restore from before it is ignored.
  let generation = 0;

  async function copyAll(): Promise<boolean> {
    const items = actionableItems();
    if (items === null || items.length === 0) return false;

    const copied = await ports.copy(renderPrompt(items));
    if (!copied && actionableItems() !== null) onCopyRefused();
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
    copyAll,
    undoDelete,
    offerUndo,
    undoAvailable: () => undo.available(),
    restoreFailed: () => failed,
    reset,
  };
}
