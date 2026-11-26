import { isNonBlank } from "./json-shape.ts";
import { type Envelope, envelope, openMessage } from "./message-envelope.ts";
import { failure, type ParseResult, success, within } from "./parse-result.ts";

// Messages between the content script and the component reader in the page's MAIN world. They
// cross the page's own event channel, so a page script can read the request and forge a reply:
// a reply is untrusted page data, bounded here and cleaned like any page text before use. The
// reader sends at most COMPONENT_NAMES_LIMIT names, the ones nearest the element; a longer reply
// is rejected whole as forged.
export const REQUEST_ID_MAX_LENGTH = 64;
export const COMPONENT_NAMES_LIMIT = 64;
export const COMPONENT_NAME_MAX_LENGTH = 200;

export type ReaderMessage =
  | { readonly type: "components:request"; readonly requestId: string }
  | {
      readonly type: "components:reply";
      readonly requestId: string;
      readonly names: readonly string[];
    };

// The length bound comes first: the page writes this value, and nothing longer than an id is
// worth scanning.
function isRequestId(value: unknown): value is string {
  return typeof value === "string" && value.length <= REQUEST_ID_MAX_LENGTH && isNonBlank(value);
}

function parseNames(value: unknown): ParseResult<readonly string[]> {
  if (!Array.isArray(value) || value.length > COMPONENT_NAMES_LIMIT) {
    return failure("");
  }

  const names: string[] = [];

  for (const [index, name] of value.entries()) {
    if (typeof name !== "string" || name.length > COMPONENT_NAME_MAX_LENGTH) {
      return failure(`[${index}]`);
    }

    names.push(name);
  }

  return success(names);
}

export function parseReaderMessage(value: unknown): ParseResult<Envelope<ReaderMessage>> {
  const opened = openMessage(value);
  if (!opened.ok) return opened;

  const { type, fields } = opened.value;
  const { requestId } = fields;

  if (type !== "components:request" && type !== "components:reply") return failure("type");
  if (!isRequestId(requestId)) return failure("requestId");
  if (type === "components:request") return success(envelope({ type, requestId }));

  const names = parseNames(fields["names"]);
  if (!names.ok) return within("names", names);

  return success(envelope({ type, requestId, names: names.value }));
}
