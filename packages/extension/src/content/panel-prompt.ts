import { renderPromptTemplate, TEMPLATE_TEXT_LENGTH } from "@punchlist/core";

import type { Build } from "./build.ts";
import type { DraftPromptModel, PromptActions, PromptModel } from "./panel-model.ts";
import { isSynthetic } from "./synthetic-event.ts";

// The prompt of this page's items, read-only, with a copy button (P-PROMPT-1). A copy is
// confirmed on the button itself. When the clipboard refuses, the text is shown and selected so
// the user can copy it with the keyboard.
const COPY = "Скопировать";
const COPIED = "Скопировано ✓";
const COPIED_MS = 2000;
const COPY_REFUSED = "Браузер не дал скопировать. Текст выделен — скопируйте его вручную.";
type PromptContent = PromptModel | DraftPromptModel;

export interface PromptBody {
  readonly root: HTMLElement;
  update(model: PromptContent): void;
}

interface PromptSetup {
  readonly build: Build;
  readonly initial: PromptContent;
  readonly actions: PromptActions;
  readonly draft: { templateId: string; task: string };
  readonly previewOpen?: boolean;
}

export function buildPrompt({
  build,
  initial,
  actions,
  draft,
  previewOpen,
}: PromptSetup): PromptBody {
  let model = initial;
  let previewText = "";
  let optionsFailed = false;
  const inForm = initial.kind === "draft-prompt";
  const template = build("select");
  const task = build("textarea", {
    className: "prompt-task",
    attributes: {
      rows: "3",
      maxlength: String(TEMPLATE_TEXT_LENGTH),
      placeholder: "Например: сначала проверь мобильную версию",
    },
  });
  task.value = draft.task;
  const taskLabel = build("label", {
    children: [build("span", { text: "Текст задачи для шаблона" }), task],
  });
  const templateStatus = build("p", { className: "notice", attributes: { role: "status" } });
  const text = build("textarea", {
    className: "prompt",
    attributes: { rows: "12", readonly: "", "aria-label": "Промпт" },
  });
  text.addEventListener("copy", (event) => {
    event.stopPropagation();
    if (!actions.canCopy()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  });

  const status = build("p", { className: "notice copy-status", attributes: { role: "status" } });
  const empty = build("p", {
    className: "muted",
    text: inForm
      ? "Текст появится, когда выбран элемент и написано, что сделать."
      : "В списке больше нет выбранных комментариев.",
  });
  // In the form the primary action is Save, so copying there is a secondary action.
  const copyButton = build("button", {
    text: COPY,
    className: inForm ? "" : "primary",
    attributes: { type: "button" },
    onClick: () => void copy(),
  });
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  function showCopied(copied: boolean): void {
    clearTimeout(copiedTimer);
    copyButton.textContent = copied ? COPIED : COPY;
    if (copied) copiedTimer = setTimeout(() => showCopied(false), COPIED_MS);
  }

  function updatePreview(): void {
    const selected = model.templates.find(({ id }) => id === draft.templateId);
    const hasTask = selected?.body.includes("{task}") === true;
    taskLabel.hidden = inForm || !hasTask;
    const values =
      model.kind === "draft-prompt"
        ? { prompt: hasTask ? model.context : model.text, task: model.task }
        : { prompt: model.text, task: draft.task };
    const nextText = renderPromptTemplate(selected, values);
    if (previewText !== nextText) {
      previewText = nextText;
      text.value = nextText;
      status.textContent = "";
      showCopied(false);
    }
    empty.hidden = nextText !== "";
    text.hidden = inForm && nextText === "";
    copyButton.disabled = nextText === "";
  }

  function updateStatus(): void {
    templateStatus.textContent = model.templatesFailed
      ? "Не удалось загрузить шаблоны."
      : optionsFailed
        ? "Не удалось открыть настройки шаблонов."
        : "";
  }

  function update(next: PromptContent): void {
    if (next.templates !== model.templates || template.options.length === 0) {
      const options = next.templates.map(({ id, name }) =>
        build("option", { text: name, attributes: { value: id } }),
      );
      template.replaceChildren(
        build("option", { text: "Стандартный", attributes: { value: "" } }),
        ...options,
      );
      if (!next.templates.some(({ id }) => id === draft.templateId)) draft.templateId = "";
    }
    if (template.value !== draft.templateId) template.value = draft.templateId;
    model = next;
    updateStatus();
    updatePreview();
  }

  template.addEventListener("change", (event) => {
    if (!template.isConnected || isSynthetic(event)) {
      template.value = draft.templateId;
      return;
    }
    draft.templateId = template.value;
    updatePreview();
  });
  task.addEventListener("input", (event) => {
    if (!task.isConnected || isSynthetic(event)) {
      task.value = draft.task;
      return;
    }
    draft.task = task.value;
    updatePreview();
  });

  async function copy(): Promise<void> {
    const value = previewText;
    status.textContent = "";
    const copied = await actions.copy(value);
    if (!text.isConnected || previewText !== value) return;

    showCopied(copied);
    if (copied) return;

    disclosure.open = true;
    text.focus();
    text.select();
    status.textContent = COPY_REFUSED;
  }

  async function openOptions(): Promise<void> {
    const opened = await actions.openOptions();
    if (!templateStatus.isConnected) return;
    optionsFailed = !opened;
    updateStatus();
  }

  const templateControls = build("div", {
    className: "template-controls",
    children: [
      build("label", {
        children: [
          build("span", { text: "Шаблон" }),
          build("span", { className: "select", children: [template] }),
        ],
      }),
      build("button", {
        text: "Настроить",
        attributes: {
          type: "button",
          "aria-label": "Настроить шаблоны",
          title: "Настроить шаблоны",
        },
        onClick: () => void openOptions(),
      }),
      ...(inForm ? [copyButton] : []),
    ],
  });
  // In the form the text sits in a collapsed disclosure; the template and Copy stay in one row.
  const disclosure = build("details", {
    className: "draft-preview",
    children: [
      build("summary", { text: "Показать текст промпта" }),
      build("div", { className: "draft-result", children: [empty, text] }),
    ],
  });
  disclosure.open = previewOpen ?? false;
  const root = inForm
    ? build("div", {
        className: "draft-prompt",
        children: [templateControls, templateStatus, disclosure, status],
      })
    : build("section", {
        className: "prompt-view",
        children: [
          build("header", {
            className: "panel-header",
            children: [build("h2", { text: "Промпт" })],
          }),
          templateControls,
          templateStatus,
          taskLabel,
          empty,
          build("label", { children: [build("span", { text: "Итоговый текст" }), text] }),
          status,
          build("div", {
            className: "panel-footer",
            children: [
              build("button", {
                text: "К списку",
                attributes: { type: "button" },
                onClick: () => actions.openList(),
              }),
              build("div", {
                className: "actions",
                children: [
                  build("button", {
                    text: "Закрыть",
                    attributes: { type: "button" },
                    onClick: () => actions.close(),
                  }),
                  copyButton,
                ],
              }),
            ],
          }),
        ],
      });
  update(initial);
  return { root, update };
}
