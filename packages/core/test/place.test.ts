import { describe, expect, it } from "vitest";

import { placeOf } from "../src/place.ts";

describe("placeOf", () => {
  it("rounds the box and reads the viewport without scroll bars", () => {
    const doc = document.implementation.createHTMLDocument("place");
    const element = doc.createElement("button");
    doc.body.append(element);
    Object.assign(element, {
      getBoundingClientRect: () => new DOMRect(840.4, 211.6, 119.5, 32.2),
    });
    Object.defineProperty(doc.documentElement, "clientWidth", { value: 1280 });
    Object.defineProperty(doc.documentElement, "clientHeight", { value: 900 });

    expect(placeOf(element)).toEqual({
      rect: { x: 840, y: 212, width: 120, height: 32 },
      viewport: { width: 1280, height: 900 },
    });
  });

  it("reads the viewport from the body in quirks mode", () => {
    const doc = document.implementation.createHTMLDocument("place");
    const element = doc.createElement("button");
    doc.body.append(element);
    Object.defineProperty(doc, "compatMode", { value: "BackCompat" });
    Object.defineProperty(doc.documentElement, "clientHeight", { value: 4000 });
    Object.defineProperty(doc.body, "clientWidth", { value: 1280 });
    Object.defineProperty(doc.body, "clientHeight", { value: 900 });

    expect(placeOf(element).viewport).toEqual({ width: 1280, height: 900 });
  });
});
