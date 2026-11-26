// The state of the overlay and its panel in one tab (docs/architecture.md, Content script). The
// content script renders only from this value and feeds every user action to `transition`, so the
// rules of P-PICK and P-FORM live here and are tested without a page. Picked elements are numeric
// ids the content script hands out; this module never sees a DOM node. An element of a stored
// item that is not found on the page (P-MARK-2) gets an id too, so editing the item keeps it.

export type PanelView = "closed" | "list" | "prompt";

// What a stored item held when it was opened, to tell whether the form changed it.
export interface Original {
  readonly comment: string;
  readonly targets: readonly number[];
}

// The comment being written. `itemId` and `original` are null for a new item.
export interface Draft {
  readonly itemId: string | null;
  readonly comment: string;
  readonly original: Original | null;
}

// A message the panel shows next to the form or the picking hint:
// - `limit`: an element was not added because 30 are picked (P-PICK-4);
// - `unsaved`: a dismiss was refused because the comment is written, so "Discard" is offered;
// - `save-failed`: the background could not write the item; the form is kept.
export type Notice = "none" | "limit" | "unsaved" | "save-failed";

// `kept` is a form that was open, with unsaved text, when Punchlist was turned off; turning it on
// again on the same page, until it reloads or navigates, brings it back (P-FORM-2).
export interface OffState {
  readonly mode: "off";
  readonly kept: EditingState | null;
}

export interface IdleState {
  readonly mode: "idle";
  readonly panel: PanelView;
}

// `draft` is set when picking was started from the form to add elements; Escape then returns to
// the form with the elements it had (`before`). `back` is the panel view to show once the work is
// done.
export interface PickingState {
  readonly mode: "picking";
  readonly multiple?: true;
  readonly picked: readonly number[];
  readonly draft: Draft | null;
  readonly before: readonly number[];
  readonly back: PanelView;
  readonly notice: Notice;
}

// `saving` is the request id of a save in flight, from the save until the background confirms or
// refuses the write, and null otherwise. Meanwhile the form stays open, its field is read-only and
// only "Discard" works; an answer with another request id is a late one and is ignored.
export interface EditingState {
  readonly mode: "editing";
  readonly picked: readonly number[];
  readonly draft: Draft;
  readonly back: PanelView;
  readonly notice: Notice;
  readonly saving: string | null;
}

export type OverlayState = OffState | IdleState | PickingState | EditingState;

export type OverlayEvent =
  | { readonly type: "activate" }
  | { readonly type: "deactivate" }
  // The picking command: starts picking, or cancels it when picking is on.
  | { readonly type: "pick:command" }
  | { readonly type: "pick:multiple" }
  | { readonly type: "pick:finish" }
  // Escape while picking.
  | { readonly type: "pick:cancel" }
  // A plain click picks the element and opens the form.
  | { readonly type: "pick:click"; readonly target: number }
  // Shift + click adds the element, or removes it when it is picked already.
  | { readonly type: "pick:toggle"; readonly target: number }
  // The brush adds elements; the caller has dropped those nested in picked ones.
  | { readonly type: "pick:add"; readonly targets: readonly number[] }
  // Releasing Shift opens the form for what the brush and Shift + click collected.
  | { readonly type: "pick:release" }
  // A finished marquee adds its elements and opens the form.
  | { readonly type: "pick:marquee"; readonly targets: readonly number[] }
  // Sent on every input event of the comment field, before any other event, so the state always
  // holds what the field shows.
  | { readonly type: "form:input"; readonly comment: string }
  | { readonly type: "form:remove"; readonly target: number }
  // `requestId` is fresh for every save and unique across tabs and page loads (the caller uses
  // `crypto.randomUUID()`, never a counter): a new item also takes it as its id, so a retry after
  // a failed write updates the same item instead of adding a second one, and a repeated id would
  // overwrite someone else's item. A blank id is ignored.
  | { readonly type: "form:save"; readonly requestId: string }
  // The background's answer to a `save-item` effect, with its request id.
  | { readonly type: "save:done"; readonly requestId: string }
  | { readonly type: "save:failed"; readonly requestId: string }
  // Escape or the close button of the panel; a written, changed comment is never dropped by it.
  | { readonly type: "form:dismiss" }
  // The explicit "Discard" after a dismiss was refused.
  | { readonly type: "form:discard" }
  | { readonly type: "form:delete" }
  // A badge or a row of the list opens a stored item for editing. `targets` has an id for every
  // stored element, found on the page or not.
  | {
      readonly type: "item:open";
      readonly itemId: string;
      readonly comment: string;
      readonly targets: readonly number[];
    }
  | { readonly type: "panel:open"; readonly panel: "list" | "prompt" }
  | { readonly type: "panel:close" };

// What the content script must do besides rendering the new state: ask the background to write.
// A `save-item` is answered with `save:done` or `save:failed` carrying its request id; a
// `delete-item` gets no answer, the list shows the result when storage changes.
export type OverlayEffect =
  | {
      readonly type: "save-item";
      readonly requestId: string;
      readonly itemId: string;
      readonly comment: string;
      readonly targets: readonly number[];
    }
  | { readonly type: "delete-item"; readonly itemId: string };

export interface Transition {
  readonly state: OverlayState;
  readonly effects: readonly OverlayEffect[];
}

export const INITIAL_OVERLAY_STATE: OverlayState = { mode: "off", kept: null };
