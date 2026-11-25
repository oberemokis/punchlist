import { describe, expect, it } from "vitest";
import { escapeIdentifier } from "../src/escape-identifier.ts";
import { buildSelector } from "../src/selector.ts";
import {
  expectMatchesOnly,
  freshDocument,
  nth,
  page,
  selectorOf,
  type Spec,
} from "./selector-fixtures.ts";

describe("buildSelector", () => {
  it("uses a unique data-testid of the element itself", () => {
    const doc = page({ tag: "button", testId: "pay", id: "pay-button", classes: ["btn"] });
    expect(selectorOf(nth(doc, "button"))).toBe('[data-testid="pay"]');
  });

  it("uses a unique stable id when there is no data-testid", () => {
    const doc = page({ tag: "form", id: "checkout" });
    expect(selectorOf(nth(doc, "form"))).toBe("#checkout");
  });

  it.each([
    [":r1:", "React useId"],
    ["v-0-1", "Vue useId"],
    ["row-12345", "a record id"],
    ["3f2b8c1e-9d4a-4b6e-8f1a-2c3d4e5f6a7b", "a UUID"],
    ["", "an empty id"],
    ["main nav", "an id with whitespace"],
  ])("skips the id %j (%s)", (id) => {
    const doc = page({ tag: "main", children: [{ tag: "section", id, classes: ["card"] }] });
    expect(selectorOf(nth(doc, "section"))).toBe("section.card");
  });

  it("skips ids that match a per-site pattern, even with the global flag", () => {
    const doc = page({
      tag: "main",
      children: [{ tag: "section", id: "ui-main", classes: ["card"] }],
    });
    const section = nth(doc, "section");

    expect(buildSelector(section)).toEqual({ ok: true, selector: "#ui-main" });
    const result = buildSelector(section, { generatedTokenPatterns: [/^ui-[a-z]+$/g] });
    expect(result).toEqual({ ok: true, selector: "section.card" });
  });

  it("qualifies a repeated stable id by tag and id before any class", () => {
    const section: Spec = { tag: "section", id: "main", classes: ["card"] };
    const doc = page({ tag: "div", children: [section, section] });
    expect(selectorOf(nth(doc, "section", 1))).toBe("section#main:nth-of-type(2)");
  });

  it("climbs to the nearest unique ancestor anchor", () => {
    const doc = page(
      {
        tag: "section",
        id: "orders",
        children: [{ tag: "div", children: [{ tag: "button" }] }],
      },
      { tag: "div", children: [{ tag: "button" }] },
    );
    expect(selectorOf(nth(doc, "#orders button"))).toBe("#orders button");
  });

  it("tells list items apart with :nth-of-type and ignores state classes", () => {
    const item = (classes: string[]): Spec => ({
      tag: "li",
      classes,
      children: [{ tag: "a", classes: ["link"] }],
    });
    const doc = page({
      tag: "ul",
      classes: ["menu"],
      children: [item(["item"]), item(["item", "is-active", "item--open"]), item(["item"])],
    });
    const link = nth(doc, "a", 1);

    const selector = selectorOf(link);
    expect(selector).toBe("li.item:nth-of-type(2) > a.link");
    expectMatchesOnly(link, selector);
  });

  it("drops an :nth-of-type the other steps make unnecessary", () => {
    const doc = page(
      {
        tag: "ul",
        children: [
          { tag: "li", children: [{ tag: "span", children: [{ tag: "a" }] }] },
          { tag: "li", children: [{ tag: "a" }] },
        ],
      },
      { tag: "ol", children: [{ tag: "li" }, { tag: "li", children: [{ tag: "a" }] }] },
    );
    expect(selectorOf(nth(doc, "ul a", 1))).toBe("ul > li > a");
  });

  it("addresses a table cell by row and column", () => {
    const row = (): Spec => ({
      tag: "tr",
      children: [{ tag: "td" }, { tag: "td" }, { tag: "td", classes: ["amount"] }],
    });
    const doc = page({
      tag: "table",
      children: [{ tag: "tbody", children: [row(), row(), row()] }],
    });
    const cell = nth(doc, "td.amount", 1);

    const selector = selectorOf(cell);
    expect(selector).toBe("tr:nth-of-type(2) > td.amount");
    expectMatchesOnly(cell, selector);
  });

  it("keeps a repeated data-testid as a qualifier", () => {
    const row = (): Spec => ({
      tag: "div",
      testId: "order-row",
      classes: ["css-1x2y3z"],
      children: [{ tag: "button", classes: ["sc-AbCdE"] }],
    });
    const doc = page({ tag: "div", children: [row(), row()] });
    const button = nth(doc, "button", 1);

    const selector = selectorOf(button);
    expect(selector).toBe('div[data-testid="order-row"]:nth-of-type(2) > button');
    expectMatchesOnly(button, selector);
  });

  it("applies per-site state patterns, even with the global flag, on every element", () => {
    const paragraph: Spec = { tag: "p", classes: ["tab-selected", "note"] };
    const doc = page({ tag: "div", children: [paragraph, paragraph] });
    const options = { stateClassPatterns: [/^tab-selected$/g] };

    const results = Array.from(doc.querySelectorAll("p"), (element) =>
      buildSelector(element, options),
    );
    expect(results).toEqual([
      { ok: true, selector: "p.note:nth-of-type(1)" },
      { ok: true, selector: "p.note:nth-of-type(2)" },
    ]);
  });

  it("addresses SVG elements by their case-sensitive local names", () => {
    const doc = page({ tag: "button", classes: ["icon"] }, { tag: "button", classes: ["icon"] });
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    const shapes = ["path", "path", "foreignObject"].map((name) =>
      doc.createElementNS("http://www.w3.org/2000/svg", name),
    );
    svg.append(...shapes);
    nth(doc, "button", 1).append(svg);

    for (const shape of shapes) {
      expectMatchesOnly(shape, selectorOf(shape));
    }
  });

  // Only scripts can put a NUL into a class; CSS reads it as U+FFFD. A lone surrogate takes the
  // same path in Chrome, but happy-dom 21 matches it, so that case waits for Vitest browser mode
  // (see .agents/memory/project/knowledge_happy_dom_selectors.md).
  it("skips a class with a NUL that escaping cannot reproduce", () => {
    const doc = page({
      tag: "div",
      children: [{ tag: "p" }, { tag: "p", classes: ["note\u0000"] }],
    });
    expect(selectorOf(nth(doc, "p", 1))).toBe("p:nth-of-type(2)");
  });

  it("never names a skipped token, escaped or not", () => {
    const doc = page({
      tag: "main",
      children: [{ tag: "section", id: ":r1:", classes: ["card"] }],
    });
    expect(selectorOf(nth(doc, "section"))).not.toContain(escapeIdentifier(":r1:"));
  });

  it("reports an element outside the document", () => {
    const doc = freshDocument();
    expect(buildSelector(doc.createElement("div"))).toEqual({ ok: false, reason: "detached" });
  });

  it("reports an element inside a shadow root", () => {
    const doc = freshDocument();
    const host = doc.createElement("div");
    doc.body.append(host);
    const inner = doc.createElement("span");
    host.attachShadow({ mode: "open" }).append(inner);

    expect(buildSelector(inner)).toEqual({ ok: false, reason: "shadow-root" });
  });

  it("reports a page where even the full path is ambiguous", () => {
    const doc = freshDocument();
    // Only scripts can nest html elements; the parser never does.
    const nested = doc.createElement("html");
    nested.append(doc.createElement("body"));
    doc.body.append(nested);

    expect(buildSelector(doc.body)).toEqual({ ok: false, reason: "not-unique" });
  });
});
