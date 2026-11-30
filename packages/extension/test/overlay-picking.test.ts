import { afterEach, describe, expect, it } from "vitest";

import { createOverlay } from "../src/content/overlay.ts";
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
  stopOverlay,
} from "./overlay-harness.ts";

const address = document.location.href;

afterEach(() => {
  stopOverlay();
  history.replaceState(null, "", address);
});

// Records the clicks that reach the page element and whether something prevented them.
function pageClicks(target: Element): Event[] {
  const reached: Event[] = [];
  target.addEventListener("click", (event) => reached.push(event));
  return reached;
}

function altP(target: EventTarget): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    altKey: true,
    code: "KeyP",
    bubbles: true,
    cancelable: true,
    composed: true,
  });
  target.dispatchEvent(event);
  return event;
}

function rows(): string[] {
  return [...panel().querySelectorAll(".element-title")].map((row) => row.textContent);
}

function twoButtons(): [HTMLButtonElement, HTMLButtonElement] {
  document.body.innerHTML = "<main><button>Первая</button><button>Вторая</button></main>";
  const [first, second] = document.querySelectorAll("button");
  if (first === undefined || second === undefined) throw new Error("No page buttons");
  return [first, second];
}

describe("picking on the page", () => {
  it("lets clicks through again once Punchlist is turned off while picking", () => {
    const target = pageButton();
    const reached = pageClicks(target);
    const shown = start(fakePorts());

    shown.command("pick:start");
    shown.command("deactivate");
    click(target);

    expect(reached).toHaveLength(1);
    expect(reached[0]?.defaultPrevented).toBe(false);
  });

  it("lets clicks through again once the overlay is disposed while picking", () => {
    const target = pageButton();
    const reached = pageClicks(target);
    const shown = start(fakePorts());

    shown.command("pick:start");
    shown.dispose();
    click(target);

    expect(reached).toHaveLength(1);
    expect(reached[0]?.defaultPrevented).toBe(false);
  });

  it("adds elements with Shift + click and opens the form when Shift is released", () => {
    const [first, second] = twoButtons();
    const shown = start(fakePorts());

    shown.command("pick:start");
    for (const target of [first, second]) {
      target.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: true }),
      );
    }
    expect(panel().open).toBe(false);

    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift", bubbles: true }));

    expect(panel().open).toBe(true);
    expect(rows()).toEqual(["<button> «Первая»", "<button> «Вторая»"]);
  });

  it("cancels picking from the bar without picking the bar", () => {
    pageButton();
    const shown = start(fakePorts());

    shown.command("pick:start");
    button("Отмена").click();

    expect(buttonTexts()).toContain("Выбрать");
    expect(panel().open).toBe(false);
  });

  it("outlines the element under the pointer with its tag", async () => {
    const target = pageButton();
    const shown = start(fakePorts());
    const hover = (): HTMLElement | null => shadow().querySelector(".box.hover");

    shown.command("pick:start");
    target.dispatchEvent(new MouseEvent("pointermove", { bubbles: true }));

    await expect.poll(() => hover()?.hidden).toBe(false);
    expect(hover()?.textContent).toMatch(/^button\[data-testid=pay\] · \d+×\d+$/u);

    button("Отмена").dispatchEvent(
      new MouseEvent("pointermove", { bubbles: true, composed: true }),
    );

    await expect.poll(() => hover()?.hidden).toBe(true);
  });

  it("starts picking on Alt+P", () => {
    pageButton();
    const shown = start(fakePorts());

    shown.command("activate");
    const pressed = altP(document.body);

    expect(pressed.defaultPrevented).toBe(true);
    expect(buttonTexts()).toContain("Отмена");
  });

  it("leaves Alt+P typed in the comment field to the field", () => {
    const shown = start(fakePorts());

    pickAndWrite(shown, pageButton(), "Синяя");
    const pressed = altP(field());

    expect(pressed.defaultPrevented).toBe(false);
    expect(panel().open).toBe(true);
    expect(field().value).toBe("Синяя");
  });
});

describe("turning the overlay on and off", () => {
  it("flips Punchlist on every toggle", () => {
    const shown = start(fakePorts());
    const hosts = (): number => document.querySelectorAll(HOST_SELECTOR).length;

    shown.command("toggle");
    expect(hosts()).toBe(1);

    shown.command("toggle");
    expect(hosts()).toBe(0);

    shown.command("toggle");
    expect(hosts()).toBe(1);
  });

  it("removes the host an older copy of the overlay left on the page", () => {
    const older = createOverlay({ window, ports: fakePorts() });
    older.command("activate");
    const shown = start(fakePorts());

    shown.command("activate");

    expect(document.querySelectorAll(HOST_SELECTOR)).toHaveLength(1);
    older.dispose();
  });

  it("stays off when a write ends after the overlay was disposed", async () => {
    const ports = fakePorts();
    const shown = start(ports);

    pickAndWrite(shown, pageButton(), "Синяя");
    button("Сохранить").click();
    shown.dispose();
    ports.answer(false);
    await settle();

    expect(document.querySelector(HOST_SELECTOR)).toBeNull();
  });
});

describe("the element a save records", () => {
  it("cancels picking from the bar even if the address cannot be used for saves", () => {
    history.replaceState(null, "", "/orders?token=example");
    start(fakePorts()).command("pick:start");
    button("Отмена").click();

    expect(buttonTexts()).toContain("Выбрать");
  });

  it("does not save a comment under an address shared after token redaction", () => {
    history.replaceState(null, "", "/orders?token=s3cr3t-value");
    const ports = fakePorts();
    const shown = start(ports);

    pickAndWrite(shown, pageButton(), "Синяя");
    button("Сохранить").click();

    expect(button("Сохранить").disabled).toBe(true);
    expect(ports.sent).toEqual([]);
  });

  it("records no test id when the attribute is blank", () => {
    document.body.innerHTML = '<main><button data-testid=" ">Оплатить</button></main>';
    const target = document.querySelector("button");
    if (target === null) throw new Error("No page button");
    const ports = fakePorts();
    const shown = start(ports);

    pickAndWrite(shown, target, "Синяя");
    button("Сохранить").click();

    expect(savedItem(ports).elements[0]).not.toHaveProperty("testId");
  });

  it("stores a unique selector without identifiers that contain personal data", () => {
    document.body.innerHTML = `
      <main>
        <button>Отменить</button>
        <button id="reviewer%2540example.test" class="account%40example.test"
          data-testid="profile%40example.test">Оплатить</button>
      </main>`;
    const target = document.querySelector("button + button");
    if (target === null) throw new Error("No page button");
    const ports = fakePorts();
    pickAndWrite(start(ports), target, "Синяя");
    button("Сохранить").click();

    const [record] = savedItem(ports).elements;
    if (record === undefined) throw new Error("No element was saved");
    expect(record).not.toHaveProperty("testId");
    expect(record.selector).not.toContain("example");
    expect([...document.querySelectorAll(record.selector)]).toEqual([target]);
  });
});
