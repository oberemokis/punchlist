import { PICK_LIMIT, type Notice } from "@punchlist/core";

import type { Build } from "./build.ts";
import type { FormActions, FormModel, PickedRow } from "./panel-model.ts";
import type { PromptBody } from "./panel-prompt.ts";
import { keyChipsOf } from "./key-chips.ts";
import type { ShortcutLabels } from "./shortcut-labels.ts";
import { isSynthetic } from "./synthetic-event.ts";

// The form of one item (P-FORM-1 to P-FORM-3): the picked elements, the "What to change" field
// and the buttons. The field is filled when the form is built, and every input event of the user
// goes to the state (docs/architecture.md, Content script). Rendering never rewrites what the user
// typed; it only undoes text that page script put into the field, so the screen shows the draft.
export interface FormBody {
  readonly root: HTMLElement;
  readonly field: HTMLTextAreaElement;
  update(model: FormModel): void;
}

const ERRORS: Readonly<Record<Exclude<Notice, "none">, string>> = {
  limit: `Больше ${PICK_LIMIT} элементов в одном комментарии выбрать нельзя.`,
  unsaved: "Есть несохранённые изменения. Сохраните их или отмените.",
  "save-failed": "Не удалось сохранить. Попробуйте ещё раз.",
};

// Problems the user has to act on; they are read out at once.
function errorText(model: FormModel): string {
  if (model.saving) return "";
  if (model.pageMoved)
    return "Страница изменилась. Вернитесь на исходную страницу, чтобы сохранить комментарий.";
  if (model.owner === null)
    return "Адрес этой страницы нельзя использовать для сохранения комментария.";
  return model.notice === "none" ? "" : ERRORS[model.notice];
}

// Progress and hints, shown quietly.
function statusText(model: FormModel): string {
  if (model.saving) return "Сохраняю…";
  return model.rows.length === 0
    ? "Добавьте хотя бы один элемент, чтобы сохранить комментарий."
    : "";
}

function elementRow(build: Build, row: PickedRow, actions: FormActions): HTMLElement {
  const title = row.text === "" ? `<${row.tag}>` : `<${row.tag}> «${row.text}»`;
  const item = build("li", {
    className: "element",
    children: [
      build("span", { className: "element-title", text: title }),
      build("code", {
        className: "element-selector",
        text: row.selector,
        attributes: { title: row.selector },
      }),
      build("button", {
        text: "×",
        className: "remove",
        attributes: { type: "button", "aria-label": `Убрать ${title}`, title: "Убрать" },
        onClick: () => actions.removeElement(row.target),
      }),
    ],
  });

  // Pointing at a row outlines its element on the page, so the user sees which one it is.
  item.addEventListener("pointerenter", () => actions.spotlightTarget(row.target));
  item.addEventListener("pointerleave", () => actions.spotlightTarget(null));
  item.addEventListener("focusin", () => actions.spotlightTarget(row.target));
  item.addEventListener("focusout", () => actions.spotlightTarget(null));
  return item;
}

function isSaveShortcut(event: KeyboardEvent): boolean {
  return event.key === "Enter" && (event.metaKey || event.ctrlKey);
}

export function buildForm({
  build,
  model,
  actions,
  prompt,
  keys,
}: {
  readonly build: Build;
  readonly model: FormModel;
  readonly actions: FormActions;
  readonly prompt: PromptBody;
  readonly keys: ShortcutLabels;
}): FormBody {
  const field = build("textarea", {
    className: "comment",
    attributes: { rows: "4", placeholder: "Что поменять в этих элементах" },
  });
  let draft = model.comment;
  field.value = draft;
  field.addEventListener("input", (event) => {
    if (isSynthetic(event)) field.value = draft;
    else if (field.isConnected) actions.input(field.value);
  });
  const error = build("p", { className: "notice", attributes: { role: "alert" } });
  const status = build("p", { className: "notice muted", attributes: { role: "status" } });
  const save = build("button", {
    text: "Сохранить",
    className: "primary",
    attributes: {
      type: "button",
      "aria-keyshortcuts": keys.saveKeys,
      title: `Сохранить (${keys.save})`,
    },
    onClick: () => actions.save(),
  });
  const add = build("button", {
    text: "Добавить элементы",
    attributes: { type: "button" },
    onClick: () => actions.addElements(),
  });
  const discard = build("button", {
    text: model.stored ? "Отменить изменения" : "Отменить",
    attributes: { type: "button" },
    onClick: () => actions.discard(),
  });
  const remove = build("button", {
    text: "Удалить",
    className: "danger",
    attributes: { type: "button" },
    onClick: () => actions.deleteItem(),
  });
  remove.hidden = !model.stored;

  const elements = build("ul", {
    className: "elements",
    children: model.rows.map((row) => elementRow(build, row, actions)),
  });
  // The save button announces its shortcut through aria-keyshortcuts; the chip is visual only and
  // stays out of the field's accessible name.
  const shortcut = build("span", { className: "shortcut", attributes: { "aria-hidden": "true" } });
  shortcut.append(...keyChipsOf(build, `${keys.save} — сохранить`));
  const label = build("label", {
    children: [
      build("span", {
        className: "field-label",
        children: [build("span", { text: "Что сделать" }), shortcut],
      }),
      field,
    ],
  });
  const page = model.owner ?? "";
  const form = build("form", {
    className: "form",
    children: [
      build("header", {
        className: "panel-header",
        children: [
          build("h2", { text: model.stored ? "Комментарий" : "Новый комментарий" }),
          build("p", { className: "item-page", text: page, attributes: { title: page } }),
        ],
      }),
      error,
      label,
      status,
      build("div", {
        className: "form-elements",
        children: [
          build("h3", { text: "Элементы на странице" }),
          elements,
          build("div", { className: "actions", children: [add] }),
        ],
      }),
      prompt.root,
      build("div", {
        className: "panel-footer",
        children: [remove, build("div", { className: "actions", children: [discard, save] })],
      }),
    ],
  });
  // Save is a plain button: a submit button would let page script save through `.click()`,
  // because the submit event it causes is trusted.
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("keydown", (event) => {
    if (!form.isConnected || save.disabled || isSynthetic(event) || !isSaveShortcut(event)) return;

    event.preventDefault();
    actions.save();
  });

  function update(next: FormModel): void {
    draft = next.comment;
    if (field.value !== draft) field.value = draft;
    field.readOnly = next.saving;
    const editable = !next.saving && !next.pageMoved && next.owner !== null;
    error.textContent = errorText(next);
    error.hidden = error.textContent === "";
    status.textContent = statusText(next);
    prompt.update(next.prompt);

    save.disabled = !editable || next.rows.length === 0;
    add.disabled = !editable;
    remove.disabled = !editable;
    for (const button of elements.querySelectorAll("button")) button.disabled = next.saving;
  }

  update(model);
  return { root: form, field, update };
}
