import { type ElementRecord, parseElementRecord } from "./element-record.ts";
import { isNonBlank, isPositiveInteger, isRecord } from "./json-shape.ts";
import { failure, type ParseResult, success, within } from "./parse-result.ts";
import { PICK_LIMIT } from "./pick-limit.ts";

// An item as the content script sends it: the background assigns its number and time.
export interface ItemInput {
  readonly id: string;
  readonly comment: string;
  readonly elements: readonly ElementRecord[];
}

export interface Item extends ItemInput {
  // Shown on the badge; stable within a page.
  readonly number: number;
  // ISO time set by the background.
  readonly createdAt: string;
}

function parseElements(value: unknown): ParseResult<readonly ElementRecord[]> {
  if (!Array.isArray(value) || value.length === 0 || value.length > PICK_LIMIT) {
    return failure("");
  }

  const elements: ElementRecord[] = [];

  for (const [index, entry] of value.entries()) {
    const element = parseElementRecord(entry);
    if (!element.ok) return within(`[${index}]`, element);
    elements.push(element.value);
  }

  return success(elements);
}

// A blank comment is never saved (P-FORM-2), and an item holds one to PICK_LIMIT elements.
export function parseItemInput(value: unknown): ParseResult<ItemInput> {
  if (!isRecord(value)) {
    return failure("");
  }

  const { id, comment } = value;

  if (!isNonBlank(id)) return failure("id");
  if (!isNonBlank(comment)) return failure("comment");

  const elements = parseElements(value["elements"]);
  if (!elements.ok) return within("elements", elements);

  return success({ id, comment, elements: elements.value });
}

export function parseItem(value: unknown): ParseResult<Item> {
  const input = parseItemInput(value);
  if (!input.ok) return input;
  if (!isRecord(value)) return failure("");

  const { number, createdAt } = value;

  if (!isPositiveInteger(number)) return failure("number");
  if (typeof createdAt !== "string" || Number.isNaN(Date.parse(createdAt))) {
    return failure("createdAt");
  }

  return success({ ...input.value, number, createdAt });
}
