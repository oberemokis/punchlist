import type { OverlayPorts } from "./overlay-ports.ts";

interface ItemSession {
  readonly ports: OverlayPorts;
  readonly onItems: (value: unknown) => void;
  readonly onReadFailed: () => void;
}

// Reads the stored items once and follows their changes until stopped. The latest change wins over
// the first read when they cross, and a read that ends after the stop belongs to an old session.
export function followItems({ ports, onItems, onReadFailed }: ItemSession): () => void {
  let changed = false;
  let active = true;
  const stopWatching = ports.watchItems((value) => {
    if (!active) return;
    changed = true;
    onItems(value);
  });

  void ports.loadItems().then(
    (value) => {
      if (!changed && active) onItems(value);
    },
    (error: unknown) => {
      console.warn("Punchlist: could not read the items", error);
      if (!changed && active) onReadFailed();
    },
  );

  return () => {
    active = false;
    stopWatching();
  };
}
