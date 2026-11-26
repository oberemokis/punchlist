import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { pageKey } from "../src/page-key.ts";

function keyOf(url: string, significantParameters: readonly string[] = []): string {
  const result = pageKey(url, { significantParameters });
  if (!result.ok) {
    throw new Error(`pageKey failed: ${result.reason}`);
  }
  return result.key;
}

describe("pageKey", () => {
  it.each([
    ["origin and path", "https://shop.test/orders?page=2#top", "https://shop.test/orders"],
    [
      "a hash route as path",
      "https://shop.test/app#/orders/15?tab=items",
      "https://shop.test/app#/orders/15",
    ],
    ["a hashbang route", "https://shop.test/#!/cart", "https://shop.test/#!/cart"],
    ["no credentials", "https://ann:pw@shop.test/a", "https://shop.test/a"],
  ])("keeps %s", (_name, url, key) => {
    expect(keyOf(url)).toBe(key);
  });

  it("gives one key whatever the case of percent escapes", () => {
    expect(keyOf("https://shop.test/caf%c3%a9#/r%c3%a9sum%c3%a9")).toBe(
      keyOf("https://shop.test/café#/résumé"),
    );
  });

  it("keeps significant parameters sorted, from the query and the hash route", () => {
    expect(
      keyOf("https://shop.test/list?view=grid&tab=open&page=3#/x?filter=new", [
        "view",
        "tab",
        "filter",
      ]),
    ).toBe("https://shop.test/list#/x?filter=new&tab=open&view=grid");
  });

  it("sorts repeated parameters by value", () => {
    expect(keyOf("https://shop.test/?tag=b&tag=a", ["tag"])).toBe("https://shop.test/?tag=a&tag=b");
  });

  it("does not depend on the order of parameters", () => {
    expect(keyOf("https://shop.test/?a=1&b=2", ["a", "b"])).toBe(
      keyOf("https://shop.test/?b=2&a=1", ["a", "b"]),
    );
  });

  it("never stores a secret, even a significant one", () => {
    const key = keyOf("https://shop.test/u/ann@example.com?token=abc123", ["token"]);

    expect(key).not.toContain("abc123");
    expect(key).not.toContain("ann@example.com");
    expect(key).toBe("https://shop.test/u/[email]?token=%5Bredacted%5D");
  });

  it("never stores a parameter that the site marks secret, even a significant one", () => {
    const result = pageKey("https://shop.test/?voucher=abc123", {
      significantParameters: ["voucher"],
      redaction: { extraParameters: ["voucher"] },
    });

    expect(result).toEqual({ ok: true, key: "https://shop.test/?voucher=%5Bredacted%5D" });
  });

  it("passes on the redaction failure", () => {
    expect(pageKey("not a url")).toEqual({ ok: false, reason: "invalid-url" });
    expect(pageKey("ftp://shop.test/")).toEqual({ ok: false, reason: "unsupported-scheme" });
  });

  it("ignores everything but origin, path and significant parameters", () => {
    fc.assert(
      fc.property(fc.webUrl({ withQueryParameters: true, withFragments: true }), (url) => {
        const key = keyOf(url);

        expect(key.startsWith(new URL(url).origin)).toBe(true);
        expect(key).not.toContain("?");
      }),
    );
  });
});
