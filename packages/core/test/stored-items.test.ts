import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { parseItem, parseItemInput } from "../src/item.ts";
import { PICK_LIMIT } from "../src/pick-limit.ts";
import { emptyItems, ITEMS_VERSION, parseStoredItems } from "../src/stored-items.ts";
import { elementRecord, item, itemInput, itemInputArbitrary } from "./records.ts";

const PAGE = "https://shop.test/orders";

it("allows thirty elements in one item, as the product says (P-PICK-4)", () => {
  expect(PICK_LIMIT).toBe(30);
});

describe("parseItemInput", () => {
  it("accepts an item and drops keys it does not know", () => {
    const input = { ...itemInput("a"), extra: "<script>" };

    expect(parseItemInput(input)).toEqual({ ok: true, value: itemInput("a") });
  });

  it.each([
    ["a blank comment", { ...itemInput("a"), comment: " \n\t" }, "comment"],
    [
      "a comment of NEL and zero-width characters",
      { ...itemInput("a"), comment: "\u0085\u200b\u2060" },
      "comment",
    ],
    ["a blank id", { ...itemInput(" "), comment: "x" }, "id"],
    ["no elements", { ...itemInput("a"), elements: [] }, "elements"],
    [
      "more elements than a marquee picks",
      {
        ...itemInput("a"),
        elements: Array.from({ length: PICK_LIMIT + 1 }, () => elementRecord()),
      },
      "elements",
    ],
    [
      "an element with a negative width",
      {
        ...itemInput("a"),
        elements: [elementRecord({ rect: { x: 0, y: 0, width: -1, height: 1 } })],
      },
      "elements[0].rect.width",
    ],
    [
      "an element with a blank selector",
      { ...itemInput("a"), elements: [elementRecord(), elementRecord({ selector: "" })] },
      "elements[1].selector",
    ],
    ["a string", "item", ""],
  ])("rejects %s and names the field", (_name, value, path) => {
    expect(parseItemInput(value)).toEqual({ ok: false, path });
  });

  it("accepts exactly as many elements as one pick allows", () => {
    const elements = Array.from({ length: PICK_LIMIT }, () => elementRecord());

    expect(parseItemInput({ ...itemInput("a"), elements })).toEqual({
      ok: true,
      value: { ...itemInput("a"), elements },
    });
  });

  it("keeps every valid input as it was", () => {
    fc.assert(
      fc.property(itemInputArbitrary(fc.constant("a")), (input) => {
        expect(parseItemInput(input)).toEqual({ ok: true, value: input });
      }),
    );
  });
});

describe("parseItem", () => {
  it("accepts an item and drops keys it does not know", () => {
    expect(parseItem({ ...item("a", 1), extra: 1 })).toEqual({ ok: true, value: item("a", 1) });
  });

  it.each([
    ["a zero number", { ...item("a", 1), number: 0 }, "number"],
    ["a fractional number", { ...item("a", 1), number: 1.5 }, "number"],
    ["a number past the safe integers", { ...item("a", 1), number: 2 ** 53 }, "number"],
    ["a time that is not a date", { ...item("a", 1), createdAt: "yesterday" }, "createdAt"],
  ])("rejects %s", (_name, value, path) => {
    expect(parseItem(value)).toEqual({ ok: false, path });
  });
});

describe("parseStoredItems", () => {
  it("treats a missing value as an empty store", () => {
    expect(parseStoredItems(undefined)).toEqual({ ok: true, value: emptyItems() });
  });

  it("reads items of several pages and drops empty pages", () => {
    const stored = {
      version: ITEMS_VERSION,
      items: { [PAGE]: [item("a", 1), item("b", 2)], "https://shop.test/cart": [] },
    };

    expect(parseStoredItems(stored)).toEqual({
      ok: true,
      value: { version: ITEMS_VERSION, items: { [PAGE]: [item("a", 1), item("b", 2)] } },
    });
  });

  it("keeps a __proto__ page key as plain data", () => {
    const raw = JSON.parse(`{"version":1,"items":{"__proto__":[${JSON.stringify(item("a", 1))}]}}`);
    const parsed = parseStoredItems(raw);

    expect(parsed.ok && Object.hasOwn(parsed.value.items, "__proto__")).toBe(true);
    expect(parsed.ok && Object.getPrototypeOf(parsed.value.items)).toBe(Object.prototype);
  });

  it("reports a value from a newer Punchlist apart from a broken one", () => {
    expect(parseStoredItems({ version: 2, items: "anything" })).toEqual({
      ok: false,
      reason: "newer",
      version: 2,
    });
  });

  it.each([
    ["a string", "items", ""],
    ["no version", { items: {} }, "version"],
    ["version zero", { version: 0, items: {} }, "version"],
    ["a fractional version", { version: 1.5, items: {} }, "version"],
    ["items that are a list", { version: 1, items: [] }, "items"],
    ["a page that is not a list", { version: 1, items: { [PAGE]: {} } }, `items["${PAGE}"]`],
    [
      "two items with one number on a page",
      { version: 1, items: { [PAGE]: [item("a", 1), item("b", 1)] } },
      `items["${PAGE}"][1].number`,
    ],
    [
      "one id on two pages",
      { version: 1, items: { [PAGE]: [item("a", 1)], "https://shop.test/cart": [item("a", 1)] } },
      'items["https://shop.test/cart"]',
    ],
    [
      "an item with a blank comment",
      { version: 1, items: { [PAGE]: [{ ...item("a", 1), comment: "" }] } },
      `items["${PAGE}"][0].comment`,
    ],
  ])("rejects %s as invalid", (_name, value, path) => {
    expect(parseStoredItems(value)).toEqual({ ok: false, reason: "invalid", path });
  });
});
