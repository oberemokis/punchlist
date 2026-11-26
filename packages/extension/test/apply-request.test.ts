import {
  backupKey,
  emptyItems,
  ITEMS_KEY,
  ITEMS_VERSION,
  type BackgroundRequest,
  type Item,
} from "@punchlist/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { applyRequest, type ItemStorage } from "../src/background/apply-request.ts";
import { RECORD } from "./record-fixture.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

const NOW = new Date("2026-11-26T10:00:00.000Z");
const PAGE = RECORD.url;

function memoryStorage(initial: Record<string, unknown> = {}): ItemStorage & {
  readonly data: Record<string, unknown>;
} {
  const data: Record<string, unknown> = { ...initial };

  return {
    data,
    get: async (key) => (Object.hasOwn(data, key) ? { [key]: data[key] } : {}),
    set: async (items) => {
      Object.assign(data, items);
    },
  };
}

function saveOf(id: string, comment: string): BackgroundRequest {
  return { type: "item:save", pageKey: PAGE, item: { id, comment, elements: [RECORD] } };
}

const ORIGINAL: Item = {
  id: "a",
  number: 1,
  createdAt: NOW.toISOString(),
  comment: "Один",
  elements: [RECORD],
};

function editOf(comment: string, expected = ORIGINAL): BackgroundRequest {
  return {
    type: "item:save",
    pageKey: PAGE,
    item: { id: expected.id, comment, elements: [RECORD] },
    expected,
  };
}

describe("applyRequest", () => {
  it("writes a new item with its number and the time it was saved", async () => {
    const storage = memoryStorage();

    await expect(applyRequest({ request: saveOf("a", "Синяя"), storage, now: NOW })).resolves.toBe(
      true,
    );
    expect(storage.data[ITEMS_KEY]).toEqual({
      version: ITEMS_VERSION,
      items: {
        [PAGE]: [
          {
            id: "a",
            comment: "Синяя",
            elements: [RECORD],
            number: 1,
            createdAt: NOW.toISOString(),
          },
        ],
      },
    });
  });

  it("deletes an item and clears a page on request", async () => {
    const storage = memoryStorage();
    await applyRequest({ request: saveOf("a", "Один"), storage, now: NOW });
    await applyRequest({ request: saveOf("b", "Два"), storage, now: NOW });

    await applyRequest({
      request: { type: "item:delete", pageKey: PAGE, id: "a", expected: ORIGINAL },
      storage,
      now: NOW,
    });
    expect(storage.data[ITEMS_KEY]).toMatchObject({
      items: { [PAGE]: [{ id: "b", number: 2 }] },
    });

    await applyRequest({
      request: { type: "items:clear", scope: "page", pageKey: PAGE },
      storage,
      now: NOW,
    });
    expect(storage.data[ITEMS_KEY]).toEqual(emptyItems());
  });

  it("rejects a second tab's stale edit or delete and acknowledges an identical retry", async () => {
    const storage = memoryStorage({
      [ITEMS_KEY]: { version: ITEMS_VERSION, items: { [PAGE]: [ORIGINAL] } },
    });
    const written = editOf("Первый ответ");
    const save = (request: BackgroundRequest) => applyRequest({ request, storage, now: NOW });

    await expect(save(written)).resolves.toBe(true);
    const set = vi.spyOn(storage, "set");
    await expect(save(written)).resolves.toBe(true);
    await expect(save(editOf("Второй ответ"))).resolves.toBe(false);
    await expect(
      save({ type: "item:delete", pageKey: PAGE, id: "a", expected: ORIGINAL }),
    ).resolves.toBe(false);
    expect(set).not.toHaveBeenCalled();
    expect(storage.data[ITEMS_KEY]).toMatchObject({
      items: { [PAGE]: [{ id: "a", comment: "Первый ответ" }] },
    });
  });

  it("persists an element-only edit and rejects edits or deletes based on the old selection", async () => {
    const storage = memoryStorage({
      [ITEMS_KEY]: { version: ITEMS_VERSION, items: { [PAGE]: [ORIGINAL] } },
    });
    const elements = [{ ...RECORD, selector: "button.confirm" }];
    const save = (request: BackgroundRequest) => applyRequest({ request, storage, now: NOW });

    await expect(
      save({
        type: "item:save",
        pageKey: PAGE,
        item: { ...ORIGINAL, elements },
        expected: ORIGINAL,
      }),
    ).resolves.toBe(true);
    await expect(save(editOf("Старый черновик"))).resolves.toBe(false);
    await expect(
      save({ type: "item:delete", pageKey: PAGE, id: ORIGINAL.id, expected: ORIGINAL }),
    ).resolves.toBe(false);
    expect(storage.data[ITEMS_KEY]).toEqual({
      version: ITEMS_VERSION,
      items: { [PAGE]: [{ ...ORIGINAL, elements }] },
    });
  });

  it("does not recreate a deleted item when its old edit is saved", async () => {
    const storage = memoryStorage({
      [ITEMS_KEY]: { version: ITEMS_VERSION, items: { [PAGE]: [ORIGINAL] } },
    });
    await expect(
      applyRequest({
        request: { type: "item:delete", pageKey: PAGE, id: "a", expected: ORIGINAL },
        storage,
        now: NOW,
      }),
    ).resolves.toBe(true);

    await expect(
      applyRequest({ request: editOf("Старый черновик"), storage, now: NOW }),
    ).resolves.toBe(false);
    expect(storage.data[ITEMS_KEY]).toEqual(emptyItems());
  });

  it("cannot move the same item id to another page", async () => {
    const base = { version: ITEMS_VERSION, items: { [PAGE]: [ORIGINAL] } };
    const storage = memoryStorage({ [ITEMS_KEY]: base });
    const request: BackgroundRequest = {
      type: "item:save",
      pageKey: "https://shop.test/another",
      item: ORIGINAL,
      expected: ORIGINAL,
    };
    await expect(applyRequest({ request, storage, now: NOW })).resolves.toBe(false);
    expect(storage.data[ITEMS_KEY]).toEqual(base);
  });

  it("never overwrites items written by a newer version", async () => {
    const newer = { version: ITEMS_VERSION + 1, items: {} };
    const storage = memoryStorage({ [ITEMS_KEY]: newer });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(applyRequest({ request: saveOf("a", "Синяя"), storage, now: NOW })).resolves.toBe(
      false,
    );
    expect(storage.data).toEqual({ [ITEMS_KEY]: newer });
  });

  it("keeps unreadable items under a backup key and starts empty (P-STORE-2)", async () => {
    const broken = { version: ITEMS_VERSION, items: "nope" };
    const storage = memoryStorage({ [ITEMS_KEY]: broken });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(applyRequest({ request: saveOf("a", "Синяя"), storage, now: NOW })).resolves.toBe(
      true,
    );
    expect(storage.data[backupKey(ITEMS_KEY, NOW)]).toEqual(broken);
    expect(storage.data[ITEMS_KEY]).toMatchObject({ items: { [PAGE]: [{ id: "a", number: 1 }] } });
  });

  it("leaves the unreadable items in place when the backup fails", async () => {
    const broken = { version: ITEMS_VERSION, items: "nope" };
    const storage = memoryStorage({ [ITEMS_KEY]: broken });
    const set = vi.spyOn(storage, "set").mockRejectedValueOnce(new Error("backup failed"));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(
      applyRequest({ request: saveOf("a", "Синяя"), storage, now: NOW }),
    ).rejects.toThrow("backup failed");
    expect(set.mock.calls).toEqual([[{ [backupKey(ITEMS_KEY, NOW)]: broken }]]);
    expect(storage.data).toEqual({ [ITEMS_KEY]: broken });
  });

  it("awaits the backup and leaves both copies intact when writing the replacement fails", async () => {
    const broken = { version: ITEMS_VERSION, items: "nope" };
    const storage = memoryStorage({ [ITEMS_KEY]: broken });
    const backup = Promise.withResolvers<void>();
    const key = backupKey(ITEMS_KEY, NOW);
    const set = vi
      .spyOn(storage, "set")
      .mockImplementationOnce(async (values) => {
        await backup.promise;
        Object.assign(storage.data, values);
      })
      .mockRejectedValueOnce(new Error("replacement failed"));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const saving = applyRequest({ request: saveOf("a", "Синяя"), storage, now: NOW });
    await vi.waitFor(() => expect(set.mock.calls).toEqual([[{ [key]: broken }]]));
    expect(storage.data).toEqual({ [ITEMS_KEY]: broken });

    backup.resolve();
    await expect(saving).rejects.toThrow("replacement failed");
    expect(storage.data).toEqual({ [ITEMS_KEY]: broken, [key]: broken });
  });

  it("refuses a screenshot request, which is not an item change", async () => {
    const storage = memoryStorage();

    await expect(
      applyRequest({
        request: { type: "shot:request", rect: { x: 0, y: 0, width: 1, height: 1 } },
        storage,
        now: NOW,
      }),
    ).resolves.toBe(false);
    expect(storage.data).toEqual({});
  });
});
