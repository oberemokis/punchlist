import { ITEMS_KEY, ITEMS_VERSION, TEMPLATES_KEY } from "@punchlist/core";
import { describe, expect, it, vi } from "vitest";

import { createGmPorts, type GmApi } from "../src/userscript/gm-ports.ts";
import { STORED_RECORD } from "./overlay-harness.ts";

const PAGE = "https://shop.test/orders";
const NOW = new Date("2026-11-30T10:00:00.000Z");

interface FakeGm extends GmApi {
  readonly data: Map<string, unknown>;
  // Simulates another tab writing a value.
  writeFromOtherTab(key: string, value: unknown): void;
  readonly clipboard: string[];
}

function fakeGm(options: { clipboardFails?: boolean } = {}): FakeGm {
  const data = new Map<string, unknown>();
  const listeners = new Map<
    number,
    { key: string; listener: Parameters<GmApi["addValueChangeListener"]>[1] }
  >();
  let nextId = 1;
  const clipboard: string[] = [];

  return {
    data,
    clipboard,
    getValue: (key) => data.get(key),
    setValue(key, value) {
      const old = data.get(key);
      data.set(key, value);
      // A manager may report this tab's own write too; the ports must not pass it on twice.
      for (const entry of listeners.values()) {
        if (entry.key === key) entry.listener(key, old, value, false);
      }
    },
    addValueChangeListener(key, listener) {
      const id = nextId++;
      listeners.set(id, { key, listener });
      return id;
    },
    removeValueChangeListener: (id) => void listeners.delete(id as number),
    setClipboard(text) {
      if (options.clipboardFails === true) throw new Error("refused");
      clipboard.push(text);
    },
    writeFromOtherTab(key, value) {
      const old = data.get(key);
      data.set(key, value);
      for (const entry of listeners.values()) {
        if (entry.key === key) entry.listener(key, old, value, true);
      }
    },
  };
}

function portsOf(gm: GmApi, navigatorOverride: Partial<Navigator> = {}) {
  return createGmPorts({
    gm,
    navigator: { ...navigatorOverride } as Navigator,
    crypto,
    now: () => NOW,
  });
}

const SAVE = {
  type: "item:save",
  pageKey: PAGE,
  item: { id: "a", comment: "Текст", elements: [STORED_RECORD] },
} as const;

describe("the userscript ports", () => {
  it("writes an item into the manager's storage and tells this tab's watcher once", async () => {
    const gm = fakeGm();
    const ports = portsOf(gm);
    const seen: unknown[] = [];
    ports.watchItems((value) => seen.push(value));

    await expect(ports.send(SAVE)).resolves.toBe(true);

    const stored = gm.data.get(ITEMS_KEY);
    expect(stored).toMatchObject({
      version: ITEMS_VERSION,
      items: { [PAGE]: [{ id: "a", number: 1, comment: "Текст" }] },
    });
    expect(seen).toEqual([stored]);
    await expect(ports.loadItems()).resolves.toBe(stored);
  });

  it("passes on a change another tab made, and stops after the watcher is removed", () => {
    const gm = fakeGm();
    const ports = portsOf(gm);
    const seen: unknown[] = [];
    const stop = ports.watchTemplates((value) => seen.push(value));

    gm.writeFromOtherTab(TEMPLATES_KEY, "one");
    stop();
    gm.writeFromOtherTab(TEMPLATES_KEY, "two");

    expect(seen).toEqual(["one"]);
  });

  it("has no options page to open and drops a request it cannot carry out", async () => {
    const ports = portsOf(fakeGm());

    await expect(ports.send({ type: "options:open" })).resolves.toBe(false);
  });

  it("serializes writes with a Web Lock when the page has one", async () => {
    const request = vi.fn((_name: string, callback: () => Promise<boolean>) => callback());
    const ports = portsOf(fakeGm(), { locks: { request } as unknown as LockManager });

    await ports.send(SAVE);

    expect(request).toHaveBeenCalledWith(
      ITEMS_KEY,
      { signal: expect.any(AbortSignal) },
      expect.any(Function),
    );
  });

  it("writes a template under its own lock and tells this tab's template watcher", async () => {
    const gm = fakeGm();
    const locks: string[] = [];
    const ports = portsOf(gm, {
      locks: {
        request: (name: string, _options: unknown, callback: () => Promise<unknown>) => {
          locks.push(name);
          return callback();
        },
      },
    } as unknown as Partial<Navigator>);
    const seen: unknown[] = [];
    ports.watchTemplates((value) => seen.push(value));
    const template = { id: "t", name: "Мой", body: "{task}\\n{prompt}" };

    await expect(ports.send({ type: "template:save", template })).resolves.toBe(true);
    await expect(
      ports.send({ type: "template:save", template: { ...template, name: "Чужой" } }),
    ).resolves.toBe(false);

    const stored = { version: 1, templates: [template] };
    expect(gm.data.get(TEMPLATES_KEY)).toEqual(stored);
    expect(gm.data.has(ITEMS_KEY)).toBe(false);
    expect(locks).toEqual([TEMPLATES_KEY, TEMPLATES_KEY]);
    expect(seen).toEqual([stored]);
  });

  it("keeps this tab's writes in order when the page has no Web Lock", async () => {
    const gm = fakeGm();
    const ports = portsOf(gm);
    const second = { ...SAVE, item: { ...SAVE.item, id: "b", comment: "Второй" } };

    const results = await Promise.all([ports.send(SAVE), ports.send(second)]);

    expect(results).toEqual([true, true]);
    expect(gm.data.get(ITEMS_KEY)).toMatchObject({
      items: {
        [PAGE]: [
          { id: "a", number: 1 },
          { id: "b", number: 2 },
        ],
      },
    });
  });

  it("still saves when a watcher throws, and tells the others", async () => {
    const gm = fakeGm();
    const ports = portsOf(gm);
    const seen: unknown[] = [];
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    ports.watchItems(() => {
      throw new Error("broken");
    });
    ports.watchItems((value) => seen.push(value));

    await expect(ports.send(SAVE)).resolves.toBe(true);

    expect(seen).toHaveLength(1);
  });

  it("waits for a manager that answers with promises", async () => {
    const gm = fakeGm();
    const sync = gm.getValue;
    const setSync = gm.setValue;
    gm.getValue = (key) => Promise.resolve(sync(key));
    gm.setValue = (key, value) => Promise.resolve(setSync(key, value));
    const ports = portsOf(gm);

    await expect(ports.send(SAVE)).resolves.toBe(true);
    await expect(ports.send({ ...SAVE, item: { ...SAVE.item, id: "b" } })).resolves.toBe(true);

    expect(gm.data.get(ITEMS_KEY)).toMatchObject({
      items: { [PAGE]: [{ id: "a" }, { id: "b" }] },
    });
  });

  it("answers false and does not throw when the storage fails", async () => {
    const gm = fakeGm();
    gm.setValue = () => {
      throw new Error("quota");
    };
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(portsOf(gm).send(SAVE)).resolves.toBe(false);
  });

  it("copies through the manager, and falls back to the page's clipboard", async () => {
    const gm = fakeGm();
    await expect(portsOf(gm).copy("Промпт")).resolves.toBe(true);
    expect(gm.clipboard).toEqual(["Промпт"]);

    const writeText = vi.fn(async () => undefined);
    const refused = portsOf(fakeGm({ clipboardFails: true }), {
      clipboard: { writeText } as unknown as Clipboard,
    });
    await expect(refused.copy("Промпт")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("Промпт");

    await expect(portsOf(fakeGm({ clipboardFails: true })).copy("x")).resolves.toBe(false);
  });

  it("treats a manager that rejects the copy as refused", async () => {
    const gm = fakeGm();
    gm.setClipboard = () => Promise.reject(new Error("refused"));

    await expect(portsOf(gm).copy("x")).resolves.toBe(false);
  });

  it("is always alive and makes ids", () => {
    const ports = portsOf(fakeGm());

    expect(ports.alive()).toBe(true);
    expect(ports.newId()).toMatch(/^[0-9a-f]{32}$/u);
  });
});
