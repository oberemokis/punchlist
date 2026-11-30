import type { Build } from "./build.ts";
import { buildForm, type FormBody } from "./panel-form.ts";
import { buildList, type ListBody } from "./panel-list.ts";
import type { PanelActions, PanelModel } from "./panel-model.ts";
import { buildPrompt, type PromptBody } from "./panel-prompt.ts";
import type { ShortcutLabels } from "./shortcut-labels.ts";
import { isSynthetic } from "./synthetic-event.ts";

// The panel is a native <dialog> opened with showModal() (D14): it enters the top layer above
// any dialog the app opened before, and the page under it, the app's focus trap included, is
// inert while it is open. Escape fires `cancel`, which is turned into a dismiss so a written
// comment is never dropped; when the browser closes the dialog anyway, the dismiss runs on
// `close` and the panel opens again if the state still wants it.
export interface PanelView {
  readonly root: HTMLDialogElement;
  show(model: PanelModel): void;
  resetReview(): void;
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

export function createPanelView(
  build: Build,
  { actions, keys }: { readonly actions: PanelActions; readonly keys: ShortcutLabels },
): PanelView {
  const root = build("dialog", { className: "panel", attributes: { "aria-label": "Punchlist" } });
  let current: PanelModel = { kind: "closed" };
  let builtKey = "closed";
  let form: FormBody | null = null;
  let list: ListBody | null = null;
  let prompt: PromptBody | null = null;
  const selected = new Set<string>();
  const promptDraft = { templateId: "", task: "" };
  const formPrompt = { templateId: "", task: "" };
  let previewOpen = false;

  function resetReview(): void {
    selected.clear();
    promptDraft.templateId = "";
    promptDraft.task = "";
    previewOpen = false;
    const disclosure = form?.root.querySelector("details");
    if (disclosure !== null && disclosure !== undefined) disclosure.open = false;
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
    previewOpen = form?.root.querySelector("details")?.open ?? previewOpen;
    form = null;
    list = null;
    prompt = null;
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
          keys,
          prompt: buildPrompt({
            build,
            initial: model.prompt,
            actions,
            draft: formPrompt,
            previewOpen,
          }),
        });
        root.replaceChildren(form.root);
        return;
      case "list":
        list = buildList(build, actions, selected);
        root.replaceChildren(list.root);
        return;
      case "prompt":
        prompt = buildPrompt({ build, initial: model, actions, draft: promptDraft });
        root.replaceChildren(prompt.root);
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

    if (model.kind === "closed") {
      if (root.open) root.close();
      return;
    }

    if (!root.isConnected) return;
    if (!root.open) root.showModal();
    if (changed && form !== null) form.field.focus();
  }

  return { root, show, resetReview };
}
