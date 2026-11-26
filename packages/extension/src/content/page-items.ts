import {
  emptyItems,
  pageKey,
  parseStoredItems,
  redactUrl,
  type Item,
  type StoredItems,
} from "@punchlist/core";

// The stored items as the overlay reads them. Only the background writes them and keeps a backup
// of a value it cannot read (P-STORE-2), so the overlay just shows nothing in that case.
export function storedItemsOf(value: unknown): StoredItems {
  const parsed = parseStoredItems(value);
  if (parsed.ok) return parsed.value;

  console.warn("Punchlist: the stored items cannot be read", parsed.reason);
  return emptyItems();
}

export interface PageLocation {
  readonly key: string | null;
  readonly address: string;
  // Memory only: even a change to a redacted query invalidates the open UI.
  readonly route: string;
}

function hashRoute(url: URL): string {
  return /^#!?\/[^#]*/u.exec(url.hash)?.[0] ?? "";
}

function addressOf(url: URL): string {
  return `${url.origin}${url.pathname}${url.search}${hashRoute(url)}`;
}

export function pageOf(url: string): PageLocation {
  const redacted = redactUrl(url);
  const key = pageKey(url);
  if (!redacted.ok || !key.ok) return { key: null, address: "", route: url };

  const raw = new URL(url);
  const route = addressOf(raw);
  const address = addressOf(new URL(redacted.url));
  // A changed address can identify a different account or record once redacted.
  const ambiguous =
    address !== route ||
    raw.username !== "" ||
    raw.password !== "" ||
    /(?:\[|%5b)(?:email|jwt|card|redacted)(?:\]|%5d)/iu.test(address);
  return { key: ambiguous ? null : key.key, address, route };
}

// The items of the page at this address, in the order of their numbers (P-MARK-4).
export function pageItemsOf(stored: StoredItems, { key, address }: PageLocation): readonly Item[] {
  if (key === null || !Object.hasOwn(stored.items, key)) return [];

  const items = stored.items[key] ?? [];
  return items
    .filter((item) => {
      const url = item.elements[0]?.url;
      if (url === undefined) return false;

      try {
        return addressOf(new URL(url)) === address;
      } catch {
        return false;
      }
    })
    .sort((left, right) => left.number - right.number);
}
