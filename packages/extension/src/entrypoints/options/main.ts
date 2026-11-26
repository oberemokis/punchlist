import {
  parsePromptTemplate,
  parseStoredTemplates,
  PROMPT_TEMPLATE_LIMIT,
  TEMPLATE_NAME_LENGTH,
  TEMPLATE_TEXT_LENGTH,
  TEMPLATES_KEY,
  type PromptTemplate,
} from "@punchlist/core";
import { browser } from "wxt/browser";

import "../../ui/theme.css";
import "./options.css";

function editorControls() {
  const templates = document.querySelector("#templates");
  const editor = document.querySelector("#editor");
  const fields = document.querySelector("#fields");
  const name = document.querySelector("#name");
  const body = document.querySelector("#body");
  const remove = document.querySelector("#delete");
  const status = document.querySelector("#status");

  if (
    !(templates instanceof HTMLSelectElement) ||
    !(editor instanceof HTMLFormElement) ||
    !(fields instanceof HTMLFieldSetElement) ||
    !(name instanceof HTMLInputElement) ||
    !(body instanceof HTMLTextAreaElement) ||
    !(remove instanceof HTMLButtonElement) ||
    !(status instanceof HTMLElement)
  ) {
    throw new Error("Punchlist: missing prompt template editor fields");
  }
  return { templates, editor, fields, name, body, remove, status };
}

const { templates, editor, fields, name, body, remove, status } = editorControls();
const DEFAULT_BODY = "{task}\n\n{prompt}";
name.maxLength = TEMPLATE_NAME_LENGTH;
body.maxLength = TEMPLATE_TEXT_LENGTH;

let entries: readonly PromptTemplate[] = [];
let current: PromptTemplate | undefined;
interface TemplateDraft {
  readonly original: PromptTemplate | undefined;
  readonly name: string;
  readonly body: string;
}

const drafts = new Map<string, TemplateDraft>();
let busy = false;
let ready = false;

function option(label: string, id: string): HTMLOptionElement {
  const element = templates.ownerDocument.createElement("option");
  element.value = id;
  element.textContent = label;
  return element;
}

function display(selectedId: string): void {
  const available = new Map(entries.map((entry) => [entry.id, entry]));
  for (const { original } of drafts.values()) {
    if (original !== undefined && !available.has(original.id)) available.set(original.id, original);
  }
  templates.replaceChildren(
    option("Новый шаблон", ""),
    ...[...available.values()].map((entry) => option(entry.name, entry.id)),
  );
  const draft = drafts.get(selectedId);
  current = draft === undefined ? available.get(selectedId) : draft.original;
  templates.value = current?.id ?? "";
  name.value = draft?.name ?? current?.name ?? "";
  body.value = draft?.body ?? current?.body ?? DEFAULT_BODY;
  remove.hidden = current === undefined;
}

async function readTemplates(): Promise<readonly PromptTemplate[]> {
  const stored = await browser.storage.local.get(TEMPLATES_KEY);
  const parsed = parseStoredTemplates(stored[TEMPLATES_KEY]);
  if (!parsed.ok) throw new Error("The stored prompt templates could not be read");
  return parsed.value.templates;
}

async function load(): Promise<void> {
  try {
    entries = await readTemplates();
    display("");
    ready = true;
    templates.disabled = false;
    fields.disabled = false;
  } catch {
    status.textContent = "Не удалось загрузить шаблоны. Обновите страницу и попробуйте снова.";
  }
}

type Edit =
  | { readonly type: "save"; readonly template: PromptTemplate }
  | { readonly type: "delete"; readonly template: PromptTemplate };

async function change(edit: Edit): Promise<void> {
  if (!ready || busy) return;
  const selectedId = current?.id ?? "";
  const original = current;
  busy = true;
  templates.disabled = true;
  fields.disabled = true;

  try {
    const result = await navigator.locks.request(TEMPLATES_KEY, async () => {
      const latest = await readTemplates();
      const index = latest.findIndex(({ id }) => id === edit.template.id);
      const found = latest[index];
      if (
        found?.name !== original?.name ||
        found?.body !== original?.body ||
        (edit.type === "delete" && index < 0)
      )
        return "conflict";
      if (edit.type === "save" && index < 0 && latest.length >= PROMPT_TEMPLATE_LIMIT)
        return "limit";

      const next = [...latest];
      if (edit.type === "delete") next.splice(index, 1);
      else if (index < 0) next.push(edit.template);
      else next[index] = edit.template;
      await browser.storage.local.set({ [TEMPLATES_KEY]: { version: 1, templates: next } });
      return next;
    });

    if (result === "conflict") {
      status.textContent = "Шаблон изменился в другой вкладке. Обновите эту страницу.";
      return;
    }
    if (result === "limit") {
      status.textContent = `Можно сохранить до ${PROMPT_TEMPLATE_LIMIT} шаблонов.`;
      return;
    }
    entries = result;
    drafts.delete(selectedId);
    display(edit.type === "save" ? edit.template.id : "");
    status.textContent = edit.type === "save" ? "Шаблон сохранён." : "Шаблон удалён.";
  } catch {
    status.textContent = "Не удалось сохранить изменения. Попробуйте ещё раз.";
  } finally {
    templates.disabled = false;
    fields.disabled = false;
    busy = false;
  }
}

templates.addEventListener("change", () => {
  const selectedId = current?.id ?? "";
  if (name.value === (current?.name ?? "") && body.value === (current?.body ?? DEFAULT_BODY))
    drafts.delete(selectedId);
  else drafts.set(selectedId, { original: current, name: name.value, body: body.value });
  display(templates.value);
  status.textContent = "";
});

editor.addEventListener("submit", (event) => {
  event.preventDefault();
  const parsed = parsePromptTemplate({
    id: current?.id ?? crypto.randomUUID(),
    name: name.value.trim(),
    body: body.value,
  });
  if (!parsed.ok) {
    status.textContent =
      parsed.path === "name"
        ? "Введите название шаблона."
        : "Добавьте один маркер {prompt} и не более одного маркера {task}.";
    return;
  }
  void change({ type: "save", template: parsed.value });
});

remove.addEventListener("click", () => {
  if (current !== undefined && window.confirm(`Удалить шаблон «${current.name}»?`)) {
    void change({ type: "delete", template: current });
  }
});

void load();
