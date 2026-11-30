import { type PromptTemplate, PROMPT_TEMPLATE_LIMIT } from "./prompt-template.ts";

// One edit of the stored templates, made against the version the user opened: `expected` is that
// version, absent for a template that did not exist yet. The writer compares it with what is
// stored inside its lock, so an edit never overwrites a change made elsewhere in the meantime.
export type TemplateChange =
  | {
      readonly type: "save";
      readonly template: PromptTemplate;
      readonly expected?: PromptTemplate;
    }
  | { readonly type: "delete"; readonly expected: PromptTemplate };

export type TemplateChangeResult =
  | { readonly ok: true; readonly templates: readonly PromptTemplate[] }
  | { readonly ok: false; readonly reason: "conflict" | "limit" };

export function applyTemplateChange(
  latest: readonly PromptTemplate[],
  change: TemplateChange,
): TemplateChangeResult {
  const id = change.type === "save" ? change.template.id : change.expected.id;
  const index = latest.findIndex((template) => template.id === id);
  const found = latest[index];
  const { expected } = change;

  // A new template that is already stored exactly as given: the same save arrived again, because
  // the reply to the first one was lost. It is done, not a conflict.
  if (
    change.type === "save" &&
    expected === undefined &&
    found?.name === change.template.name &&
    found.body === change.template.body
  ) {
    return { ok: true, templates: latest };
  }

  if (found?.name !== expected?.name || found?.body !== expected?.body) {
    return { ok: false, reason: "conflict" };
  }
  if (change.type === "save" && index < 0 && latest.length >= PROMPT_TEMPLATE_LIMIT) {
    return { ok: false, reason: "limit" };
  }

  const templates = [...latest];
  if (change.type === "delete") templates.splice(index, 1);
  else if (index < 0) templates.push(change.template);
  else templates[index] = change.template;

  return { ok: true, templates };
}
