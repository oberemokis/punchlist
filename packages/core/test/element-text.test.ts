import { describe, expect, it } from "vitest";

import { elementText } from "../src/element-text.ts";
import { htmlPage, pick } from "./html.ts";

function textOf(markup: string): ReturnType<typeof elementText> {
  return elementText(pick(htmlPage(markup), "#target"));
}

describe("elementText", () => {
  it.each([
    [
      "visible text first",
      '<button id="target" aria-label="Close" title="t">Pay</button>',
      "text",
      "Pay",
    ],
    [
      "aria-label without text",
      '<button id="target" aria-label="Close" title="t"></button>',
      "aria-label",
      "Close",
    ],
    ["a wrapping label", '<label>E-mail <input id="target" title="t"></label>', "label", "E-mail"],
    [
      "a label pointing by id",
      '<label for="target">Name</label><input id="target">',
      "label",
      "Name",
    ],
    [
      "both labels, wrapping first",
      '<label for="target">Second</label><label>First <input id="target"></label>',
      "label",
      "First Second",
    ],
    [
      "a label that wraps the field and points at it, once",
      '<label for="target">Name <input id="target"></label>',
      "label",
      "Name",
    ],
    [
      "title without label",
      '<input id="target" title="Search" placeholder="Find">',
      "title",
      "Search",
    ],
    ["placeholder last", '<input id="target" placeholder="Find">', "placeholder", "Find"],
    [
      "a select by its label",
      '<label for="target">City</label><select id="target"><option>Moscow</option></select>',
      "label",
      "City",
    ],
  ])("takes %s", (_name, markup, source, text) => {
    expect(textOf(markup)).toEqual({ source, text });
  });

  it("reports no text when no source has any", () => {
    expect(textOf('<div id="target"></div>')).toEqual({ source: "none", text: "" });
  });

  it("does not name a hidden input by a label", () => {
    expect(textOf('<label>Token <input id="target" type="hidden"></label>')).toEqual({
      source: "none",
      text: "",
    });
  });

  it("does not name a hidden input by a label, whatever the case of its type", () => {
    expect(textOf('<label>Token <input id="target" type="HIDDEN"></label>')).toEqual({
      source: "none",
      text: "",
    });
  });

  it("keeps personal data in a label when masking is off for the site", () => {
    const input = pick(htmlPage('<label>ann@example.com <input id="target"></label>'), "#target");

    expect(elementText(input, { maskKinds: [] })).toEqual({
      source: "label",
      text: "ann@example.com",
    });
  });

  it("does not take a label for an element a label cannot name", () => {
    expect(textOf('<label>Name <span id="target"></span></label>')).toEqual({
      source: "none",
      text: "",
    });
  });

  it("finds a label for an id that needs escaping", () => {
    const doc = htmlPage("<label>Name</label><input>");
    const input = pick(doc, "input");
    input.setAttribute("id", 'a"b\\c');
    pick(doc, "label").setAttribute("for", 'a"b\\c');

    expect(elementText(input)).toEqual({ source: "label", text: "Name" });
  });

  it("masks and cuts every source", () => {
    expect(textOf('<button id="target" aria-label="Mail  ann@example.com"></button>')).toEqual({
      source: "aria-label",
      text: "Mail [email]",
    });
    expect(textOf('<input id="target" placeholder="4111 1111 1111 1111">')).toEqual({
      source: "placeholder",
      text: "[card]",
    });
  });

  it("never reads the value of the field", () => {
    const doc = htmlPage('<input id="target">');
    const input = pick(doc, "#target");
    Object.assign(input, { value: "typed" });

    expect(elementText(input)).toEqual({ source: "none", text: "" });
  });

  it("falls back to the label when the text is one token longer than the limit", () => {
    const token = `eyJhbGciOiJIUzI1NiJ9.eyJ${"a".repeat(2048)}.c2ln`;

    expect(textOf(`<code id="target" aria-label="Token">${token}</code>`)).toEqual({
      source: "aria-label",
      text: "Token",
    });
  });
});
