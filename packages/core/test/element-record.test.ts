import { describe, expect, it } from "vitest";

import { parseElementRecord } from "../src/element-record.ts";
import { elementRecord } from "./records.ts";

function without(key: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(elementRecord()).filter(([name]) => name !== key));
}

describe("parseElementRecord", () => {
  it("accepts a record and drops keys it does not know", () => {
    expect(parseElementRecord({ ...elementRecord(), extra: 1 })).toEqual({
      ok: true,
      value: elementRecord(),
    });
  });

  it("accepts a record without the optional test id and screenshot", () => {
    expect(parseElementRecord(without("testId"))).toEqual({ ok: true, value: without("testId") });
  });

  it.each<[string, Record<string, unknown>, string]>([
    ["a blank url", { url: " " }, "url"],
    ["a page title that is a number", { pageTitle: 1 }, "pageTitle"],
    ["a breadcrumb that is a number", { breadcrumbs: ["a", 1] }, "breadcrumbs"],
    ["an empty tag", { tag: "" }, "tag"],
    ["text that is null", { text: null }, "text"],
    ["a component that is null", { components: [null] }, "components"],
    ["an invisible test id", { testId: "​" }, "testId"],
    ["an empty screenshot id", { screenshotId: "" }, "screenshotId"],
    ["a fingerprint that is a number", { fingerprint: 1 }, "fingerprint"],
    [
      "a left edge that is not a number",
      { rect: { x: Number.NaN, y: 0, width: 1, height: 1 } },
      "rect.x",
    ],
    ["a top edge at infinity", { rect: { x: 0, y: Infinity, width: 1, height: 1 } }, "rect.y"],
    ["a negative height", { rect: { x: 0, y: 0, width: 1, height: -1 } }, "rect.height"],
    ["a negative viewport width", { viewport: { width: -1, height: 900 } }, "viewport.width"],
    ["a negative viewport height", { viewport: { width: 1280, height: -1 } }, "viewport.height"],
    ["a viewport that is a list", { viewport: [] }, "viewport"],
  ])("rejects %s and names the field", (_name, override, path) => {
    expect(parseElementRecord({ ...elementRecord(), ...override })).toEqual({ ok: false, path });
  });

  it.each(["url", "fingerprint", "rect", "viewport", "selector"])(
    "rejects a record without %s",
    (key) => {
      expect(parseElementRecord(without(key))).toEqual({ ok: false, path: key });
    },
  );
});
