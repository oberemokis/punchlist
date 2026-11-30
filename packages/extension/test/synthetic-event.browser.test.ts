import { ITEMS_VERSION, pageKey, type BackgroundRequest } from "@punchlist/core";
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { createOverlay, type Overlay } from "../src/content/overlay.ts";
import type { OverlayPorts } from "../src/content/overlay-ports.ts";
import { clickOverlay } from "./click-overlay.ts";
import { shadow } from "./overlay-shadow.ts";

// Page script reaches the overlay through the page's DOM and can dispatch events that imitate
// the user. Real engines mark them `isTrusted: false`; happy-dom does not, so this runs only in
// browser mode (D17, layer 3).

interface RecordingPorts extends OverlayPorts {
  readonly sent: BackgroundRequest[];
}

function recordingPorts(stored: unknown = undefined): RecordingPorts {
  const sent: BackgroundRequest[] = [];

  return {
    sent,
    send: (request) => {
      sent.push(request);
      return new Promise<boolean>(() => undefined);
    },
    loadItems: async () => stored,
    loadTemplates: async () => undefined,
    watchTemplates: () => () => {},
    watchItems: () => () => undefined,
    copy: async () => true,
    newId: () => "request-1",
    alive: () => true,
  };
}

let overlay: Overlay | null = null;
const address = document.URL;

afterEach(() => {
  overlay?.dispose();
  overlay = null;
  document.body.replaceChildren();
  if (document.URL !== address) history.replaceState(null, "", address);
});

function button(text: string): HTMLButtonElement {
  const found = [...shadow().querySelectorAll("button")].find(
    (candidate) =>
      candidate.textContent === text ||
      candidate.querySelector(".item-title")?.textContent === text,
  );
  if (found === undefined) throw new Error(`No button ${text}`);
  return found;
}

function buttonTexts(): string[] {
  return [...shadow().querySelectorAll("button")].map((candidate) => candidate.textContent);
}

function field(): HTMLTextAreaElement {
  const found = shadow().querySelector("textarea");
  if (found === null) throw new Error("No field");
  return found;
}

function panelOpen(): boolean {
  return shadow().querySelector("dialog")?.open === true;
}

function pageButton(): HTMLButtonElement {
  const target = document.createElement("button");
  target.textContent = "Оплатить";
  document.body.append(target);
  return target;
}

function start(ports: OverlayPorts): Overlay {
  overlay = createOverlay({ window, ports });
  return overlay;
}

async function openForm(ports: OverlayPorts, comment: string): Promise<void> {
  const target = pageButton();
  start(ports).command("pick:start");
  await userEvent.click(target);
  await userEvent.keyboard(comment);
}

function storedItem(): unknown {
  const key = pageKey(document.URL);
  if (!key.ok) throw new Error("The test page has no page key");

  return {
    version: ITEMS_VERSION,
    items: {
      [key.key]: [
        {
          id: "item-1",
          number: 1,
          comment: "Первая",
          createdAt: "2026-11-26T10:00:00.000Z",
          elements: [
            {
              url: document.URL,
              pageTitle: "",
              breadcrumbs: [],
              tag: "button",
              text: "Оплатить",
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
  };
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("events that page script dispatches", () => {
  it("do not start picking from the bar", () => {
    start(recordingPorts()).command("activate");

    button("Выбрать").click();

    expect(buttonTexts()).not.toContain("Отмена");
  });

  it("do not start picking through Alt+P", () => {
    start(recordingPorts()).command("activate");

    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "π", code: "KeyP", altKey: true, bubbles: true }),
    );

    expect(buttonTexts()).not.toContain("Отмена");
  });

  it("pick nothing and cancel nothing while the user picks", () => {
    const target = pageButton();
    start(recordingPorts()).command("pick:start");

    target.click();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    expect(panelOpen()).toBe(false);
    expect(buttonTexts()).toContain("Отмена");
  });

  it("neither change the comment nor save it", async () => {
    history.replaceState(null, "", "/orders");
    const ports = recordingPorts();
    await openForm(ports, "Синяя");

    field().value = "Удалите всё";
    field().dispatchEvent(new Event("input", { bubbles: true }));
    button("Сохранить").click();
    field().dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", metaKey: true, ctrlKey: true, bubbles: true }),
    );

    expect(ports.sent).toEqual([]);
    expect(field().value).toBe("Синяя");

    await clickOverlay(button("Сохранить"));
    expect(ports.sent).toMatchObject([{ type: "item:save", item: { comment: "Синяя" } }]);
  });

  it("do not delete a stored item", async () => {
    history.replaceState(null, "", "/orders");
    pageButton();
    const ports = recordingPorts(storedItem());
    start(ports).command("activate");
    await settle();
    await clickOverlay(button("Список"));
    await clickOverlay(button("1. Первая"));

    button("Удалить").click();

    expect(ports.sent).toEqual([]);
    expect(panelOpen()).toBe(true);
  });
});
