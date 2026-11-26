import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { cleanText, TEXT_MAX_LENGTH, visibleText } from "../src/visible-text.ts";
import { htmlPage, pick } from "./html.ts";

function textOf(markup: string, selector = "#target"): string {
  return visibleText(pick(htmlPage(markup), selector));
}

describe("visibleText", () => {
  it.each([
    ["collapses whitespace", '<p id="target">  Pay\n\t now  </p>', "Pay now"],
    ["joins inline elements", '<p id="target">Pay <b>now</b>!</p>', "Pay now!"],
    ["separates block elements", '<ul id="target"><li>One</li><li>Two</li></ul>', "One Two"],
    ["separates at a line break", '<p id="target">One<br>Two</p>', "One Two"],
    [
      "skips scripts and styles",
      '<div id="target">A<script>x()</script><style>p{}</style>B</div>',
      "AB",
    ],
    [
      "skips templates and noscript",
      '<div id="target">A<template>T</template><noscript>N</noscript></div>',
      "A",
    ],
    ["skips hidden subtrees", '<div id="target">A<span hidden>secret</span></div>', "A"],
    ["skips Punchlist nodes", '<div id="target">A<span data-punchlist>1</span></div>', "A"],
    ["skips editable regions", '<div id="target">A<div contenteditable>draft</div></div>', "A"],
    [
      "keeps contenteditable=false",
      '<div id="target">A <span contenteditable="false">B</span></div>',
      "A B",
    ],
    [
      "skips textarea and select",
      '<div id="target">A<textarea>typed</textarea><select><option>o</option></select></div>',
      "A",
    ],
    ["masks personal data", '<p id="target">Mail ann@example.com</p>', "Mail [email]"],
    [
      "shows only the summary of a closed details",
      '<div id="target">Row <details><summary>More</summary>Hidden note</details></div>',
      "Row More",
    ],
    [
      "shows nothing of a closed details without a summary",
      '<div id="target">A<details>Hidden</details></div>',
      "A",
    ],
    [
      "shows all of an open details",
      '<details id="target" open><summary>More</summary>Note</details>',
      "More Note",
    ],
    [
      "skips a closed dialog and keeps an open one",
      '<div id="target">A<dialog>Closed</dialog><dialog open>Open</dialog></div>',
      "AOpen",
    ],
    ["skips a closed popover", '<div id="target">A<div popover>Menu</div></div>', "A"],
    [
      "skips content the browser never renders",
      '<div id="target">A<datalist><option>ann</option></datalist>' +
        "<object>fallback</object><canvas>fallback</canvas><output>42</output></div>",
      "A",
    ],
  ])("%s", (_name, markup, expected) => {
    expect(textOf(markup)).toBe(expected);
  });

  it("never reads the value of a form field", () => {
    const doc = htmlPage('<input id="target"><textarea id="area"></textarea>');
    const input = pick(doc, "#target");
    const area = pick(doc, "#area");
    input.setAttribute("value", "typed by the user");
    Object.assign(input, { value: "typed by the user" });
    Object.assign(area, { value: "typed by the user" });

    expect(visibleText(input)).toBe("");
    expect(visibleText(area)).toBe("");
  });

  it("returns nothing inside an editable region", () => {
    expect(textOf('<div contenteditable="true"><p id="target">draft</p></div>')).toBe("");
  });

  it("returns nothing for a skipped element itself", () => {
    expect(textOf('<select id="target"><option>Moscow</option></select>')).toBe("");
  });

  it("cuts long text to the limit with an ellipsis", () => {
    const text = textOf(`<p id="target">${"word ".repeat(100)}</p>`);

    expect(Array.from(text)).toHaveLength(TEXT_MAX_LENGTH);
    expect(text).toBe(`${"word ".repeat(23)}word…`);
  });

  it("masks before it cuts, so no part of an e-mail survives at the edge", () => {
    const text = textOf(`<p id="target">${"a".repeat(110)} ann.lee@example.com</p>`);

    expect(text).toBe(`${"a".repeat(110)} [email]`);
  });

  it("turns masking off with an empty list of kinds", () => {
    const element = pick(htmlPage('<p id="target">ann@example.com</p>'), "#target");

    expect(visibleText(element, { maskKinds: [] })).toBe("ann@example.com");
  });

  it("is not misled by whitespace before the text", () => {
    expect(textOf(`<p id="target">${" ".repeat(5000)}Pay</p>`)).toBe("Pay");
  });
});

// A JWT whose header and payload together are `length` characters long.
function jwtOf(length: number): string {
  const header = "eyJhbGciOiJIUzI1NiJ9.eyJ";
  const signature = ".c2ln";

  return header + "a".repeat(length - header.length - signature.length) + signature;
}

describe("visibleText at the collection limit", () => {
  it("leaves nothing of a JWT longer than the limit", () => {
    expect(textOf(`<code id="target">${jwtOf(2048)}</code>`)).toBe("");
  });

  it.each([
    ["an e-mail", "ann.lee@example.com"],
    ["a grouped card number", "4111 1111 1111 1111"],
    ["a phone number", "+7 (999) 123-45-67"],
  ])("leaves nothing of %s cut by the limit after a long JWT", (_name, data) => {
    expect(textOf(`<p id="target">${jwtOf(1015)} ${data}</p>`)).toBe("[jwt]…");
  });

  it("does not count whitespace that collapses away", () => {
    const blanks = "<i>\n  </i>".repeat(1000);

    expect(textOf(`<p id="target">${blanks}Contact ann.lee@example.com</p>`)).toBe(
      "Contact [email]",
    );
    expect(textOf(`<p id="target">${"<i> </i>".repeat(1030)}Order total 15</p>`)).toBe(
      "Order total 15",
    );
  });

  it("ends with an ellipsis whenever it stopped collecting", () => {
    const text = textOf(`<p id="target">Signed in as Ann${"<b> </b>x".repeat(1100)}</p>`);

    expect(text.startsWith("Signed in as Ann")).toBe(true);
    expect(text.endsWith("…")).toBe(true);
  });

  it("never keeps part of personal data that the limit cuts", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 950, max: 1100 }),
        fc.constantFrom("ann.lee@example.com", "4111 1111 1111 1111", "+7 (999) 123-45-67"),
        fc.constantFrom(" ", "\n  ", " <b> </b> "),
        (fillerLength, data, gap) => {
          const filler = "x".repeat(fillerLength);
          const text = textOf(`<p id="target">${filler}${gap}${data} tail</p>`);

          expect(text).not.toMatch(/[@\d]/u);
        },
      ),
    );
  });
});

describe("cleanText", () => {
  it("never keeps part of personal data that the limit cuts after a long token", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 990, max: 1040 }),
        fc.constantFrom("ann.lee@example.com", "4111 1111 1111 1111", "+7 (999) 123-45-67"),
        (jwtLength, data) => {
          expect(cleanText(`${jwtOf(jwtLength)} ${data} tail`)).not.toMatch(/[@\d]/u);
        },
      ),
    );
  });

  it("keeps whole code points when it cuts", () => {
    const text = cleanText("😀".repeat(200));

    expect(Array.from(text)).toEqual([...Array.from("😀".repeat(TEXT_MAX_LENGTH - 1)), "…"]);
  });

  it("leaves nothing of a long JWT in an attribute value", () => {
    expect(cleanText(jwtOf(2048))).toBe("");
    expect(cleanText(`${jwtOf(1015)} ann.lee@example.com`)).toBe("[jwt]…");
  });

  it("never returns more than the limit, and masks every card it keeps", () => {
    const card = "4111 1111 1111 1111";
    fc.assert(
      fc.property(fc.array(fc.oneof(fc.string(), fc.constant(card))), (parts) => {
        const text = cleanText(parts.join(" "));

        expect(Array.from(text).length).toBeLessThanOrEqual(TEXT_MAX_LENGTH);
        expect(text.replace(/\D/g, "")).not.toContain("4111111111111111");
      }),
    );
  });
});
