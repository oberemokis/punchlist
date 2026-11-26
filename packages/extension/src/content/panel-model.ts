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
}

export interface ListModel {
  readonly kind: "list";
  readonly rows: readonly ListRow[];
  readonly deleteFailed: boolean;
  readonly readFailed: boolean;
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
  addMultipleElements(): void;
  removeElement(target: number): void;
}

export interface ListActions {
  openItem(id: string): void;
  openPrompt(ids?: readonly string[]): void;
  close(): void;
}

export interface PromptActions {
  canCopy(): boolean;
  copy(text: string): Promise<boolean>;
  openOptions(): Promise<boolean>;
  openList(): void;
  close(): void;
}

export interface PanelActions extends FormActions, ListActions, PromptActions {
  // Escape, or the browser closing the dialog on its own.
  dismiss(): void;
}
