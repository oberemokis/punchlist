import { renderPrompt } from "@punchlist/core";
import { describe, expect, it } from "vitest";

import { builder } from "../src/content/build.ts";
import { markdownBlocks } from "../src/content/markdown-view.ts";

function rendered(markdown: string): HTMLElement {
  const root = document.createElement("div");
  root.append(...markdownBlocks(builder(document), markdown));
  return root;
}

function shapeOf(root: HTMLElement): string {
  return [...root.children].map((child) => child.outerHTML).join("");
}

describe("markdownBlocks", () => {
  it("shows headings, paragraphs and nested lists", () => {
    const root = rendered(
      "# Title\n\nIntro line\nnext\n\n## 1. Page\n\n- a) One\n  - Two\n- Three",
    );

    expect(shapeOf(root)).toBe(
      '<p class="md-heading md-h1">Title</p>' +
        "<p>Intro line\nnext</p>" +
        '<p class="md-heading md-h2">1. Page</p>' +
        "<ul><li>a) One<ul><li>Two</li></ul></li><li>Three</li></ul>",
    );
  });

  it("keeps the number a numbered list starts at", () => {
    expect(shapeOf(rendered("3. Third\n4. Fourth"))).toBe(
      '<ol start="3"><li>Third</li><li>Fourth</li></ol>',
    );
  });

  it("shows code spans, bold and quotes", () => {
    const root = rendered("**Что сделать:** `a` and `` b`c `` and ` ` `\n\n> First\n>\n> - item");

    expect(shapeOf(root)).toBe(
      "<p><strong>Что сделать:</strong> <code>a</code> and <code>b`c</code> and <code> </code> `</p>" +
        "<blockquote><p>First</p><ul><li>item</li></ul></blockquote>",
    );
  });

  it("leaves bold markers inside a code span alone", () => {
    expect(shapeOf(rendered("`**x**`"))).toBe("<p><code>**x**</code></p>");
  });

  it("shows fenced code as it is", () => {
    expect(shapeOf(rendered("```\n# not a heading\n- not a list\n```\nafter"))).toBe(
      "<pre><code># not a heading\n- not a list</code></pre><p>after</p>",
    );
  });

  it("keeps markup from the text as text", () => {
    const root = rendered('# <img src=x onerror="alert(1)">\n\n- `<script>`');

    expect(root.querySelector("img, script")).toBeNull();
    expect(root.textContent).toBe('<img src=x onerror="alert(1)"><script>');
  });

  it("stops nesting lists and quotes past a fixed depth", () => {
    const staircase = Array.from({ length: 40 }, (_, step) => `${" ".repeat(step * 2)}- ${step}`);
    const lists = rendered(staircase.join("\n"));
    expect(lists.querySelectorAll("ul")).toHaveLength(8);
    expect(lists.querySelectorAll("li")).toHaveLength(40);

    const quotes = rendered(`${">".repeat(5000)} deep`);
    expect(quotes.querySelectorAll("blockquote")).toHaveLength(8);
    expect(quotes.textContent).toContain("deep");
  });

  // Node throws RangeError when 130 000 arguments are spread into one call.
  const PARTS = 130_000;

  it("takes input with more parts than a call can carry as arguments", () => {
    const spans = "`a` ".repeat(PARTS);
    const paragraphs = "x\n\n".repeat(PARTS);
    const build = builder(document);

    const [line] = markdownBlocks(build, spans);
    const blocks = markdownBlocks(build, paragraphs);

    expect(line?.children).toHaveLength(PARTS);
    expect(blocks).toHaveLength(PARTS);
  }, 30_000);

  it("formats the default prompt with code for every identifier", () => {
    const prompt = renderPrompt([
      {
        id: "a",
        comment: "Сделать шире",
        elements: [
          {
            url: "https://shop.test/orders",
            pageTitle: "Заказы",
            breadcrumbs: [],
            tag: "button",
            text: "Оплатить",
            components: ["OrdersView"],
            selector: '[data-testid="pay"]',
            rect: { x: 1, y: 2, width: 3, height: 4 },
            viewport: { width: 1280, height: 900 },
            fingerprint: "",
          },
        ],
      },
    ]);
    const root = rendered(prompt);

    expect(root.querySelector(".md-h1")?.textContent).toMatch(/^Правки интерфейса /u);
    expect(root.querySelector(".md-h2")?.textContent).toMatch(/^1\. /u);
    expect([...root.querySelectorAll("li code")].map((code) => code.textContent)).toContain(
      '[data-testid="pay"]',
    );
    expect(root.querySelector("strong")?.textContent).toBe("Что сделать:");
  });
});
