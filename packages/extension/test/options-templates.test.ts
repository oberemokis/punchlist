import { TEMPLATES_KEY } from "@punchlist/core";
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
