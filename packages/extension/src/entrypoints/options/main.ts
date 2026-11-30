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
import { bodyProblemOf, insertMarker, previewOf } from "./template-preview.ts";

function editorControls() {
  const templates = document.querySelector("#templates");
  const create = document.querySelector("#create");
  const editor = document.querySelector("#editor");
  const fields = document.querySelector("#fields");
  const name = document.querySelector("#name");
  const body = document.querySelector("#body");
  const remove = document.querySelector("#delete");
  const duplicate = document.querySelector("#duplicate");
  const preview = document.querySelector("#preview");
  const status = document.querySelector("#status");

  if (
    !(templates instanceof HTMLSelectElement) ||
    !(create instanceof HTMLButtonElement) ||
    !(editor instanceof HTMLFormElement) ||
    !(fields instanceof HTMLFieldSetElement) ||
    !(name instanceof HTMLInputElement) ||
    !(body instanceof HTMLTextAreaElement) ||
    !(remove instanceof HTMLButtonElement) ||
    !(duplicate instanceof HTMLButtonElement) ||
    !(preview instanceof HTMLElement) ||
    !(status instanceof HTMLElement)
  ) {
    throw new Error("Punchlist: missing prompt template editor fields");
  }
  return { templates, create, editor, fields, name, body, remove, duplicate, preview, status };
}

const { templates, create, editor, fields, name, body, remove, duplicate, preview, status } =
  editorControls();
const DEFAULT_BODY = "{task}\n\n{prompt}";
const COPY_SUFFIX = " (копия)";
const MARKER_TOO_LONG = `Маркер не помещается: текст шаблона ограничен ${TEMPLATE_TEXT_LENGTH} символами.`;
const HIGH_SURROGATE_FIRST = 0xd800;
const HIGH_SURROGATE_LAST = 0xdbff;

// Drops a high surrogate left at the end by a cut. Compares the code unit directly: a `u`-flag
// regex next to a lone surrogate is not reliable in every engine.
function withoutBrokenPair(text: string): string {
  const last = text.charCodeAt(text.length - 1);
  const broken = last >= HIGH_SURROGATE_FIRST && last <= HIGH_SURROGATE_LAST;
  return broken ? text.slice(0, -1) : text;
}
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
  duplicate.hidden = current === undefined;
  showPreview();
}

function showPreview(): void {
  preview.textContent = previewOf(body.value);
}

function setLocked(locked: boolean): void {
  templates.disabled = locked;
  create.disabled = locked;
  fields.disabled = locked;
}

// Keeps unsaved edits of the shown template so that switching away does not lose them.
function parkDraft(): void {
  const selectedId = current?.id ?? "";
  if (name.value === (current?.name ?? "") && body.value === (current?.body ?? DEFAULT_BODY))
    drafts.delete(selectedId);
  else drafts.set(selectedId, { original: current, name: name.value, body: body.value });
}

function showTemplate(selectedId: string): void {
  parkDraft();
  display(selectedId);
  status.textContent = "";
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
    setLocked(false);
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
  setLocked(true);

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
    setLocked(false);
    busy = false;
  }
}

templates.addEventListener("change", () => {
  showTemplate(templates.value);
});

create.addEventListener("click", () => {
  showTemplate("");
  name.focus();
});

duplicate.addEventListener("click", () => {
  if (current === undefined) return;
  // Shortens the source name, never the suffix, and does not leave half of a surrogate pair.
  const source = withoutBrokenPair(
    (name.value.trim() || current.name).slice(0, TEMPLATE_NAME_LENGTH - COPY_SUFFIX.length),
  );
  const copy = {
    name: `${source}${COPY_SUFFIX}`,
    body: body.value,
  };
  parkDraft();
  if (drafts.has("") && !window.confirm("Заменить черновик нового шаблона копией?")) return;

  drafts.set("", { original: undefined, ...copy });
  display("");
  status.textContent = "";
  name.focus();
});

body.addEventListener("input", () => {
  if (status.textContent === MARKER_TOO_LONG) status.textContent = "";
  showPreview();
});

for (const button of fields.querySelectorAll<HTMLButtonElement>("button[data-marker]")) {
  button.addEventListener("click", () => {
    if (!insertMarker(body, button.dataset["marker"] ?? "")) {
      status.textContent = MARKER_TOO_LONG;
      return;
    }
    status.textContent = "";
    showPreview();
  });
}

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
        : (bodyProblemOf(body.value) ??
          "Добавьте один маркер {prompt} и не более одного маркера {task}.");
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
