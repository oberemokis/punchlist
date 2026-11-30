import { TEMPLATE_NAME_LENGTH, TEMPLATE_TEXT_LENGTH, TEMPLATES_KEY } from "@punchlist/core";
import { afterEach, expect, it, vi } from "vitest";

import optionsHtml from "../src/entrypoints/options/index.html?raw";

const storage = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock("wxt/browser", () => ({ browser: { storage: { local: storage } } }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

async function openOptions() {
  const tab = new DOMParser().parseFromString(optionsHtml, "text/html");
  const templates = tab.querySelector("select");
  const form = tab.querySelector("form");
  const body = tab.querySelector("textarea");
  const status = tab.querySelector("#status");
  if (!templates || !form || !body || !status) throw new Error("Missing template controls");

  vi.resetModules();
  vi.stubGlobal("document", tab);
  await import("../src/entrypoints/options/main.ts");
  await vi.waitFor(() => expect(templates.disabled, status.textContent ?? "").toBe(false));

  return {
    tab,
    body,
    select(id: string) {
      templates.value = id;
      templates.dispatchEvent(new Event("change"));
    },
    async save(message: string) {
      form.dispatchEvent(new Event("submit", { cancelable: true }));
      await vi.waitFor(() => expect(status.textContent).toBe(message));
    },
  };
}

it("rejects a stale parked draft after saving an independent template in the same editor", async () => {
  let persisted: unknown = {
    version: 1,
    templates: [
      { id: "first", name: "First", body: "First\n{prompt}" },
      { id: "second", name: "Second", body: "Second\n{prompt}" },
    ],
  };
  storage.get.mockImplementation(async () => ({ [TEMPLATES_KEY]: persisted }));
  storage.set.mockImplementation(async (value: Record<string, unknown>) => {
    persisted = value[TEMPLATES_KEY];
  });
  vi.stubGlobal("navigator", {
    locks: { request: (_key: string, update: () => Promise<unknown>) => update() },
  });

  const firstTab = await openOptions();
  const secondTab = await openOptions();
  firstTab.select("first");
  firstTab.body.value = "Parked draft\n{prompt}";
  firstTab.select("second");

  secondTab.select("first");
  secondTab.body.value = "Newer first\n{prompt}";
  await secondTab.save("Шаблон сохранён.");
  firstTab.body.value = "Newer second\n{prompt}";
  await firstTab.save("Шаблон сохранён.");

  firstTab.select("first");
  expect(firstTab.body.value).toBe("Parked draft\n{prompt}");
  await firstTab.save("Шаблон изменился в другой вкладке. Обновите эту страницу.");
  expect(firstTab.body.value).toBe("Parked draft\n{prompt}");
  expect(persisted).toEqual({
    version: 1,
    templates: [
      { id: "first", name: "First", body: "Newer first\n{prompt}" },
      { id: "second", name: "Second", body: "Newer second\n{prompt}" },
    ],
  });
});

function storedTemplates(templates: readonly unknown[]): () => unknown {
  let persisted: unknown = { version: 1, templates };
  storage.get.mockImplementation(async () => ({ [TEMPLATES_KEY]: persisted }));
  storage.set.mockImplementation(async (value: Record<string, unknown>) => {
    persisted = value[TEMPLATES_KEY];
  });
  vi.stubGlobal("navigator", {
    locks: { request: (_key: string, update: () => Promise<unknown>) => update() },
  });
  return () => persisted;
}

function control<Type extends Element>(tab: Document, selector: string): Type {
  const element = tab.querySelector<Type>(selector);
  if (element === null) throw new Error(`Missing ${selector}`);
  return element;
}

it("previews the sample prompt a template produces and follows edits of its text", async () => {
  storedTemplates([]);
  const { tab, body } = await openOptions();
  const preview = control<HTMLElement>(tab, "#preview");

  expect(body.value).toBe("{task}\n\n{prompt}");
  expect(preview.textContent).toMatch(
    /^Сделать кнопку заметнее\n\n# Правки интерфейса https:\/\/example\.com\n[\s\S]+\n## 1\. Заказы/u,
  );
  expect(preview.textContent).not.toContain("Что сделать:");

  body.value = "Проверь:\n{prompt}";
  body.dispatchEvent(new Event("input"));
  expect(preview.textContent).toMatch(/^Проверь:\n# Правки интерфейса[\s\S]+\n## 1\. Заказы/u);
  expect(preview.textContent).toContain("**Что сделать:** Сделать кнопку заметнее");

  body.value = "Без маркера";
  body.dispatchEvent(new Event("input"));
  expect(preview.textContent).toBe("Добавьте маркер {prompt}. Пример появится после исправления.");

  body.value = "{prompt}\n{prompt}";
  body.dispatchEvent(new Event("input"));
  expect(preview.textContent).toBe(
    "Маркер {prompt} должен встречаться один раз. Пример появится после исправления.",
  );

  body.value = "{task} {task}\n{prompt}";
  body.dispatchEvent(new Event("input"));
  expect(preview.textContent).toMatch(/^Маркер \{task\} может встречаться не больше/u);
});

it("explains which body rule failed when saving and refuses a marker past the length limit", async () => {
  storedTemplates([]);
  const { tab, body, save } = await openOptions();
  const name = control<HTMLInputElement>(tab, "#name");
  const insertPrompt = control<HTMLButtonElement>(tab, 'button[data-marker="{prompt}"]');

  name.value = "Twice";
  insertPrompt.click();
  await save("Маркер {prompt} должен встречаться один раз.");

  const full = "x".repeat(TEMPLATE_TEXT_LENGTH - 4);
  body.value = full;
  body.setSelectionRange(full.length, full.length);
  insertPrompt.click();
  expect(body.value).toBe(full);
  expect(control<HTMLElement>(tab, "#status").textContent).toBe(
    `Маркер не помещается: текст шаблона ограничен ${TEMPLATE_TEXT_LENGTH} символами.`,
  );

  body.value = "short";
  body.dispatchEvent(new Event("input"));
  expect(control<HTMLElement>(tab, "#status").textContent).toBe("");
  await save("Добавьте маркер {prompt}.");
});

it("keeps the suffix of a long duplicate name and keeps the new draft when the copy is declined", async () => {
  const longName = "N".repeat(TEMPLATE_NAME_LENGTH);
  storedTemplates([{ id: "long", name: longName, body: "Long\n{prompt}" }]);
  const { tab, body, select } = await openOptions();
  const name = control<HTMLInputElement>(tab, "#name");
  const duplicate = control<HTMLButtonElement>(tab, "#duplicate");

  select("long");
  body.value = "Edited\n{prompt}";
  duplicate.click();
  expect(body.value).toBe("Edited\n{prompt}");
  expect(name.value).toBe(`${"N".repeat(TEMPLATE_NAME_LENGTH - 8)} (копия)`);
  expect(name.value).toHaveLength(TEMPLATE_NAME_LENGTH);

  select("long");
  name.value = "Renamed";
  const confirm = vi.fn(() => false);
  vi.stubGlobal("confirm", confirm);
  duplicate.click();
  expect(confirm).toHaveBeenCalledOnce();
  expect(name.value).toBe("Renamed");

  confirm.mockReturnValue(true);
  duplicate.click();
  expect(name.value).toBe("Renamed (копия)");
});

it("does not keep half of an emoji cut by the duplicate name limit", async () => {
  const kept = "N".repeat(TEMPLATE_NAME_LENGTH - 9);
  storedTemplates([{ id: "emoji", name: `${kept}😀`, body: "Emoji\n{prompt}" }]);
  const { tab, select } = await openOptions();
  const name = control<HTMLInputElement>(tab, "#name");

  select("emoji");
  control<HTMLButtonElement>(tab, "#duplicate").click();
  expect(name.value).toBe(`${kept} (копия)`);
});

it("inserts a marker at the caret, replacing the selected text, and refreshes the preview", async () => {
  storedTemplates([]);
  const { tab, body } = await openOptions();
  const preview = control<HTMLElement>(tab, "#preview");
  const insertPrompt = control<HTMLButtonElement>(tab, 'button[data-marker="{prompt}"]');

  body.value = "До ЗАМЕНА после";
  body.setSelectionRange(3, 9);
  insertPrompt.click();

  // happy-dom collapses the caret to the end of the whole value after setRangeText "end", so
  // only the replaced text is asserted here.
  expect(body.value).toBe("До {prompt} после");
  expect(preview.textContent).toMatch(/^До # Правки интерфейса[\s\S]+\n## 1\. Заказы/u);
});

it("starts a new template from the button and saves a duplicate as a separate template", async () => {
  const persisted = storedTemplates([{ id: "first", name: "First", body: "First\n{prompt}" }]);
  const { tab, body, select, save } = await openOptions();
  const name = control<HTMLInputElement>(tab, "#name");
  const duplicate = control<HTMLButtonElement>(tab, "#duplicate");
  const create = control<HTMLButtonElement>(tab, "#create");

  expect(duplicate.hidden).toBe(true);
  select("first");
  expect(duplicate.hidden).toBe(false);

  body.value = "Edited first\n{prompt}";
  duplicate.click();
  expect(name.value).toBe("First (копия)");
  expect(body.value).toBe("Edited first\n{prompt}");
  expect(duplicate.hidden).toBe(true);
  await save("Шаблон сохранён.");

  expect(persisted()).toEqual({
    version: 1,
    templates: [
      { id: "first", name: "First", body: "First\n{prompt}" },
      { id: expect.any(String), name: "First (копия)", body: "Edited first\n{prompt}" },
    ],
  });

  select("first");
  expect(body.value).toBe("Edited first\n{prompt}");
  create.click();
  expect(name.value).toBe("");
  expect(body.value).toBe("{task}\n\n{prompt}");
});
