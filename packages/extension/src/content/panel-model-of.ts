import { renderPrompt, type Item, type OverlayState, type PromptTemplate } from "@punchlist/core";

import type { PanelModel, PickedRow } from "./panel-model.ts";

export interface PanelSource {
  readonly state: OverlayState;
  readonly items: readonly Item[];
  readonly promptIds: ReadonlySet<string> | null;
  readonly templates: readonly PromptTemplate[];
  readonly templatesFailed: boolean;
  readonly rowOf: (target: number) => PickedRow;
  readonly pageMoved: boolean;
  readonly owner: string | null;
  readonly deleteFailed: boolean;
  readonly readFailed: boolean;
}

const CLOSED: PanelModel = { kind: "closed" };

// What the panel shows for a state of the overlay: the form while editing, the list or the
// prompt when the idle panel is open, and nothing while picking, since the user picks on the
// page with the panel closed (D14).
export function panelModelOf({
  state,
  items,
  promptIds,
  templates,
  templatesFailed,
  rowOf,
  pageMoved,
  owner,
  deleteFailed,
  readFailed,
}: PanelSource): PanelModel {
  switch (state.mode) {
    case "off":
    case "picking":
      return CLOSED;
    case "editing":
      return {
        kind: "form",
        stored: state.draft.original !== null,
        rows: state.picked.map(rowOf),
        comment: state.draft.comment,
        saving: state.saving !== null,
        pageMoved,
        owner,
        notice: state.notice,
      };
    case "idle":
      switch (state.panel) {
        case "closed":
          return CLOSED;
        case "list":
          return {
            kind: "list",
            rows: items.map(({ id, number, comment }) => ({ id, number, comment })),
            deleteFailed,
            readFailed,
          };
        case "prompt":
          return {
            kind: "prompt",
            text: renderPrompt(
              promptIds === null ? items : items.filter(({ id }) => promptIds.has(id)),
            ),
            templates,
            templatesFailed,
          };
      }
  }
}
