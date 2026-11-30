import { ITEMS_VERSION } from "@punchlist/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HOST_SELECTOR } from "../src/content/overlay-ui.ts";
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
  stopOverlay,
} from "./overlay-harness.ts";

afterEach(stopOverlay);

describe("the overlay", () => {
  it("adds one marked host when turned on and removes it when turned off (P-ACT-6)", async () => {
    const shown = start(fakePorts());

    shown.command("activate");
    expect(document.querySelectorAll(HOST_SELECTOR)).toHaveLength(1);
    expect(document.querySelector(HOST_SELECTOR)?.hasAttribute("data-punchlist")).toBe(true);
    expect(document.querySelector(HOST_SELECTOR)?.shadowRoot).toBeNull();
    await settle();
    expect(button("Список").disabled).toBe(true);

    shown.command("toggle");
    expect(document.querySelector(HOST_SELECTOR)).toBeNull();
  });

  it("picks an element without letting the click reach the page (P-PICK-2)", () => {
    const target = pageButton();
    const pageClick = vi.fn();
    target.addEventListener("click", pageClick);
    const shown = start(fakePorts());

    shown.command("pick:start");
    click(target);

    expect(pageClick).not.toHaveBeenCalled();
    expect(panel().open).toBe(true);
    expect(shadow().querySelector(".element-title")?.textContent).toBe("<button> «Оплатить»");
    expect(shadow().querySelector(".element-selector")?.textContent).toBe('[data-testid="pay"]');
  });

  it("cancels picking on Escape and keeps the key from the page (P-PICK-3)", () => {
    const pageKey = vi.fn();
    window.addEventListener("keydown", pageKey);
    const shown = start(fakePorts());

    shown.command("pick:start");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true }));
    window.removeEventListener("keydown", pageKey);

    expect(pageKey).not.toHaveBeenCalled();
    expect(buttonTexts()).toContain("Выбрать");
    expect(buttonTexts()).not.toContain("Отмена");
    expect(panel().open).toBe(false);
  });

  it("saves the comment through the background and closes once it is written", async () => {
    const target = pageButton();
    const ports = fakePorts();
    const shown = start(ports);

    pickAndWrite(shown, target, "Сделать синей");
    button("Сохранить").click();

    expect(ports.sent).toHaveLength(1);
    expect(ports.sent[0]).toMatchObject({
      type: "item:save",
      pageKey: document.location.origin + document.location.pathname,
      item: {
        id: "request-1",
        comment: "Сделать синей",
        elements: [
          { tag: "button", text: "Оплатить", selector: '[data-testid="pay"]', testId: "pay" },
        ],
      },
    });
    expect(field().readOnly).toBe(true);

    ports.answer(true);
    await settle();
    expect(panel().open).toBe(false);
  });

  it("keeps the form and says so when the write fails", async () => {
    const target = pageButton();
    const ports = fakePorts();
    const shown = start(ports);

    pickAndWrite(shown, target, "Сделать синей");
    button("Сохранить").click();
    ports.answer(false);
    await settle();

    expect(panel().open).toBe(true);
    expect(field().readOnly).toBe(false);
    expect(field().value).toBe("Сделать синей");
    expect(shadow().querySelector(".notice")?.textContent).toBe(
      "Не удалось сохранить. Попробуйте ещё раз.",
    );
  });

  it("counts and lists the items of this page as they change", async () => {
    const ports = fakePorts();
    const shown = start(ports);
    shown.command("activate");
    const page = document.location.origin + document.location.pathname;

    ports.change({
      version: ITEMS_VERSION,
      items: {
        [page]: [
          {
            id: "a",
            number: 1,
            comment: "Первая\nстрока",
            createdAt: "2026-11-26T10:00:00.000Z",
            elements: [
              {
                url: document.URL,
                pageTitle: "",
                breadcrumbs: [],
                tag: "button",
                text: "",
                components: [],
                selector: "button",
                rect: { x: 0, y: 0, width: 1, height: 1 },
                viewport: { width: 1, height: 1 },
                fingerprint: "f",
              },
            ],
          },
        ],
      },
    });
    await settle();
    expect(button("Список").hidden).toBe(false);
    button("Список").click();

    expect(panel().querySelectorAll(".items li")).toHaveLength(1);
    button("1. Первая").click();
    expect(field().value).toBe("Первая\nстрока");
  });
});
