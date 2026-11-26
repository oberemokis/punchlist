import { isOneOf } from "./json-shape.ts";
import { type Envelope, envelope, openMessage } from "./message-envelope.ts";
import { failure, type ParseResult, success } from "./parse-result.ts";

// What the background tells the content script of a tab: flip Punchlist on the toolbar icon, turn
// it on or off there, and start or cancel picking when the user presses a command
// (docs/architecture.md, Messages).
export const CONTENT_COMMAND_TYPES = [
  "toggle",
  "activate",
  "deactivate",
  "pick:start",
  "pick:cancel",
] as const;

export type ContentCommandType = (typeof CONTENT_COMMAND_TYPES)[number];

export interface ContentCommand {
  readonly type: ContentCommandType;
}

export function parseContentCommand(value: unknown): ParseResult<Envelope<ContentCommand>> {
  const opened = openMessage(value);
  if (!opened.ok) return opened;

  const { type } = opened.value;
  if (!isOneOf(type, CONTENT_COMMAND_TYPES)) return failure("type");

  return success(envelope({ type }));
}
