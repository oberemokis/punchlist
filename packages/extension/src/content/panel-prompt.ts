import { renderPromptTemplate, TEMPLATE_TEXT_LENGTH } from "@punchlist/core";

import type { Build } from "./build.ts";
import type { PromptActions, PromptModel } from "./panel-model.ts";
import { isSynthetic } from "./synthetic-event.ts";

// The prompt of this page's items, read-only, with a copy button (P-PROMPT-1). When the
// clipboard refuses, the text is selected so the user can copy it with the keyboard.
const COPIED = "Скопировано.";
const COPY_REFUSED = "Браузер не дал скопировать. Текст выделен: нажмите Cmd+C или Ctrl+C.";

export interface PromptBody {
  readonly root: HTMLElement;
  update(model: PromptModel): void;
}

interface PromptSetup {
  readonly build: Build;
  readonly initial: PromptModel;
  readonly actions: PromptActions;
  readonly draft: { templateId: string; task: string };
}

export function buildPrompt({ build, initial, actions, draft }: PromptSetup): PromptBody {
  let model = initial;
  let previewText = "";
  let optionsFailed = false;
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
    attributes: { rows: "14", readonly: "", "aria-label": "Промпт" },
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
    text: "В списке больше нет выбранных комментариев.",
  });
  const copyButton = build("button", {
    text: "Скопировать",
    className: "primary",
    attributes: { type: "button" },
    onClick: () => void copy(),
  });

  function updatePreview(): void {
    const selected = model.templates.find(({ id }) => id === draft.templateId);
    taskLabel.hidden = selected === undefined || !selected.body.includes("{task}");
    const nextText = renderPromptTemplate(selected, { prompt: model.text, task: draft.task });
    if (previewText !== nextText) {
      previewText = nextText;
      text.value = nextText;
      status.textContent = "";
    }
    empty.hidden = nextText !== "";
    copyButton.disabled = nextText === "";
  }

  function updateStatus(): void {
    templateStatus.textContent = model.templatesFailed
      ? "Не удалось загрузить шаблоны."
      : optionsFailed
        ? "Не удалось открыть настройки шаблонов."
        : "";
  }

  function update(next: PromptModel): void {
    if (next.templates !== model.templates || template.options.length === 0) {
      const options = next.templates.map(({ id, name }) =>
        build("option", { text: name, attributes: { value: id } }),
      );
      template.replaceChildren(
        build("option", { text: "Стандартный", attributes: { value: "" } }),
        ...options,
      );
      if (!next.templates.some(({ id }) => id === draft.templateId)) draft.templateId = "";
      template.value = draft.templateId;
    }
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

  function selectPrompt(): void {
    text.focus();
    text.select();
  }

  async function copy(): Promise<void> {
    const value = previewText;
    status.textContent = "";
    const copied = await actions.copy(value);
    if (!text.isConnected || previewText !== value) return;

    if (copied) {
      status.classList.add("muted");
      status.textContent = COPIED;
      return;
    }

    selectPrompt();
    status.classList.remove("muted");
    status.textContent = COPY_REFUSED;
  }

  async function openOptions(): Promise<void> {
    const opened = await actions.openOptions();
    if (!templateStatus.isConnected) return;
    optionsFailed = !opened;
    updateStatus();
  }

  const root = build("section", {
    className: "prompt-view",
    children: [
      build("h2", { text: "Промпт" }),
      build("div", {
        className: "template-controls",
        children: [
          build("label", { children: [build("span", { text: "Шаблон" }), template] }),
          build("button", {
            text: "Настроить шаблоны",
            attributes: { type: "button" },
            onClick: () => void openOptions(),
          }),
        ],
      }),
      templateStatus,
      taskLabel,
      empty,
      text,
      status,
      build("div", {
        className: "actions",
        children: [
          copyButton,
          build("button", {
            text: "К списку",
            attributes: { type: "button" },
            onClick: () => actions.openList(),
          }),
          build("button", {
            text: "Закрыть",
            attributes: { type: "button" },
            onClick: () => actions.close(),
          }),
        ],
      }),
    ],
  });
  update(initial);
  return { root, update };
}
