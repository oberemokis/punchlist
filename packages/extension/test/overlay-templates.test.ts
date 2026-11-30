import { PROMPT_TEMPLATE_LIMIT, type PromptTemplate } from "@punchlist/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  button,
  fakePorts,
  type FakePorts,
  panel,
  settle,
  start,
  stopOverlay,
  storeWithItem,
} from "./overlay-harness.ts";

// happy-dom cannot answer which element of a shadow tree has focus once a test has focused one
// and its overlay is gone, so these tests leave focus alone; where focus goes is a browser matter.
beforeEach(() => {
  for (const prototype of [
    HTMLSelectElement.prototype,
    HTMLInputElement.prototype,
    HTMLTextAreaElement.prototype,
  ]) {
    vi.spyOn(prototype, "focus").mockImplementation(() => undefined);
  }
});

afterEach(() => {
  stopOverlay();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const MINE: PromptTemplate = {
  id: "mine",
  name: "Мой шаблон",
  body: "Сначала:\n{task}\n\n{prompt}",
};

function stored(...templates: PromptTemplate[]): unknown {
  return { version: 1, templates };
}

async function openEditor(ports: FakePorts): Promise<void> {
  start(ports).command("activate");
  await settle();
  button("Список").click();
  button("Открыть промпт").click();
  button("Править шаблоны").click();
}

function nameField(): HTMLInputElement {
  const found = panel().querySelector(".template-editor input");
  if (!(found instanceof HTMLInputElement)) throw new Error("No name field");
  return found;
}

function bodyField(): HTMLTextAreaElement {
  const found = panel().querySelector("textarea.template-body");
  if (!(found instanceof HTMLTextAreaElement)) throw new Error("No body field");
  return found;
}

function write(field: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

function status(): string {
  return panel().querySelector(".template-editor .notice")?.textContent ?? "";
}

function chooser(): HTMLSelectElement {
  const found = panel().querySelector(".template-editor select");
  if (!(found instanceof HTMLSelectElement)) throw new Error("No template list");
  return found;
}

describe("the template editor in the panel", () => {
  it("shows the stored templates and a sample of the shown template", async () => {
    await openEditor(fakePorts(storeWithItem("Текст"), stored(MINE)));
    await settle();

    expect([...chooser().options].map((option) => option.textContent)).toEqual([
      "Новый шаблон",
      "Мой шаблон",
    ]);
    expect(panel().querySelector(".template-sample")?.textContent).toContain("# Правки интерфейса");

    chooser().value = "mine";
    chooser().dispatchEvent(new Event("change"));

    expect(nameField().value).toBe("Мой шаблон");
    expect(bodyField().value).toBe(MINE.body);
    expect(button("Удалить").hidden).toBe(false);
  });

  it("asks the writer to save a new template and shows it once it is stored", async () => {
    const ports = fakePorts(storeWithItem("Текст"));
    await openEditor(ports);
    write(nameField(), "  Для ревью ");
    write(bodyField(), "Проверь:\n{prompt}");
    button("Сохранить").click();
    await settle();

    expect(ports.sent).toEqual([
      {
        type: "template:save",
        template: { id: "request-1", name: "Для ревью", body: "Проверь:\n{prompt}" },
      },
    ]);
    ports.answer(true);
    await settle();
    expect(status()).toBe("Шаблон сохранён.");

    const saved = { id: "request-1", name: "Для ревью", body: "Проверь:\n{prompt}" };
    ports.changeTemplates(stored(saved));
    expect(chooser().value).toBe("request-1");

    button("Назад").click();
    const options = [...panel().querySelectorAll("select option")].map(
      (entry) => entry.textContent,
    );
    expect(options).toContain("Для ревью");
  });

  it("sends the version it opened, so the writer can refuse a stale edit", async () => {
    const ports = fakePorts(storeWithItem("Текст"), stored(MINE));
    await openEditor(ports);
    await settle();
    chooser().value = "mine";
    chooser().dispatchEvent(new Event("change"));
    write(bodyField(), "Новое\n{prompt}");
    button("Сохранить").click();
    await settle();

    expect(ports.sent).toEqual([
      {
        type: "template:save",
        template: { ...MINE, body: "Новое\n{prompt}" },
        expected: MINE,
      },
    ]);
    ports.answer(false);
    await settle();

    expect(status()).toContain("Не удалось сохранить");
    expect(button("Сохранить").disabled).toBe(false);
    expect(bodyField().value).toBe("Новое\n{prompt}");
  });

  it("explains a template it cannot save without asking the writer", async () => {
    const ports = fakePorts(storeWithItem("Текст"));
    await openEditor(ports);

    write(nameField(), " ");
    button("Сохранить").click();
    expect(status()).toBe("Введите название шаблона.");

    write(nameField(), "Имя");
    write(bodyField(), "Без маркера");
    button("Сохранить").click();
    expect(status()).toBe("Добавьте маркер {prompt}.");
    expect(ports.sent).toEqual([]);
  });

  it("stops adding at the limit", async () => {
    const many = Array.from({ length: PROMPT_TEMPLATE_LIMIT }, (_value, index) => ({
      id: `t${index}`,
      name: `Шаблон ${index}`,
      body: "{prompt}",
    }));
    const ports = fakePorts(storeWithItem("Текст"), stored(...many));
    await openEditor(ports);
    await settle();
    write(nameField(), "Ещё один");
    button("Сохранить").click();

    expect(status()).toBe(`Можно сохранить до ${PROMPT_TEMPLATE_LIMIT} шаблонов.`);
    expect(ports.sent).toEqual([]);
  });

  it("deletes a template on the second press, naming the version to remove", async () => {
    const ports = fakePorts(storeWithItem("Текст"), stored(MINE));
    await openEditor(ports);
    await settle();
    chooser().value = "mine";
    chooser().dispatchEvent(new Event("change"));
    button("Удалить").click();
    await settle();

    expect(ports.sent).toEqual([]);
    button("Точно удалить?").click();
    await settle();

    expect(ports.sent).toEqual([{ type: "template:delete", expected: MINE }]);
    ports.answer(true);
    await settle();
    expect(status()).toBe("Шаблон удалён.");
    expect(chooser().value).toBe("");
  });

  it("disarms the deletion when another template is shown", async () => {
    const ports = fakePorts(storeWithItem("Текст"), stored(MINE));
    await openEditor(ports);
    await settle();
    chooser().value = "mine";
    chooser().dispatchEvent(new Event("change"));
    button("Удалить").click();
    chooser().value = "";
    chooser().dispatchEvent(new Event("change"));
    chooser().value = "mine";
    chooser().dispatchEvent(new Event("change"));
    button("Удалить").click();
    await settle();

    expect(ports.sent).toEqual([]);
  });

  it("announces the deletion question and forgets it when the editor is left and reopened", async () => {
    const ports = fakePorts(storeWithItem("Текст"), stored(MINE));
    await openEditor(ports);
    await settle();
    chooser().value = "mine";
    chooser().dispatchEvent(new Event("change"));
    button("Удалить").click();

    expect(status()).toBe("Точно удалить?");
    button("Назад").click();
    button("Править шаблоны").click();
    expect(status()).toBe("");
    button("Удалить").click();
    await settle();

    expect(ports.sent).toEqual([]);
  });

  it("builds the editor from the templates as they are now, not as the view was built", async () => {
    const ports = fakePorts(storeWithItem("Текст"), stored());
    start(ports).command("activate");
    await settle();
    button("Список").click();
    button("Открыть промпт").click();
    ports.changeTemplates(stored(MINE));
    await settle();
    button("Править шаблоны").click();

    expect([...chooser().options].map((option) => option.value)).toEqual(["", "mine"]);
  });

  it("sends a retried new template under the same id, so a lost reply cannot store it twice", async () => {
    const ports = fakePorts(storeWithItem("Текст"), stored());
    await openEditor(ports);
    await settle();
    write(nameField(), "Новый");
    write(bodyField(), "{prompt}");

    button("Сохранить").click();
    await settle();
    ports.answer(false);
    await settle();
    button("Сохранить").click();
    await settle();

    const [first, second] = ports.sent;
    expect(first).toMatchObject({ type: "template:save" });
    expect(second).toEqual(first);
  });

  it("keeps unsaved edits while another template is shown, and across Back", async () => {
    const ports = fakePorts(storeWithItem("Текст"), stored(MINE));
    await openEditor(ports);
    await settle();
    chooser().value = "mine";
    chooser().dispatchEvent(new Event("change"));
    write(bodyField(), "Черновик\n{prompt}");

    chooser().value = "";
    chooser().dispatchEvent(new Event("change"));
    chooser().value = "mine";
    chooser().dispatchEvent(new Event("change"));
    expect(bodyField().value).toBe("Черновик\n{prompt}");

    button("Назад").click();
    button("Править шаблоны").click();
    expect(bodyField().value).toBe("Черновик\n{prompt}");
  });

  it("copies a template under a new name for editing", async () => {
    const ports = fakePorts(storeWithItem("Текст"), stored(MINE));
    await openEditor(ports);
    await settle();
    chooser().value = "mine";
    chooser().dispatchEvent(new Event("change"));
    button("Дублировать").click();

    expect(chooser().value).toBe("");
    expect(nameField().value).toBe("Мой шаблон (копия)");
    expect(bodyField().value).toBe(MINE.body);
  });
});
