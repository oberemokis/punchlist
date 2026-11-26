import type { OverlayState } from "@punchlist/core";

export function draftTargets(state: OverlayState): readonly number[] {
  switch (state.mode) {
    case "off":
      return state.kept?.picked ?? [];
    case "idle":
      return [];
    case "editing":
      return state.picked;
    case "picking":
      return [...state.picked, ...state.before];
  }
}
