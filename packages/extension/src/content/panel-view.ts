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
  }
}

export function createPanelView(build: Build, actions: PanelActions): PanelView {
  const root = build("dialog", { className: "panel", attributes: { "aria-label": "Punchlist" } });
  let current: PanelModel = { kind: "closed" };
  let builtKey = "closed";
  let form: FormBody | null = null;
  let list: ListBody | null = null;
  let prompt: PromptBody | null = null;
  // The template editor takes the prompt view's place while it is open; it is built on first use
  // and kept until the view changes, so unsaved edits survive going back to the prompt.
  let editor: TemplateEditor | null = null;
  let editing = false;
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
    if (editing) {
      closeEditor();
      return;
    }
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
    editing = false;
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
        prompt = buildPrompt({
          build,
          initial: model,
          actions,
          draft: promptDraft,
          editTemplates: openEditor,
        });
        root.replaceChildren(prompt.root);
        return;
    }
  }

  // Reads the latest model, not the one the prompt view was built from: the templates may have
  // changed since.
  function openEditor(): void {
    if (prompt === null || current.kind !== "prompt") return;

    if (editor === null) {
      editor = buildTemplateEditor({
        build,
        templates: current.templates,
        actions,
        back: closeEditor,
      });
    } else {
      editor.update(current.templates);
    }
    editing = true;
    root.replaceChildren(editor.root);
    editor.focus();
  }

  function closeEditor(): void {
    if (prompt === null || !editing) return;

    editing = false;
    root.replaceChildren(prompt.root);
    if (current.kind === "prompt") prompt.update(current);
    prompt.root.querySelector("select")?.focus();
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
    if (model.kind === "prompt") {
      prompt?.update(model);
      editor?.update(model.templates);
    }

    if (model.kind === "closed") {
      if (root.open) root.close();
      return;
    }

    if (!root.isConnected) return;
    if (!root.open) root.showModal();
    if (changed && form !== null) form.field.focus();
  }

  function revealPromptSource(): void {
    prompt?.revealSource();
  }

  return { root, show, resetReview, revealPromptSource };
}
