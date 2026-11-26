import fc from "fast-check";

import type {
  EditingState,
  IdleState,
  OverlayEvent,
  OverlayState,
  PickingState,
} from "../src/overlay-state.ts";
import { transition } from "../src/overlay-transition.ts";

export function run(state: OverlayState, events: readonly OverlayEvent[]): OverlayState {
  return events.reduce((current, event) => transition(current, event).state, state);
}

export const IDLE: IdleState = { mode: "idle", panel: "closed" };

export const FRESH_PICKING: PickingState = {
  mode: "picking",
  picked: [],
  draft: null,
  before: [],
  back: "closed",
  notice: "none",
};

export const NEW_FORM: EditingState = {
  mode: "editing",
  picked: [],
  draft: { itemId: null, comment: "", original: null },
  back: "closed",
  notice: "none",
  saving: null,
};

export const EDITING: EditingState = {
  ...NEW_FORM,
  picked: [1, 2],
  draft: { itemId: null, comment: "Сделать кнопку синей", original: null },
};

export const STORED: EditingState = {
  ...NEW_FORM,
  picked: [5, 6],
  draft: {
    itemId: "item-2",
    comment: "Текст",
    original: { comment: "Текст", targets: [5, 6] },
  },
};

// A new form whose save is in flight: the request id became the new item's id.
export const SAVED_DRAFT = { ...EDITING.draft, itemId: "request-1" };

export const SAVING: EditingState = { ...EDITING, draft: SAVED_DRAFT, saving: "request-1" };

const target = fc.integer({ min: 0, max: 40 });

// Few request ids, so answers often match a pending save and sometimes a stale one.
const requestId = fc.constantFrom("request-1", "request-2", "request-3");

export const eventArbitrary: fc.Arbitrary<OverlayEvent> = fc.oneof(
  fc.constantFrom<OverlayEvent>(
    { type: "activate" },
    { type: "deactivate" },
    { type: "pick:command" },
    { type: "pick:cancel" },
    { type: "pick:release" },
    { type: "form:dismiss" },
    { type: "form:discard" },
    { type: "form:delete" },
    { type: "panel:open", panel: "list" },
    { type: "panel:open", panel: "prompt" },
    { type: "panel:close" },
  ),
  requestId.map((id): OverlayEvent => ({ type: "form:save", requestId: id })),
  requestId.map((id): OverlayEvent => ({ type: "save:done", requestId: id })),
  requestId.map((id): OverlayEvent => ({ type: "save:failed", requestId: id })),
  target.map((value): OverlayEvent => ({ type: "pick:click", target: value })),
  target.map((value): OverlayEvent => ({ type: "pick:toggle", target: value })),
  target.map((value): OverlayEvent => ({ type: "form:remove", target: value })),
  fc.array(target).map((targets): OverlayEvent => ({ type: "pick:add", targets })),
  fc.array(target).map((targets): OverlayEvent => ({ type: "pick:marquee", targets })),
  fc.string().map((comment): OverlayEvent => ({ type: "form:input", comment })),
  fc.tuple(fc.string(), fc.array(target)).map(([comment, targets]): OverlayEvent => ({
    type: "item:open",
    itemId: "item-1",
    comment,
    targets,
  })),
);
