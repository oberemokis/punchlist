import { describe, expect, it } from "vitest";

import { backupKey, ITEMS_KEY, shotKey, SITES_KEY, TABS_KEY } from "../src/storage-keys.ts";

describe("storage keys", () => {
  it("puts every key under the punchlist prefix", () => {
    expect([ITEMS_KEY, SITES_KEY, TABS_KEY, shotKey("s1")]).toEqual([
      "punchlist:items",
      "punchlist:sites",
      "punchlist:tabs",
      "punchlist:shots:s1",
    ]);
  });

  it("names a backup by its source and the time, so two sources never collide", () => {
    const at = new Date("2026-11-26T10:00:00.000Z");

    expect(backupKey(ITEMS_KEY, at)).toBe("punchlist:backup:items:2026-11-26T10:00:00.000Z");
    expect(backupKey(SITES_KEY, at)).toBe("punchlist:backup:sites:2026-11-26T10:00:00.000Z");
  });
});
