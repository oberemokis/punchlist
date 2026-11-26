import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Item } from "../src/item.ts";
import { applyItemChange, type ItemChange } from "../src/item-change.ts";
import {
  emptyItems,
  ITEMS_VERSION,
  parseStoredItems,
  type StoredItems,
} from "../src/stored-items.ts";
import { item, itemInput } from "./records.ts";

const ORDERS = "https://shop.test/orders";
const CART = "https://shop.test/cart";
const LATER = "2026-11-27T09:00:00.000Z";

function stored(items: Record<string, readonly Item[]>): StoredItems {
  return { version: ITEMS_VERSION, items };
}

function save(pageKey: string, id: string, comment = "Сделать кнопку шире"): ItemChange {
  return { type: "item:save", pageKey, item: itemInput(id, comment), createdAt: LATER };
}

describe("applyItemChange", () => {
  it("numbers a new item after the highest number of its page", () => {
    const before = stored({ [ORDERS]: [item("a", 1), item("b", 4)], [CART]: [item("c", 9)] });

    expect(applyItemChange(before, save(ORDERS, "d")).items[ORDERS]).toEqual([
      item("a", 1),
      item("b", 4),
      { ...itemInput("d"), number: 5, createdAt: LATER },
    ]);
  });

  it("numbers the first item of a page 1", () => {
    expect(applyItemChange(emptyItems(), save(ORDERS, "a")).items).toEqual({
      [ORDERS]: [{ ...itemInput("a"), number: 1, createdAt: LATER }],
    });
  });

  it("edits an item in place and keeps its number and time", () => {
    const before = stored({ [ORDERS]: [item("a", 1), item("b", 2)] });

    expect(applyItemChange(before, save(ORDERS, "a", "Убрать")).items[ORDERS]).toEqual([
      { ...item("a", 1), comment: "Убрать" },
      item("b", 2),
    ]);
  });

  it("moves an item saved under another page, numbers it there and keeps its time", () => {
    const before = stored({ [ORDERS]: [item("a", 1)], [CART]: [item("b", 1)] });

    expect(applyItemChange(before, save(CART, "a")).items).toEqual({
      [CART]: [item("b", 1), { ...item("a", 1), number: 2 }],
    });
  });

  it("deletes an item and drops a page left empty", () => {
    const before = stored({ [ORDERS]: [item("a", 1), item("b", 2)], [CART]: [item("c", 1)] });
    const deleted = applyItemChange(before, { type: "item:delete", pageKey: CART, id: "c" });

    expect(
      applyItemChange(deleted, { type: "item:delete", pageKey: ORDERS, id: "a" }).items,
    ).toEqual({
      [ORDERS]: [item("b", 2)],
    });
  });

  it("deletes an item by its id even when the request names another page", () => {
    const before = stored({ [ORDERS]: [item("a", 1), item("b", 2)] });

    expect(applyItemChange(before, { type: "item:delete", pageKey: CART, id: "a" }).items).toEqual({
      [ORDERS]: [item("b", 2)],
    });
  });

  it("leaves the items alone when no item has the deleted id", () => {
    const before = stored({ [ORDERS]: [item("a", 1)] });

    expect(applyItemChange(before, { type: "item:delete", pageKey: ORDERS, id: "z" })).toEqual(
      before,
    );
  });

  it("clears one page or everything", () => {
    const before = stored({ [ORDERS]: [item("a", 1)], [CART]: [item("b", 1)] });

    expect(
      applyItemChange(before, { type: "items:clear", scope: "page", pageKey: ORDERS }).items,
    ).toEqual({
      [CART]: [item("b", 1)],
    });
    expect(applyItemChange(before, { type: "items:clear", scope: "all" })).toEqual(emptyItems());
  });

  it("keeps a page key such as __proto__ as the store's own data", () => {
    const after = applyItemChange(emptyItems(), save("__proto__", "a"));

    expect(Object.hasOwn(after.items, "__proto__")).toBe(true);
    expect(parseStoredItems(after)).toEqual({ ok: true, value: after });
  });

  it("never changes the store it was given", () => {
    const before = stored({ [ORDERS]: [item("a", 1)] });
    const copy = structuredClone(before);

    applyItemChange(before, save(ORDERS, "a", "Убрать"));
    applyItemChange(before, save(CART, "a"));
    applyItemChange(before, { type: "items:clear", scope: "all" });

    expect(before).toEqual(copy);
  });

  it("always leaves a store that parses: unique ids, unique numbers per page, no empty page", () => {
    const pageKey = fc.constantFrom(ORDERS, CART, "__proto__");
    const id = fc.constantFrom("a", "b", "c", "d");
    const change: fc.Arbitrary<ItemChange> = fc.oneof(
      fc.record({ pageKey, id }).map(({ pageKey: page, id: itemId }) => save(page, itemId)),
      fc.record({ type: fc.constant("item:delete"), pageKey, id }),
      fc.record({ type: fc.constant("items:clear"), scope: fc.constant("page"), pageKey }),
      fc.constant({ type: "items:clear", scope: "all" } as const),
    );

    fc.assert(
      fc.property(fc.array(change, { maxLength: 30 }), (changes) => {
        const after = changes.reduce(applyItemChange, emptyItems());

        expect(parseStoredItems(after)).toEqual({ ok: true, value: after });
      }),
    );
  });

  it("never renumbers an item that stays on its page", () => {
    const id = fc.constantFrom("a", "b", "c", "d");
    const change: fc.Arbitrary<ItemChange> = fc.oneof(
      id.map((itemId) => save(ORDERS, itemId)),
      id.map((itemId): ItemChange => ({ type: "item:delete", pageKey: ORDERS, id: itemId })),
    );

    fc.assert(
      fc.property(fc.array(change, { maxLength: 30 }), (changes) => {
        let current = emptyItems();

        for (const next of changes) {
          const before = new Map(
            (current.items[ORDERS] ?? []).map((entry) => [entry.id, entry.number]),
          );

          current = applyItemChange(current, next);

          for (const entry of current.items[ORDERS] ?? []) {
            const previous = before.get(entry.id);
            if (previous !== undefined) expect(entry.number).toBe(previous);
          }
        }
      }),
    );
  });
});
