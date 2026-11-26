import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { trimText } from "../src/blank-text.ts";
import type { Draft, OverlayState } from "../src/overlay-state.ts";
import { INITIAL_OVERLAY_STATE } from "../src/overlay-state.ts";
import { transition } from "../src/overlay-transition.ts";
import { PICK_LIMIT } from "../src/pick-limit.ts";
import { eventArbitrary } from "./overlay-fixtures.ts";

const events = fc.array(eventArbitrary, { maxLength: 60 });

function pickedOf(state: OverlayState): readonly number[] {
  return state.mode === "picking" || state.mode === "editing" ? state.picked : [];
}

function draftOf(state: OverlayState): Draft | null {
  switch (state.mode) {
    case "off":
      return state.kept?.draft ?? null;
    case "idle":
      return null;
    case "picking":
    case "editing":
      return state.draft;
  }
}

// A comment the user wrote and has not saved: closing would lose it.
function isWritten(draft: Draft | null): boolean {
  if (draft === null) return false;

  const comment = trimText(draft.comment);

  return comment !== "" && comment !== trimText(draft.original?.comment ?? "");
}

describe("transition properties", () => {
  it("never holds a duplicate or more than the pick limit", () => {
    fc.assert(
      fc.property(events, (sequence) => {
        let state: OverlayState = INITIAL_OVERLAY_STATE;

        for (const event of sequence) {
          state = transition(state, event).state;
          const picked = pickedOf(state);

          expect(new Set(picked).size).toBe(picked.length);
          expect(picked.length).toBeLessThanOrEqual(PICK_LIMIT);
        }
      }),
    );
  });

  it("saves only a non-blank comment with elements, one write at a time", () => {
    fc.assert(
      fc.property(events, (sequence) => {
        let state: OverlayState = INITIAL_OVERLAY_STATE;

        for (const event of sequence) {
          const result = transition(state, event);

          for (const effect of result.effects) {
            if (effect.type !== "save-item") continue;

            expect(state.mode === "editing" && state.saving === null).toBe(true);
            expect(effect.comment).toBe(trimText(effect.comment));
            expect(effect.comment).not.toBe("");
            expect(effect.targets.length).toBeGreaterThan(0);
          }

          state = result.state;
        }
      }),
    );
  });

  it("drops a written comment only on discard, delete or a confirmed save", () => {
    fc.assert(
      fc.property(events, (sequence) => {
        let state: OverlayState = INITIAL_OVERLAY_STATE;

        for (const event of sequence) {
          const result = transition(state, event);
          const lost = isWritten(draftOf(state)) && draftOf(result.state) === null;

          if (lost) expect(["form:discard", "form:delete", "save:done"]).toContain(event.type);

          state = result.state;
        }
      }),
    );
  });
});
