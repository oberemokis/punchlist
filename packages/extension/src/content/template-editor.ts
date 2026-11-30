import {
  parsePromptTemplate,
  PROMPT_TEMPLATE_LIMIT,
  TEMPLATE_NAME_LENGTH,
  TEMPLATE_TEXT_LENGTH,
  type PromptTemplate,
} from "@punchlist/core";

import { bodyProblemOf, insertMarker, previewOf } from "../ui/template-preview.ts";
import type { Build } from "./build.ts";
import { hasFocus } from "./has-focus.ts";
import type { TemplateActions } from "./panel-model.ts";

// The editor of the prompt templates inside the panel (P-PROMPT-5), the same fields as the
// options page, so a userscript, which has no options page, can edit them too. Unsaved edits of a
// template are kept while another one is shown, and the writer decides whether a save went
// through: it refuses an edit made against a version that has changed since.
export interface TemplateEditor {
  readonly root: HTMLElement;
  update(templates: readonly PromptTemplate[], chosenId: string): void;
  focus(): void;
}

interface EditorSetup {
  readonly build: Build;
  readonly templates: readonly PromptTemplate[];
  readonly actions: TemplateActions;
  // The template copying uses; "" is the standard one.
  readonly chosenId: string;
  readonly back: () => void;
}

interface Draft {
  readonly original: PromptTemplate | undefined;
  readonly name: string;
  readonly body: string;
}

const DEFAULT_BODY = "{task}\n\n{prompt}";
const COPY_SUFFIX = " (копия)";
const NEW_TEMPLATE = "Новый шаблон";
const MARKER_TOO_LONG = `Маркер не помещается: текст шаблона ограничен ${TEMPLATE_TEXT_LENGTH} символами.`;
const NOT_SAVED =
  "Не удалось сохранить. Шаблон мог измениться в другом месте или хранилище недоступно: закройте редактор, откройте его снова и повторите.";
const CONFIRM_REMOVE = "Точно удалить?";
const CONFIRM_DUPLICATE =
  "Черновик нового шаблона будет заменён копией. Нажмите «Дублировать» ещё раз.";
const HIGH_SURROGATE_FIRST = 0xd800;
const HIGH_SURROGATE_LAST = 0xdbff;

// Drops a high surrogate left at the end by a cut.
function withoutBrokenPair(text: string): string {
  const last = text.charCodeAt(text.length - 1);
  return last >= HIGH_SURROGATE_FIRST && last <= HIGH_SURROGATE_LAST ? text.slice(0, -1) : text;
}

export function buildTemplateEditor({
  build,
  templates,
  actions,
  chosenId: initialChosenId,
  back,
}: EditorSetup): TemplateEditor {
  let entries = templates;
  let signature = JSON.stringify(templates);
  let current: PromptTemplate | undefined;
  let busy = false;
  let chosenId = initialChosenId;
  // A destructive button asks twice: the first press arms it, the second does it. The panel
  // cannot rely on window.confirm, which a page may silence or replace.
  let armed: "remove" | "duplicate" | null = null;
  const drafts = new Map<string, Draft>();

  const select = build("select", { attributes: { "aria-label": "Шаблон" } });
  const name = build("input", {
    attributes: { type: "text", maxlength: String(TEMPLATE_NAME_LENGTH), autocomplete: "off" },
  });
  const body = build("textarea", {
    className: "template-body",
    attributes: { rows: "8", maxlength: String(TEMPLATE_TEXT_LENGTH), spellcheck: "false" },
  });
  const sample = build("pre", {
    className: "template-sample",
    attributes: { tabindex: "0", "aria-label": "Пример результата" },
  });
  const status = build("p", { className: "notice muted", attributes: { role: "status" } });
  // Buttons go through build's onClick, which ignores clicks a page script made up.
  const remove = build("button", {
    className: "danger",
    text: "Удалить",
    attributes: { type: "button" },
    onClick: () => {
      if (current === undefined) return;
      if (armed !== "remove") {
        arm("remove");
        return;
      }
      void erase(current);
    },
  });
  const duplicate = build("button", {
    text: "Дублировать",
    attributes: { type: "button" },
    onClick: () => copyCurrent(),
  });
  const save = build("button", {
    className: "primary",
    text: "Сохранить",
    attributes: { type: "button" },
    onClick: () => void submit(),
  });
  const use = build("button", {
    attributes: { type: "button" },
    onClick: () => {
      if (current === undefined) return;

      chosenId = chosenId === current.id ? "" : current.id;
      actions.chooseTemplate(chosenId);
      showUsage();
    },
  });
  const usage = build("p", { className: "muted", attributes: { role: "status" } });
  const markers = ["{prompt}", "{task}"].map((marker) =>
    build("button", {
      text: `Вставить ${marker}`,
      attributes: { type: "button" },
      onClick: () => {
        status.textContent = insertMarker(body, marker) ? "" : MARKER_TOO_LONG;
        showSample();
      },
    }),
  );
  const locking = [select, name, body, remove, duplicate, use, save, ...markers];

  function option(label: string, id: string): HTMLOptionElement {
    return build("option", { text: label, attributes: { value: id } });
  }

  function showSample(): void {
    sample.textContent = previewOf(body.value);
  }

  // Says which template copying uses, and offers to switch the shown one on or off.
  function showUsage(): void {
    const chosen = entries.find(({ id }) => id === chosenId);
    usage.textContent =
      chosen === undefined
        ? "При копировании используется стандартный шаблон."
        : `При копировании используется шаблон «${chosen.name}».`;
    use.hidden = current === undefined;
    use.textContent =
      current !== undefined && current.id === chosenId ? "Не использовать" : "Использовать";
  }

  function setLocked(locked: boolean): void {
    for (const control of locking) control.disabled = locked;
  }

  function disarm(): void {
    armed = null;
    remove.textContent = "Удалить";
    if (status.textContent === CONFIRM_REMOVE || status.textContent === CONFIRM_DUPLICATE) {
      status.textContent = "";
    }
  }

  function arm(action: "remove" | "duplicate"): void {
    disarm();
    armed = action;
    if (action === "remove") {
      remove.textContent = CONFIRM_REMOVE;
      // The status line is a live region, so the question is announced, not only shown.
      status.textContent = CONFIRM_REMOVE;
    } else {
      status.textContent = CONFIRM_DUPLICATE;
    }
  }

  function display(selectedId: string): void {
    disarm();
    const available = new Map(entries.map((entry) => [entry.id, entry]));
    for (const { original } of drafts.values()) {
      if (original !== undefined && !available.has(original.id)) {
        available.set(original.id, original);
      }
    }
    select.replaceChildren(option(NEW_TEMPLATE, ""));
    for (const entry of available.values()) select.append(option(entry.name, entry.id));

    const draft = drafts.get(selectedId);
    current = draft === undefined ? available.get(selectedId) : draft.original;
    select.value = current?.id ?? "";
    name.value = draft?.name ?? current?.name ?? "";
    body.value = draft?.body ?? current?.body ?? DEFAULT_BODY;
    remove.hidden = current === undefined;
    duplicate.hidden = current === undefined;
    showUsage();
    showSample();
  }

  // Keeps unsaved edits of the shown template so that switching away does not lose them.
  function parkDraft(): void {
    const shownId = current?.id ?? "";
    const unchanged =
      name.value === (current?.name ?? "") && body.value === (current?.body ?? DEFAULT_BODY);
    if (unchanged) drafts.delete(shownId);
    else drafts.set(shownId, { original: current, name: name.value, body: body.value });
  }

  function show(selectedId: string): void {
    parkDraft();
    display(selectedId);
    status.textContent = "";
  }

  async function submit(): Promise<void> {
    if (busy) return;

    const trimmed = name.value.trim();
    const parsed = parsePromptTemplate({ id: "draft", name: trimmed, body: body.value });
    if (!parsed.ok) {
      status.textContent =
        parsed.path === "name"
          ? "Введите название шаблона."
          : (bodyProblemOf(body.value) ?? "Проверьте текст шаблона.");
      return;
    }
    if (current === undefined && entries.length >= PROMPT_TEMPLATE_LIMIT) {
      status.textContent = `Можно сохранить до ${PROMPT_TEMPLATE_LIMIT} шаблонов.`;
      return;
    }

    const shownId = current?.id ?? "";
    busy = true;
    const refocus = hasFocus(save);
    setLocked(true);
    try {
      const savedId = await actions.saveTemplate({ name: trimmed, body: body.value }, current);
      if (savedId === null) {
        status.textContent = NOT_SAVED;
        return;
      }
      drafts.delete(shownId);
      // The stored list may reach this editor a moment later; the saved template is shown from
      // here, and `update` completes the list.
      const saved = { id: savedId, name: trimmed, body: body.value };
      entries = entries.some(({ id }) => id === savedId)
        ? entries.map((entry) => (entry.id === savedId ? saved : entry))
        : [...entries, saved];
      display(savedId);
      status.textContent = "Шаблон сохранён.";
    } finally {
      busy = false;
      setLocked(false);
      // A disabled button drops focus; give it back so the keyboard user stays in place.
      if (refocus) save.focus();
    }
  }

  async function erase(template: PromptTemplate): Promise<void> {
    if (busy) return;

    busy = true;
    const refocus = hasFocus(remove);
    setLocked(true);
    try {
      if (!(await actions.deleteTemplate(template))) {
        disarm();
        status.textContent = NOT_SAVED;
        return;
      }
      drafts.delete(template.id);
      entries = entries.filter(({ id }) => id !== template.id);
      if (chosenId === template.id) {
        chosenId = "";
        actions.chooseTemplate("");
      }
      display("");
      status.textContent = "Шаблон удалён.";
    } finally {
      busy = false;
      setLocked(false);
      // The delete button hides with the template it belonged to.
      if (refocus) (remove.hidden ? select : remove).focus();
    }
  }

  select.addEventListener("change", () => show(select.value));
  body.addEventListener("input", () => {
    if (armed !== null) disarm();
    if (status.textContent === MARKER_TOO_LONG) status.textContent = "";
    showSample();
  });

  function copyCurrent(): void {
    if (current === undefined) return;

    // Shortens the source name, never the suffix.
    const source = withoutBrokenPair(
      (name.value.trim() || current.name).slice(0, TEMPLATE_NAME_LENGTH - COPY_SUFFIX.length),
    );
    parkDraft();
    if (drafts.has("") && armed !== "duplicate") {
      arm("duplicate");
      return;
    }

    drafts.set("", { original: undefined, name: `${source}${COPY_SUFFIX}`, body: body.value });
    display("");
    status.textContent = "";
    name.focus();
  }

  function field(label: string, control: HTMLElement): HTMLElement {
    return build("label", {
      children: [build("span", { className: "section-title", text: label }), control],
    });
  }

  const root = build("section", {
    className: "template-editor",
    children: [
      build("header", { className: "panel-header", children: [build("h2", { text: "Шаблоны" })] }),
      field("Шаблон", build("span", { className: "select", children: [select] })),
      build("div", { className: "template-use", children: [usage, use] }),
      field("Название", name),
      field("Текст шаблона", body),
      build("div", {
        className: "marker-actions",
        attributes: { role: "group", "aria-label": "Вставить маркер в текст шаблона" },
        children: markers,
      }),
      field("Пример результата", sample),
      status,
      build("div", {
        className: "panel-footer",
        children: [
          build("button", { text: "Назад", attributes: { type: "button" }, onClick: back }),
          build("div", { className: "actions", children: [remove, duplicate, save] }),
        ],
      }),
    ],
  });

  display("");

  function update(next: readonly PromptTemplate[], nextChosenId: string): void {
    chosenId = nextChosenId;
    const nextSignature = JSON.stringify(next);
    if (nextSignature === signature) {
      showUsage();
      return;
    }

    signature = nextSignature;
    entries = next;
    parkDraft();
    display(current?.id ?? "");
  }

  return {
    root,
    update,
    focus: () => {
      // Coming back to the editor never finds a press already armed.
      disarm();
      select.focus();
    },
  };
}
