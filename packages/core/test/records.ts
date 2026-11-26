import fc from "fast-check";

import type { ElementRecord } from "../src/element-record.ts";
import type { Item, ItemInput } from "../src/item.ts";

export function elementRecord(overrides: Partial<ElementRecord> = {}): ElementRecord {
  return {
    url: "https://shop.test/orders",
    pageTitle: "Заказы",
    breadcrumbs: ["Магазин", "Заказы"],
    tag: "button",
    text: "Оплатить",
    components: ["OrdersView", "OrdersTable", "UiButton"],
    selector: '[data-testid="pay"]',
    testId: "pay",
    rect: { x: 840, y: 212, width: 120, height: 32 },
    viewport: { width: 1280, height: 900 },
    fingerprint: '["button","Оплатить",["OrdersView","OrdersTable","UiButton"]]',
    ...overrides,
  };
}

export function itemInput(id: string, comment = "Сделать кнопку шире"): ItemInput {
  return { id, comment, elements: [elementRecord()] };
}

export function item(id: string, number: number): Item {
  return { ...itemInput(id), number, createdAt: "2026-11-26T10:00:00.000Z" };
}

const nonBlank = fc.string({ minLength: 1 }).filter((text) => text.trim() !== "");
const size = fc.integer({ min: 0, max: 4000 });
const coordinate = fc.integer({ min: -4000, max: 4000 });

export const elementRecordArbitrary: fc.Arbitrary<ElementRecord> = fc.record(
  {
    url: nonBlank,
    pageTitle: fc.string(),
    breadcrumbs: fc.array(fc.string(), { maxLength: 4 }),
    tag: nonBlank,
    text: fc.string(),
    components: fc.array(fc.string(), { maxLength: 4 }),
    selector: nonBlank,
    testId: nonBlank,
    rect: fc.record({ x: coordinate, y: coordinate, width: size, height: size }),
    viewport: fc.record({ width: size, height: size }),
    fingerprint: fc.string(),
    screenshotId: nonBlank,
  },
  {
    requiredKeys: [
      "url",
      "pageTitle",
      "breadcrumbs",
      "tag",
      "text",
      "components",
      "selector",
      "rect",
      "viewport",
      "fingerprint",
    ],
  },
);

export function itemInputArbitrary(id: fc.Arbitrary<string>): fc.Arbitrary<ItemInput> {
  return fc.record({
    id,
    comment: nonBlank,
    elements: fc.array(elementRecordArbitrary, { minLength: 1, maxLength: 3 }),
  });
}
