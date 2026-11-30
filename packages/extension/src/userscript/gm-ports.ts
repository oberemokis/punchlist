import type { ItemStorage } from "../background/apply-request.ts";
import { carryOut, lockNameOf } from "../background/carry-out.ts";
import { ITEMS_KEY, TEMPLATES_KEY, type BackgroundRequest } from "@punchlist/core";

import type { OverlayPorts } from "../content/overlay-ports.ts";
import { randomId } from "../content/random-id.ts";

// The part of the userscript manager's API the script uses. main.ts fills it from the GM_*
// globals; tests pass a fake. Some managers answer with promises (Userscripts on Safari), others
// synchronously (Tampermonkey), so every answer is awaited.
export interface GmApi {
  getValue(key: string): unknown;
  setValue(key: string, value: unknown): unknown;
  // `remote` is true when another tab changed the value.
  addValueChangeListener(
    key: string,
    listener: (key: string, oldValue: unknown, newValue: unknown, remote: boolean) => void,
  ): unknown;
  removeValueChangeListener(id: unknown): void;
  // Settles when the manager is done, and may reject when it reports a failure. Many managers
  // cannot report one, so a refused copy can still count as done.
  setClipboard(text: string): unknown;
}

export interface GmPortsSetup {
  readonly gm: GmApi;
  readonly navigator: Navigator;
  readonly crypto: Crypto;
  readonly now: () => Date;
}

// How long a write waits for the Web Lock: the page can hold a lock of any name, so waiting
// forever would make saving hang silently.
const LOCK_WAIT_MS = 5000;

// The overlay's ports in a userscript (docs/decisions.md, D18). There is no background around it,
// so the page script is also the writer: it runs the same writer as the extension's background
// against the manager's per-script storage, which every matched page shares. Writes of this tab
// go through one queue; within one origin they also take a Web Lock when the page has one (secure
// contexts only). Across origins there is no lock, so two tabs of different sites saving in the
// same instant can still lose one write.
export function createGmPorts({ gm, navigator, crypto, now }: GmPortsSetup): OverlayPorts {
  const watchers = new Map<string, Set<(value: unknown) => void>>();

  // The manager reports a change made by this very tab inconsistently, so the writer tells this
  // tab's watchers itself and the manager's listener passes on only what other tabs wrote.
  const storage: ItemStorage = {
    get: async (key) => ({ [key]: await gm.getValue(key) }),
    set: async (items) => {
      const entries = Object.entries(items);
      for (const [key, value] of entries) await gm.setValue(key, value);

      // After every key is stored, so a watcher that throws cannot turn a saved write into a
      // failed one or leave a later key unwritten.
      for (const [key, value] of entries) {
        for (const listener of watchers.get(key) ?? []) {
          try {
            listener(value);
          } catch (error) {
            console.warn("Punchlist: a listener failed", error);
          }
        }
      }
    },
  };

  let queue: Promise<unknown> = Promise.resolve();

  function inQueue<Result>(task: () => Promise<Result>): Promise<Result> {
    const run = queue.then(task, task);
    queue = run.catch(() => undefined);
    return run;
  }

  async function send(request: BackgroundRequest): Promise<boolean> {
    // There is no options page to open: a userscript edits its templates in the panel.
    if (request.type === "options:open") return false;

    function write(): Promise<boolean> {
      return carryOut({ request, storage, now: now() });
    }

    function underLock(): Promise<boolean> {
      if (navigator.locks === undefined) return write();

      return navigator.locks.request(
        lockNameOf(request),
        { signal: AbortSignal.timeout(LOCK_WAIT_MS) },
        write,
      );
    }

    try {
      return await inQueue(underLock);
    } catch (error) {
      console.warn("Punchlist: could not carry out the request", error);
      return false;
    }
  }

  async function loadStored(key: string): Promise<unknown> {
    return gm.getValue(key);
  }

  function watchStored(key: string, listener: (value: unknown) => void): () => void {
    const local = watchers.get(key) ?? new Set();
    watchers.set(key, local);
    local.add(listener);

    let id: unknown;
    try {
      id = gm.addValueChangeListener(key, (_key, _old, value, remote) => {
        if (remote) listener(value);
      });
    } catch (error) {
      console.warn("Punchlist: could not follow", key, error);
    }

    return () => {
      local.delete(listener);
      if (id === undefined) return;

      try {
        gm.removeValueChangeListener(id);
      } catch {
        // The manager is gone; nothing is left to remove.
      }
    };
  }

  async function copy(text: string): Promise<boolean> {
    try {
      await gm.setClipboard(text);
      return true;
    } catch {
      // The manager refused; the page's own clipboard is the fallback.
    }

    try {
      if (navigator.clipboard === undefined) return false;

      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  return {
    send,
    loadItems: () => loadStored(ITEMS_KEY),
    watchItems: (listener) => watchStored(ITEMS_KEY, listener),
    loadTemplates: () => loadStored(TEMPLATES_KEY),
    watchTemplates: (listener) => watchStored(TEMPLATES_KEY, listener),
    copy,
    newId: () => randomId(crypto),
    alive: () => true,
  };
}
