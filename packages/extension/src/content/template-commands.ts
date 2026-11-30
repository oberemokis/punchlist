import { parsePromptTemplate, type BackgroundRequest } from "@punchlist/core";

import type { OverlayPorts } from "./overlay-ports.ts";
import type { TemplateActions } from "./panel-model.ts";

// What the template editor asks of the overlay: a save or a delete, carried out by whoever writes
// the templates around the overlay (the background, or the userscript's own writer).
export function createTemplateCommands(
  ports: OverlayPorts,
): Omit<TemplateActions, "chooseTemplate"> {
  // The id given to a new template whose save did not get a confirmed answer. A retry of the same
  // text reuses it, so a reply lost after a successful write cannot store the template twice.
  let attempt: { readonly id: string; readonly name: string; readonly body: string } | null = null;

  async function send(request: BackgroundRequest): Promise<boolean> {
    if (!ports.alive()) return false;

    try {
      return await ports.send(request);
    } catch (error) {
      console.warn("Punchlist: could not change the templates", error);
      return false;
    }
  }

  function idOf(name: string, body: string): string {
    if (attempt?.name === name && attempt.body === body) return attempt.id;

    attempt = { id: ports.newId(), name, body };
    return attempt.id;
  }

  return {
    async saveTemplate(draft, original) {
      const name = draft.name.trim();
      const id = original?.id ?? idOf(name, draft.body);
      const parsed = parsePromptTemplate({ id, name, body: draft.body });
      if (!parsed.ok) return null;

      const saved = await send({
        type: "template:save",
        template: parsed.value,
        ...(original === undefined ? {} : { expected: original }),
      });
      if (saved && original === undefined) attempt = null;
      return saved ? id : null;
    },
    deleteTemplate: (template) => send({ type: "template:delete", expected: template }),
  };
}
