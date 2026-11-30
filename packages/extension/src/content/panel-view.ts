import type { Build } from "./build.ts";
import { buildForm, type FormBody } from "./panel-form.ts";
import { buildList, type ListBody } from "./panel-list.ts";
import type { PanelActions, PanelModel } from "./panel-model.ts";
import { buildPrompt, type PromptBody } from "./panel-prompt.ts";
import { isSynthetic } from "./synthetic-event.ts";
import { buildTemplateEditor, type TemplateEditor } from "./template-editor.ts";

// The panel is a native <dialog> opened with showModal() (D14): it enters the top layer above
// any dialog the app opened before, and the page under it, the app's focus trap included, is
// inert while it is open. Escape fires `cancel`, which is turned into a dismiss so a written
// comment is never dropped; when the browser closes the dialog anyway, the dismiss runs on
// `close` and the panel opens again if the state still wants it.
export interface PanelView {
  readonly root: HTMLDialogElement;
  show(model: PanelModel): void;
  resetReview(): void;
  // Shows and selects the prompt's Markdown after the clipboard refused a copy from the
  // list, so the user copies the Markdown and not the formatted text.
  revealPromptSource(): void;
}

// Events that stop at the panel, so the page's own bubbling listeners (an app modal closing on
// Escape or on a click outside it) never react to what happens inside the panel.
const CONTAINED = [
  "keydown",
  "keyup",
  "keypress",
  "input",
  "beforeinput",
  "click",
  "pointerdown",
  "pointerup",
  "mousedown",
  "mouseup",
  "focusin",
  "focusout",
  "copy",
] as const;

function keyOf(model: PanelModel): string {
  switch (model.kind) {
    case "closed":
      return "closed";
    case "form":
      return JSON.stringify(["form", model.stored, model.rows]);
    case "list":
      return "list";
    case "prompt":
      return "prompt";
    case "templates":
      return "templates";
  }
}

export function createPanelView(build: Build, actions: PanelActions): PanelView {
  const root = build("dialog", { className: "panel", attributes: { "aria-label": "Punchlist" } });
  let current: PanelModel = { kind: "closed" };
  let builtKey = "closed";
  let form: FormBody | null = null;
  let list: ListBody | null = null;
  let prompt: PromptBody | null = null;
  let editor: TemplateEditor | null = null;
  const selected = new Set<string>();
  const promptDraft = { templateId: "", task: "" };
  const formPrompt = { templateId: "", task: "" };

  function resetReview(): void {
    selected.clear();
    promptDraft.templateId = "";
    promptDraft.task = "";
  }

  for (const type of CONTAINED) root.addEventListener(type, (event) => event.stopPropagation());

  root.addEventListener("cancel", (event) => {
    if (!root.isConnected || isSynthetic(event)) return;
    event.preventDefault();
    actions.dismiss();
  });

  // `close` fires after the fact, so the panel may be open again for another view by then. When
  // the browser closed it on its own, dismissing renders the panel again, which reopens it if
  // the state still wants it.
  root.addEventListener("close", () => {
    if (current.kind === "closed" || root.open) return;

    builtKey = "closed";
    actions.dismiss();
  });

  function rebuild(model: PanelModel): void {
    form = null;
    list = null;
    prompt = null;
    editor = null;
    // The rows that outlined page elements are gone, and their pointerleave never fires.
    actions.spotlightItem(null);

    switch (model.kind) {
      case "closed":
        root.replaceChildren();
        return;
      case "form":
        form = buildForm({
          build,
          model,
          actions,
          prompt: buildPrompt({ build, initial: model.prompt, actions, draft: formPrompt }),
        });
        root.replaceChildren(form.root);
        return;
      case "list":
        list = buildList(build, actions, selected);
        root.replaceChildren(list.root);
        return;
      case "prompt":
        // A copy that was refused used the chosen template; the text to copy by hand uses it too.
        if (promptDraft.templateId === "") promptDraft.templateId = model.chosenId;
        prompt = buildPrompt({
          build,
          initial: model,
          actions,
          draft: promptDraft,
        });
        root.replaceChildren(prompt.root);
        return;
      case "templates":
        editor = buildTemplateEditor({
          build,
          templates: model.templates,
          actions,
          chosenId: model.chosenId,
          back: () => actions.close(),
        });
        root.replaceChildren(editor.root);
        return;
    }
  }

  function show(model: PanelModel): void {
    current = model;
    const key = keyOf(model);
    const changed = key !== builtKey;

    if (changed) {
      builtKey = key;
      rebuild(model);
    }

    if (model.kind === "form") form?.update(model);
    if (model.kind === "list") list?.update(model);
    if (model.kind === "prompt") prompt?.update(model);
    if (model.kind === "templates") editor?.update(model.templates, model.chosenId);

    if (model.kind === "closed") {
      if (root.open) root.close();
      return;
    }

    if (!root.isConnected) return;
    if (!root.open) root.showModal();
    if (changed && form !== null) form.field.focus();
    if (changed && editor !== null) editor.focus();
  }

  function revealPromptSource(): void {
    prompt?.revealSource();
  }

  return { root, show, resetReview, revealPromptSource };
}
