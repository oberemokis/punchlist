import { type Box, parseBox } from "./box.ts";
import { type Item, type ItemInput, parseItem, parseItemInput } from "./item.ts";
import { isNonBlank, isOneOf } from "./json-shape.ts";
import { type Envelope, envelope, openMessage } from "./message-envelope.ts";
import { failure, type ParseResult, success, within } from "./parse-result.ts";
import { parsePromptTemplate, type PromptTemplate } from "./prompt-template.ts";

// What a content script asks of the background, the only writer of items and screenshots
// (docs/architecture.md, Messages). The page key comes from the content script, which sees the URL
// and the site settings that decide it (P-MARK-4).
export type BackgroundRequest =
  | {
      readonly type: "item:save";
      readonly pageKey: string;
      readonly item: ItemInput;
      readonly expected?: Item;
    }
  | {
      readonly type: "item:delete";
      readonly pageKey: string;
      readonly id: string;
      readonly expected?: Item;
    }
  | { readonly type: "items:clear"; readonly scope: "page"; readonly pageKey: string }
  | { readonly type: "items:clear"; readonly scope: "all" }
  | { readonly type: "options:open" }
  | {
      readonly type: "template:save";
      readonly template: PromptTemplate;
      readonly expected?: PromptTemplate;
    }
  | { readonly type: "template:delete"; readonly expected: PromptTemplate }
  | { readonly type: "shot:request"; readonly rect: Box };

const CLEAR_SCOPES = ["page", "all"] as const;

function parseExpected(value: unknown, id: string): ParseResult<Item | undefined> {
  if (value === undefined) return success(undefined);

  const item = parseItem(value);
  if (!item.ok) return within("expected", item);
  if (item.value.id !== id) return failure("expected.id");
  return item;
}

function parseExpectedTemplate(value: unknown): ParseResult<PromptTemplate | undefined> {
  if (value === undefined) return success(undefined);

  const template = parsePromptTemplate(value);
  return template.ok ? template : within("expected", template);
}

function parseFields(
  type: string,
  fields: Readonly<Record<string, unknown>>,
): ParseResult<BackgroundRequest> {
  const { pageKey } = fields;

  switch (type) {
    case "options:open":
      return success({ type });
    case "item:save": {
      if (!isNonBlank(pageKey)) return failure("pageKey");

      const item = parseItemInput(fields["item"]);
      if (!item.ok) return within("item", item);

      const expected = parseExpected(fields["expected"], item.value.id);
      if (!expected.ok) return expected;

      return success({
        type,
        pageKey,
        item: item.value,
        ...(expected.value === undefined ? {} : { expected: expected.value }),
      });
    }
    case "item:delete": {
      const { id } = fields;
      if (!isNonBlank(pageKey)) return failure("pageKey");
      if (!isNonBlank(id)) return failure("id");

      const expected = parseExpected(fields["expected"], id);
      if (!expected.ok) return expected;

      return success({
        type,
        pageKey,
        id,
        ...(expected.value === undefined ? {} : { expected: expected.value }),
      });
    }
    case "items:clear": {
      const { scope } = fields;
      if (!isOneOf(scope, CLEAR_SCOPES)) return failure("scope");
      if (scope === "all") return success({ type, scope });
      if (!isNonBlank(pageKey)) return failure("pageKey");

      return success({ type, scope, pageKey });
    }
    case "template:save": {
      const template = parsePromptTemplate(fields["template"]);
      if (!template.ok) return within("template", template);

      const expected = parseExpectedTemplate(fields["expected"]);
      if (!expected.ok) return expected;
      if (expected.value !== undefined && expected.value.id !== template.value.id) {
        return failure("expected.id");
      }

      return success({
        type,
        template: template.value,
        ...(expected.value === undefined ? {} : { expected: expected.value }),
      });
    }
    case "template:delete": {
      const template = parsePromptTemplate(fields["expected"]);
      return template.ok
        ? success({ type, expected: template.value })
        : within("expected", template);
    }
    case "shot:request": {
      const rect = parseBox(fields["rect"]);
      if (!rect.ok) return within("rect", rect);

      return success({ type, rect: rect.value });
    }
    default:
      return failure("type");
  }
}

// Builds a fresh request from the checked fields, so nothing else a sender put in reaches storage.
export function parseBackgroundRequest(value: unknown): ParseResult<Envelope<BackgroundRequest>> {
  const opened = openMessage(value);
  if (!opened.ok) return opened;

  const request = parseFields(opened.value.type, opened.value.fields);

  return request.ok ? success(envelope(request.value)) : request;
}
