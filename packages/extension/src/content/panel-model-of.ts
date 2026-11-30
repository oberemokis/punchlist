import {
  renderPrompt,
  trimText,
  type ElementRecord,
  type Item,
  type OverlayState,
  type PromptTemplate,
} from "@punchlist/core";

import type { PanelModel, PickedRow } from "./panel-model.ts";

export interface PanelSource {
  readonly state: OverlayState;
  readonly items: readonly Item[];
  readonly promptIds: ReadonlySet<string> | null;
  readonly templates: readonly PromptTemplate[];
  readonly templatesFailed: boolean;
  // What the prompt panel shows: the template editor, or the text of the prompt to copy by hand.
  readonly promptView: "templates" | "text";
  readonly chosenTemplateId: string;
  readonly rowOf: (target: number) => PickedRow;
  readonly recordOf: (target: number) => ElementRecord | undefined;
  readonly pageMoved: boolean;
  readonly owner: string | null;
  readonly deleteFailed: boolean;
  readonly readFailed: boolean;
  readonly loading: boolean;
  readonly undoAvailable: boolean;
  readonly restoreFailed: boolean;
  // At least one element of the item is shown on the page.
  readonly found: (item: Item) => boolean;
}

const CLOSED: PanelModel = { kind: "closed" };
const DETAIL_TEXT_LIMIT = 40;

// The first element of an item for its row in the list: the tag, its text and how many more.
function detailOf(item: Item): string {
  const [first] = item.elements;
  if (first === undefined) return "";

  const text =
    first.text.length > DETAIL_TEXT_LIMIT
      ? `${first.text.slice(0, DETAIL_TEXT_LIMIT)}…`
      : first.text;
  const named = text === "" ? `<${first.tag}>` : `<${first.tag}> «${text}»`;
  const more = item.elements.length - 1;
  return more > 0 ? `${named} · ещё ${more}` : named;
}

// What the panel shows for a state of the overlay: the form while editing, the list or the
// prompt when the idle panel is open, and nothing while picking, since the user picks on the
// page with the panel closed (D14).
export function panelModelOf({
  state,
  items,
  promptIds,
  templates,
  templatesFailed,
  promptView,
  chosenTemplateId,
  rowOf,
  recordOf,
  pageMoved,
  owner,
  deleteFailed,
  readFailed,
  loading,
  undoAvailable,
  restoreFailed,
  found,
}: PanelSource): PanelModel {
  switch (state.mode) {
    case "off":
    case "picking":
      return CLOSED;
    case "editing": {
      const task = trimText(state.draft.comment);
      const elements = state.picked.flatMap((target) => recordOf(target) ?? []);
      const draft =
        pageMoved || owner === null || task === "" || elements.length === 0
          ? []
          : [{ id: state.draft.itemId ?? "draft", comment: task, elements }];
      return {
        kind: "form",
        stored: state.draft.original !== null,
        rows: state.picked.map(rowOf),
        comment: state.draft.comment,
        saving: state.saving !== null,
        pageMoved,
        owner,
        notice: state.notice,
        prompt: {
          kind: "draft-prompt",
          text: renderPrompt(draft),
          context: renderPrompt(draft, { format: "context" }),
          task,
          templates,
          templatesFailed,
        },
      };
    }
    case "idle":
      switch (state.panel) {
        case "closed":
          return CLOSED;
        case "list":
          return {
            kind: "list",
            rows: items.map((item) => ({
              id: item.id,
              number: item.number,
              comment: item.comment,
              detail: detailOf(item),
              found: found(item),
            })),
            deleteFailed,
            readFailed,
            loading,
            undoAvailable,
            restoreFailed,
          };
        case "prompt":
          if (promptView === "templates") {
            return { kind: "templates", templates, templatesFailed, chosenId: chosenTemplateId };
          }
          return {
            kind: "prompt",
            text: renderPrompt(
              promptIds === null ? items : items.filter(({ id }) => promptIds.has(id)),
            ),
            templates,
            templatesFailed,
            chosenId: chosenTemplateId,
          };
      }
  }
}
