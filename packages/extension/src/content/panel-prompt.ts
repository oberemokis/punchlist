import type { Build } from "./build.ts";
import type { PromptActions, PromptModel } from "./panel-model.ts";

// The prompt of this page's items, read-only, with a copy button (P-PROMPT-1). When the
// clipboard refuses, the text is selected so the user can copy it with the keyboard.
const COPIED = "Скопировано.";
const COPY_REFUSED = "Браузер не дал скопировать. Текст выделен: нажмите Cmd+C или Ctrl+C.";

export function buildPrompt(build: Build, model: PromptModel, actions: PromptActions): HTMLElement {
  const text = build("textarea", {
    className: "prompt",
    attributes: { rows: "14", readonly: "", "aria-label": "Промпт" },
  });
  text.value = model.text;
  text.addEventListener("copy", (event) => {
    event.stopPropagation();
    if (!actions.canCopy()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  });

  const status = build("p", { className: "notice", attributes: { role: "status" } });

  function selectPrompt(): void {
    text.focus();
    text.select();
  }

  async function copy(): Promise<void> {
    status.textContent = "";
    const copied = await actions.copy(model.text);
    if (!text.isConnected) return;

    if (copied) {
      status.textContent = COPIED;
      return;
    }

    selectPrompt();
    status.textContent = COPY_REFUSED;
  }

  return build("section", {
    className: "prompt-view",
    children: [
      build("h2", { text: "Промпт" }),
      text,
      status,
      build("div", {
        className: "actions",
        children: [
          build("button", {
            text: "Скопировать",
            className: "primary",
            attributes: { type: "button" },
            onClick: () => void copy(),
          }),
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
}
