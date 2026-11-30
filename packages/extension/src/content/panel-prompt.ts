import { renderPromptTemplate, TEMPLATE_TEXT_LENGTH } from "@punchlist/core";

import type { Build } from "./build.ts";
import { hasFocus } from "./has-focus.ts";
import { markdownBlocks } from "./markdown-view.ts";
import type { DraftPromptModel, PromptActions, PromptModel } from "./panel-model.ts";
import { isSynthetic } from "./synthetic-event.ts";

// The prompt of this page's items, read-only (P-PROMPT-1). It is shown at once, formatted from
// its Markdown, in an area that takes the rest of the panel's height, and an icon button over the
// text copies the Markdown itself. A copy is confirmed on that button. When the clipboard
// refuses, the Markdown is shown and selected so the user can copy it with the keyboard.
const COPY = "Скопировать промпт";
const COPIED = "Скопировано";
const COPIED_MS = 2000;
const COPY_REFUSED = "Браузер не дал скопировать. Текст выделен — скопируйте его вручную.";
type PromptContent = PromptModel | DraftPromptModel;

export interface PromptBody {
  readonly root: HTMLElement;
  update(model: PromptContent): void;
  // Shows and selects the Markdown for copying by hand, after the clipboard refused it.
  revealSource(): void;
}

interface PromptSetup {
  readonly build: Build;
  readonly initial: PromptContent;
  readonly actions: PromptActions;
  readonly draft: { templateId: string; task: string };
  // Opens the template editor; given for the prompt view only, where there is room for the button.
  readonly editTemplates?: () => void;
}

export function buildPrompt({
  build,
  initial,
  actions,
  draft,
  editTemplates,
}: PromptSetup): PromptBody {
  let model = initial;
  let previewText = "";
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
    children: [
      build("span", { className: "section-title", text: "Текст задачи для шаблона" }),
      task,
    ],
  });
  const templateStatus = build("p", { className: "notice", attributes: { role: "status" } });
  const rendered = build("div", {
    className: "prompt-rendered",
    attributes: { tabindex: "0", role: "region", "aria-label": "Промпт" },
  });
  // The Markdown source, shown only when the clipboard refuses and the user copies it by hand.
  const text = build("textarea", {
    className: "prompt",
    attributes: { rows: "12", readonly: "", "aria-label": "Промпт в Markdown" },
  });
  text.hidden = true;

  const status = build("p", { className: "notice copy-status", attributes: { role: "status" } });
  const empty = build("p", {
    className: "empty",
    text: inForm
      ? "Текст появится, когда выбран элемент и написано, что сделать."
      : "В списке больше нет выбранных комментариев.",
  });
  // An icon drawn in CSS; its name carries the meaning and the state.
  const copyButton = build("button", {
    className: "copy-icon",
    attributes: { type: "button", "aria-label": COPY, title: COPY },
    onClick: () => void copy(),
  });
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  function showCopied(copied: boolean): void {
    clearTimeout(copiedTimer);
    copyButton.classList.toggle("copied", copied);
    copyButton.setAttribute("aria-label", copied ? COPIED : COPY);
    copyButton.title = copied ? COPIED : COPY;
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
    empty.hidden = nextText !== "";
    rendered.hidden = nextText === "";
    copyButton.disabled = nextText === "";
    if (previewText === nextText) return;

    previewText = nextText;
    text.value = nextText;
    // Hiding the focused source would drop focus out of the panel.
    if (hasFocus(text)) (nextText === "" ? template : rendered).focus();
    text.hidden = true;
    rendered.replaceChildren();
    for (const block of markdownBlocks(build, nextText)) rendered.append(block);
    status.textContent = "";
    showCopied(false);
  }

  function revealSource(): void {
    if (previewText === "") return;

    text.hidden = false;
    text.focus();
    text.select();
    status.textContent = COPY_REFUSED;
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
    templateStatus.textContent = model.templatesFailed ? "Не удалось загрузить шаблоны." : "";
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
    if (!copied) revealSource();
  }

  const templateLabel = build("label", {
    className: "template-controls",
    children: [
      build("span", { className: "section-title", text: "Шаблон" }),
      build("span", { className: "select", children: [template] }),
    ],
  });
  const templateRow =
    editTemplates === undefined
      ? templateLabel
      : build("div", {
          className: "template-row",
          children: [
            templateLabel,
            build("button", {
              text: "Править шаблоны",
              attributes: { type: "button" },
              onClick: editTemplates,
            }),
          ],
        });
  // The area takes the rest of the panel's height; the copy icon sits above the text, which
  // scrolls on its own.
  const area = build("div", {
    className: "prompt-area",
    children: [copyButton, empty, rendered, text],
  });
  const root = inForm
    ? build("div", {
        className: "draft-prompt",
        children: [templateLabel, templateStatus, area, status],
      })
    : build("section", {
        className: "prompt-view",
        children: [
          build("header", {
            className: "panel-header",
            children: [build("h2", { text: "Промпт" })],
          }),
          templateRow,
          templateStatus,
          taskLabel,
          area,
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
                ],
              }),
            ],
          }),
        ],
      });
  // On the whole view, so a selection that starts above the prompt and ends inside it is guarded
  // as well. The panel keeps every copy from the page's bubbling listeners (panel-view.ts).
  root.addEventListener("copy", (event) => {
    if (actions.canCopy()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  });

  update(initial);
  return { root, update, revealSource };
}
