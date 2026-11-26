import { envelope, ITEMS_KEY, parseOperationReply, type BackgroundRequest } from "@punchlist/core";
import { browser } from "wxt/browser";

import type { OverlayPorts } from "./overlay-ports.ts";
import { randomId } from "./random-id.ts";

// The overlay's ports on the real extension APIs. Items are read straight from storage.local,
// which content scripts may read; only the background writes them (docs/architecture.md).
async function send(request: BackgroundRequest): Promise<boolean> {
  try {
    const answer = parseOperationReply(await browser.runtime.sendMessage(envelope(request)));
    if (answer.ok) return answer.value.accepted;

    console.warn("Punchlist: dropped a malformed write reply at", answer.path);
    return false;
  } catch (error) {
    console.warn("Punchlist: the background did not answer", error);
    return false;
  }
}

async function loadItems(): Promise<unknown> {
  const stored = await browser.storage.local.get(ITEMS_KEY);
  return stored[ITEMS_KEY];
}

function watchItems(listener: (value: unknown) => void): () => void {
  function onChanged(changes: Record<string, { newValue?: unknown }>, area: string): void {
    if (area !== "local" || !Object.hasOwn(changes, ITEMS_KEY)) return;
    listener(changes[ITEMS_KEY]?.newValue);
  }

  try {
    browser.storage.onChanged.addListener(onChanged);
  } catch (error) {
    console.warn("Punchlist: could not follow the items", error);
    return () => {};
  }

  return () => browser.storage.onChanged.removeListener(onChanged);
}

// A content script left behind by a reloaded extension sees no runtime id, or throws on reading it.
function alive(): boolean {
  try {
    return browser.runtime.id !== undefined;
  } catch {
    return false;
  }
}

async function copy(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard === undefined) return false;

    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const browserPorts: OverlayPorts = {
  send,
  loadItems,
  watchItems,
  copy,
  newId: () => randomId(crypto),
  alive,
};
