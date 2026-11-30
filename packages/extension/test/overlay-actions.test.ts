import { fingerprintOf } from "@punchlist/core";
import { afterEach, describe, expect, it } from "vitest";

import {
  button,
  buttonTexts,
  click,
  fakePorts,
  type FakePorts,
  field,
  pageButton,
  panel,
  pickAndWrite,
  promptCopy,
  savedItem,
  settle,
  shadow,
  start,
  STORED_RECORD,
  stopOverlay,
  storeWithItem,
} from "./overlay-harness.ts";

afterEach(stopOverlay);

// Turns Punchlist on over a store with item "a" and opens that item from the list.
async function openStored(ports: FakePorts): Promise<void> {
  start(ports).command("activate");
  await settle();
  button("Список").click();
  button("1. Текст").click();
}

function cmdEnter(): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key: "Enter",
    metaKey: true,
    bubbles: true,
    cancelable: true,
  });
  field().dispatchEvent(event);
  return event;
}

function promptField(): HTMLTextAreaElement {
  const area = panel().querySelector("textarea.prompt");
  if (!(area instanceof HTMLTextAreaElement)) throw new Error("No prompt");
  return area;
}

describe("a stored item in the panel", () => {
  it("opens with its comment, deletes the item by its id and returns to the list", async () => {
    const ports = fakePorts(storeWithItem("Текст"));
    await openStored(ports);

    expect(field().value).toBe("Текст");

    button("Удалить").click();

    expect(ports.sent).toMatchObject([
      {
        type: "item:delete",
        pageKey: document.location.origin + document.location.pathname,
        id: "a",
        expected: { id: "a", comment: "Текст", elements: [STORED_RECORD] },
      },
    ]);
    expect(panel().open).toBe(true);
    expect(panel().querySelector("h2")?.textContent).toBe("Комментарии на странице");
  });

  it("saves the stored element unchanged when the page no longer has it", async () => {
    const ports = fakePorts(storeWithItem("Текст"));
    await openStored(ports);
    field().value = "Новый текст";
    field().dispatchEvent(new Event("input", { bubbles: true }));
    button("Сохранить").click();

    expect(savedItem(ports)).toEqual({
      id: "a",
      comment: "Новый текст",
      elements: [STORED_RECORD],
    });
  });

  it("shows a refused deletion and leaves the comment in the list", async () => {
    const ports = fakePorts(storeWithItem("Текст"));
    await openStored(ports);
    button("Удалить").click();
    ports.answer(false);
    await settle();

    expect(panel().querySelector(".notice")?.textContent).toContain("Не удалось удалить");
    expect(button("1. Текст").isConnected).toBe(true);
  });

  it("shows a failed read and recovers when storage delivers items", async () => {
    const ports = {
      ...fakePorts(),
      loadItems: async () => {
        throw new Error("Storage temporarily unavailable");
      },
    };
    start(ports).command("activate");
    await settle();
    button("Список").click();

    const status = panel().querySelector(".notice");
    expect(status?.textContent).toContain("Не удалось загрузить комментарии");

    ports.change(storeWithItem("Текст"));
    expect(button("1. Текст").isConnected).toBe(true);
    expect(status?.textContent).toBe("");
  });

  it("does not highlight or re-record a different button using the same selector", async () => {
    const replacement = pageButton();
    replacement.id = "gone";
    const record = { ...STORED_RECORD, text: "Отменить" };
    const ports = fakePorts(storeWithItem("Текст", [record]));
    await openStored(ports);

    expect(shadow().querySelector(".box.picked")).toBeNull();
    field().value = "Новый текст";
    field().dispatchEvent(new Event("input", { bubbles: true }));
    button("Сохранить").click();

    expect(savedItem(ports).elements).toEqual([record]);
  });

  it("keeps both stored records even when they resolve to the same node", async () => {
    const target = pageButton();
    target.id = "gone";
    const fingerprint = fingerprintOf({ tag: "button", text: "Оплатить", components: [] });
    const first = { ...STORED_RECORD, text: "Оплатить", fingerprint };
    const second = { ...first, rect: { ...first.rect, x: 10 } };
    const ports = fakePorts(storeWithItem("Текст", [first, second]));
    await openStored(ports);

    expect(panel().querySelectorAll(".element")).toHaveLength(2);
    button("Сохранить").click();

    expect(savedItem(ports).elements).toEqual([first, second]);
  });
  it("hides Delete for a new item", () => {
    const shown = start(fakePorts());
    pickAndWrite(shown, pageButton(), "Текст");

    expect(button("Удалить").hidden).toBe(true);
  });
});

describe("the prompt view", () => {
  it("copies the prompt text it shows", async () => {
    const copied: string[] = [];
    const ports = {
      ...fakePorts(storeWithItem("Текст")),
      copy: async (text: string) => {
        copied.push(text);
        return true;
      },
    };
    start(ports).command("activate");
    await settle();
    button("Список").click();
    button("Открыть промпт").click();
    promptCopy().click();
    await settle();

    expect(promptField().value).toContain("**Что сделать:** Текст");
    expect(copied).toEqual([promptField().value]);
    expect(promptCopy().classList.contains("copied")).toBe(true);
    expect(promptCopy().getAttribute("aria-label")).toBe("Скопировано");
    expect(panel().querySelector(".copy-status")?.textContent).toBe("");
  });

  it("selects the text and says so when the browser refuses to copy", async () => {
    const ports = { ...fakePorts(storeWithItem("Текст")), copy: async () => false };
    start(ports).command("activate");
    await settle();
    button("Список").click();
    button("Открыть промпт").click();
    promptCopy().click();
    await settle();

    const prompt = promptField();
    expect([prompt.selectionStart, prompt.selectionEnd]).toEqual([0, prompt.value.length]);
    expect(panel().querySelector(".copy-status")?.textContent).toBe(
      "Браузер не дал скопировать. Текст выделен — скопируйте его вручную.",
    );
  });
});

describe("the form of a new item", () => {
  it("saves the selected description when the app reuses the same node", () => {
    const ports = fakePorts();
    const target = pageButton();
    pickAndWrite(start(ports), target, "Текст");
    target.textContent = "Отменить";

    button("Сохранить").click();

    expect(savedItem(ports).elements[0]?.text).toBe("Оплатить");
  });

  it("closes on Discard and sends nothing", () => {
    const ports = fakePorts();
    pickAndWrite(start(ports), pageButton(), "Текст");
    button("Отменить").click();

    expect(panel().open).toBe(false);
    expect(ports.sent).toEqual([]);
  });

  it("removes an element with its × button", () => {
    document.body.innerHTML = "<main><button>Первая</button><button>Вторая</button></main>";
    const [first, second] = document.querySelectorAll("button");
    if (first === undefined || second === undefined) throw new Error("No page buttons");
    const shown = start(fakePorts());
    shown.command("pick:start");
    click(first);
    button("Добавить элементы").click();
    click(second);

    const remove = panel().querySelector('button[aria-label="Убрать <button> «Первая»"]');
    if (!(remove instanceof HTMLButtonElement)) throw new Error("No remove button");
    remove.click();

    const titles = [...panel().querySelectorAll(".element-title")].map((row) => row.textContent);
    expect(titles).toEqual(["<button> «Вторая»"]);
  });

  it("goes back to picking on Add elements", () => {
    pickAndWrite(start(fakePorts()), pageButton(), "Текст");
    button("Добавить элементы").click();

    expect(buttonTexts()).toContain("Отмена");
    expect(panel().open).toBe(false);
  });

  it("saves on Cmd + Enter in the field", () => {
    const ports = fakePorts();
    pickAndWrite(start(ports), pageButton(), "Текст");
    cmdEnter();

    expect(savedItem(ports).comment).toBe("Текст");
  });
});
