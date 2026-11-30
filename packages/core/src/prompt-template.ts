import { fillTemplate } from "./fill-template.ts";
import { isNonBlank, isRecord } from "./json-shape.ts";
import { failure, type ParseResult, success, within } from "./parse-result.ts";
import { invalid, type StoredResult, versioned } from "./stored-result.ts";

const VERSION = 1;
export const PROMPT_TEMPLATE_LIMIT = 40;
export const TEMPLATE_NAME_LENGTH = 80;
export const TEMPLATE_TEXT_LENGTH = 6000;

export interface PromptTemplate {
  readonly id: string;
  readonly name: string;
  readonly body: string;
}

export interface StoredTemplates {
  readonly version: typeof VERSION;
  readonly templates: readonly PromptTemplate[];
}

export function storedTemplates(templates: readonly PromptTemplate[]): StoredTemplates {
  return { version: VERSION, templates };
}

export function parsePromptTemplate(value: unknown): ParseResult<PromptTemplate> {
  if (!isRecord(value)) return failure("");
  const { id, name, body } = value;
  if (!isNonBlank(id)) return failure("id");
  if (!isNonBlank(name) || name.length > TEMPLATE_NAME_LENGTH) return failure("name");
  if (
    !isNonBlank(body) ||
    body.length > TEMPLATE_TEXT_LENGTH ||
    body.split("{prompt}").length !== 2 ||
    body.split("{task}").length > 2
  ) {
    return failure("body");
  }
  return success({ id, name, body });
}

export function parseStoredTemplates(value: unknown): StoredResult<StoredTemplates> {
  if (value === undefined) return success({ version: VERSION, templates: [] });
  const checked = versioned(value, VERSION);
  if (!checked.ok) return checked;
  const { templates } = checked.value;
  if (!Array.isArray(templates) || templates.length > PROMPT_TEMPLATE_LIMIT) {
    return invalid(failure("templates"));
  }

  const result: PromptTemplate[] = [];
  const ids = new Set<string>();
  for (const [index, candidate] of templates.entries()) {
    const template = parsePromptTemplate(candidate);
    const path = `templates[${index}]`;
    if (!template.ok) return invalid(within(path, template));
    if (ids.has(template.value.id)) return invalid(failure(`${path}.id`));
    ids.add(template.value.id);
    result.push(template.value);
  }
  return success({ version: VERSION, templates: result });
}

export function renderPromptTemplate(
  template: PromptTemplate | undefined,
  values: { readonly prompt: string; readonly task: string },
): string {
  if (values.prompt === "") return "";
  if (template === undefined) return values.prompt;
  return fillTemplate(template.body, values);
}
