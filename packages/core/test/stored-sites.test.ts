import { describe, expect, it } from "vitest";

import {
  DEFAULT_SITE_SETTINGS,
  parseSiteSettings,
  parseStoredSites,
  SITES_VERSION,
} from "../src/stored-sites.ts";

const ORIGIN = "https://shop.test";

describe("parseSiteSettings", () => {
  it("fills every missing field with its default", () => {
    expect(parseSiteSettings({})).toEqual({ ok: true, value: DEFAULT_SITE_SETTINGS });
  });

  it("keeps every field it knows and drops the rest", () => {
    const settings = {
      project: "Магазин",
      breadcrumbsSelector: ".crumbs a",
      stateClassPatterns: ["^is-"],
      generatedTokenPatterns: ["^ui-\\d+$"],
      wrapperComponents: ["AppShell"],
      significantParameters: ["tab"],
      redactedParameters: ["promo_ref"],
      maskText: false,
    };

    expect(parseSiteSettings({ ...settings, alwaysAllow: true })).toEqual({
      ok: true,
      value: settings,
    });
  });

  it.each([
    ["a blank project", { project: " " }, "project"],
    ["a blank breadcrumb selector", { breadcrumbsSelector: "" }, "breadcrumbsSelector"],
    ["a non-boolean mask switch", { maskText: "no" }, "maskText"],
    [
      "a pattern that does not compile",
      { stateClassPatterns: ["^ok$", "("] },
      "stateClassPatterns[1]",
    ],
    [
      "a blank pattern, which would match every token",
      { stateClassPatterns: [""] },
      "stateClassPatterns[0]",
    ],
    [
      "a pattern of spaces",
      { generatedTokenPatterns: ["^ui-", "  "] },
      "generatedTokenPatterns[1]",
    ],
    [
      "a pattern list that is not a list",
      { generatedTokenPatterns: "^ui-" },
      "generatedTokenPatterns",
    ],
    ["a pattern that is not a string", { generatedTokenPatterns: [1] }, "generatedTokenPatterns"],
    ["a blank wrapper name", { wrapperComponents: ["Shell", " "] }, "wrapperComponents[1]"],
    ["a blank significant parameter", { significantParameters: [""] }, "significantParameters[0]"],
    ["a blank redacted parameter", { redactedParameters: ["\t"] }, "redactedParameters[0]"],
    ["an array", [], ""],
    ["null", null, ""],
  ])("rejects %s and names the field", (_name, value, path) => {
    expect(parseSiteSettings(value)).toEqual({ ok: false, path });
  });

  it("compiles patterns with the u flag, which rejects escapes plain regexes allow", () => {
    expect(parseSiteSettings({ stateClassPatterns: ["\\-"] })).toEqual({
      ok: false,
      path: "stateClassPatterns[0]",
    });
  });
});

describe("parseStoredSites", () => {
  it("starts empty when nothing is stored", () => {
    expect(parseStoredSites(undefined)).toEqual({
      ok: true,
      value: { version: SITES_VERSION, sites: {} },
    });
  });

  it("parses the settings of every origin", () => {
    const stored = {
      version: SITES_VERSION,
      sites: { [ORIGIN]: { project: "Магазин" }, "http://localhost:5173": {} },
    };

    expect(parseStoredSites(stored)).toEqual({
      ok: true,
      value: {
        version: SITES_VERSION,
        sites: {
          [ORIGIN]: { ...DEFAULT_SITE_SETTINGS, project: "Магазин" },
          "http://localhost:5173": DEFAULT_SITE_SETTINGS,
        },
      },
    });
  });

  it("reports a newer version instead of reading it", () => {
    expect(parseStoredSites({ version: SITES_VERSION + 1, sites: {} })).toEqual({
      ok: false,
      reason: "newer",
      version: SITES_VERSION + 1,
    });
  });

  it.each([
    ["a value that is not an object", "sites", ""],
    ["no version", { sites: {} }, "version"],
    ["an older version", { version: 0, sites: {} }, "version"],
    ["sites that are not an object", { version: 1, sites: [] }, "sites"],
    ["an origin with a path", { version: 1, sites: { [`${ORIGIN}/`]: {} } }, `sites["${ORIGIN}/"]`],
    [
      "an origin of another scheme",
      { version: 1, sites: { "ftp://shop.test": {} } },
      'sites["ftp://shop.test"]',
    ],
    ["a key that is not a URL", { version: 1, sites: { shop: {} } }, 'sites["shop"]'],
    [
      "broken settings of one origin",
      { version: 1, sites: { [ORIGIN]: { maskText: 1 } } },
      `sites["${ORIGIN}"].maskText`,
    ],
  ])("rejects %s and names the field", (_name, value, path) => {
    expect(parseStoredSites(value)).toEqual({ ok: false, reason: "invalid", path });
  });
});
