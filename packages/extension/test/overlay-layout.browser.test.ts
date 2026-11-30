import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import { createBarView, type BarActions } from "../src/content/bar-view.ts";
import { builder } from "../src/content/build.ts";
import { createMarkersView } from "../src/content/markers-view.ts";
import { OVERLAY_CSS } from "../src/content/overlay-styles.ts";
import type { FormModel, ListRow, PanelActions, PickedRow } from "../src/content/panel-model.ts";
import { createPanelView } from "../src/content/panel-view.ts";

// Layout of the bar and the panel in real engines (D17, layer 3): happy-dom lays nothing out.

const WIDE = { width: 1100, height: 700 };
const SINGLE_LINE_HEIGHT = 40;
// Padding of the bar plus its one pixel border.
const BAR_PADDING = 9;
// Five cards of 48px and four gaps of 8px.
const FIVE_CARDS_HEIGHT = 272;

function noop(): undefined {
  return undefined;
}

const BAR_ACTIONS: BarActions = {
  pickCommand: noop,
  finishPicking: noop,
  openList: noop,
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
  saveTemplate: async () => null,
  deleteTemplate: async () => false,
  close: noop,
  canCopy: () => false,
  copy: async () => false,
  openList: noop,
  dismiss: noop,
};

const IDLE = {
  picking: false,
  pickedCount: 0,
  atLimit: false,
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

function elementRowsOf(count: number): PickedRow[] {
  return Array.from({ length: count }, (_unused, index) => ({
    target: index,
    tag: "button",
    text: `Кнопка ${index + 1}`,
    selector: `#button-${index}`,
  }));
}

function formOf(count: number, lineCount: number): FormModel {
  const lines = Array.from({ length: lineCount }, (_unused, index) => `- Строка ${index}`);
  const text = `# Заголовок\n\n${lines.join("\n")}`;

  return {
    kind: "form",
    stored: false,
    rows: elementRowsOf(count),
    comment: "Сделать заметнее",
    saving: false,
    pageMoved: false,
    owner: "https://shop.test/orders",
    notice: "none",
    prompt: {
      kind: "draft-prompt",
      text,
      templates: [],
      templatesFailed: false,
      task: "",
      context: text,
    },
  };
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

  it("makes the bar exactly as wide as its content", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const bar = createBarView(builder(document), BAR_ACTIONS);
    shadow.append(bar.root);
    const close = bar.root.querySelector<HTMLElement>(".close");
    const first = bar.root.querySelector<HTMLElement>(".bar-actions > button:not([hidden])");
    if (close === null || first === null) throw new Error("The bar did not render");

    for (const model of [IDLE, { ...IDLE, undoAvailable: true }]) {
      bar.show(model);
      const bounds = bar.root.getBoundingClientRect();
      const firstLeft = bar.root.querySelector<HTMLElement>(".bar-actions > button:not([hidden])");

      expect(firstLeft?.getBoundingClientRect().left).toBeCloseTo(bounds.left + BAR_PADDING, 0);
      expect(close.getBoundingClientRect().right).toBeCloseTo(bounds.right - BAR_PADDING, 0);
    }
  });

  it("puts Cancel at the left edge while picking, even when the status line is wider", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const bar = createBarView(builder(document), BAR_ACTIONS);
    shadow.append(bar.root);
    bar.show({ ...IDLE, picking: true });
    const cancel = bar.root.querySelector<HTMLElement>(".bar-actions > button:not([hidden])");
    if (cancel === null) throw new Error("The bar did not render");

    expect(cancel.textContent).toBe("Отмена");
    expect(cancel.getBoundingClientRect().left).toBeCloseTo(
      bar.root.getBoundingClientRect().left + BAR_PADDING,
      0,
    );
  });

  it("fills text buttons from the start and leaves the icon buttons bare", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const bar = createBarView(builder(document), BAR_ACTIONS);
    shadow.append(bar.root);
    bar.show(IDLE);
    const list = [...bar.root.querySelectorAll<HTMLElement>(".bar-actions > button")].find(
      (candidate) => candidate.textContent === "Список",
    );
    const close = bar.root.querySelector<HTMLElement>(".close");
    if (list === undefined || close === null) throw new Error("The bar did not render");
    const filled = getComputedStyle(list).backgroundColor;

    expect(filled).not.toBe("rgba(0, 0, 0, 0)");
    expect(getComputedStyle(close).backgroundColor).toBe("rgba(0, 0, 0, 0)");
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

  it("scrolls only the prompt text, across the whole width, under the copy icon", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const panel = createPanelView(builder(document), PANEL_ACTIONS);
    shadow.append(panel.root);
    const lines = Array.from({ length: 200 }, (_, index) => `- Строка ${index}`);
    panel.show({
      kind: "prompt",
      text: `# Заголовок\n\n${lines.join("\n")}`,
      templates: [],
      templatesFailed: false,
    });

    const rendered = panel.root.querySelector<HTMLElement>(".prompt-rendered");
    const copy = panel.root.querySelector<HTMLElement>("button.copy-icon");
    if (rendered === null || copy === null) throw new Error("The prompt did not render");
    const area = rendered.parentElement;
    if (area === null) throw new Error("The prompt has no area");

    expect(panel.root.scrollHeight).toBeLessThanOrEqual(panel.root.clientHeight);
    expect(rendered.scrollHeight).toBeGreaterThan(rendered.clientHeight);
    expect(copy.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      rendered.getBoundingClientRect().top,
    );
    expect(rendered.getBoundingClientRect().width).toBeCloseTo(
      area.getBoundingClientRect().width,
      0,
    );
  });

  it("shows at most five element cards, apart from each other, and fades the hidden edge", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const panel = createPanelView(builder(document), PANEL_ACTIONS);
    shadow.append(panel.root);
    panel.show(formOf(8, 3));
    // A resize observer reports after the frame callbacks of the frame the panel opened in.
    await nextFrame();
    await nextFrame();

    const list = panel.root.querySelector<HTMLElement>(".elements");
    if (list === null) throw new Error("The form has no element list");
    const [first, second] = list.querySelectorAll<HTMLElement>(".element");
    if (first === undefined || second === undefined) throw new Error("The cards did not render");

    expect(second.getBoundingClientRect().top - first.getBoundingClientRect().bottom).toBe(8);
    expect(list.clientHeight).toBe(FIVE_CARDS_HEIGHT);
    expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
    expect(list.classList.contains("fade-bottom")).toBe(true);
    expect(list.classList.contains("fade-top")).toBe(false);

    list.scrollTop = list.scrollHeight;
    await nextFrame();
    await nextFrame();

    expect(list.classList.contains("fade-top")).toBe(true);
    expect(list.classList.contains("fade-bottom")).toBe(false);
  });

  it("does not scroll or fade a list of up to five element cards", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const panel = createPanelView(builder(document), PANEL_ACTIONS);
    shadow.append(panel.root);
    panel.show(formOf(5, 3));
    await nextFrame();

    const list = panel.root.querySelector<HTMLElement>(".elements");
    if (list === null) throw new Error("The form has no element list");

    expect(list.scrollHeight).toBeLessThanOrEqual(list.clientHeight);
    expect(list.classList.contains("fade-top")).toBe(false);
    expect(list.classList.contains("fade-bottom")).toBe(false);
  });

  it.each([1, 3])(
    "keeps a long prompt inside its own area in a form with %i elements",
    async (count) => {
      await page.viewport(WIDE.width, WIDE.height);
      const shadow = mountStyled();
      const panel = createPanelView(builder(document), PANEL_ACTIONS);
      shadow.append(panel.root);
      panel.show(formOf(count, 3));
      const form = panel.root.querySelector<HTMLElement>("form");
      if (form === null) throw new Error("The panel has no form");
      const shortHeight = form.getBoundingClientRect().height;

      panel.show(formOf(count, 400));
      const rendered = panel.root.querySelector<HTMLElement>(".prompt-rendered");
      const area = rendered?.parentElement;
      const footer = panel.root.querySelector<HTMLElement>(".panel-footer");
      if (rendered === null || !area || footer === null) throw new Error("The form did not render");

      expect(form.getBoundingClientRect().height).toBe(shortHeight);
      expect(rendered.scrollHeight).toBeGreaterThan(rendered.clientHeight);
      // When the view does not fit, the panel scrolls; at its end the footer is below the prompt.
      panel.root.scrollTop = panel.root.scrollHeight;
      expect(footer.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        area.getBoundingClientRect().bottom,
      );
    },
  );

  it("keeps the prompt above the footer on a narrow viewport", async () => {
    await page.viewport(380, WIDE.height);
    await nextFrame();
    const shadow = mountStyled();
    const panel = createPanelView(builder(document), PANEL_ACTIONS);
    shadow.append(panel.root);
    panel.show(formOf(2, 400));

    const rendered = panel.root.querySelector<HTMLElement>(".prompt-rendered");
    const area = rendered?.parentElement;
    const footer = panel.root.querySelector<HTMLElement>(".panel-footer");
    if (rendered === null || !area || footer === null) throw new Error("The form did not render");

    panel.root.scrollTop = panel.root.scrollHeight;

    expect(area.getBoundingClientRect().height).toBeGreaterThanOrEqual(240);
    expect(footer.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      area.getBoundingClientRect().bottom,
    );
  });

  it("keeps the prompt view above its footer on a short viewport", async () => {
    await page.viewport(WIDE.width, 480);
    await nextFrame();
    const shadow = mountStyled();
    const panel = createPanelView(builder(document), PANEL_ACTIONS);
    shadow.append(panel.root);
    panel.show({
      kind: "prompt",
      text: formOf(1, 400).prompt.text,
      templates: [],
      templatesFailed: false,
    });

    const area = panel.root.querySelector<HTMLElement>(".prompt-area");
    const footer = panel.root.querySelector<HTMLElement>(".panel-footer");
    if (area === null || footer === null) throw new Error("The prompt did not render");

    expect(footer.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      area.getBoundingClientRect().bottom,
    );
  });

  it.each([
    [1100, 600],
    [380, 700],
  ])("fits the template editor into the panel at %i x %i", async (width, height) => {
    await page.viewport(width, height);
    await nextFrame();
    const shadow = mountStyled();
    const panel = createPanelView(builder(document), PANEL_ACTIONS);
    shadow.append(panel.root);
    panel.show({
      kind: "prompt",
      text: "# Заголовок",
      templates: [{ id: "t", name: "Мой шаблон", body: "{task}\n{prompt}" }],
      templatesFailed: false,
    });
    const edit = [...panel.root.querySelectorAll("button")].find(
      (candidate) => candidate.textContent === "Править шаблоны",
    );
    if (edit === undefined) throw new Error("The prompt view has no editor button");
    await userEvent.click(edit);
    await nextFrame();

    const editor = panel.root.querySelector<HTMLElement>(".template-editor");
    const body = panel.root.querySelector<HTMLElement>("textarea.template-body");
    const footer = panel.root.querySelector<HTMLElement>(".panel-footer");
    if (editor === null || body === null || footer === null) throw new Error("No editor");

    expect(panel.root.scrollWidth).toBeLessThanOrEqual(panel.root.clientWidth);
    // The fields fill the width of the editor, with the same margin on both sides.
    const editorBox = editor.getBoundingClientRect();
    const bodyBox = body.getBoundingClientRect();
    expect(bodyBox.left - editorBox.left).toBeCloseTo(editorBox.right - bodyBox.right, 0);

    panel.root.scrollTop = panel.root.scrollHeight;
    await nextFrame();
    expect(footer.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      panel.root.getBoundingClientRect().bottom + 1,
    );
  });

  it("draws every comment of the list as a card of its own, like the picked elements", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const panel = createPanelView(builder(document), PANEL_ACTIONS);
    shadow.append(panel.root);
    panel.show({
      kind: "list",
      rows: rowsOf(3),
      deleteFailed: false,
      readFailed: false,
      undoAvailable: false,
      restoreFailed: false,
    });

    const cards = [...panel.root.querySelectorAll<HTMLElement>(".items li")];
    const [first, second] = cards.map((card) => card.getBoundingClientRect());
    expect(cards).toHaveLength(3);
    expect(second?.top).toBeCloseTo((first?.bottom ?? 0) + 8, 0);
    expect(getComputedStyle(cards[0] as HTMLElement).borderTopLeftRadius).toBe("8px");
    expect(getComputedStyle(cards[0] as HTMLElement).backgroundColor).toBe("rgb(245, 244, 239)");
    expect(first?.height).toBeGreaterThanOrEqual(48);
  });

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

describe("the color of a comment marker", () => {
  it("stays under the pointer: the theme's button hover does not repaint the badge", async () => {
    await page.viewport(WIDE.width, WIDE.height);
    const shadow = mountStyled();
    const target = document.createElement("div");
    target.style.cssText = "position:fixed;left:200px;top:200px;width:120px;height:40px";
    document.body.append(target);
    const markers = createMarkersView(builder(document), { openItem: noop });
    shadow.append(markers.root);
    markers.show([{ id: "a", number: 2, elements: [target] }]);
    const badge = shadow.querySelector<HTMLElement>(".marker-badge");
    if (badge === null) throw new Error("No badge");
    const resting = getComputedStyle(badge).backgroundColor;

    await userEvent.hover(badge);

    expect(resting).toBe("rgb(37, 99, 235)");
    expect(getComputedStyle(badge).backgroundColor).toBe(resting);
  });
});
