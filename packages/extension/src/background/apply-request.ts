import {
  applyItemChange,
  backupKey,
  emptyItems,
  ITEMS_KEY,
  parseStoredItems,
  type BackgroundRequest,
  type ItemInput,
  type ItemChange,
  type StoredItems,
} from "@punchlist/core";

// The part of storage.local the writer needs; tests pass an in-memory fake.
export interface ItemStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export interface ItemWrite {
  readonly request: BackgroundRequest;
  readonly storage: ItemStorage;
  readonly now: Date;
}

function changeOf(request: BackgroundRequest, now: Date): ItemChange | null {
  switch (request.type) {
    case "item:save":
      return { ...request, createdAt: now.toISOString() };
    case "item:delete":
    case "items:clear":
      return request;
    case "shot:request":
    case "options:open":
    case "template:save":
    case "template:delete":
      return null;
  }
}

function sameContent(left: ItemInput, right: ItemInput): boolean {
  return (
    left.comment === right.comment &&
    JSON.stringify(left.elements) === JSON.stringify(right.elements)
  );
}

// Compare inside the writer lock, against the version the user actually opened.
// A retry whose first write succeeded needs no second write.
function writeDecision(
  stored: StoredItems,
  change: ItemChange,
): "write" | "unchanged" | "conflict" {
  if (change.type === "items:clear") return "write";

  const id = change.type === "item:save" ? change.item.id : change.id;
  const entry = Object.entries(stored.items).find(([, items]) =>
    items.some((item) => item.id === id),
  );
  const current = entry?.[1].find((item) => item.id === id);
  if (current === undefined) {
    if (change.type === "item:delete") return "unchanged";
    return change.expected === undefined ? "write" : "conflict";
  }

  if (entry?.[0] !== change.pageKey) return "conflict";
  if (
    change.type === "item:save" &&
    (change.expected === undefined || change.expected.createdAt === current.createdAt) &&
    sameContent(current, change.item)
  )
    return "unchanged";

  const expected = change.expected;
  return expected !== undefined &&
    expected.createdAt === current.createdAt &&
    expected.number === current.number &&
    sameContent(current, expected)
    ? "write"
    : "conflict";
}

// Reads the stored items, applies one change and writes them back; resolves with whether the
// change was written. The caller runs writes one at a time. Items written by a newer version are
// never overwritten. A value that cannot be read is kept under a backup key and the store starts
// empty (P-STORE-2).
export async function applyRequest({ request, storage, now }: ItemWrite): Promise<boolean> {
  const change = changeOf(request, now);
  if (change === null) return false;

  const raw = (await storage.get(ITEMS_KEY))[ITEMS_KEY];
  const parsed = parseStoredItems(raw);
  let base: StoredItems;

  if (parsed.ok) {
    base = parsed.value;
  } else if (parsed.reason === "newer") {
    console.warn("Punchlist: the items were written by a newer version", parsed.version);
    return false;
  } else {
    console.warn("Punchlist: the stored items cannot be read; keeping a backup", parsed.path);
    await storage.set({ [backupKey(ITEMS_KEY, now)]: raw });
    base = emptyItems();
  }

  const decision = writeDecision(base, change);
  if (decision !== "write") return decision === "unchanged";

  await storage.set({ [ITEMS_KEY]: applyItemChange(base, change) });
  return true;
}
