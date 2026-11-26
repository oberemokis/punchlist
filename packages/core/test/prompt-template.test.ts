import { describe, expect, it } from "vitest";

import { parsePromptTemplate, parseStoredTemplates, renderPromptTemplate } from "../src/index.ts";

const TEMPLATE = { id: "release", name: "Release", body: "{task}\n\nReview:\n{prompt}" };

describe("custom prompt templates", () => {
  it("inserts the task and the prompt once, without interpreting placeholders in either", () => {
    expect(
      renderPromptTemplate(TEMPLATE, {
        prompt: "Fix the {task} label.",
        task: "Keep {prompt} literal.",
      }),
    ).toBe("Keep {prompt} literal.\n\nReview:\nFix the {task} label.");
    expect(renderPromptTemplate(undefined, { prompt: "Default text", task: "Extra" })).toBe(
      "Default text",
    );
    expect(renderPromptTemplate(TEMPLATE, { prompt: "", task: "Extra" })).toBe("");
  });

  it("rejects missing or repeated placeholders and duplicate stored IDs", () => {
    expect(parsePromptTemplate({ ...TEMPLATE, body: "{task}" })).toMatchObject({
      ok: false,
      path: "body",
    });
    expect(parsePromptTemplate({ ...TEMPLATE, body: "{prompt} {prompt}" })).toMatchObject({
      ok: false,
      path: "body",
    });
    expect(parseStoredTemplates({ version: 1, templates: [TEMPLATE, TEMPLATE] })).toMatchObject({
      ok: false,
      path: "templates[1].id",
    });
    expect(parseStoredTemplates({ version: 1, templates: [TEMPLATE] })).toMatchObject({
      ok: true,
      value: { templates: [TEMPLATE] },
    });
  });

  it("preserves the indentation of template text and the supplied task", () => {
    expect(
      renderPromptTemplate(
        { ...TEMPLATE, body: "    example\n\n{task}\n\n{prompt}" },
        {
          prompt: "Fix the label.",
          task: "    task example",
        },
      ),
    ).toBe("    example\n\n    task example\n\nFix the label.");
  });
});
