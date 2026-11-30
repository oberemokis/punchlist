import { describe, expect, it } from "vitest";

import { builder } from "../src/content/build.ts";
import { hueClassOf, markerHueCss } from "../src/content/marker-hues.ts";
import { createMarkersView } from "../src/content/markers-view.ts";
import { buildList } from "../src/content/panel-list.ts";

describe("the color of a comment", () => {
  it("goes round the eight colors by comment number", () => {
    expect(hueClassOf(1)).toBe("hue-0");
    expect(hueClassOf(8)).toBe("hue-7");
    expect(hueClassOf(9)).toBe("hue-0");
    expect(hueClassOf(10)).toBe("hue-1");
  });

  it("stays within the colors for numbers no comment has", () => {
    for (const number of [0, -1, -9, 2.7, 1e15, Number.NaN, Infinity, -Infinity]) {
      expect(hueClassOf(number)).toMatch(/^hue-[0-7]$/u);
    }
  });

  it("paints every class for the outline, the badge and the list dot", () => {
    const css = markerHueCss();

    for (let index = 0; index < 8; index++) {
      expect(css).toContain(`.box.marker.hue-${index} {`);
      expect(css).toContain(`.marker-badge.hue-${index},`);
      // The theme paints a hovered button itself; the hue has to win there too.
      expect(css).toContain(`button.marker-badge.hue-${index}:hover:enabled {`);
      expect(css).toContain(`.items li.hue-${index} .item-title::before {`);
    }
    expect(css).not.toContain("hue-8");
  });

  it("gives a badge and its outlines the same color class, and other comments another", () => {
    const view = createMarkersView(builder(document), { openItem: () => undefined });
    const first = document.createElement("div");
    const second = document.createElement("div");
    document.body.append(first, second);

    view.show([
      { id: "a", number: 1, elements: [first] },
      { id: "b", number: 2, elements: [second] },
    ]);

    const badges = [...view.root.querySelectorAll<HTMLElement>(".marker-badge")];
    expect(badges.map((badge) => badge.textContent)).toEqual(["1", "2"]);
    expect(badges[0]?.classList.contains("hue-0")).toBe(true);
    expect(badges[1]?.classList.contains("hue-1")).toBe(true);
    expect(view.root.querySelectorAll(".box.marker.hue-0")).toHaveLength(1);
    expect(view.root.querySelectorAll(".box.marker.hue-1")).toHaveLength(1);
  });

  it("gives the list row of a comment the class of its marker", () => {
    const noop = (): void => undefined;
    const list = buildList(
      builder(document),
      {
        openItem: noop,
        spotlightItem: noop,
        undoDelete: noop,
        copyPrompt: async () => true,
        close: noop,
      },
      new Set(),
    );
    list.update({
      kind: "list",
      rows: [
        { id: "a", number: 1, comment: "Первое", detail: "", found: true },
        { id: "b", number: 9, comment: "Девятое", detail: "", found: true },
      ],
      deleteFailed: false,
      readFailed: false,
      loading: false,
      undoAvailable: false,
      restoreFailed: false,
    });

    const classes = [...list.root.querySelectorAll(".items li")].map((row) => row.className);
    expect(classes).toEqual(["hue-0", "hue-0"]);

    list.update({
      kind: "list",
      rows: [{ id: "a", number: 2, comment: "Первое", detail: "", found: true }],
      deleteFailed: false,
      readFailed: false,
      loading: false,
      undoAvailable: false,
      restoreFailed: false,
    });

    expect(list.root.querySelector(".items li")?.className).toBe("hue-1");
  });
});
