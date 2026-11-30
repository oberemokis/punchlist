import { describe, expect, it } from "vitest";

import { PROMPT_TEMPLATE_LIMIT, type PromptTemplate } from "../src/prompt-template.ts";
import { applyTemplateChange } from "../src/template-change.ts";

const FIRST: PromptTemplate = { id: "a", name: "Первый", body: "{prompt}" };
const SECOND: PromptTemplate = { id: "b", name: "Второй", body: "{task}\n{prompt}" };

function many(count: number): PromptTemplate[] {
  return Array.from({ length: count }, (_value, index) => ({
    id: `t${index}`,
    name: `Шаблон ${index}`,
    body: "{prompt}",
  }));
}

describe("applyTemplateChange", () => {
  it("adds a template that did not exist", () => {
    expect(applyTemplateChange([FIRST], { type: "save", template: SECOND })).toEqual({
      ok: true,
      templates: [FIRST, SECOND],
    });
  });

  it("replaces a template that is still as the editor opened it", () => {
    const edited = { ...FIRST, body: "Новое\n{prompt}" };

    expect(
      applyTemplateChange([FIRST, SECOND], { type: "save", template: edited, expected: FIRST }),
    ).toEqual({ ok: true, templates: [edited, SECOND] });
  });

  it("refuses an edit of a template that changed in the meantime", () => {
    const changed = { ...FIRST, name: "Другое имя" };

    expect(
      applyTemplateChange([changed], {
        type: "save",
        template: { ...FIRST, body: "Новое\n{prompt}" },
        expected: FIRST,
      }),
    ).toEqual({ ok: false, reason: "conflict" });
  });

  it("refuses to add a template under an id that now holds other text", () => {
    const other = { ...FIRST, body: "Другое\n{prompt}" };

    expect(applyTemplateChange([other], { type: "save", template: FIRST })).toEqual({
      ok: false,
      reason: "conflict",
    });
  });

  it("takes a repeated save of a new template as done, not as a conflict", () => {
    expect(applyTemplateChange([FIRST], { type: "save", template: FIRST })).toEqual({
      ok: true,
      templates: [FIRST],
    });
  });

  it("refuses to edit a template that was deleted elsewhere", () => {
    expect(
      applyTemplateChange([SECOND], { type: "save", template: FIRST, expected: FIRST }),
    ).toEqual({ ok: false, reason: "conflict" });
  });

  it("deletes the template that is still as the editor opened it", () => {
    expect(applyTemplateChange([FIRST, SECOND], { type: "delete", expected: FIRST })).toEqual({
      ok: true,
      templates: [SECOND],
    });
  });

  it("refuses to delete a template that is gone or changed", () => {
    expect(applyTemplateChange([SECOND], { type: "delete", expected: FIRST })).toEqual({
      ok: false,
      reason: "conflict",
    });
    expect(
      applyTemplateChange([{ ...FIRST, body: "Другое\n{prompt}" }], {
        type: "delete",
        expected: FIRST,
      }),
    ).toEqual({ ok: false, reason: "conflict" });
  });

  it("stops adding at the limit but still allows an edit", () => {
    const full = many(PROMPT_TEMPLATE_LIMIT);

    expect(applyTemplateChange(full, { type: "save", template: FIRST })).toEqual({
      ok: false,
      reason: "limit",
    });

    const head = full[0] ?? FIRST;
    const edited = { ...FIRST, id: "t0" };
    expect(applyTemplateChange(full, { type: "save", template: edited, expected: head }).ok).toBe(
      true,
    );
  });

  it("does not change the list it was given", () => {
    const latest = [FIRST];

    applyTemplateChange(latest, { type: "save", template: SECOND });

    expect(latest).toEqual([FIRST]);
  });
});
