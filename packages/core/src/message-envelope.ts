import { isRecord } from "./json-shape.ts";
import { failure, type ParseResult, success } from "./parse-result.ts";

// Every message between contexts carries this version under the "punchlist" key. A context that
// receives another version drops the message: after an update the background and an old content
// script may briefly disagree, and a dropped message is safer than a misread one.
export const MESSAGE_VERSION = 1;

export type Envelope<Body> = Body & { readonly punchlist: typeof MESSAGE_VERSION };

export interface OpenedMessage {
  readonly type: string;
  readonly fields: Readonly<Record<string, unknown>>;
}

export function envelope<Body extends { readonly type: string }>(body: Body): Envelope<Body> {
  return { ...body, punchlist: MESSAGE_VERSION };
}

// Checks the version and reads the type; the caller parses the fields of that type.
export function openMessage(value: unknown): ParseResult<OpenedMessage> {
  if (!isRecord(value)) {
    return failure("");
  }

  if (value["punchlist"] !== MESSAGE_VERSION) {
    return failure("punchlist");
  }

  const { type } = value;

  if (typeof type !== "string") {
    return failure("type");
  }

  return success({ type, fields: value });
}
