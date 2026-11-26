import { type BackgroundRequest, envelope, ITEMS_KEY } from "@punchlist/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { browser } from "wxt/browser";

import { toggleTab } from "../src/background/toggle-tab.ts";
import { browserPorts } from "../src/content/browser-ports.ts";
import background from "../src/entrypoints/background.ts";
import { RECORD } from "./record-fixture.ts";

type MessageListener = Parameters<typeof browser.runtime.onMessage.addListener>[0];
type StorageListener = Parameters<typeof browser.storage.onChanged.addListener>[0];

const api = vi.hoisted(() => ({
  action: { onClicked: { addListener: vi.fn() } },
  runtime: {
    id: "punchlist-test",
    onMessage: { addListener: vi.fn<(listener: MessageListener) => void>() },
    sendMessage: vi.fn(),
  },
  scripting: { executeScript: vi.fn() },
  storage: {
    local: { get: vi.fn(), set: vi.fn() },
    onChanged: {
      addListener: vi.fn<(listener: StorageListener) => void>(),
      removeListener: vi.fn(),
    },
  },
  tabs: { sendMessage: vi.fn() },
}));

vi.mock("wxt/browser", () => ({ browser: api }));

beforeEach(() => {
  vi.resetAllMocks();
  const pending = new Map<string, Promise<unknown>>();
  vi.stubGlobal("navigator", {
    locks: {
      request(name: string, callback: () => Promise<unknown>) {
        const next = (pending.get(name) ?? Promise.resolve()).then(callback);
        pending.set(
          name,
          next.catch(() => undefined),
        );
        return next;
      },
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function startBackground(): (request: BackgroundRequest, tabId: number) => Promise<unknown> {
  background.main();
  const listener = api.runtime.onMessage.addListener.mock.calls[0]?.[0];
  if (listener === undefined) throw new Error("Background did not register its message listener");

  return (request, tabId) => {
    const answer = Promise.withResolvers<unknown>();
    const keepOpen = listener(
      envelope(request),
      {
        id: api.runtime.id,
        tab: {
          id: tabId,
          index: 0,
          pinned: false,
          highlighted: true,
          windowId: 1,
          active: true,
          incognito: false,
          selected: true,
          discarded: false,
          autoDiscardable: true,
          groupId: -1,
          frozen: false,
          splitViewId: -1,
          lastAccessed: 0,
        },
      },
      answer.resolve,
    );
    expect(keepOpen).toBe(true);
    return answer.promise;
  };
}

describe("extension browser adapters", () => {
  it("waits for the first injection before sending a second toolbar toggle", async () => {
    const injectionStarted = Promise.withResolvers<void>();
    const releaseInjection = Promise.withResolvers<void>();
    api.tabs.sendMessage
      .mockRejectedValueOnce(new Error("No receiving end"))
      .mockResolvedValueOnce(envelope({ type: "operation:reply", accepted: true }));
    api.scripting.executeScript.mockImplementationOnce(() => {
      injectionStarted.resolve();
      return releaseInjection.promise;
    });

    const first = toggleTab(7);
    const second = toggleTab(7);
    await injectionStarted.promise;
    expect(api.tabs.sendMessage.mock.calls).toEqual([[7, envelope({ type: "toggle" })]]);

    releaseInjection.resolve();
    await Promise.all([first, second]);
    expect(api.scripting.executeScript.mock.calls).toEqual([
      [{ target: { tabId: 7 }, files: ["/content-scripts/overlay.js"] }],
    ]);
    expect(api.tabs.sendMessage).toHaveBeenCalledTimes(2);
  });

  it("keeps the write channel open and reports a failed backup without overwriting the store", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const corrupt = { version: -1 };
    api.storage.local.get.mockResolvedValue({ [ITEMS_KEY]: corrupt });
    api.storage.local.set.mockRejectedValue(new Error("Quota exceeded"));
    const send = startBackground();
    const answer = send({ type: "items:clear", scope: "page", pageKey: RECORD.url }, 7);

    await expect(answer).resolves.toEqual(envelope({ type: "operation:reply", accepted: false }));
    expect(api.storage.local.set).toHaveBeenCalledTimes(1);
    expect(api.storage.local.set.mock.calls[0]?.[0]).not.toHaveProperty(ITEMS_KEY);
  });

  it("persists both comments when two tabs save before the first write finishes", async () => {
    const firstWriteStarted = Promise.withResolvers<void>();
    const releaseFirstWrite = Promise.withResolvers<void>();
    let persisted: Record<string, unknown> = {};
    api.storage.local.get.mockImplementation(async () => ({ ...persisted }));
    api.storage.local.set
      .mockImplementationOnce(async (values: Record<string, unknown>) => {
        firstWriteStarted.resolve();
        await releaseFirstWrite.promise;
        persisted = { ...persisted, ...values };
      })
      .mockImplementation(async (values: Record<string, unknown>) => {
        persisted = { ...persisted, ...values };
      });
    const send = startBackground();
    const first = send(
      {
        type: "item:save",
        pageKey: RECORD.url,
        item: { id: "first", comment: "Первый", elements: [RECORD] },
      },
      7,
    );
    await firstWriteStarted.promise;
    const second = send(
      {
        type: "item:save",
        pageKey: RECORD.url,
        item: { id: "second", comment: "Второй", elements: [RECORD] },
      },
      8,
    );
    // Let an unguarded second read complete before allowing the first write.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    releaseFirstWrite.resolve();
    const accepted = envelope({ type: "operation:reply", accepted: true });

    await expect(Promise.all([first, second])).resolves.toEqual([accepted, accepted]);
    expect(persisted[ITEMS_KEY]).toMatchObject({
      items: {
        [RECORD.url]: [
          { id: "first", comment: "Первый", number: 1 },
          { id: "second", comment: "Второй", number: 2 },
        ],
      },
    });
  });

  it("reports only this store's changes and unregisters the same listener", () => {
    const seen: unknown[] = [];
    const stop = browserPorts.watchItems((value) => seen.push(value));
    const listener = api.storage.onChanged.addListener.mock.calls[0]?.[0];
    if (listener === undefined) throw new Error("No storage listener");

    listener({ [ITEMS_KEY]: { newValue: "session" } }, "session");
    listener({ other: { newValue: "unrelated" } }, "local");
    listener({ [ITEMS_KEY]: { newValue: "comments" } }, "local");
    listener({ [ITEMS_KEY]: { oldValue: "comments" } }, "local");
    stop();

    expect(seen).toEqual(["comments", undefined]);
    expect(api.storage.onChanged.removeListener).toHaveBeenCalledWith(listener);
  });

  it("reports that copying is unavailable when the async Clipboard API is absent", async () => {
    await expect(browserPorts.copy("Промпт")).resolves.toBe(false);
  });
});
