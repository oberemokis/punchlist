import { ITEMS_KEY, TEMPLATES_LOCK, type BackgroundRequest } from "@punchlist/core";

import { applyRequest, type ItemWrite } from "./apply-request.ts";
import { applyTemplateRequest, isTemplateRequest } from "./apply-template.ts";

// The name of the lock a write takes: the items and the templates are separate stores, and each
// is written one request at a time.
export function lockNameOf(request: BackgroundRequest): string {
  return isTemplateRequest(request) ? TEMPLATES_LOCK : ITEMS_KEY;
}

// Carries out one write request against the store it belongs to. The caller holds the lock.
export function carryOut(write: ItemWrite): Promise<boolean> {
  const { request, storage } = write;
  return isTemplateRequest(request)
    ? applyTemplateRequest({ request, storage })
    : applyRequest(write);
}
