import { describe, expect, it } from "vitest";

import type { EditingState, OverlayEvent } from "../src/overlay-state.ts";
import { transition } from "../src/overlay-transition.ts";
import { EDITING, IDLE, SAVED_DRAFT, SAVING, STORED, run } from "./overlay-fixtures.ts";

function to(state: EditingState): { state: EditingState; effects: [] } {
  return { state, effects: [] };
}

describe("transition while saving", () => {
  it("asks for a trimmed comment with its elements and waits for the write", () => {
    const state = { ...EDITING, draft: { ...EDITING.draft, comment: "  Синяя кнопка \n" } };

    expect(transition(state, { type: "form:save", requestId: "request-1" })).toEqual({
      state: { ...state, draft: { ...state.draft, itemId: "request-1" }, saving: "request-1" },
      effects: [
        {
          type: "save-item",
          requestId: "request-1",
          itemId: "request-1",
          comment: "Синяя кнопка",
          targets: [1, 2],
        },
      ],
    });
  });

  it("saves a stored item under its own id", () => {
    const changed = run(STORED, [{ type: "form:input", comment: "Другой" }]);

    expect(transition(changed, { type: "form:save", requestId: "request-9" }).effects).toEqual([
      {
        type: "save-item",
        requestId: "request-9",
        itemId: "item-2",
        comment: "Другой",
        targets: [5, 6],
      },
    ]);
  });

  it("closes once its write is done and keeps the form with a notice when it failed", () => {
    expect(run(SAVING, [{ type: "save:done", requestId: "request-1" }])).toEqual(IDLE);
    expect(run(SAVING, [{ type: "save:failed", requestId: "request-1" }])).toEqual({
      ...EDITING,
      draft: SAVED_DRAFT,
      notice: "save-failed",
    });
  });

  it("retries a failed new item under the same id, so the item is not written twice", () => {
    const retried = transition(
      run(EDITING, [
        { type: "form:save", requestId: "request-1" },
        { type: "save:failed", requestId: "request-1" },
      ]),
      { type: "form:save", requestId: "request-2" },
    );

    expect(retried.effects).toEqual([
      expect.objectContaining({ requestId: "request-2", itemId: "request-1" }),
    ]);
    expect(retried.state).toEqual({ ...EDITING, draft: SAVED_DRAFT, saving: "request-2" });
  });

  it("ignores the answer to another write", () => {
    const retrying = { ...SAVING, saving: "request-2" };

    expect(transition(retrying, { type: "save:done", requestId: "request-1" }).state).toBe(
      retrying,
    );
    expect(transition(retrying, { type: "save:failed", requestId: "request-1" }).state).toBe(
      retrying,
    );
  });

  it("closes on Discard while the write is pending and ignores its late answer", () => {
    const discarded = run(SAVING, [{ type: "form:discard" }]);
    const reopened = run(discarded, [
      { type: "pick:command" },
      { type: "pick:click", target: 4 },
      { type: "form:input", comment: "Новая" },
    ]);

    expect(discarded).toEqual(IDLE);
    expect(run(reopened, [{ type: "save:done", requestId: "request-1" }])).toEqual(reopened);
  });

  it.each<[string, OverlayEvent]>([
    ["another save", { type: "form:save", requestId: "request-2" }],
    ["typing", { type: "form:input", comment: "x" }],
    ["removing an element", { type: "form:remove", target: 1 }],
    ["Escape", { type: "form:dismiss" }],
    ["deleting", { type: "form:delete" }],
    ["picking", { type: "pick:command" }],
  ])("takes no action on %s while the write is pending", (_name, event) => {
    expect(transition(SAVING, event)).toEqual(to(SAVING));
  });

  it("returns to the panel view the form was opened from once the write ends", () => {
    const fromList = { ...SAVING, back: "list" as const };
    const list = { ...IDLE, panel: "list" as const };

    expect(run(fromList, [{ type: "save:done", requestId: "request-1" }])).toEqual(list);
    expect(run(fromList, [{ type: "form:discard" }])).toEqual(list);
  });

  it("ignores an answer that comes without a pending write", () => {
    expect(transition(EDITING, { type: "save:done", requestId: "request-1" }).state).toBe(EDITING);
    expect(transition(IDLE, { type: "save:failed", requestId: "request-1" }).state).toBe(IDLE);
  });

  it.each([
    ["a blank comment", { ...EDITING, draft: { ...EDITING.draft, comment: " \n\t" } }],
    ["an invisible comment", { ...EDITING, draft: { ...EDITING.draft, comment: "\u0085\u200b" } }],
    ["no elements left", { ...EDITING, picked: [] }],
  ])("does not save with %s (P-FORM-2)", (_, state: EditingState) => {
    expect(transition(state, { type: "form:save", requestId: "request-1" })).toEqual({
      state,
      effects: [],
    });
  });

  it("does not save with a blank request id, which would become the id of a new item", () => {
    expect(transition(EDITING, { type: "form:save", requestId: " " })).toEqual({
      state: EDITING,
      effects: [],
    });
  });
});
