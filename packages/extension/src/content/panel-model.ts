import type { Notice, PromptTemplate } from "@punchlist/core";

// What the panel shows, derived from the overlay state on every render. The panel rebuilds its
// body only when the view or its rows change; the comment field is filled once per build.
export interface PickedRow {
  readonly target: number;
  readonly tag: string;
  readonly text: string;
  readonly selector: string;
}

export interface FormModel {
  readonly kind: "form";
  readonly stored: boolean;
  readonly rows: readonly PickedRow[];
  readonly comment: string;
  readonly saving: boolean;
  readonly pageMoved: boolean;
  readonly owner: string | null;
  readonly notice: Notice;
  readonly prompt: DraftPromptModel;
}

export interface ListRow {
  readonly id: string;
  readonly number: number;
  readonly comment: string;
  // The first element of the item, such as `<button> «Оплатить» · ещё 2`.
  readonly detail: string;
  // At least one element of the item is shown on the page (P-MARK-2).
  readonly found: boolean;
}

export interface ListModel {
  readonly kind: "list";
  readonly rows: readonly ListRow[];
  readonly deleteFailed: boolean;
  readonly readFailed: boolean;
  // An item was just deleted and can still be restored; the bar is hidden under the panel.
  readonly undoAvailable: boolean;
  readonly restoreFailed: boolean;
}

export interface PromptModel {
  readonly kind: "prompt";
  readonly text: string;
  readonly templates: readonly PromptTemplate[];
  readonly templatesFailed: boolean;
}

export interface DraftPromptModel extends Omit<PromptModel, "kind"> {
  readonly kind: "draft-prompt";
  readonly task: string;
  readonly context: string;
}

export type PanelModel = { readonly kind: "closed" } | FormModel | ListModel | PromptModel;

export interface FormActions {
  input(comment: string): void;
  save(): void;
  discard(): void;
  deleteItem(): void;
  addElements(): void;
  removeElement(target: number): void;
  // Outlines a picked element on the page while its row is pointed at; null clears it.
  spotlightTarget(target: number | null): void;
}

export interface ListActions {
  openItem(id: string): void;
  // Outlines the elements of an item while its row is pointed at; null clears it.
  spotlightItem(id: string | null): void;
  undoDelete(): void;
  // Copies the standard prompt of the given items, or of every item, without opening it.
  copyPrompt(ids?: readonly string[]): Promise<boolean>;
  openPrompt(ids?: readonly string[]): void;
  close(): void;
}

export interface PromptActions {
  canCopy(): boolean;
  copy(text: string): Promise<boolean>;
  openList(): void;
  close(): void;
}

export interface TemplateDraft {
  readonly name: string;
  readonly body: string;
}

export interface TemplateActions {
  // Saves a template, a new one when `original` is absent, and resolves with its id, or null when
  // it was not saved (changed elsewhere in the meantime, over the limit, not writable).
  saveTemplate(draft: TemplateDraft, original: PromptTemplate | undefined): Promise<string | null>;
  deleteTemplate(template: PromptTemplate): Promise<boolean>;
}

export interface PanelActions extends FormActions, ListActions, PromptActions, TemplateActions {
  // Escape, or the browser closing the dialog on its own.
  dismiss(): void;
}
