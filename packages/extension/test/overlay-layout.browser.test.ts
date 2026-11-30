import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import { createBarView, type BarActions } from "../src/content/bar-view.ts";
import { builder } from "../src/content/build.ts";
import { OVERLAY_CSS } from "../src/content/overlay-styles.ts";
import type { ListRow, PanelActions } from "../src/content/panel-model.ts";
import { createPanelView } from "../src/content/panel-view.ts";

// Layout of the bar and the panel in real engines (D17, layer 3): happy-dom lays nothing out.

const WIDE = { width: 1100, height: 700 };
const SINGLE_LINE_HEIGHT = 40;

function noop(): undefined {
  return undefined;
}

const BAR_ACTIONS: BarActions = {
  pickCommand: noop,
  finishPicking: noop,
  openList: noop,
  copyAll: async () => true,
  undoDelete: noop,
  turnOff: noop,
};

const PANEL_ACTIONS: PanelActions = {
  input: noop,
  save: noop,
  discard: noop,
  deleteItem: noop,
  addElements: noop,
  removeElement: noop,
  spotlightTarget: noop,
  openItem: noop,
  spotlightItem: noop,
  undoDelete: noop,
  openPrompt: noop,
  copyPrompt: async () => true,
  close: noop,
  canCopy: () => false,
  copy: async () => false,
  openOptions: async () => false,
  openList: noop,
  dismiss: noop,
};

const IDLE = {
  picking: false,
  pickedCount: 0,
  atLimit: false,
  count: 3,
  listAvailable: true,
  undoAvailable: false,
  restoreFailed: false,
  stale: false,
};

afterEach(() => {
  document.body.replaceChildren();
});

let mounts = 0;

function mountStyled(): ShadowRoot {
  const host = document.createElement("div");
  document.body.append(host);
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  // WebKit reuses a parsed copy of identical style text with the media query results of the
  // viewport it was last used in, so after a resize the same text would lay out the old width.
  mounts += 1;
  style.textContent = `${OVERLAY_CSS}\n/* mount ${mounts} */`;
  shadow.append(style);
  return shadow;
}

function nextFrame(): Promise<unknown> {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

// WebKit scrolls a focused element into view a frame later.
async function focusAndScroll(element: HTMLElement): Promise<void> {
  element.focus();
  await nextFrame();
}

function rowsOf(count: number): ListRow[] {
  return Array.from({ length: count }, (_unused, index) => ({
    id: `item-${index}`,
    number: index + 1,
    comment: `Комментарий ${index + 1}`,
    detail: "<button> «Оплатить»",
    found: true,
  }));
}

describe("overlay layout in a real engine", () => {
  it("keeps every bar action on one line in its widest state", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const bar = createBarView(builder(document), BAR_ACTIONS);
    shadow.append(bar.root);
    bar.show({
      picking: false,
      pickedCount: 0,
      atLimit: false,
      count: 128,
      listAvailable: true,
      undoAvailable: true,
      restoreFailed: false,
      stale: false,
    });

    const buttons = [...bar.root.querySelectorAll<HTMLElement>(".bar-actions > button")].filter(
      (button) => !button.hidden,
    );
    const tops = new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().top)));

    expect(buttons.map((button) => button.textContent)).toContain("Вернуть");
    expect(tops.size).toBe(1);
    for (const button of buttons) {
      expect(button.getBoundingClientRect().height).toBeLessThan(SINGLE_LINE_HEIGHT);
    }
    expect(bar.root.scrollWidth).toBeLessThanOrEqual(bar.root.clientWidth);
  });

  it("keeps the close button in place when Restore comes and goes", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const bar = createBarView(builder(document), BAR_ACTIONS);
    shadow.append(bar.root);
    const close = bar.root.querySelector<HTMLElement>(".close");
    if (close === null) throw new Error("The bar has no close button");

    bar.show({ ...IDLE, undoAvailable: true });
    const withRestore = close.getBoundingClientRect().left;
    bar.show(IDLE);

    expect(close.getBoundingClientRect().left).toBe(withRestore);
  });

  it("keeps an empty status line in the accessibility tree without taking room", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const bar = createBarView(builder(document), BAR_ACTIONS);
    shadow.append(bar.root);
    bar.show(IDLE);
    const hint = bar.root.querySelector<HTMLElement>(".hint");
    const pick = bar.root.querySelector<HTMLElement>(".bar-actions > button:not([hidden])");
    if (hint === null || pick === null) throw new Error("The bar did not render");

    expect(hint.textContent).toBe("");
    expect(getComputedStyle(hint).display).not.toBe("none");
    expect(getComputedStyle(hint).visibility).toBe("visible");
    expect(bar.root.getBoundingClientRect().height).toBeLessThan(
      pick.getBoundingClientRect().height + SINGLE_LINE_HEIGHT / 2,
    );
  });

  it.each([380, 320])(
    "keeps every bar action clear of the close button at %i px",
    async (width) => {
      await page.viewport(width, WIDE.height);
      await nextFrame();
      const shadow = mountStyled();
      const bar = createBarView(builder(document), BAR_ACTIONS);
      shadow.append(bar.root);
      bar.show({
        picking: false,
        pickedCount: 0,
        atLimit: false,
        count: 128,
        listAvailable: true,
        undoAvailable: true,
        restoreFailed: false,
        stale: false,
      });

      const close = bar.root.querySelector<HTMLElement>(".close");
      if (close === null) throw new Error("The bar has no close button");
      const closeLeft = close.getBoundingClientRect().left;
      const buttons = [...bar.root.querySelectorAll<HTMLElement>(".bar-actions > button")].filter(
        (button) => !button.hidden,
      );

      expect(buttons.map((button) => button.textContent)).toContain("Вернуть");
      for (const button of buttons) {
        const bounds = button.getBoundingClientRect();
        expect(bounds.right).toBeLessThanOrEqual(closeLeft);
        expect(bounds.height).toBeLessThan(SINGLE_LINE_HEIGHT);
      }
      expect(bar.root.scrollWidth).toBeLessThanOrEqual(bar.root.clientWidth);
    },
  );

  it("keeps a focused list row clear of the pinned footer", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const panel = createPanelView(builder(document), PANEL_ACTIONS);
    shadow.append(panel.root);
    panel.show({
      kind: "list",
      rows: rowsOf(30),
      deleteFailed: false,
      readFailed: false,
      undoAvailable: false,
      restoreFailed: false,
    });

    const rows = [...panel.root.querySelectorAll<HTMLButtonElement>("button.item")];
    const footer = panel.root.querySelector(".panel-footer");
    const header = panel.root.querySelector(".panel-header");
    if (footer === null || header === null) throw new Error("The list did not render");

    // A row fully hidden under a pinned bar still lies inside the scrollport, so without
    // scroll padding focusing it would not scroll at all.
    const row = rows[10];
    if (row === undefined) throw new Error("The list is too short");
    const box = panel.root.getBoundingClientRect();

    panel.root.scrollTop += row.getBoundingClientRect().bottom - (box.bottom - 2);
    await focusAndScroll(row);
    expect(row.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      footer.getBoundingClientRect().top + 1,
    );

    row.blur();
    panel.root.scrollTop += row.getBoundingClientRect().top - (box.top + 2);
    await focusAndScroll(row);
    expect(row.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      header.getBoundingClientRect().bottom - 1,
    );
  });
});
