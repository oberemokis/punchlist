import { describe, expect, it } from "vitest";

import type { OverlayEvent } from "../src/overlay-state.ts";
import { transition } from "../src/overlay-transition.ts";
import { EDITING, IDLE, NEW_FORM, SAVED_DRAFT, SAVING, STORED, run } from "./overlay-fixtures.ts";

describe("transition while editing", () => {
  it("refuses to drop a written comment on dismiss and drops it on discard", () => {
    const blank = { ...EDITING, draft: { ...EDITING.draft, comment: "  " } };

    expect(transition(EDITING, { type: "form:dismiss" }).state).toEqual({
      ...EDITING,
      notice: "unsaved",
    });
    expect(transition(blank, { type: "form:dismiss" }).state).toEqual(IDLE);
    expect(transition(EDITING, { type: "form:discard" })).toEqual({ state: IDLE, effects: [] });
  });

  it("closes an opened stored item that was not changed", () => {
    const reordered = { ...STORED, picked: [6, 5] };
    const retyped = { ...STORED, draft: { ...STORED.draft, comment: " Текст\n" } };

    expect(transition(STORED, { type: "form:dismiss" }).state).toEqual(IDLE);
    expect(transition(reordered, { type: "form:dismiss" }).state).toEqual(IDLE);
    expect(transition(retyped, { type: "form:dismiss" }).state).toEqual(IDLE);
  });

  it("returns to the panel view the form was opened from when Escape closes it", () => {
    const fromList = { ...STORED, back: "list" as const };

    expect(transition(fromList, { type: "form:dismiss" }).state).toEqual({
      ...IDLE,
      panel: "list",
    });
  });

  it.each([
    ["its comment changed", run(STORED, [{ type: "form:input", comment: "Другой" }])],
    ["an element removed", run(STORED, [{ type: "form:remove", target: 5 }])],
    [
      "an element added",
      run(STORED, [{ type: "pick:command" }, { type: "pick:click", target: 7 }]),
    ],
  ])("keeps a stored item open on dismiss with %s", (_, state) => {
    expect(transition(state, { type: "form:dismiss" }).state).toEqual({
      ...state,
      notice: "unsaved",
    });
  });

  it("clears a notice once the form changes", () => {
    const refused = { ...EDITING, notice: "unsaved" as const };

    expect(run(refused, [{ type: "form:input", comment: "y" }])).toEqual({
      ...EDITING,
      draft: { ...EDITING.draft, comment: "y" },
    });
    expect(run(refused, [{ type: "form:remove", target: 1 }])).toEqual({ ...EDITING, picked: [2] });
  });

  it("deletes only a stored item (P-FORM-3) and returns to the view it came from", () => {
    const fromList = { ...STORED, back: "list" as const };

    expect(transition(fromList, { type: "form:delete" })).toEqual({
      state: { ...IDLE, panel: "list" },
      effects: [{ type: "delete-item", itemId: "item-2" }],
    });
    expect(transition(EDITING, { type: "form:delete" })).toEqual({ state: EDITING, effects: [] });
  });

  it("does not delete a new item whose failed save gave it an id", () => {
    const failed = { ...EDITING, draft: SAVED_DRAFT, notice: "save-failed" as const };

    expect(transition(failed, { type: "form:delete" })).toEqual({ state: failed, effects: [] });
  });

  it("opens a stored item with its original and the list or prompt views from idle", () => {
    const event: OverlayEvent = {
      type: "item:open",
      itemId: "item-2",
      comment: "Текст",
      targets: [5, 5, 6],
    };

    expect(transition(IDLE, event).state).toEqual(STORED);
    expect(transition({ ...IDLE, panel: "list" }, event).state).toEqual({
      ...STORED,
      back: "list",
    });
    expect(run(IDLE, [{ type: "panel:open", panel: "prompt" }])).toEqual({
      ...IDLE,
      panel: "prompt",
    });
    expect(run(IDLE, [{ type: "panel:open", panel: "list" }, { type: "panel:close" }])).toEqual(
      IDLE,
    );
  });

  it("does not let a stored item replace an open form", () => {
    const event: OverlayEvent = { type: "item:open", itemId: "item-2", comment: "", targets: [5] };

    expect(transition(EDITING, event).state).toBe(EDITING);
  });
});

describe("transition of a form across turning off", () => {
  it("keeps a written form and brings it back when turned on again", () => {
    const refused = { ...EDITING, notice: "unsaved" as const };

    expect(run(refused, [{ type: "deactivate" }])).toEqual({ mode: "off", kept: EDITING });
    expect(run(refused, [{ type: "deactivate" }, { type: "activate" }])).toEqual(EDITING);
  });

  it("keeps the form of a draft that was adding elements, with the elements it had", () => {
    const picking = run(EDITING, [{ type: "pick:command" }, { type: "pick:toggle", target: 3 }]);

    expect(run(picking, [{ type: "deactivate" }, { type: "activate" }])).toEqual(EDITING);
  });

  it("does not keep a blank or unchanged form that was adding elements", () => {
    const blank = run({ ...NEW_FORM, picked: [1] }, [{ type: "pick:command" }]);

    expect(run(blank, [{ type: "deactivate" }])).toEqual({ mode: "off", kept: null });
    expect(
      run(STORED, [{ type: "pick:command" }, { type: "deactivate" }, { type: "activate" }]),
    ).toEqual(IDLE);
  });

  it("keeps an unchanged stored item while its write is pending", () => {
    const saving = run(STORED, [{ type: "form:save", requestId: "request-1" }]);

    expect(run(saving, [{ type: "deactivate" }, { type: "activate" }])).toEqual(saving);
    expect(
      run(saving, [
        { type: "deactivate" },
        { type: "save:failed", requestId: "request-1" },
        { type: "activate" },
      ]),
    ).toEqual({ ...saving, saving: null, notice: "save-failed" });
  });

  it("does not keep a blank form or an unchanged stored item", () => {
    const blank = { ...EDITING, draft: { ...EDITING.draft, comment: "" } };

    expect(run(blank, [{ type: "deactivate" }, { type: "activate" }])).toEqual(IDLE);
    expect(run(STORED, [{ type: "deactivate" }, { type: "activate" }])).toEqual(IDLE);
  });

  it("settles a save that is answered while off", () => {
    const done: OverlayEvent = { type: "save:done", requestId: "request-1" };
    const failed: OverlayEvent = { type: "save:failed", requestId: "request-1" };

    expect(run(SAVING, [{ type: "deactivate" }, done])).toEqual({ mode: "off", kept: null });
    expect(run(SAVING, [{ type: "deactivate" }, failed, { type: "activate" }])).toEqual({
      ...EDITING,
      draft: SAVED_DRAFT,
      notice: "save-failed",
    });
    expect(run(SAVING, [{ type: "deactivate" }, { type: "activate" }])).toEqual(SAVING);
  });

  it("ignores the answer to another write while off", () => {
    const off = run(SAVING, [{ type: "deactivate" }]);

    expect(transition(off, { type: "save:done", requestId: "request-2" }).state).toBe(off);
    expect(transition(off, { type: "save:failed", requestId: "request-2" }).state).toBe(off);
  });
});
