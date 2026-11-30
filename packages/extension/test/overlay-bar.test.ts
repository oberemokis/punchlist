import { fingerprintOf, ITEMS_VERSION } from "@punchlist/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createBarView } from "../src/content/bar-view.ts";
import { builder } from "../src/content/build.ts";
import { labelOf } from "../src/content/highlight-view.ts";
import {
  button,
  buttonTexts,
  click,
  fakePorts,
  field,
  pageButton,
  panel,
  pickAndWrite,
  settle,
  shadow,
  start,
  STORED_RECORD,
  stopOverlay,
  storeWithItem,
} from "./overlay-harness.ts";

afterEach(() => {
  stopOverlay();
  vi.restoreAllMocks();
});

const PAGE_KEY = document.location.origin + document.location.pathname;

// A stored record that resolves to the page button made by pageButton().
const PAY_RECORD = {
  ...STORED_RECORD,
  selector: '[data-testid="pay"]',
  text: "Оплатить",
  fingerprint: fingerprintOf({ tag: "button", text: "Оплатить", components: [] }),
};

function hint(): string {
  return shadow().querySelector(".hint")?.textContent ?? "";
}

describe("the bar while picking", () => {
  it("offers Done with the picked count and opens the form with it", () => {
    const [first, second] = ["Первая", "Вторая"].map((text) => {
      const element = document.createElement("button");
      element.textContent = text;
      document.body.append(element);
      return element;
    });
    if (first === undefined || second === undefined) throw new Error("No page buttons");
    start(fakePorts()).command("pick:start");

    expect(button("Готово · 0").hidden).toBe(true);
    expect(hint()).toBe("Кликните элемент на странице.");
    for (const target of [first, second]) {
      target.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: true }),
      );
    }

    const done = button("Готово · 2");
    expect(done.hidden).toBe(false);
    // Cancel sits to the left of Done, and the tab order follows.
    const order = [...shadow().querySelectorAll(".bar-actions > button")];
    expect(order.indexOf(button("Отмена"))).toBeLessThan(order.indexOf(done));
    expect(hint()).toBe("");
    done.click();

    expect(panel().open).toBe(true);
    expect(panel().querySelectorAll(".element")).toHaveLength(2);
  });

  it("keeps focus in the bar when Done goes away because picking ended", () => {
    const bar = createBarView(builder(document), {
      pickCommand: () => undefined,
      finishPicking: () => undefined,
      openList: () => undefined,
      openTemplates: () => undefined,
      undoDelete: () => undefined,
      turnOff: () => undefined,
    });
    // The overlay lives in a shadow root, which is also where the focus lookup is exercised.
    const shadowRoot = document.body.appendChild(document.createElement("div")).attachShadow({
      mode: "open",
    });
    shadowRoot.append(bar.root);
    const model = {
      picking: true,
      pickedCount: 2,
      atLimit: false,
      listAvailable: false,
      undoAvailable: false,
      restoreFailed: false,
      stale: false,
    };
    bar.show(model);
    const done = [...bar.root.querySelectorAll("button")].find(
      (control) => control.textContent === "Готово · 2",
    );
    done?.focus();
    expect(shadowRoot.activeElement).toBe(done);

    bar.show({ ...model, picking: false, pickedCount: 0 });

    expect(done?.hidden).toBe(true);
    expect(shadowRoot.activeElement?.textContent).toBe("Выбрать");
  });

  it("leaves an unchanged status message alone on the next render", () => {
    const bar = createBarView(builder(document), {
      pickCommand: () => undefined,
      finishPicking: () => undefined,
      openList: () => undefined,
      openTemplates: () => undefined,
      undoDelete: () => undefined,
      turnOff: () => undefined,
    });
    const model = {
      picking: false,
      pickedCount: 0,
      atLimit: false,
      listAvailable: true,
      undoAvailable: true,
      restoreFailed: false,
      stale: false,
    };
    bar.show(model);
    const message = bar.root.querySelector(".hint")?.firstChild;

    bar.show({ ...model, pickedCount: 1 });

    expect(message?.textContent).toBe("Комментарий удалён.");
    expect(bar.root.querySelector(".hint")?.firstChild).toBe(message);
  });

  it("starts picking when turned on from the toolbar icon on a page without items", async () => {
    pageButton();
    start(fakePorts()).command("toggle");
    await settle();

    expect(buttonTexts()).toContain("Отмена");
  });

  it("stays idle when turned on from the toolbar icon on a page with items", async () => {
    start(fakePorts(storeWithItem("Текст"))).command("toggle");
    await settle();

    expect(buttonTexts()).toContain("Выбрать");
    expect(panel().open).toBe(false);
  });

  it("disables the list button, and says why, while the page has no items", async () => {
    start(fakePorts()).command("activate");
    await settle();

    expect(button("Список").hidden).toBe(false);
    expect(button("Список").disabled).toBe(true);
    expect(button("Список").title).toBe("Пока нет комментариев");
    expect(buttonTexts()).not.toContain("Скопировать промпт");
  });

  it("keeps focus in the bar when the list button goes away with the last comment", async () => {
    const ports = fakePorts(storeWithItem("Текст"));
    start(ports).command("activate");
    await settle();
    button("Список").focus();

    ports.change({ version: ITEMS_VERSION, items: {} });
    await settle();

    expect(button("Список").disabled).toBe(true);
    expect(shadow().activeElement).toBe(button("Выбрать"));
  });
});

describe("copying from the list", () => {
  function storeWithItems(comments: readonly string[]): unknown {
    const items = comments.map((comment, index) => ({
      id: `item-${index + 1}`,
      number: index + 1,
      comment,
      createdAt: "2026-11-26T10:00:00.000Z",
      elements: [STORED_RECORD],
    }));
    return { version: ITEMS_VERSION, items: { [PAGE_KEY]: items } };
  }

  async function openList(
    copy: (text: string) => Promise<boolean>,
  ): Promise<ReturnType<typeof fakePorts>> {
    const ports = { ...fakePorts(storeWithItems(["Первое", "Второе"])), copy };
    start(ports).command("activate");
    await settle();
    button("Список").click();
    return ports;
  }

  function checkSecond(): void {
    shadow()
      .querySelector<HTMLInputElement>('[aria-label="Выбрать комментарий 2. Второе"]')
      ?.click();
  }

  it("does not confirm a copy that finishes after the selection changed", async () => {
    let finish: (copied: boolean) => void = () => {};
    await openList(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    button("Скопировать").click();
    checkSecond();
    finish(true);
    await settle();

    expect(buttonTexts()).not.toContain("Скопировано ✓");
  });

  it("drops the confirmation when an item goes away in another tab", async () => {
    const ports = await openList(async () => true);
    button("Скопировать").click();
    await settle();
    expect(buttonTexts()).toContain("Скопировано ✓");

    ports.change(storeWithItems(["Первое"]));
    await settle();

    expect(buttonTexts()).toContain("Скопировать");
    expect(buttonTexts()).not.toContain("Скопировано ✓");
  });

  it("copies the prompt of every item at once and confirms until the selection changes", async () => {
    const copied: string[] = [];
    await openList(async (text) => {
      copied.push(text);
      return true;
    });
    button("Скопировать").click();
    await settle();

    expect(copied).toHaveLength(1);
    expect(copied[0]).toMatch(/^# Правки интерфейса[\s\S]+Первое[\s\S]+Второе/u);
    expect(button("Скопировано ✓").disabled).toBe(false);
    expect(shadow().querySelector("textarea.prompt")).toBeNull();

    shadow()
      .querySelector<HTMLInputElement>('[aria-label="Выбрать комментарий 2. Второе"]')
      ?.click();
    expect(buttonTexts()).not.toContain("Скопировано ✓");
  });

  it("copies only the checked items", async () => {
    const copied: string[] = [];
    await openList(async (text) => {
      copied.push(text);
      return true;
    });
    shadow()
      .querySelector<HTMLInputElement>('[aria-label="Выбрать комментарий 2. Второе"]')
      ?.click();
    button("Скопировать").click();
    await settle();

    expect(copied[0]).toContain("**Что сделать:** Второе");
    expect(copied[0]).not.toContain("Первое");
  });

  it("opens the prompt of the same items for manual copying when the browser refuses", async () => {
    await openList(async () => false);
    shadow()
      .querySelector<HTMLInputElement>('[aria-label="Выбрать комментарий 2. Второе"]')
      ?.click();
    button("Скопировать").click();
    await settle();

    const prompt = shadow().querySelector("textarea.prompt");
    expect(prompt).toBeInstanceOf(HTMLTextAreaElement);
    expect(prompt instanceof HTMLTextAreaElement ? prompt.value : "").toContain("Второе");
    expect(prompt instanceof HTMLTextAreaElement ? prompt.value : "").not.toContain("Первое");
    expect(prompt instanceof HTMLTextAreaElement && !prompt.hidden).toBe(true);
    expect(prompt instanceof HTMLTextAreaElement ? prompt.selectionEnd : 0).toBe(
      prompt instanceof HTMLTextAreaElement ? prompt.value.length : -1,
    );
  });
});

describe("undoing a deletion", () => {
  async function deleteStored(): Promise<{
    ports: ReturnType<typeof fakePorts>;
    overlay: ReturnType<typeof start>;
  }> {
    const ports = fakePorts(storeWithItem("Текст"));
    const overlay = start(ports);
    overlay.command("activate");
    await settle();
    button("Список").click();
    button("1. Текст").click();
    button("Удалить").click();
    ports.answer(true);
    await settle();
    return { ports, overlay };
  }

  it("offers Restore after a deletion and saves the item again without an expected version", async () => {
    const { ports } = await deleteStored();

    expect(button("Вернуть").hidden).toBe(false);
    expect(hint()).toBe("Комментарий удалён.");
    button("Вернуть").click();

    expect(ports.sent[1]).toEqual({
      type: "item:save",
      pageKey: PAGE_KEY,
      item: { id: "a", comment: "Текст", elements: [STORED_RECORD] },
    });
    expect(button("Вернуть").hidden).toBe(true);
  });

  it("says so when the item could not be restored", async () => {
    const { ports } = await deleteStored();
    button("Вернуть").click();
    ports.answer(false);
    await settle();

    expect(hint()).toBe("Не удалось вернуть комментарий.");
  });

  it("forgets the deleted item when Punchlist turns off", async () => {
    const { overlay } = await deleteStored();
    overlay.command("deactivate");
    overlay.command("activate");
    await settle();

    expect(button("Вернуть").hidden).toBe(true);
  });
});

describe("undoing a deletion from the list", () => {
  it("offers Restore inside the list, since the bar is hidden under the panel", async () => {
    const ports = fakePorts(storeWithItem("Текст"));
    start(ports).command("activate");
    await settle();
    button("Список").click();
    button("1. Текст").click();
    button("Удалить").click();
    ports.answer(true);
    await settle();

    const undo = panel().querySelector<HTMLElement>(".undo");
    expect(panel().open).toBe(true);
    expect(undo?.hidden).toBe(false);
    expect(undo?.textContent).toContain("Комментарий удалён.");
    button("Вернуть").click();

    expect(ports.sent[1]).toMatchObject({ type: "item:save", item: { id: "a" } });
    expect(panel().querySelector<HTMLElement>(".undo")?.hidden).toBe(true);
    ports.answer(false);
    await settle();
    expect(panel().querySelector(".notice")?.textContent).toContain(
      "Не удалось вернуть комментарий.",
    );
  });
});

// happy-dom lays nothing out, so a page element gets a box of its own to count as shown.
function shownPageButton(bounds = new DOMRect(40, 60, 120, 32)): HTMLElement {
  const target = pageButton();
  vi.spyOn(target, "getBoundingClientRect").mockReturnValue(bounds);
  return target;
}

async function badgeTopOver(bounds: DOMRect): Promise<string | undefined> {
  shownPageButton(bounds);
  start(fakePorts(storeWithItem("Текст", [PAY_RECORD]))).command("activate");
  await settle();
  await expect.poll(() => shadow().querySelector(".marker-badge")).not.toBeNull();
  return shadow().querySelector<HTMLElement>(".marker-badge")?.style.top;
}

describe("markers of saved items", () => {
  it("numbers the element of a saved item and opens the item from its badge", async () => {
    shownPageButton();
    start(fakePorts(storeWithItem("Текст", [PAY_RECORD]))).command("activate");
    await settle();

    await expect.poll(() => shadow().querySelector(".marker-badge")).not.toBeNull();
    const badge = shadow().querySelector<HTMLButtonElement>(".marker-badge");
    expect(badge?.textContent).toBe("1");
    expect(badge?.getAttribute("aria-label")).toBe("Открыть комментарий 1");
    badge?.click();

    expect(panel().open).toBe(true);
    expect(field().value).toBe("Текст");
  });

  it("pulls the badge of an element at the top edge into view", async () => {
    expect(await badgeTopOver(new DOMRect(40, 0, 120, 32))).toBe("12px");
  });

  it("lets the badge leave with an element scrolled above the viewport", async () => {
    expect(await badgeTopOver(new DOMRect(40, -200, 120, 32))).toBe("-168px");
  });

  it("marks a list row whose elements are not on the page", async () => {
    start(fakePorts(storeWithItem("Текст"))).command("activate");
    await settle();
    button("Список").click();

    const detail = panel().querySelector(".item-detail");
    expect(detail?.textContent).toContain("не найден на странице");
    expect(detail?.classList.contains("missing")).toBe(true);
  });

  it("leaves out an element that resolves but is hidden", async () => {
    pageButton();
    start(fakePorts(storeWithItem("Текст", [PAY_RECORD]))).command("activate");
    await settle();
    await new Promise((resolve) => requestAnimationFrame(resolve));

    expect(shadow().querySelector(".marker-badge")).toBeNull();
    button("Список").click();
    expect(panel().querySelector(".item-detail")?.classList.contains("missing")).toBe(true);
  });

  it("outlines the elements of a list row under the pointer", async () => {
    shownPageButton();
    start(fakePorts(storeWithItem("Текст", [PAY_RECORD]))).command("activate");
    await settle();
    button("Список").click();
    panel().querySelector("li")?.dispatchEvent(new Event("pointerenter"));

    expect(shadow().querySelectorAll(".box.spot")).toHaveLength(1);
    panel().querySelector("li")?.dispatchEvent(new Event("pointerleave"));
    expect(shadow().querySelectorAll(".box.spot")).toHaveLength(0);
  });

  it("clears an element row outline even when picking starts under the pointer", () => {
    const target = shownPageButton();
    const overlay = start(fakePorts());
    pickAndWrite(overlay, target, "Текст");
    const row = panel().querySelector(".element");
    row?.dispatchEvent(new Event("pointerenter"));
    expect(shadow().querySelectorAll(".box.spot")).toHaveLength(1);

    button("Добавить элементы").click();
    row?.dispatchEvent(new Event("pointerleave"));

    expect(shadow().querySelectorAll(".box.spot")).toHaveLength(0);
  });
});

describe("form notices", () => {
  it("keeps progress in a status and failures in an alert", async () => {
    const ports = fakePorts();
    pickAndWrite(start(ports), pageButton(), "Текст");
    button("Сохранить").click();

    const status = panel().querySelector('[role="status"].notice');
    const alert = panel().querySelector('[role="alert"].notice');
    expect(status?.textContent).toBe("Сохраняю…");
    expect(alert?.textContent).toBe("");

    ports.answer(false);
    await settle();
    expect(status?.textContent).toBe("");
    expect(alert?.textContent).not.toBe("");
  });

  it("keeps the list available and says it is loading until the stored items are read", async () => {
    let finish: (value: unknown) => void = () => undefined;
    const ports = {
      ...fakePorts(),
      loadItems: () => new Promise<unknown>((resolve) => (finish = resolve)),
    };
    start(ports).command("activate");

    expect(button("Список").disabled).toBe(false);
    button("Список").click();
    expect(panel().textContent).toContain("Загружаем комментарии…");
    expect(panel().querySelector<HTMLElement>(".empty")?.hidden).toBe(true);

    finish(storeWithItem("Текст"));
    await settle();

    expect(panel().textContent).not.toContain("Загружаем комментарии…");
    expect(panel().querySelectorAll(".items li")).toHaveLength(1);
  });

  it("says there are no comments once the read finds none", async () => {
    start(fakePorts()).command("activate");
    await settle();

    expect(button("Список").disabled).toBe(true);
  });

  it("puts Back on the left and Delete next to Save, red, only for a saved item", async () => {
    pickAndWrite(start(fakePorts()), pageButton(), "Текст");

    expect(buttonTexts()).toContain("Назад");
    expect(button("Удалить").hidden).toBe(true);
    const footer = shadow().querySelector(".panel-footer");
    expect([...(footer?.querySelectorAll("button") ?? [])].map((each) => each.textContent)).toEqual(
      ["Назад", "Удалить", "Сохранить"],
    );
  });
});

describe("labels", () => {
  it("prints no keyboard shortcuts, only announces them", () => {
    pickAndWrite(start(fakePorts()), pageButton(), "Текст");

    expect(shadow().textContent).not.toMatch(/Alt\+P|⌥|⌘|Ctrl|Shift|Esc/u);
    expect(shadow().querySelector("kbd")).toBeNull();
    expect(button("Сохранить").getAttribute("aria-keyshortcuts")).toBe("Meta+Enter Control+Enter");
    expect(button("Сохранить").title).toBe("");
  });

  it("names a hovered element by test id, then id, then first class, with its size", () => {
    const bounds = new DOMRect(0, 0, 120.4, 32.6);
    const element = document.createElement("div");
    element.className = "card wide";
    expect(labelOf(element, bounds)).toBe("div.card · 120×33");

    element.id = "summary";
    expect(labelOf(element, bounds)).toBe("div#summary · 120×33");

    element.dataset["testid"] = "x".repeat(40);
    expect(labelOf(element, bounds)).toBe(`div[data-testid=${"x".repeat(32)}…] · 120×33`);
  });

  it("clicking a page element still opens the form from the bar's idle state", () => {
    const target = pageButton();
    start(fakePorts()).command("pick:start");
    click(target);

    expect(panel().open).toBe(true);
  });
});
