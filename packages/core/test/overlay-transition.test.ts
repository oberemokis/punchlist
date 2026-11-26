import { describe, expect, it } from "vitest";

import { INITIAL_OVERLAY_STATE } from "../src/overlay-state.ts";
import { transition } from "../src/overlay-transition.ts";
import { PICK_LIMIT } from "../src/pick-limit.ts";
import { EDITING, FRESH_PICKING, IDLE, NEW_FORM, run } from "./overlay-fixtures.ts";

const MANY = Array.from({ length: PICK_LIMIT + 5 }, (_, index) => index);

describe("transition while turning on and off", () => {
  it("turns on into a closed panel", () => {
    expect(run(INITIAL_OVERLAY_STATE, [{ type: "activate" }])).toEqual(IDLE);
  });

  it.each([
    ["idle", IDLE],
    ["picking", FRESH_PICKING],
    ["a blank form", NEW_FORM],
  ])("turns off from %s and keeps nothing", (_name, state) => {
    expect(transition(state, { type: "deactivate" })).toEqual({
      state: { mode: "off", kept: null },
      effects: [],
    });
  });

  it("ignores everything but activation while off", () => {
    const off = INITIAL_OVERLAY_STATE;

    expect(transition(off, { type: "pick:command" }).state).toBe(off);
    expect(transition(off, { type: "panel:open", panel: "list" }).state).toBe(off);
    expect(transition(off, { type: "save:done", requestId: "request-1" }).state).toBe(off);
    expect(transition(off, { type: "deactivate" }).state).toBe(off);
  });
});

describe("transition while picking", () => {
  it("opens the form with the clicked element (P-PICK-2)", () => {
    const state = run(IDLE, [{ type: "pick:command" }, { type: "pick:click", target: 7 }]);

    expect(state).toEqual({ ...NEW_FORM, picked: [7] });
  });

  it("cancels picking with Escape or the command (P-PICK-3)", () => {
    expect(run(IDLE, [{ type: "pick:command" }, { type: "pick:cancel" }])).toEqual(IDLE);
    expect(run(IDLE, [{ type: "pick:command" }, { type: "pick:command" }])).toEqual(IDLE);
  });

  it("returns to the panel view it was started from", () => {
    const list = { ...IDLE, panel: "list" as const };

    expect(run(list, [{ type: "pick:command" }, { type: "pick:cancel" }])).toEqual(list);
    expect(
      run(list, [
        { type: "pick:command" },
        { type: "pick:click", target: 1 },
        { type: "form:discard" },
      ]),
    ).toEqual(list);
  });

  it("adds and removes elements with Shift + click and opens the form on release (P-PICK-4)", () => {
    const state = run(IDLE, [
      { type: "pick:command" },
      { type: "pick:toggle", target: 1 },
      { type: "pick:toggle", target: 2 },
      { type: "pick:toggle", target: 3 },
      { type: "pick:toggle", target: 2 },
      { type: "pick:release" },
    ]);

    expect(state).toEqual({ ...NEW_FORM, picked: [1, 3] });
  });

  it("keeps picking when Shift is released with nothing picked", () => {
    expect(run(IDLE, [{ type: "pick:command" }, { type: "pick:release" }])).toEqual(FRESH_PICKING);
  });

  it("adds brush elements once each and opens the form for a marquee", () => {
    const brushed = run(FRESH_PICKING, [
      { type: "pick:add", targets: [4, 5] },
      { type: "pick:add", targets: [5, 6] },
    ]);

    expect(brushed).toEqual({ ...FRESH_PICKING, picked: [4, 5, 6] });
    expect(run(FRESH_PICKING, [{ type: "pick:marquee", targets: [9, 8, 9] }])).toEqual({
      ...NEW_FORM,
      picked: [9, 8],
    });
  });

  it("stays picking after an empty marquee", () => {
    expect(run(FRESH_PICKING, [{ type: "pick:marquee", targets: [] }])).toEqual(FRESH_PICKING);
  });

  it("stops at the pick limit and says so", () => {
    const marquee = run(FRESH_PICKING, [{ type: "pick:marquee", targets: MANY }]);
    const brushed = run(FRESH_PICKING, [{ type: "pick:add", targets: MANY }]);
    const clicked = run(FRESH_PICKING, [
      { type: "pick:add", targets: MANY.slice(0, PICK_LIMIT) },
      { type: "pick:click", target: 999 },
    ]);

    expect(marquee).toEqual({ ...NEW_FORM, picked: MANY.slice(0, PICK_LIMIT), notice: "limit" });
    expect(brushed).toEqual({
      ...FRESH_PICKING,
      picked: MANY.slice(0, PICK_LIMIT),
      notice: "limit",
    });
    expect(clicked).toEqual({ ...NEW_FORM, picked: MANY.slice(0, PICK_LIMIT), notice: "limit" });
    expect(run(brushed, [{ type: "pick:release" }])).toEqual(marquee);
  });

  it("does not report the limit for elements picked already", () => {
    const full = run(FRESH_PICKING, [{ type: "pick:add", targets: MANY.slice(0, PICK_LIMIT) }]);

    expect(run(full, [{ type: "pick:add", targets: [0, 1] }])).toEqual(full);
  });

  it("refuses a Shift + click past the limit and says so", () => {
    const full = run(FRESH_PICKING, [{ type: "pick:add", targets: MANY.slice(0, PICK_LIMIT) }]);

    expect(run(full, [{ type: "pick:toggle", target: 999 }])).toEqual({
      ...full,
      notice: "limit",
    });
  });

  it("clears the limit notice when Shift + click removes an element", () => {
    const brushed = run(FRESH_PICKING, [{ type: "pick:add", targets: MANY }]);

    expect(run(brushed, [{ type: "pick:toggle", target: 0 }])).toEqual({
      ...FRESH_PICKING,
      picked: MANY.slice(1, PICK_LIMIT),
    });
  });

  it("adds elements to an open form and returns to it with the old ones on Escape", () => {
    const added = run(EDITING, [{ type: "pick:command" }, { type: "pick:click", target: 3 }]);
    const cancelled = run(EDITING, [
      { type: "pick:command" },
      { type: "pick:toggle", target: 3 },
      { type: "pick:cancel" },
    ]);

    expect(added).toEqual({ ...EDITING, picked: [1, 2, 3] });
    expect(cancelled).toEqual(EDITING);
  });
});
