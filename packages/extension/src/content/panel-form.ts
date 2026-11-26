import { PICK_LIMIT, type Notice } from "@punchlist/core";

import type { Build } from "./build.ts";
import type { FormActions, FormModel, PickedRow } from "./panel-model.ts";
import type { PromptBody } from "./panel-prompt.ts";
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

const NOTICES: Readonly<Record<Exclude<Notice, "none">, string>> = {
  limit: `Больше ${PICK_LIMIT} элементов в одном комментарии выбрать нельзя.`,
  unsaved: "Комментарий не сохранён. Сохраните его или нажмите «Не сохранять».",
  "save-failed": "Не удалось сохранить. Попробуйте ещё раз.",
};

const SAVING_NOTICE = "Сохраняю…";

function noticeText(model: FormModel): string {
  if (model.saving) return SAVING_NOTICE;
  if (model.pageMoved)
    return "Страница изменилась. Вернитесь на исходную страницу, чтобы сохранить комментарий.";
  if (model.owner === null)
    return "Адрес этой страницы нельзя использовать для сохранения комментария.";
  if (model.notice !== "none") return NOTICES[model.notice];
  return model.rows.length === 0
    ? "Добавьте хотя бы один элемент, чтобы сохранить комментарий."
    : "";
}

function elementRow(build: Build, row: PickedRow, actions: FormActions): HTMLElement {
  const title = row.text === "" ? `<${row.tag}>` : `<${row.tag}> «${row.text}»`;

  return build("li", {
    className: "element",
    children: [
      build("span", { className: "element-title", text: title }),
      build("code", { className: "element-selector", text: row.selector }),
      build("button", {
        text: "×",
        className: "remove",
        attributes: { type: "button", "aria-label": `Убрать ${title}` },
        onClick: () => actions.removeElement(row.target),
      }),
    ],
  });
}

function isSaveShortcut(event: KeyboardEvent): boolean {
  return event.key === "Enter" && (event.metaKey || event.ctrlKey);
}

export function buildForm({
  build,
  model,
  actions,
  prompt,
}: {
  readonly build: Build;
  readonly model: FormModel;
  readonly actions: FormActions;
  readonly prompt: PromptBody;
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
  const notice = build("p", { className: "notice", attributes: { role: "status" } });
  const save = build("button", {
    text: "Сохранить",
    className: "primary",
    attributes: { type: "button" },
    onClick: () => actions.save(),
  });
  const add = build("button", {
    text: "Добавить элементы",
    attributes: { type: "button" },
    onClick: () => actions.addElements(),
  });
  const discard = build("button", {
    text: "Не сохранять",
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
  const label = build("label", { children: [build("span", { text: "Что сделать" }), field] });
  const form = build("form", {
    className: "form",
    children: [
      build("header", {
        className: "panel-header",
        children: [
          build("h2", { text: model.stored ? "Комментарий" : "Новый комментарий" }),
          build("p", { className: "item-page", text: model.owner ?? "" }),
        ],
      }),
      label,
      notice,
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
    notice.textContent = noticeText(next);
    prompt.update(next.prompt);

    save.disabled = !editable || next.rows.length === 0;
    add.disabled = !editable;
    remove.disabled = !editable;
    for (const button of elements.querySelectorAll("button")) button.disabled = next.saving;
  }

  update(model);
  return { root: form, field, update };
}
