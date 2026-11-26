import type { BackgroundRequest } from "@punchlist/core";

// Everything the overlay needs from the extension around it. The browser implementation lives in
// browser-ports.ts; tests pass fakes. Storage reads may reject.
export interface OverlayPorts {
  // Sends a request to the background and resolves with whether it was carried out.
  send(request: BackgroundRequest): Promise<boolean>;
  // The raw stored value of the items, unparsed; undefined when nothing is stored.
  loadItems(): Promise<unknown>;
  // Calls the listener with the raw value whenever the stored items change; returns the stop.
  watchItems(listener: (value: unknown) => void): () => void;
  loadTemplates(): Promise<unknown>;
  watchTemplates(listener: (value: unknown) => void): () => void;
  copy(text: string): Promise<boolean>;
  newId(): string;
  // Whether the extension is still there. After it is reloaded or updated this copy of the content
  // script stays on the page without it: nothing it sends arrives, and the page must be reloaded.
  alive(): boolean;
}
