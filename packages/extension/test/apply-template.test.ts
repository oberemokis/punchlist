import {
  ITEMS_KEY,
  TEMPLATES_KEY,
  type BackgroundRequest,
  type PromptTemplate,
} from "@punchlist/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ItemStorage } from "../src/background/apply-request.ts";
import { applyTemplateRequest, isTemplateRequest } from "../src/background/apply-template.ts";
import { carryOut, lockNameOf } from "../src/background/carry-out.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

const FIRST: PromptTemplate = { id: "a", name: "Первый", body: "{prompt}" };
const SECOND: PromptTemplate = { id: "b", name: "Второй", body: "{task}\n{prompt}" };

function memoryStorage(initial: Record<string, unknown> = {}): ItemStorage & {
  readonly data: Record<string, unknown>;
} {
  const data = { ...initial };
  return {
    data,
    get: async (key) => (Object.hasOwn(data, key) ? { [key]: data[key] } : {}),
    set: async (items) => {
      Object.assign(data, items);
    },
  };
}

function stored(...templates: PromptTemplate[]): Record<string, unknown> {
  return { [TEMPLATES_KEY]: { version: 1, templates } };
}

function save(template: PromptTemplate, expected?: PromptTemplate): BackgroundRequest {
  return { type: "template:save", template, ...(expected === undefined ? {} : { expected }) };
}

async function apply(request: BackgroundRequest, storage: ItemStorage): Promise<boolean> {
  if (!isTemplateRequest(request)) throw new Error("not a template request");
  return applyTemplateRequest({ request, storage });
}

describe("applyTemplateRequest", () => {
  it("writes the first template into an empty store", async () => {
    const storage = memoryStorage();

    await expect(apply(save(FIRST), storage)).resolves.toBe(true);

    expect(storage.data[TEMPLATES_KEY]).toEqual({ version: 1, templates: [FIRST] });
  });

  it("replaces a template and deletes another", async () => {
    const storage = memoryStorage(stored(FIRST, SECOND));
    const edited = { ...FIRST, name: "Новое имя" };

    await expect(apply(save(edited, FIRST), storage)).resolves.toBe(true);
    await expect(apply({ type: "template:delete", expected: SECOND }, storage)).resolves.toBe(true);

    expect(storage.data[TEMPLATES_KEY]).toEqual({ version: 1, templates: [edited] });
  });

  it("writes nothing when the template changed since it was opened", async () => {
    const storage = memoryStorage(stored({ ...FIRST, body: "Чужое\n{prompt}" }));

    await expect(apply(save({ ...FIRST, name: "Моё" }, FIRST), storage)).resolves.toBe(false);

    expect(storage.data[TEMPLATES_KEY]).toEqual(
      stored({ ...FIRST, body: "Чужое\n{prompt}" })[TEMPLATES_KEY],
    );
  });

  it("never overwrites templates it cannot read or a newer version wrote", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const newer = { [TEMPLATES_KEY]: { version: 99, templates: [] } };
    const broken = { [TEMPLATES_KEY]: "not templates" };

    for (const initial of [newer, broken]) {
      const storage = memoryStorage(initial);

      await expect(apply(save(FIRST), storage)).resolves.toBe(false);

      expect(storage.data).toEqual(initial);
    }
  });
});

describe("carryOut", () => {
  it("sends template requests to the template store and takes the template lock", async () => {
    const storage = memoryStorage();
    const request = save(FIRST);

    expect(lockNameOf(request)).toBe(TEMPLATES_KEY);
    await expect(carryOut({ request, storage, now: new Date() })).resolves.toBe(true);

    expect(Object.keys(storage.data)).toEqual([TEMPLATES_KEY]);
  });

  it("keeps item requests on the items lock", () => {
    expect(lockNameOf({ type: "items:clear", scope: "all" })).toBe(ITEMS_KEY);
  });
});
