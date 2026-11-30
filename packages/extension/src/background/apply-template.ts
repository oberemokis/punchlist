import {
  applyTemplateChange,
  parseStoredTemplates,
  storedTemplates,
  TEMPLATES_KEY,
  type BackgroundRequest,
  type TemplateChange,
} from "@punchlist/core";

import type { ItemStorage } from "./apply-request.ts";

// The templates have their own store and their own lock, apart from the items.
export function isTemplateRequest(
  request: BackgroundRequest,
): request is Extract<BackgroundRequest, { type: "template:save" | "template:delete" }> {
  return request.type === "template:save" || request.type === "template:delete";
}

function changeOf(
  request: Extract<BackgroundRequest, { type: "template:save" | "template:delete" }>,
): TemplateChange {
  if (request.type === "template:delete") {
    return { type: "delete", expected: request.expected };
  }
  return {
    type: "save",
    template: request.template,
    ...(request.expected === undefined ? {} : { expected: request.expected }),
  };
}

// Reads the stored templates, applies one edit and writes them back; resolves with whether it was
// written. The caller holds the templates lock. Templates that cannot be read, or that a newer
// version wrote, are never overwritten.
export async function applyTemplateRequest({
  request,
  storage,
}: {
  readonly request: Extract<BackgroundRequest, { type: "template:save" | "template:delete" }>;
  readonly storage: ItemStorage;
}): Promise<boolean> {
  const stored = parseStoredTemplates((await storage.get(TEMPLATES_KEY))[TEMPLATES_KEY]);
  if (!stored.ok) {
    console.warn("Punchlist: the stored templates cannot be changed", stored.reason);
    return false;
  }

  const result = applyTemplateChange(stored.value.templates, changeOf(request));
  if (!result.ok) return false;

  await storage.set({ [TEMPLATES_KEY]: storedTemplates(result.templates) });
  return true;
}
