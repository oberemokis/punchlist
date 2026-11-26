import { assertNever } from "./assert-never.ts";
import { isBlankText, trimText } from "./blank-text.ts";
import type {
  Draft,
  EditingState,
  IdleState,
  OffState,
  OverlayEvent,
  OverlayState,
  PanelView,
  PickingState,
  Transition,
} from "./overlay-state.ts";
import { PICK_LIMIT } from "./pick-limit.ts";

const NEW_DRAFT: Draft = { itemId: null, comment: "", original: null };

function to(state: OverlayState): Transition {
  return { state, effects: [] };
}

function idle(panel: PanelView): IdleState {
  return { mode: "idle", panel };
}

interface Added {
  readonly picked: readonly number[];
  readonly overLimit: boolean;
}

// Adds targets in order, skipping those picked already, and stops at the limit (P-PICK-4).
function withTargets(picked: readonly number[], targets: readonly number[]): Added {
  const result = [...picked];
  let overLimit = false;

  for (const target of targets) {
    if (result.includes(target)) continue;

    if (result.length >= PICK_LIMIT) {
      overLimit = true;
      continue;
    }

    result.push(target);
  }

  return { picked: result, overLimit };
}

function editing(fields: Pick<EditingState, "picked" | "draft" | "back">): EditingState {
  return { mode: "editing", ...fields, notice: "none", saving: null };
}

function sameTargets(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((target) => right.includes(target));
}

// True when closing the form loses nothing: the comment is blank, or a stored item is as it was.
function isUnchanged(state: EditingState): boolean {
  const { comment, original } = state.draft;
  if (isBlankText(comment)) return true;
  if (original === null) return false;

  return (
    trimText(comment) === trimText(original.comment) && sameTargets(state.picked, original.targets)
  );
}

function startPicking(
  fields: Pick<PickingState, "picked" | "draft" | "back" | "multiple">,
): Transition {
  return to({ mode: "picking", ...fields, before: fields.picked, notice: "none" });
}

function withAdded(state: PickingState, added: Added): PickingState {
  return { ...state, picked: added.picked, notice: added.overLimit ? "limit" : state.notice };
}

function openForm(state: PickingState, added: Added): Transition {
  if (added.picked.length === 0) return to(withAdded(state, added));

  const form = editing({ picked: added.picked, draft: state.draft ?? NEW_DRAFT, back: state.back });

  return to({ ...form, notice: added.overLimit ? "limit" : "none" });
}

function cancelPicking(state: PickingState): Transition {
  if (state.draft === null) return to(idle(state.back));

  return to(editing({ picked: state.before, draft: state.draft, back: state.back }));
}

function toggle(state: PickingState, target: number): Transition {
  if (!state.picked.includes(target))
    return to(withAdded(state, withTargets(state.picked, [target])));

  return to({
    ...state,
    picked: state.picked.filter((picked) => picked !== target),
    notice: "none",
  });
}

function whilePicking(state: PickingState, event: OverlayEvent): Transition {
  switch (event.type) {
    case "pick:command":
    case "pick:cancel":
      return cancelPicking(state);
    case "pick:click":
      return state.multiple
        ? toggle(state, event.target)
        : openForm(state, withTargets(state.picked, [event.target]));
    case "pick:toggle":
      return toggle(state, event.target);
    case "pick:add":
      return to(withAdded(state, withTargets(state.picked, event.targets)));
    case "pick:release":
      if (state.multiple) return to(state);
      return openForm(state, { picked: state.picked, overLimit: state.notice === "limit" });
    case "pick:finish":
      return openForm(state, { picked: state.picked, overLimit: state.notice === "limit" });
    case "pick:marquee":
      return openForm(state, withTargets(state.picked, event.targets));
    default:
      return to(state);
  }
}

// A save needs a comment and at least one element (P-FORM-2); otherwise the form stays open. The
// form stays open until the background answers, so a failed write loses nothing. A new item takes
// the request id as its id and keeps it, so a retry rewrites the same item. A blank request id
// would become an id the stored-item guard rejects, so it is refused here.
function save(state: EditingState, requestId: string): Transition {
  const comment = trimText(state.draft.comment);
  if (comment === "" || state.picked.length === 0 || isBlankText(requestId)) return to(state);

  const itemId = state.draft.itemId ?? requestId;

  return {
    state: { ...state, draft: { ...state.draft, itemId }, notice: "none", saving: requestId },
    effects: [{ type: "save-item", requestId, itemId, comment, targets: state.picked }],
  };
}

// Only a stored item can be deleted; a new one is discarded instead.
function remove(state: EditingState): Transition {
  const { itemId, original } = state.draft;
  if (itemId === null || original === null) return to(state);

  return { state: idle(state.back), effects: [{ type: "delete-item", itemId }] };
}

// While a save is in flight only its own answer and "Discard" count. Discarding does not stop the
// write; it only closes the form, and the late answer is then ignored.
function whileSaving(state: EditingState, saving: string, event: OverlayEvent): Transition {
  switch (event.type) {
    case "save:done":
      return event.requestId === saving ? to(idle(state.back)) : to(state);
    case "save:failed":
      return event.requestId === saving
        ? to({ ...state, notice: "save-failed", saving: null })
        : to(state);
    case "form:discard":
      return to(idle(state.back));
    default:
      return to(state);
  }
}

function whileEditing(state: EditingState, event: OverlayEvent): Transition {
  if (state.saving !== null) return whileSaving(state, state.saving, event);

  switch (event.type) {
    case "pick:command":
      return startPicking({ picked: state.picked, draft: state.draft, back: state.back });
    case "pick:multiple":
      return startPicking({
        picked: state.picked,
        draft: state.draft,
        back: state.back,
        multiple: true,
      });
    case "form:input":
      return to({ ...state, draft: { ...state.draft, comment: event.comment }, notice: "none" });
    case "form:remove":
      return to({
        ...state,
        picked: state.picked.filter((target) => target !== event.target),
        notice: "none",
      });
    case "form:save":
      return save(state, event.requestId);
    case "form:dismiss":
      return isUnchanged(state) ? to(idle(state.back)) : to({ ...state, notice: "unsaved" });
    case "form:discard":
      return to(idle(state.back));
    case "form:delete":
      return remove(state);
    default:
      return to(state);
  }
}

function whileIdle(state: IdleState, event: OverlayEvent): Transition {
  switch (event.type) {
    case "pick:command":
      return startPicking({ picked: [], draft: null, back: state.panel });
    case "pick:multiple":
      return startPicking({ picked: [], draft: null, back: state.panel, multiple: true });
    case "item:open": {
      const { picked } = withTargets([], event.targets);
      const original = { comment: event.comment, targets: picked };
      const draft = { itemId: event.itemId, comment: event.comment, original };

      return to(editing({ picked, draft, back: state.panel }));
    }
    case "panel:open":
      return to({ ...state, panel: event.panel });
    case "panel:close":
      return to(idle("closed"));
    default:
      return to(state);
  }
}

// The form to bring back when Punchlist is turned on again: one with unsaved text, or one whose
// save is still in flight (its answer arrives while off).
function keptForm(state: OverlayState): EditingState | null {
  switch (state.mode) {
    case "off":
      return state.kept;
    case "idle":
      return null;
    case "picking": {
      if (state.draft === null) return null;

      const form = editing({ picked: state.before, draft: state.draft, back: state.back });

      return isUnchanged(form) ? null : form;
    }
    case "editing":
      if (state.saving !== null) return state;

      return isUnchanged(state) ? null : { ...state, notice: "none" };
    default:
      return assertNever(state, "overlay state");
  }
}

function whileOff(state: OffState, event: OverlayEvent): Transition {
  const { kept } = state;

  switch (event.type) {
    case "activate":
      return to(kept ?? idle("closed"));
    case "save:done":
      return kept !== null && kept.saving === event.requestId
        ? to({ mode: "off", kept: null })
        : to(state);
    case "save:failed":
      return kept !== null && kept.saving === event.requestId
        ? to({ mode: "off", kept: { ...kept, notice: "save-failed", saving: null } })
        : to(state);
    default:
      return to(state);
  }
}

// The one place that decides what a user action does. Events that make no sense in the current
// state leave it as it is, so a late or doubled event from the page cannot break the overlay.
export function transition(state: OverlayState, event: OverlayEvent): Transition {
  if (event.type === "deactivate") {
    return state.mode === "off" ? to(state) : to({ mode: "off", kept: keptForm(state) });
  }

  switch (state.mode) {
    case "off":
      return whileOff(state, event);
    case "idle":
      return whileIdle(state, event);
    case "picking":
      return whilePicking(state, event);
    case "editing":
      return whileEditing(state, event);
    default:
      return assertNever(state, "overlay state");
  }
}
