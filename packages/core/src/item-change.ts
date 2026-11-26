import { assertNever } from "./assert-never.ts";
import type { BackgroundRequest } from "./background-request.ts";
import type { Item } from "./item.ts";
import type { StoredItems } from "./stored-items.ts";

type SaveRequest = Extract<BackgroundRequest, { readonly type: "item:save" }>;

// A request that changes items; a save also carries the time the background received it.
export type ItemChange =
  | (SaveRequest & { readonly createdAt: string })
  | Extract<BackgroundRequest, { readonly type: "item:delete" | "items:clear" }>;

type Pages = Readonly<Record<string, readonly Item[]>>;

function withPage(pages: Pages, pageKey: string, items: readonly Item[]): Pages {
  // fromEntries keeps a page key such as "__proto__" an own property instead of a prototype.
  const others = Object.entries(pages).filter(([key]) => key !== pageKey);

  return Object.fromEntries(items.length === 0 ? others : [...others, [pageKey, items]]);
}

function pageOf(pages: Pages, pageKey: string): readonly Item[] {
  return Object.hasOwn(pages, pageKey) ? (pages[pageKey] ?? []) : [];
}

function findItem(pages: Pages, id: string): Item | undefined {
  for (const items of Object.values(pages)) {
    const found = items.find((item) => item.id === id);

    if (found !== undefined) return found;
  }

  return undefined;
}

// Ids are unique across the whole store, so an item is found by its id on whatever page it is.
function withoutItem(pages: Pages, id: string): Pages {
  const owner = Object.entries(pages).find(([, items]) => items.some((item) => item.id === id));

  if (owner === undefined) {
    return pages;
  }

  const [pageKey, items] = owner;

  return withPage(
    pages,
    pageKey,
    items.filter((item) => item.id !== id),
  );
}

// Editing keeps the number and the time; a new item takes the next number of its page, so badges
// of the other items never change (P-MARK-1). An item saved under another page moves there, takes
// the next number of that page and keeps its creation time.
function saved(pages: Pages, change: SaveRequest & { readonly createdAt: string }): Pages {
  const { pageKey, item, createdAt } = change;
  const page = pageOf(pages, pageKey);
  const index = page.findIndex((existing) => existing.id === item.id);
  const existing = page[index];

  if (existing !== undefined) {
    const edited = { ...item, number: existing.number, createdAt: existing.createdAt };

    return withPage(pages, pageKey, page.with(index, edited));
  }

  const moved = findItem(pages, item.id);
  const rest = withoutItem(pages, item.id);
  const target = pageOf(rest, pageKey);
  const number = Math.max(0, ...target.map((entry) => entry.number)) + 1;

  return withPage(rest, pageKey, [
    ...target,
    { ...item, number, createdAt: moved?.createdAt ?? createdAt },
  ]);
}

// Returns the new store; the input is never changed, so a failed write leaves the old value intact.
export function applyItemChange(stored: StoredItems, change: ItemChange): StoredItems {
  switch (change.type) {
    case "item:save":
      return { ...stored, items: saved(stored.items, change) };
    case "item:delete":
      return { ...stored, items: withoutItem(stored.items, change.id) };
    case "items:clear":
      return change.scope === "all"
        ? { ...stored, items: {} }
        : { ...stored, items: withPage(stored.items, change.pageKey, []) };
    default:
      return assertNever(change, "item change");
  }
}
