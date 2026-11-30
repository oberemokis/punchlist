import { describe, expect, it } from "vitest";

import { matchesOf, PLACEHOLDER_MATCH, userscriptHeader } from "../src/userscript/header.ts";

const SITES = ["https://staging.example.com/*"];

describe("matchesOf", () => {
  it("splits the build-time list, trims it and drops empty entries", () => {
    expect(matchesOf(" https://a.test/* , ,http://localhost:*/*,")).toEqual([
      "https://a.test/*",
      "http://localhost:*/*",
    ]);
  });

  it("is empty when nothing was given", () => {
    expect(matchesOf(undefined)).toEqual([]);
    expect(matchesOf("  ")).toEqual([]);
  });
});

describe("userscriptHeader", () => {
  it("accepts the placeholder site, which names no real page", () => {
    const header = userscriptHeader({ version: "1.0.0", matches: [PLACEHOLDER_MATCH] });

    expect(header).toContain("// @match       https://punchlist.invalid/*\n");
  });

  it("lists the sites, the grants and no update address when none is given", () => {
    const header = userscriptHeader({ version: "1.2.3", matches: SITES });

    expect(header.startsWith("// ==UserScript==\n")).toBe(true);
    expect(header.endsWith("// ==/UserScript==\n")).toBe(true);
    expect(header).toContain("// @version     1.2.3\n");
    expect(header).toContain("// @match       https://staging.example.com/*\n");
    expect(header).toContain("// @noframes\n");
    expect(header).toContain("// @grant       GM_setClipboard\n");
    expect(header).not.toContain("@downloadURL");
    expect(header).not.toContain("@updateURL");
  });

  it("points the manager at the published file when an address is given", () => {
    const header = userscriptHeader({
      version: "1.0.0",
      matches: SITES,
      updateUrl: "https://example.com/punchlist.user.js",
    });

    expect(header).toContain("// @downloadURL https://example.com/punchlist.user.js\n");
    expect(header).toContain("// @updateURL   https://example.com/punchlist.user.js\n");
  });

  it("refuses to build without a site", () => {
    expect(() => userscriptHeader({ version: "1.0.0", matches: [] })).toThrow(
      /at least one match/u,
    );
  });

  it.each([
    "*",
    "<all_urls>",
    "<ALL_URLS>",
    "*://*/*",
    "https://*/*",
    "http://*/*",
    "http*://*/*",
    "*://*",
    "*://*.com/*",
    "https://*.com/*",
    "https://*.*.com/*",
    "https://shop*/*",
    "ftp://a.test/*",
    "a.test/*",
  ])("refuses the pattern %s that covers more than a named site", (match) => {
    expect(() => userscriptHeader({ version: "1.0.0", matches: [match] })).toThrow(
      /covers more than a named site/u,
    );
  });

  it.each([
    "https://a.test/*",
    "*://a.test/*",
    "http://localhost:*/*",
    "https://*.example.com/*",
    "http://127.0.0.1:3000/*",
    "  https://padded.test/*  ",
  ])("accepts the pattern %j", (match) => {
    expect(userscriptHeader({ version: "1.0.0", matches: [match] })).toContain(
      `// @match       ${match.trim()}\n`,
    );
  });

  it("refuses a pattern that would start a second header line", () => {
    expect(() =>
      userscriptHeader({
        version: "1.0.0",
        matches: ["https://a.test/*\n// @grant GM_xmlhttpRequest"],
      }),
    ).toThrow(/single non-empty line/u);
  });

  it.each(["http://example.com/punchlist.user.js", "https://example.com/a\nb"])(
    "refuses the update address %j",
    (updateUrl) => {
      expect(() => userscriptHeader({ version: "1.0.0", matches: SITES, updateUrl })).toThrow();
    },
  );

  it.each(["", "1.x", "v1.0.0", "1.2.3.4.5"])("refuses the version %j", (version) => {
    expect(() => userscriptHeader({ version, matches: SITES })).toThrow(/not a dotted number/u);
  });
});
