// Keys in the extension's storage (docs/architecture.md, Storage). Every key starts with the
// prefix, so a backup or a later key never collides with another extension's data in exports.
const PREFIX = "punchlist:";

// StoredItems in storage.local, written by the background only.
export const ITEMS_KEY = `${PREFIX}items`;

// StoredSites in storage.local, written by the options page only.
export const SITES_KEY = `${PREFIX}sites`;

// StoredTemplates in storage.local. Two contexts write it: the options page and whoever carries
// out the overlay's template edits (the background, or the userscript). That is safe only while
// both take TEMPLATES_LOCK around every read-modify-write.
export const TEMPLATES_KEY = `${PREFIX}templates`;

// The Web Lock every writer of the templates holds.
export const TEMPLATES_LOCK = TEMPLATES_KEY;

// Ids of the tabs where Punchlist is on, in storage.session.
export const TABS_KEY = `${PREFIX}tabs`;

export type BackedUpKey = typeof ITEMS_KEY | typeof SITES_KEY;

// One screenshot, stored apart from the items that point at it (P-STORE-3).
export function shotKey(shotId: string): string {
  return `${PREFIX}shots:${shotId}`;
}

// Where an unreadable value goes before the store starts empty (P-STORE-2). The source key is part
// of the name, so items and settings that fail in the same millisecond do not overwrite each other.
export function backupKey(source: BackedUpKey, at: Date): string {
  return `${PREFIX}backup:${source.slice(PREFIX.length)}:${at.toISOString()}`;
}
