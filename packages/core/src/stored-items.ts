import { type Item, parseItem } from "./item.ts";
import { isRecord } from "./json-shape.ts";
import { failure, type ParseResult, success, within } from "./parse-result.ts";
import { invalid, type StoredResult, versioned } from "./stored-result.ts";

export const ITEMS_VERSION = 1;

// Items of every page, keyed by page key (P-MARK-4), in badge order.
export interface StoredItems {
  readonly version: typeof ITEMS_VERSION;
  readonly items: Readonly<Record<string, readonly Item[]>>;
}

export type StoredItemsResult = StoredResult<StoredItems>;

export function emptyItems(): StoredItems {
  return { version: ITEMS_VERSION, items: {} };
}

function parsePage(value: unknown): ParseResult<readonly Item[]> {
  if (!Array.isArray(value)) {
    return failure("");
  }

  const items: Item[] = [];
  const numbers = new Set<number>();

  for (const [index, entry] of value.entries()) {
    const item = parseItem(entry);
    if (!item.ok) return within(`[${index}]`, item);
    if (numbers.has(item.value.number)) return failure(`[${index}].number`);

    numbers.add(item.value.number);
    items.push(item.value);
  }

  return success(items);
}

function parseItemsV1(value: Readonly<Record<string, unknown>>): ParseResult<StoredItems> {
  if (!isRecord(value["items"])) {
    return failure("items");
  }

  const pages: [string, readonly Item[]][] = [];
  const ids = new Set<string>();

  for (const [key, entry] of Object.entries(value["items"])) {
    const page = parsePage(entry);
    if (!page.ok) return within(`items[${JSON.stringify(key)}]`, page);
    if (page.value.length === 0) continue;

    for (const item of page.value) {
      if (ids.has(item.id)) return failure(`items[${JSON.stringify(key)}]`);
      ids.add(item.id);
    }

    pages.push([key, page.value]);
  }

  // fromEntries defines own properties, so a key such as "__proto__" stays plain data.
  return success({ version: ITEMS_VERSION, items: Object.fromEntries(pages) });
}

// Parses what storage holds under the items key; a missing value is an empty store (P-STORE-2).
export function parseStoredItems(value: unknown): StoredItemsResult {
  if (value === undefined) {
    return { ok: true, value: emptyItems() };
  }

  const checked = versioned(value, ITEMS_VERSION);
  if (!checked.ok) return checked;

  const parsed = parseItemsV1(checked.value);

  return parsed.ok ? parsed : invalid(parsed);
}
