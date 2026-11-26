import { ITEMS_VERSION } from "@punchlist/core";
import { afterEach, expect, it } from "vitest";

import {
  button,
  click,
  fakePorts,
  field,
  panel,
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

function control<T extends "input" | "select" | "textarea">(
  tag: T,
  selector: string,
): HTMLElementTagNameMap[T] {
  const controls = [...panel().querySelectorAll(tag)];
  const element = controls.find((candidate) => candidate.matches(selector));
  if (element === undefined) throw new Error(`No ${tag} matching ${selector}`);
  return element;
}

it("keeps picking until Done, toggles repeated clicks off, and saves the remaining elements together", () => {
  document.body.innerHTML =
    "<main><button>One</button><button>Two</button><button>Three</button></main>";
  const targets = [...document.querySelectorAll("main button")];
  const ports = fakePorts();
  start(ports).command("activate");
  button("Выбрать несколько").click();
  expect(button("Готово").disabled).toBe(true);

  for (const target of targets) click(target);
  const [first] = targets;
  if (first === undefined) throw new Error("No page targets");
  first.textContent = "One changed after picking";
  click(first);
  expect(panel().open).toBe(false);
  button("Готово").click();

  field().value = "Update both";
  field().dispatchEvent(new Event("input", { bubbles: true }));
  button("Сохранить").click();
  expect(savedItem(ports).elements.map(({ text }) => text)).toEqual(["Two", "Three"]);
});

it("copies checked comments in history order with the selected template and the task text", async () => {
  const copied: string[] = [];
  start({
    ...fakePorts(storedHistory()),
    loadTemplates: async () => ({
      version: 1,
      templates: [{ id: "review", name: "Review", body: "Task: {task}\n\n{prompt}\n\nEnd" }],
    }),
    copy: async (text) => {
      copied.push(text);
      return true;
    },
  }).command("activate");
  await settle();
  button("Список").click();
  control("input", '[aria-label="Выбрать комментарий 3. Third change"]').click();
  control("input", '[aria-label="Выбрать комментарий 1. First change"]').click();
  button("Промпт выбранных").click();

  const template = control("select", "select");
  template.value = "review";
  template.dispatchEvent(new Event("change", { bubbles: true }));
  const task = control("textarea", ".prompt-task");
  task.value = "Check mobile";
  task.dispatchEvent(new Event("input", { bubbles: true }));
  button("Скопировать").click();
  await settle();

  expect(copied).toEqual([control("textarea", ".prompt").value]);
  const [prompt = ""] = copied;
  expect(prompt).toMatch(/^Task: Check mobile\n[\s\S]+First change[\s\S]+Third change\n\nEnd$/u);
  expect(prompt).not.toContain("Second change");

  button("К списку").click();
  button("2. Second change").click();
  button("Добавить несколько").click();
  const target = document.createElement("button");
  target.textContent = "Additional element";
  document.body.append(target);
  click(target);
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift" }));
  expect(panel().open).toBe(false);
  button("Отмена").click();
  expect(field().value).toBe("Second change");
  button("Не сохранять").click();

  expect(control("input", '[aria-label="Выбрать комментарий 1. First change"]').checked).toBe(true);
  expect(control("input", '[aria-label="Выбрать комментарий 3. Third change"]').checked).toBe(true);
  control("input", ".history-controls input").click();
  button("Промпт выбранных").click();
  expect(control("select", "select").value).toBe("review");
  expect(control("textarea", ".prompt-task").value).toBe("Check mobile");
  expect(control("textarea", ".prompt").value).toContain("Что сделать: Second change");
});
