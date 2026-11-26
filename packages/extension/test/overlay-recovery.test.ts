import { afterEach, describe, expect, it } from "vitest";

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
  savedItem,
  settle,
  shadow,
  start,
  STORED_RECORD,
  stopOverlay,
  storeWithItem,
} from "./overlay-harness.ts";

let address: string | null = null;

afterEach(() => {
  stopOverlay();
  if (address !== null) history.replaceState(null, "", address);
  address = null;
});

// Moves the page the way a single-page app does, and puts it back after the test.
function navigate(path: string): void {
  address ??= document.URL;
  history.pushState(null, "", path);
}

describe("the overlay when the page or the extension changes under it", () => {
  it("saves an element that the page replaced after it was picked", () => {
    const target = pageButton();
    const ports = fakePorts();
    const shown = start(ports);

    pickAndWrite(shown, target, "Сделать синей");
    target.replaceWith(document.createElement("button"));
    button("Сохранить").click();

    expect(ports.sent).toHaveLength(1);
    expect(ports.sent[0]).toMatchObject({
      type: "item:save",
      item: { elements: [{ tag: "button", text: "Оплатить", selector: '[data-testid="pay"]' }] },
    });
  });

  it("keeps a written form on navigation but saves it only on its original page", () => {
    navigate("/orders?order=1");
    const ports = fakePorts();
    pickAndWrite(start(ports), pageButton(), "Сделать синей");
    const original = `${location.origin}/orders`;

    navigate("/orders?order=2");
    button("Сохранить").click();
    expect(ports.sent).toEqual([]);
    expect(field().value).toBe("Сделать синей");
    expect(button("Сохранить").disabled).toBe(true);
    expect(shadow().textContent).toContain("Вернитесь на исходную страницу");

    navigate("/orders?order=1");
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(button("Сохранить").disabled).toBe(false);
    button("Сохранить").click();

    expect(ports.sent).toMatchObject([{ type: "item:save", pageKey: original }]);
  });

  it("closes a prompt when an SPA route changes and the old copy button does nothing", async () => {
    navigate("/orders?order=1");
    let clipboard = "";
    const ports = {
      ...fakePorts(storeWithItem("Текст", [{ ...STORED_RECORD, url: document.URL }])),
      copy: async (text: string) => {
        clipboard = text;
        return true;
      },
    };
    start(ports).command("activate");
    await settle();
    button("Список").click();
    button("Промпт всех").click();
    const copy = button("Скопировать");

    navigate("/orders?order=2");
    copy.click();
    expect(panel().open).toBe(false);
    expect(clipboard).toBe("");

    button("Список").click();
    expect(shadow().textContent).toContain("На этой странице пока нет комментариев");
  });

  it("cancels manual copying from a prompt after the address changes", async () => {
    navigate("/orders?order=1");
    start(fakePorts(storeWithItem("Текст", [{ ...STORED_RECORD, url: document.URL }]))).command(
      "activate",
    );
    await settle();
    button("Список").click();
    button("Промпт всех").click();
    const prompt = shadow().querySelector("textarea.prompt");
    if (prompt === null) throw new Error("No prompt");

    navigate("/orders?order=2");
    const copy = new Event("copy", { bubbles: true, cancelable: true });
    prompt.dispatchEvent(copy);

    expect(copy.defaultPrevented).toBe(true);
    expect(panel().open).toBe(false);
  });

  it("recognizes two different routes even if their redacted addresses are equal", () => {
    navigate("/#!/orders/first@example.test?panel=edit");
    const ports = fakePorts();
    pickAndWrite(start(ports), pageButton(), "Сделать синей");

    navigate("/#!/orders/second@example.test?panel=edit");
    button("Сохранить").click();

    expect(ports.sent).toEqual([]);
    expect(button("Сохранить").disabled).toBe(true);
    expect(field().value).toBe("Сделать синей");
  });

  it("does not load legacy comments under an ambiguous redacted page key", async () => {
    navigate("/#!/orders/second@example.test");
    const masked = `${location.origin}/#!/orders/[email]`;
    const ports = fakePorts({
      version: 1,
      items: {
        [masked]: [
          {
            id: "a",
            number: 1,
            comment: "Первый заказ",
            createdAt: "2026-11-26T10:00:00.000Z",
            elements: [{ ...STORED_RECORD, url: masked }],
          },
        ],
      },
    });
    start(ports).command("activate");
    await settle();
    button("Список").click();

    expect(shadow().textContent).not.toContain("Первый заказ");
    expect(button("Промпт всех").disabled).toBe(true);
  });

  it.each([
    ["Escape", "Оплатить"],
    ["Shift", "Оплатить, Отменить"],
  ])("preserves element snapshots when finishing a re-pick with %s", (key, expected) => {
    const target = pageButton();
    const ports = fakePorts();
    pickAndWrite(start(ports), target, "Сделать синей");
    button("Добавить элементы").click();

    target.textContent = "Отменить";
    target.dispatchEvent(
      new MouseEvent("click", { shiftKey: true, bubbles: true, cancelable: true }),
    );
    window.dispatchEvent(
      new KeyboardEvent(key === "Escape" ? "keydown" : "keyup", { key, bubbles: true }),
    );
    expect(panel().querySelectorAll(".element-title")).toHaveLength(expected.split(", ").length);
    button("Сохранить").click();

    expect(
      savedItem(ports)
        .elements.map((record) => record.text)
        .join(", "),
    ).toBe(expected);
  });

  it("ignores a target removed by an earlier capture listener", () => {
    const target = pageButton();
    window.addEventListener("click", () => target.remove(), { capture: true, once: true });
    const ports = fakePorts();
    start(ports).command("pick:start");
    click(target);

    expect(target.isConnected).toBe(false);
    expect(panel().open).toBe(false);
    expect(buttonTexts()).toContain("Отмена");
    expect(ports.sent).toEqual([]);
  });

  it("brings a written form back when turned on again on the same page (P-FORM-2)", () => {
    const shown = start(fakePorts());

    pickAndWrite(shown, pageButton(), "Сделать синей");
    shown.command("deactivate");
    shown.command("activate");

    expect(panel().open).toBe(true);
    expect(field().value).toBe("Сделать синей");
  });

  it("drops a written form when the app moved to another page while off (P-FORM-2)", () => {
    const shown = start(fakePorts());

    pickAndWrite(shown, pageButton(), "Сделать синей");
    shown.command("deactivate");
    navigate("/other");
    shown.command("activate");

    expect(panel().open).toBe(false);
    expect(buttonTexts()).toContain("Выбрать");
    shown.command("deactivate");
    shown.command("activate");
    expect(panel().open).toBe(false);
  });

  it("stops picking and asks for a reload once the extension is gone", () => {
    const target = pageButton();
    const ports = fakePorts();
    const shown = start(ports);

    shown.command("pick:start");
    ports.orphan();
    click(target);

    expect(panel().open).toBe(false);
    expect(ports.sent).toHaveLength(0);
    expect(shadow().textContent).toContain("Расширение обновилось — перезагрузите страницу.");
    expect(button("Выбрать").disabled).toBe(true);
  });

  it("lets clicks through and stops once another copy removed its host while picking", () => {
    const target = pageButton();
    const shown = start(fakePorts());
    const reached: Event[] = [];
    window.addEventListener("click", (event) => reached.push(event), { once: true });

    shown.command("pick:start");
    document.querySelector(HOST_SELECTOR)?.remove();
    click(target);
    shown.command("activate");

    expect(reached).toHaveLength(1);
    expect(reached[0]?.defaultPrevented).toBe(false);
    expect(document.querySelector(HOST_SELECTOR)).toBeNull();
  });

  it("lets Alt+P through and stops once another copy removed its host", () => {
    const shown = start(fakePorts());
    const press = new KeyboardEvent("keydown", {
      altKey: true,
      code: "KeyP",
      bubbles: true,
      cancelable: true,
    });

    shown.command("activate");
    document.querySelector(HOST_SELECTOR)?.remove();
    document.body.dispatchEvent(press);
    shown.command("activate");

    expect(press.defaultPrevented).toBe(false);
    expect(document.querySelector(HOST_SELECTOR)).toBeNull();
  });
});
