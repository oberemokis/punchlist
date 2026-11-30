import { ITEMS_VERSION, PICK_LIMIT } from "@punchlist/core";
import { afterEach, expect, it } from "vitest";

import {
  button,
  click,
  fakePorts,
  field,
  pageButton,
  panel,
  promptCopy,
  savedItem,
  settle,
  start,
  STORED_RECORD,
  stopOverlay,
} from "./overlay-harness.ts";

afterEach(stopOverlay);

function storedHistory(): unknown {
  const page = document.location.origin + document.location.pathname;
  const items = ["First change", "Second change", "Third change"].map((comment, index) => ({
    id: `item-${index}`,
    number: index + 1,
    comment,
    createdAt: "2026-11-26T10:00:00.000Z",
    elements: [STORED_RECORD],
  }));
  return { version: ITEMS_VERSION, items: { [page]: items } };
}

function control<T extends "div" | "input" | "select" | "textarea">(
  tag: T,
  selector: string,
): HTMLElementTagNameMap[T] {
  const controls = [...panel().querySelectorAll(tag)];
  const element = controls.find((candidate) => candidate.matches(selector));
  if (element === undefined) throw new Error(`No ${tag} matching ${selector}`);
  return element;
}

function shiftClick(target: Element): void {
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
}

it("previews a draft in its template and copies the same text without saving", async () => {
  const target = pageButton();
  const ports = fakePorts();
  const copied: string[] = [];
  const shown = start({
    ...ports,
    loadTemplates: async () => ({
      version: 1,
      templates: [
        { id: "task", name: "Task and context", body: "Задача: {task}\n\n{prompt}" },
        { id: "wrapper", name: "Context wrapper", body: "Ревью\n\n{prompt}" },
      ],
    }),
    copy: async (text) => {
      copied.push(text);
      return true;
    },
  });
  shown.command("pick:start");
  click(target);
  await settle();

  const template = control("select", "select");
  template.value = "task";
  template.dispatchEvent(new Event("change", { bubbles: true }));
  expect(promptCopy().disabled).toBe(true);
  field().value = "Проверить мобильную версию";
  field().dispatchEvent(new Event("input", { bubbles: true }));

  const preview = control("textarea", ".prompt");
  expect(preview.value).toMatch(/^Задача: Проверить мобильную версию\n/u);
  expect(preview.value).toContain("Оплатить");
  expect(preview.value).not.toContain("Что сделать:");
  promptCopy().click();
  await settle();
  expect(copied).toEqual([preview.value]);
  expect(ports.sent).toEqual([]);

  template.value = "wrapper";
  template.dispatchEvent(new Event("change", { bubbles: true }));
  expect(preview.value).toMatch(/^Ревью\n/u);
  expect(preview.value).toContain("**Что сделать:** Проверить мобильную версию");
  button("Добавить элементы").click();
  button("Отмена").click();
  const rendered = control("div", ".prompt-rendered");
  expect(rendered.hidden).toBe(false);
  expect(rendered.querySelector("strong")?.textContent).toBe("Что сделать:");
  expect(panel().querySelector("details")).toBeNull();
  control("textarea", ".prompt").dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }),
  );
  expect(savedItem(ports).comment).toBe("Проверить мобильную версию");
});

it("shows and selects the Markdown when the browser refuses to copy", async () => {
  const target = pageButton();
  const pending = Promise.withResolvers<boolean>();
  start({ ...fakePorts(), copy: () => pending.promise }).command("pick:start");
  click(target);
  field().value = "Update";
  field().dispatchEvent(new Event("input", { bubbles: true }));
  const text = control("textarea", ".prompt");
  expect(text.hidden).toBe(true);
  expect(control("div", ".prompt-rendered").hidden).toBe(false);
  promptCopy().click();
  pending.resolve(false);
  await settle();

  const status = panel().querySelector(".copy-status");
  expect(text.hidden).toBe(false);
  expect(text.value).toMatch(/^# /u);
  expect([text.selectionStart, text.selectionEnd]).toEqual([0, text.value.length]);
  expect(status?.textContent).toBe(
    "Браузер не дал скопировать. Текст выделен — скопируйте его вручную.",
  );
});

it("collects Shift-clicks until the last Shift is released and saves the remaining elements", () => {
  document.body.innerHTML =
    "<main><button>One</button><button>Two</button><button>Three</button></main>";
  const targets = [...document.querySelectorAll("main button")];
  const ports = fakePorts();
  start(ports).command("activate");
  button("Выбрать").click();

  for (const target of targets) shiftClick(target);
  const [first] = targets;
  if (first === undefined) throw new Error("No page targets");
  first.textContent = "One changed after picking";
  shiftClick(first);
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift", shiftKey: true }));
  expect(panel().open).toBe(false);
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift" }));

  field().value = "Update both";
  field().dispatchEvent(new Event("input", { bubbles: true }));
  button("Сохранить").click();
  expect(savedItem(ports).elements.map(({ text }) => text)).toEqual(["Two", "Three"]);
});

it("stays in picking when the first Shift-click is rejected at the limit", () => {
  document.body.innerHTML = Array.from(
    { length: PICK_LIMIT + 1 },
    (_, index) => `<button>Target ${index + 1}</button>`,
  ).join("");
  const [first, ...others] = document.querySelectorAll("body > button");
  const extra = others.pop();
  if (first === undefined || extra === undefined) throw new Error("Missing page targets");
  const ports = fakePorts();
  start(ports).command("activate");
  button("Выбрать").click();

  for (const target of [first, ...others]) shiftClick(target);
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift" }));
  button("Добавить элементы").click();
  shiftClick(extra);
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift" }));
  expect(panel().open).toBe(false);

  shiftClick(first);
  shiftClick(extra);
  shiftClick(first);
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift" }));
  field().value = "Update the selection";
  field().dispatchEvent(new Event("input", { bubbles: true }));
  button("Сохранить").click();
  expect(savedItem(ports).elements.map(({ text }) => text)).toEqual(
    [...others, extra].map((target) => target.textContent),
  );
});

it("returns to the written draft when Shift-click removes its last target", () => {
  document.body.innerHTML = "<main><button>Old target</button><button>New target</button></main>";
  const [original, replacement] = document.querySelectorAll("main button");
  if (original === undefined || replacement === undefined) throw new Error("Missing page targets");
  const ports = fakePorts();
  start(ports).command("activate");
  button("Выбрать").click();
  click(original);
  field().value = "Keep this comment";
  field().dispatchEvent(new Event("input", { bubbles: true }));

  button("Добавить элементы").click();
  shiftClick(original);
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift" }));
  expect(field().value).toBe("Keep this comment");
  expect(button("Сохранить").disabled).toBe(true);
  expect(panel().textContent).not.toContain("Old target");

  button("Добавить элементы").click();
  click(replacement);
  button("Сохранить").click();
  expect(savedItem(ports).comment).toBe("Keep this comment");
  expect(savedItem(ports).elements.map(({ text }) => text)).toEqual(["New target"]);
});

it("copies checked comments in history order with the selected template and the task text", async () => {
  const copied: string[] = [];
  let calls = 0;
  start({
    ...fakePorts(storedHistory()),
    loadTemplates: async () => ({
      version: 1,
      templates: [{ id: "review", name: "Review", body: "Task: {task}\n\n{prompt}\n\nEnd" }],
    }),
    // Every other copy is refused, which is what opens the prompt view.
    copy: async (text) => {
      calls += 1;
      if (calls % 2 === 1) return false;
      copied.push(text);
      return true;
    },
  }).command("activate");
  await settle();
  button("Список").click();
  control("input", '[aria-label="Выбрать комментарий 3. Third change"]').click();
  control("input", '[aria-label="Выбрать комментарий 1. First change"]').click();
  button("Скопировать").click();
  await settle();

  const template = control("select", "select");
  template.value = "review";
  template.dispatchEvent(new Event("change", { bubbles: true }));
  const task = control("textarea", ".prompt-task");
  task.value = "Check mobile";
  task.dispatchEvent(new Event("input", { bubbles: true }));
  promptCopy().click();
  await settle();

  expect(copied).toEqual([control("textarea", ".prompt").value]);
  const [prompt = ""] = copied;
  expect(prompt).toMatch(/^Task: Check mobile\n[\s\S]+First change[\s\S]+Third change\n\nEnd$/u);
  expect(prompt).not.toContain("Second change");

  button("К списку").click();
  button("2. Second change").click();
  button("Добавить элементы").click();
  const target = document.createElement("button");
  target.textContent = "Additional element";
  document.body.append(target);
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift" }));
  expect(panel().open).toBe(false);
  shiftClick(target);
  button("Отмена").click();
  expect(field().value).toBe("Second change");
  button("Назад").click();

  expect(control("input", '[aria-label="Выбрать комментарий 1. First change"]').checked).toBe(true);
  expect(control("input", '[aria-label="Выбрать комментарий 3. Third change"]').checked).toBe(true);
  control("input", ".history-controls input").click();
  control("input", ".history-controls input").click();
  button("Скопировать").click();
  await settle();
  expect(control("select", "select").value).toBe("review");
  expect(control("textarea", ".prompt-task").value).toBe("Check mobile");
  expect(control("textarea", ".prompt").value).toContain("**Что сделать:** Second change");
});
